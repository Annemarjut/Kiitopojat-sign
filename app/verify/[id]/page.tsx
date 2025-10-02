import { supabaseAdmin } from '@/lib/supabaseAdmin'

export default async function VerifyPage({ params }: { params:{ id: string } }) {
  const { data: doc } = await supabaseAdmin.from('documents').select('*').eq('id', params.id).single()
  const { data: reqRow } = await supabaseAdmin.from('sign_requests').select('id').eq('document_id', params.id).single()
  const { data: events } = reqRow ? await supabaseAdmin.from('sign_events').select('*').eq('sign_request_id', reqRow.id) : { data: [] }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-semibold mb-2">Tarkistus: {params.id}</h1>
      <p className="text-sm text-gray-600 mb-4">Tämä sivu näyttää dokumentin allekirjoituksen tapahtumalokin ja hash‑tunnisteet.</p>
      <pre className="bg-gray-50 p-3 rounded border overflow-x-auto">{JSON.stringify({ doc, events }, null, 2)}</pre>
    </div>
  )
}
