import { useRef } from 'react'
import { Upload } from 'lucide-react'
import { absorb, hooks, toast } from '../data/store'
import { isRec, type Rec } from '../data/records'

async function importFile(x: File) {
  try {
    const j = JSON.parse(await x.text()) as { app?: string; records?: Rec[] }
    if (j.app !== 'objectif-forme' || !Array.isArray(j.records)) throw new Error('format')
    const n = absorb(j.records.filter(isRec), true); hooks.onWrite?.()
    toast(n ? `${n} données importées` : 'Tout était déjà à jour', n ? 'ok' : 'info')
  } catch { toast('Ce fichier n’est pas une sauvegarde Objectif Forme', 'err') }
}
export function ImportButton({ label }: { label: string }) {
  const file = useRef<HTMLInputElement>(null)
  return <><button type="button" className="btn" onClick={() => file.current?.click()}><Upload size={18} />{label}</button><input ref={file} type="file" accept=".json,application/json" hidden onChange={x => { const y = x.target.files?.[0]; if (y) void importFile(y); x.target.value = '' }} /></>
}
