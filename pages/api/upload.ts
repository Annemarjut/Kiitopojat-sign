import type { NextApiRequest, NextApiResponse } from 'next'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import formidable from 'formidable'
import { promises as fs } from 'fs'
import crypto from 'crypto'

export const config = { api: { bodyParser: false } }

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  const form = formidable()
  const [fields, files] = await new Promise<any>((resolve, reject) => {
    form.parse(req, (err, flds, fls) => (err ? reject(err) : resolve([flds, fls])))
  })
  const file = files.pdf?.[0] || files.pdf
  if (!file) return res.status(400).json({ error: 'PDF puuttuu' })

  // Lue tiedosto levyltä
  const buf = await fs.readFile(file.filepath)
  const docId = crypto.randomUUID()
  const path = `original/${docId}.pdf`

  // Tallenna Supabase Storageen
  await supabaseAdmin.storage
    .from('pdfs')
    .upload(path, buf, { contentType: 'application/pdf', upsert: true })

  // Luo dokumenttitauluun rivi
  const { data: doc } = await supabaseAdmin
    .from('documents')
    .insert({
      id: docId,
      original_path: path,
      status: 'PENDING',
      created_by: process.env.AJOJARJ_EMAIL
    })
    .select()
    .single()

  // Luo sign_request token
  const token = crypto.randomBytes(24).toString('hex')
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24) // 24 h
  await supabaseAdmin
    .from('sign_requests')
    .insert({ document_id: docId, token, expires_at: expires.toISOString() })

  // *** TÄSSÄ KORJAUS: tehdään täysi URL domainin kanssa ***
  const signUrl = `${process.env.APP_BASE_URL}/sign/${token}`

  res.json({ signUrl, documentId: docId })
}

