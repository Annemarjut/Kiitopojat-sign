'use client'
import { useState } from 'react'

export default function Dashboard() {
  const [file, setFile] = useState<File | null>(null)
  const [link, setLink] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onUpload() {
    if (!file) return
    setLoading(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('pdf', file)
      const res = await fetch('/api/upload', { method: 'POST', body: form })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Virhe latauksessa')
      setLink(data.signUrl)
    } catch (e:any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Luo allekirjoituslinkki</h1>
      <input type="file" accept="application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)} />
      <button onClick={onUpload} disabled={!file||loading} className="px-4 py-2 rounded bg-black text-white">
        {loading? 'Lähetetään…':'Luo linkki'}
      </button>
      {error && <div className="p-3 bg-red-50 text-red-700 border">{error}</div>}
      {link && (
        <div className="mt-4">
          <div className="font-mono break-all">{link}</div>
          <p className="text-sm text-gray-600">Kopioi linkki ja lähetä se WhatsAppissa tai sähköpostilla allekirjoittajalle.</p>
        </div>
      )}
    </div>
  )
}
