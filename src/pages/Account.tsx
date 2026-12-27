import { useState } from 'react'
import { useStore, toast } from '../data/store'
import { cloudEnabled } from '../data/remote'
import { deleteAccount, signIn, signOut, signUp, syncNow, useSync } from '../data/sync'
import { Card, Confirm, Field, Note } from '../ui/kit'

export function Account() {
  const sync = useSync(), dirty = useStore(s => s.dirty.length)
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [mode, setMode] = useState<'in' | 'up'>('in'), [msg, setMsg] = useState<string | null>(null), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false)
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setMsg(null); try { await f() } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) } }
  const label = { local: 'Données sur cet appareil uniquement', idle: 'Tout est synchronisé', syncing: 'Synchronisation…', offline: 'Hors ligne : les saisies partiront au retour du réseau', error: 'Synchronisation en échec' }[sync.state]
  if (__SINGLE__) return <Card title="Sauvegarde"><p>{label}{dirty > 0 && sync.state !== 'syncing' ? ` (${dirty} en attente)` : ''}</p>
    {sync.state === 'local' ? <p className="mt-2 text-sm text-mute">Connecte-toi à Claude pour retrouver tes données sur tous tes appareils.</p> : <p className="mt-2 text-sm text-mute">Tes données sont rangées dans ton espace privé, lié à ton compte Claude.</p>}
    {sync.error && <p className="mt-2 text-sm text-bad">{sync.error}</p>}{sync.state !== 'local' && <button className="btn mt-4" onClick={() => void syncNow()}>Synchroniser maintenant</button>}</Card>
  if (!cloudEnabled) return <Card title="Compte et synchronisation"><p>Mode local : tes données restent sur cet appareil.</p><p className="mt-2 text-sm text-mute">Les comptes et la synchronisation s’activent en reliant un projet Supabase (étapes dans le README). En attendant, exporte régulièrement une sauvegarde.</p></Card>
  if (sync.email) return <Card title="Compte et synchronisation"><p className="break-all">{sync.email}</p><p className="mt-1 text-mute">{label}{dirty > 0 ? ` (${dirty} en attente)` : ''}</p>{(msg || sync.error) && <div className="mt-3"><Note tone="warn">{msg ?? sync.error}</Note></div>}
    <div className="mt-4 flex flex-wrap gap-2"><button className="btn" disabled={busy} onClick={() => void run(syncNow)}>Synchroniser</button><button className="btn" disabled={busy} onClick={() => void run(signOut)}>Se déconnecter</button><button className="btn btn-g text-bad!" onClick={() => setAsk(true)}>Supprimer mon compte</button></div>
    {ask && <Confirm title="Supprimer le compte ?" text="Ton compte et toutes tes données seront effacés définitivement, sur le serveur et sur cet appareil." action="Supprimer définitivement" onClose={() => setAsk(false)} onOk={() => void run(deleteAccount)} />}</Card>
  return <Card title={mode === 'in' ? 'Se connecter' : 'Créer un compte'}><form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (pw.length < 8) return setMsg('Mot de passe : 8 caractères minimum.'); void run(async () => { if (mode === 'in') { await signIn(email, pw); toast('Connecté') } else if ((await signUp(email, pw)) === 'confirm') setMsg('Compte créé : ouvre le lien reçu par e-mail pour l’activer.') }) }}>
    <Field label="E-mail">{id => <input id={id} type="email" required autoComplete="email" className="inp" value={email} onChange={e => setEmail(e.target.value)} />}</Field>
    <Field label="Mot de passe" hint={mode === 'up' ? '8 caractères minimum' : undefined}>{id => <input id={id} type="password" required autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className="inp" value={pw} onChange={e => setPw(e.target.value)} />}</Field>
    {msg && <Note>{msg}</Note>}<button className="btn btn-p" disabled={busy}>{busy ? 'Un instant…' : mode === 'in' ? 'Se connecter' : 'Créer mon compte'}</button><button type="button" className="btn btn-g" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>{mode === 'in' ? 'Créer un compte' : 'J’ai déjà un compte'}</button>
  </form></Card>
}
