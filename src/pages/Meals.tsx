import { useState } from 'react'
import { Clock, Heart, Repeat, ThumbsDown } from 'lucide-react'
import type { FoodPrefs, Slot } from '../domain/types'
import { addDays, fNum, fWd, range } from '../domain/dates'
import { eaten, energyGoal, fmtQty, isAllowed, kindOf, menuOf, portion, SLOTS } from '../domain/food'
import { FOODS, RECIPES, TAGS, type Food, type Recipe } from '../domain/recipes'
import { weightAlert } from '../domain/coach'
import { put, toast } from '../data/store'
import { patchDay, useApp } from '../ui/app'
import { Bar, Card, CheckBtn, Choice, Field, Modal, Note, num, NumInput, Page, Stat } from '../ui/kit'
import { Plate } from '../ui/Plate'

const NONE: FoodPrefs = { avoid: [], liked: [], disliked: [], kcal: null }
const flip = (l: string[], x: string) => (l.includes(x) ? l.filter(y => y !== x) : [...l, x])
const FILTERS = [{ v: 'tout', l: 'Tout' }, { v: 'fav', l: 'Favoris' }, { v: 'asie', l: 'Asie' }, { v: 'italie', l: 'Italie' }, { v: 'france', l: 'France' }, { v: 'riz', l: 'Riz' }, { v: 'pates', l: 'Pâtes et nouilles' }, { v: 'vite', l: '20 min ou moins' }] as const
type Filter = (typeof FILTERS)[number]['v']
const NOODLES = ['pates', 'nouillesRiz', 'nouillesBle', 'vermicelles', 'udon']
const has = (r: Recipe, l: string[]) => r.ing.some(([k]) => l.includes(k))
const pass = (r: Recipe, f: Filter, liked: string[]) => f === 'tout' || (f === 'fav' ? liked.includes(r.id) : f === 'riz' ? has(r, ['riz']) : f === 'pates' ? has(r, NOODLES) : f === 'vite' ? r.min <= 20 : r.style === f)

export function Meals() {
  const { d, today } = useApp(), prefs = d.settings.food ?? NONE, e = energyGoal(d, today)
  const [date, setDate] = useState(today), [open, setOpen] = useState<{ r: Recipe; slot: Slot } | null>(null), [swap, setSwap] = useState<Slot | null>(null), [filter, setFilter] = useState<Filter>('tout'), [kind, setKind] = useState<'plat' | 'matin' | 'encas'>('plat'), [own, setOwn] = useState<string | null>(null)
  const cur = date < today ? today : date, menu = menuOf(d, cur), day = d.days[cur], ate = eaten(d, today), alert = weightAlert(d, today)
  const save = (p: Partial<FoodPrefs>) => put('settings', 'me', { ...d.settings, food: { ...prefs, ...p } })
  const target = (s: Slot) => e.kcal * SLOTS.find(x => x.v === s)!.part
  const choose = (r: Recipe, slot: Slot) => { const { [slot]: _, ...meals } = day?.meals ?? {}; patchDay(cur, { menu: { ...day?.menu, [slot]: r.id }, meals }); setSwap(null); setOpen(null); toast('Menu mis à jour') }
  const tick = (slot: Slot, r: Recipe) => { const { [slot]: was, ...rest } = day?.meals ?? {}; const { m } = portion(r, target(slot)); patchDay(cur, { menu: { ...day?.menu, [slot]: r.id }, meals: was ? rest : { ...rest, [slot]: { id: r.id, name: r.name, kcal: Math.round(m.kcal), p: Math.round(m.p) } } }) }
  const list = RECIPES.filter(r => r.kind === kind && isAllowed(d, r) && pass(r, filter, prefs.liked)), hidden = RECIPES.filter(r => prefs.disliked.includes(r.id))
  const sum = SLOTS.reduce((s, x) => { const r = menu[x.v]; if (!r) return s; const m = portion(r, target(x.v)).m; return { kcal: s.kcal + m.kcal, p: s.p + m.p } }, { kcal: 0, p: 0 })
  const setGoal = () => { const n = num(own ?? ''); if (n === null || n < e.floor || n > 4500) return toast(`Entre ${fNum(e.floor)} et 4 500 kcal`, 'err'); save({ kcal: Math.round(n) }); setOwn(null); toast('Objectif modifié') }
  return <Page title="Repas" sub="Des idées simples autour du riz et des nouilles, avec des portions calculées pour toi.">
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="grid gap-4">
        <Card title="Menu du jour" action={<span className="text-mute">Objectif <b className="num text-xl text-accent">{fNum(e.kcal)}</b> kcal</span>}><div className="mb-3"><Choice label="Jour" value={cur} onChange={setDate} options={range(today, addDays(today, 6)).map((x, i) => ({ v: x, l: i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : fWd(x) }))} /></div>
          <div className="divide-y divide-line">{SLOTS.map(x => { const r = menu[x.v], m = r && portion(r, target(x.v)).m, ok = day?.meals?.[x.v]
            return <div key={x.v} className="py-4"><div className="flex min-h-8 items-center justify-between gap-2"><h3>{x.l}</h3><button className="btn btn-g" aria-label={`Changer : ${x.l}`} onClick={() => setSwap(x.v)}><Repeat size={17} />Changer</button></div>
              {r && m ? <div className="flex items-center gap-3"><button className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left hover:bg-up" onClick={() => setOpen({ r, slot: x.v })}><span className="w-24 flex-none"><Plate r={r} /></span><span className="min-w-0"><span className="block font-medium">{r.name}</span><span className="block text-sm text-mute">{r.from}, {r.min} min</span><span className="num mt-1 block text-lg">{fNum(ok?.kcal ?? m.kcal, 0)} kcal</span></span></button>
                {cur === today && <CheckBtn on={!!ok} label={`Mangé : ${x.l}`} onClick={() => tick(x.v, r)} />}</div> : <p className="text-mute">Aucune recette ne correspond à tes exclusions pour ce repas.</p>}</div> })}</div>
          <p className="border-t border-line pt-3 text-sm text-mute">Total du menu : environ {fNum(sum.kcal, 0)} kcal et {fNum(sum.p, 0)} g de protéines.</p></Card>
      </div>
      <div className="grid gap-4">{alert && <Note tone="warn">{alert}</Note>}
        <Card title="Mon repère du jour"><div className="grid grid-cols-2 gap-5"><Stat label="Calories" value={fNum(e.kcal)} unit="kcal" note={e.manual ? 'choisi par toi' : 'environ'} /><Stat label="Protéines" value={e.protein} unit="g" note="environ" /></div>
          <div className="my-4"><Bar pct={ate.kcal / e.kcal} label="Calories des repas validés" /><p className="mt-2 text-sm text-mute">{ate.kcal ? `${fNum(ate.kcal)} kcal et ${ate.p} g de protéines dans tes repas validés.` : 'Coche les repas mangés pour remplir la barre. Ce n’est pas obligatoire.'}</p></div>
          {e.block === 'age' && <Note tone="warn">Avant 18 ans, l’application ne propose pas de manger moins : ton corps se construit encore. Un médecin peut fixer un objectif avec toi.</Note>}
          {e.block === 'medical' && <Note tone="warn">Tu as signalé un point de santé à vérifier : aucune réduction de calories n’est proposée sans l’avis de ton médecin.</Note>}
          <details className="mt-3"><summary className="min-h-11 py-2 font-medium">Comment c’est calculé ?</summary><ul className="grid gap-1.5 text-sm text-mute"><li>Métabolisme de base : {fNum(e.bmr)} kcal, {e.fromScale ? 'selon ta balance' : 'estimé avec ton âge, ta taille et ton poids'}.</li><li>Avec tes activités (× {fNum(e.factor)}) : environ {fNum(e.keep)} kcal pour rester stable.</li>{e.delta !== 0 && <li>{e.manual ? 'Ton choix' : e.mode === 'perte' ? 'Réduction modérée pour perdre du poids' : 'Supplément pour prendre du poids'} : {e.delta > 0 ? '+' : ''}{fNum(e.delta)} kcal.</li>}<li>C’est une estimation. Si la faim ou la fatigue s’installe, mange plus. Si ton poids ne bouge pas après 3 à 4 semaines, ajuste de 100 à 150 kcal.</li></ul>
            {!e.block && (own === null ? <div className="mt-3 flex flex-wrap gap-2"><button className="btn" onClick={() => setOwn(String(e.kcal))}>Changer l’objectif</button>{e.manual && <button className="btn" onClick={() => save({ kcal: null })}>Revenir au calcul</button>}</div> : <form className="mt-3 flex items-end gap-2" onSubmit={ev => { ev.preventDefault(); setGoal() }}><div className="flex-1"><Field label="Mon objectif">{id => <NumInput id={id} value={own} onChange={setOwn} unit="kcal" />}</Field></div><button className="btn btn-p">OK</button></form>)}</details></Card>
        <Card title="Je ne mange pas"><p className="-mt-2 mb-3 text-sm text-mute">Allergies, religion ou goûts : ces recettes disparaissent.</p><Choice multi label="Aliments à exclure" value={prefs.avoid} onChange={v => save({ avoid: flip(prefs.avoid, v) })} options={TAGS} /><p className="mt-3 text-sm text-mute">En cas d’allergie, vérifie toujours les étiquettes : sauces et bouillons varient selon la marque.</p>
          {hidden.length > 0 && <div className="mt-4 border-t border-line pt-3"><h3 className="mb-2">Recettes masquées</h3>{hidden.map(r => <div key={r.id} className="flex items-center justify-between gap-2"><span>{r.name}</span><button className="btn btn-g" onClick={() => save({ disliked: prefs.disliked.filter(x => x !== r.id) })}>Réafficher</button></div>)}</div>}</Card>
      </div>
    </div>
    <Card title="Toutes les recettes" className="mt-4"><div className="grid gap-3"><Choice label="Type de repas" value={kind} onChange={setKind} options={[{ v: 'plat', l: 'Midi et soir' }, { v: 'matin', l: 'Matin' }, { v: 'encas', l: 'Collations' }]} /><select className="inp sm:max-w-xs" aria-label="Filtrer les recettes" value={filter} onChange={ev => setFilter(ev.target.value as Filter)}>{FILTERS.map(f => <option key={f.v} value={f.v}>{f.l}</option>)}</select></div>
      <div className="mt-4"><Grid list={list} liked={prefs.liked} onPick={r => setOpen({ r, slot: r.kind === 'matin' ? 'matin' : r.kind === 'encas' ? 'gouter' : 'soir' })} /></div></Card>
    {swap && <Modal wide title={`Changer : ${SLOTS.find(x => x.v === swap)!.l.toLowerCase()}`} onClose={() => setSwap(null)}><Grid list={RECIPES.filter(r => r.kind === kindOf(swap) && isAllowed(d, r) && r.id !== menu[swap]?.id).sort((a, b) => Number(prefs.liked.includes(b.id)) - Number(prefs.liked.includes(a.id)))} liked={prefs.liked} onPick={r => choose(r, swap)} /></Modal>}
    {open && !swap && <Sheet r={open.r} slot={open.slot} target={target} liked={prefs.liked.includes(open.r.id)} inMenu={Object.values(menu).some(r => r.id === open.r.id)} onClose={() => setOpen(null)} onChoose={s => choose(open.r, s)}
      onLike={() => save({ liked: flip(prefs.liked, open.r.id) })} onHide={() => { save({ disliked: [...prefs.disliked, open.r.id], liked: prefs.liked.filter(x => x !== open.r.id) }); setOpen(null); toast('Cette recette ne sera plus proposée') }} />}
  </Page>
}

const Grid = ({ list, liked, onPick }: { list: Recipe[]; liked: string[]; onPick: (r: Recipe) => void }) => list.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{list.map(r => <button key={r.id} className="flex flex-col overflow-hidden rounded-2xl bg-up text-left hover:bg-[#2a2f35]" onClick={() => onPick(r)}><span className="block w-full"><Plate r={r} /></span><span className="block px-3 py-2.5"><span className="block font-medium">{r.name}</span><span className="flex items-center gap-1.5 text-sm text-mute">{liked.includes(r.id) && <Heart size={14} className="flex-none text-accent" fill="currentColor" aria-label="Favori" />}{r.from}, {r.min} min</span></span></button>)}</div>
  : <p className="text-mute">Aucune recette avec ces choix. Élargis le filtre ou tes exclusions.</p>

function Sheet({ r, slot, target, liked, inMenu, onClose, onChoose, onLike, onHide }: { r: Recipe; slot: Slot; target: (s: Slot) => number; liked: boolean; inMenu: boolean; onClose: () => void; onChoose: (s: Slot) => void; onLike: () => void; onHide: () => void }) {
  const [n, setN] = useState(1), { ing, m } = portion(r, target(slot))
  return <Modal title={r.name} onClose={onClose}><div className="mx-auto max-w-64"><Plate r={r} /></div>
    <p className="mt-3 flex items-center justify-center gap-1.5 text-mute"><Clock size={16} aria-hidden />{r.min} min, {r.from}</p>
    <dl className="my-4 grid grid-cols-4 gap-2 text-center">{[['kcal', m.kcal, ''], ['Protéines', m.p, ' g'], ['Glucides', m.c, ' g'], ['Lipides', m.f, ' g']].map(([l, v, un]) => <div key={l as string}><dd className="num text-xl">{fNum(v as number, 0)}{un}</dd><dt className="text-sm text-mute">{l}</dt></div>)}</dl>
    <p className="mb-4 text-center text-sm text-mute">Valeurs estimées pour ta portion.</p>
    <h3 className="mb-2">Ingrédients pour {n} {n > 1 ? 'personnes' : 'personne'}</h3><Choice label="Nombre de personnes" value={n} onChange={setN} options={[1, 2, 3, 4].map(v => ({ v, l: String(v) }))} />
    <ul className="my-3 divide-y divide-line">{ing.map(([k, g]) => <li key={k} className="flex justify-between gap-3 py-2"><span>{(FOODS[k] as Food).l}</span><b className="flex-none font-semibold">{fmtQty(k, g * n)}</b></li>)}</ul>
    <h3 className="mb-2">Préparation</h3><ol className="grid gap-2.5">{r.steps.map((s, i) => <li key={i} className="flex gap-3"><span className="num grid size-7 flex-none place-items-center rounded-full bg-up">{i + 1}</span><span>{s}</span></li>)}</ol>
    {r.tip && <div className="mt-4"><Note>{r.tip}</Note></div>}
    <div className="mt-5 grid grid-cols-2 gap-2"><button className="btn" aria-pressed={liked} onClick={onLike}><Heart size={18} fill={liked ? 'currentColor' : 'none'} className={liked ? 'text-accent' : ''} />{liked ? 'Favori' : 'J’aime'}</button><button className="btn" onClick={onHide}><ThumbsDown size={18} />Pas pour moi</button></div>
    {!inMenu && <div className="mt-2 grid gap-2">{(r.kind === 'plat' ? (['midi', 'soir'] as Slot[]) : [slot]).map(s => <button key={s} className="btn btn-p" onClick={() => onChoose(s)}>Mettre au menu : {SLOTS.find(x => x.v === s)!.l.toLowerCase()}</button>)}</div>}
  </Modal>
}
