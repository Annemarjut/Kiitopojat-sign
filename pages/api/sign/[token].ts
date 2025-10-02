import type { NextApiRequest, NextApiResponse } from 'next'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { addSignatureToPdf, sha256 } from '@/lib/pdf'
import { sendSignedMail } from '@/lib/mailer'

export const config = {
  api: {
    bodyParser: { sizeLimit: '6mb' }, // riittää allekirjoituskuvalle (PNG dataURL)
  },
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const token = req.query.token as string

    // Hae sign-request + dokumentti tokenilla
    const { data: reqRow, error: rqErr } = await supabaseAdmin
      .from('sign_requests')
      .select('*, documents!inner(*)')
      .eq('token', token)
      .single()

    if (rqErr || !reqRow) return jsonError(res, 404, 'Linkki ei ole voimassa')

    const expired = new Date(reqRow.expires_at).getTime() < Date.now()
    if (expired) return jsonError(res, 410, 'Linkki vanhentunut')

    const doc = (reqRow as any).documents

    // GET = palauta esikatselu-URL ja logita OPENED
    if (req.method === 'GET') {
      const signed = await supabaseAdmin
        .storage
        .from('pdfs')
        .createSignedUrl(doc.original_path, 60 * 10) // 10 min

      await supabaseAdmin.from('sign_events').insert({
        sign_request_id: reqRow.id,
        event_type: 'OPENED',
        ip: ip(req),
        user_agent: req.headers['user-agent'] || '',
      })

      return res.status(200).json({ previewUrl: signed.data?.signedUrl })
    }

    if (req.method !== 'POST') return jsonError(res, 405, 'Method not allowed')

    // POST = allekirjoitus
    const { signerName, signerEmail, signatureDataUrl, note } = req.body || {}
    if (!signerName || !signatureDataUrl) {
      return jsonError(res, 400, 'Nimi ja allekirjoitus vaaditaan')
    }

    // Lataa alkuperäinen PDF
    const orig = await supabaseAdmin.storage.from('pdfs').download(doc.original_path)
    if (orig.error) return jsonError(res, 500, `PDF-lataus epäonnistui: ${orig.error.message}`)

    const arrayBuf = await orig.data!.arrayBuffer()
    const beforeHash = await sha256(Buffer.from(arrayBuf))

    // DataURL → Buffer
    const sigBuf = Buffer.from(String(signatureDataUrl).split(',')[1], 'base64')

    // Luo allekirjoitettu PDF (lisätään myös QR + mahdollinen note)
    const qrText = `${process.env.APP_BASE_URL}/verify/${doc.id}`
    const signedBuf = await addSignatureToPdf(Buffer.from(arrayBuf), sigBuf, {
      signerName,
      qrText,
      note,
    })
    const afterHash = await sha256(signedBuf)

    // Tallenna allekirjoitettu PDF Storageen
    const signedPath = `signed/${doc.id}.pdf`
    const up = await supabaseAdmin.storage
      .from('pdfs')
      .upload(signedPath, signedBuf, { contentType: 'application/pdf', upsert: true })
    if (up.error) return jsonError(res, 500, `PDF-tallennus epäonnistui: ${up.error.message}`)

    // Päivitä tietokanta
    await supabaseAdmin.from('documents').update({
      status: 'SIGNED',
      signed_path: signedPath,
    }).eq('id', doc.id)

    await supabaseAdmin.from('sign_requests').update({
      signed_at: new Date().toISOString(),
    }).eq('id', reqRow.id)

    await supabaseAdmin.from('sign_events').insert({
      sign_request_id: reqRow.id,
      event_type: 'SIGNED',
      ip: ip(req),
      user_agent: req.headers['user-agent'] || '',
      signer_name: signerName,
      signer_email: signerEmail,
      pdf_hash_before: beforeHash,
      pdf_hash_after: afterHash,
      note: note || null, // <— talteen audit trailiin
    })

    // Sähköposti: SUBJECT + BODY huomautuksilla
    const ajoj = process.env.AJOJARJ_EMAIL!
    let subject = `Allekirjoitettu rahtikirja – ${doc.id}`
    if (note && String(note).trim().length > 0) {
      subject = `HUOM! ${subject}`
    }

    let text = `Hei,\n\nLiitteenä allekirjoitettu rahtikirja.\n`
    if (note && String(note).trim().length > 0) {
      text += `\nHUOMAUTUKSET / VARAUMAT:\n${String(note).trim()}\n`
    }
    text += `\nTarkistus: ${process.env.APP_BASE_URL}/verify/${doc.id}\n\nTerveisin,\nAutomaatio`

    const toList = [ajoj].concat(signerEmail ? [signerEmail] : [])
    try {
      await sendSignedMail({
        to: toList,
        subject,
        text,
        attachment: { filename: `signed-${doc.id}.pdf`, content: signedBuf },
      })
    } catch (mailErr: any) {
      return jsonError(res, 502, `Sähköpostin lähetys epäonnistui: ${mailErr?.message || mailErr}`)
    }

    return res.status(200).json({ ok: true, message: 'Allekirjoitettu ja lähetetty.' })
  } catch (e: any) {
    return jsonError(res, 500, `Odottamaton virhe: ${e?.message || e}`)
  }
}

// Apurit

function ip(req: NextApiRequest) {
  return (req.headers['x-forwarded-for'] as string)?.split(',')[0]
      || (req.socket as any).remoteAddress
      || ''
}

function jsonError(res: NextApiResponse, status: number, message: string) {
  return res.status(status).json({ error: message })
}
