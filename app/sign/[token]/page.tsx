'use client'
import { useLayoutEffect, useEffect, useRef, useState, useMemo } from 'react'
import { useParams } from 'next/navigation'
import SignaturePad from 'signature_pad'

export default function SignPage() {
  const { token } = useParams<{ token: string }>()
  const wrapperRef = useRef<HTMLDivElement|null>(null)
  const canvasRef  = useRef<HTMLCanvasElement|null>(null)
  const pdfObjRef  = useRef<HTMLObjectElement|null>(null)
  const padRef     = useRef<SignaturePad|null>(null)

  const [sig, setSig] = useState<string>('')
  const [hasSig, setHasSig] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [pdfUrl, setPdfUrl] = useState('')
  const [done, setDone] = useState<string>('')
  const [error, setError] = useState<string>('')

  useEffect(() => {
    if (!token) return
    setError('')
    fetch('/api/sign/' + token, { method: 'GET' })
      .then(r => r.json())
      .then(d => d?.error ? setError(d.error) : setPdfUrl(d.previewUrl))
      .catch(e => setError(String(e)))
  }, [token])

  useLayoutEffect(() => {
    if (!canvasRef.current) return
    padRef.current = new SignaturePad(canvasRef.current, { minWidth: 1.2, maxWidth: 2.4 })
  }, [])

  useEffect(() => {
    if (!canvasRef.current || !wrapperRef.current || !padRef.current) return

    const fitCanvas = () => {
      if (!canvasRef.current || !wrapperRef.current || !padRef.current) return
      const pad = padRef.current, canvas = canvasRef.current, wrap = wrapperRef.current
      const data = pad.toData()
      const rect = wrap.getBoundingClientRect()
      const cssW = Math.max(320, rect.width)
      const cssH = 160
      const dpr = Math.max(window.devicePixelRatio || 1, 1)
      canvas.style.width = `${cssW}px`
      canvas.style.height = `${cssH}px`
      canvas.width  = Math.floor(cssW * dpr)
      canvas.height = Math.floor(cssH * dpr)
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      pad.clear()
      if (data && data.length) { try { pad.fromData(data) } catch {} }
      setHasSig(!pad.isEmpty())
    }

    const onPdfLoad = () => { requestAnimationFrame(() => requestAnimationFrame(() => fitCanvas())) }
    pdfObjRef.current?.addEventListener('load', onPdfLoad)

    requestAnimationFrame(() => fitCanvas())
    setTimeout(() => fitCanvas(), 200)

    const ro = new ResizeObserver(() => fitCanvas())
    ro.observe(wrapperRef.current)

    const onVis = () => { if (document.visibilityState === 'visible') fitCanvas() }
    const onOrient = () => fitCanvas()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('orientationchange', onOrient)

    const updateHasSig = () => setHasSig(!padRef.current!.isEmpty())
    const c = canvasRef.current
    c.addEventListener('pointerup', updateHasSig)
    c.addEventListener('mouseup', updateHasSig)
    c.addEventListener('touchend', updateHasSig)

    return () => {
      pdfObjRef.current?.removeEventListener('load', onPdfLoad)
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('orientationchange', onOrient)
      c.removeEventListener('pointerup', updateHasSig)
      c.removeEventListener('mouseup', updateHasSig)
      c.removeEventListener('touchend', updateHasSig)
    }
  }, [])

  function clearSig() {
    padRef.current?.clear()
    setHasSig(false)
    setSig('')
  }

  async function submit() {
    try {
      setError('')
      if (!padRef.current || padRef.current.isEmpty()) {
        return setError('Piirrä allekirjoitus ennen lähettämistä.')
      }
      const dataUrl = sig || padRef.current.toDataURL('image/png')

      const res = await fetch('/api/sign/' + token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerName: name.trim(),
          signerEmail: email.trim() || undefined,
          signatureDataUrl: dataUrl,
          note: note.trim() || undefined
        })
      })
      const text = await res.text()
      let payload: any = {}
      try { payload = JSON.parse(text) } catch { payload = { error: text } }
      if (!res.ok) throw new Error(payload.error || `Virhe (${res.status})`)
      setDone(payload.message || 'Allekirjoitettu ja lähetetty.')
    } catch (e:any) {
      setError(e.message)
    }
  }

  const canSubmit = useMemo(() => name.trim().length > 0, [name])

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Allekirjoita rahtikirja</h1>

      {error && <div className="p-3 bg-red-50 text-red-700 border">{error}</div>}
      {done && !error && <div className="p-3 bg-green-50 border text-green-700">{done}</div>}

      {pdfUrl && (
        <object
          ref={pdfObjRef}
          data={pdfUrl}
          type="application/pdf"
          className="w-full h-[60vh] border"
        />
      )}

      <label htmlFor="sig-canvas" className="block">Piirrä allekirjoitus</label>
      <div ref={wrapperRef} className="border rounded p-2 w-full min-w-[320px]">
        <canvas
          id="sig-canvas"
          ref={canvasRef}
          className="block"
          style={{ touchAction: 'none' }}
        />
      </div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={clearSig} className="px-3 py-2 border rounded">Tyhjennä</button>
        <span className="text-sm text-gray-500">
          {hasSig ? 'Allekirjoitus tallentui ✅' : 'Piirrä allekirjoitus kenttään'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="signer-name" className="text-sm">Nimenselvennys</label>
          <input id="signer-name" name="signerName" className="border p-2 rounded"
                 placeholder="Nimenselvennys" value={name} onChange={e=>setName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="signer-email" className="text-sm">Sähköposti (valinnainen)</label>
          <input id="signer-email" name="signerEmail" className="border p-2 rounded"
                 placeholder="Sähköposti (valinnainen)" value={email} onChange={e=>setEmail(e.target.value)} />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="note" className="text-sm">Huomautukset / varaumat (valinnainen)</label>
        <textarea id="note" name="note" className="border p-2 rounded w-full"
                  placeholder="Esim. pakkaus vaurioitunut, kolli 3/12 puuttuu…" value={note}
                  onChange={e=>setNote(e.target.value)} />
      </div>

      <button onClick={submit} disabled={!canSubmit} className="px-4 py-2 rounded text-white"
              style={{ background: canSubmit ? 'black' : '#999' }}>
        Valmis
      </button>
    </div>
  )
}
