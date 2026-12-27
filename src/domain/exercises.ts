import type { Area } from './types'

export interface Tier { name: string; how: string; base: number; inc: number }
export interface Exercise {
  id: string; label: string; muscles: string; unit: 'reps' | 's'; perSide?: boolean
  /** Zones sollicitées : l'exercice est écarté si l'une d'elles est douloureuse ou limitée. */
  stress: Area[]; rest: number; tiers: [Tier, Tier, Tier]
}

const t = (name: string, base: number, inc: number, how: string): Tier => ({ name, base, inc, how })

export const EXERCISES: Exercise[] = [
  { id: 'squat', label: 'Squat', muscles: 'Cuisses, fessiers', unit: 'reps', stress: ['genou', 'hanche'], rest: 60, tiers: [
    t('Squat sur chaise', 8, 2, 'Assieds-toi lentement sur une chaise puis relève-toi sans élan. Pieds largeur d’épaules, genoux dans l’axe des orteils, dos long.'),
    t('Squat complet', 10, 2, 'Descends hanches en arrière jusqu’à avoir les cuisses proches de l’horizontale, talons au sol. Inspire en descendant, souffle en remontant.'),
    t('Squat tempo 3 s', 10, 2, 'Descends en 3 secondes, marque 1 seconde en bas, puis remonte franchement. Garde la poitrine ouverte.')] },
  { id: 'pompes', label: 'Pompes', muscles: 'Pectoraux, triceps, épaules', unit: 'reps', stress: ['epaule', 'poignet'], rest: 75, tiers: [
    t('Pompes inclinées', 6, 2, 'Mains sur une table stable ou un mur. Corps gainé, coudes à 45°, amène la poitrine vers l’appui. Plus l’appui est haut, plus c’est facile.'),
    t('Pompes sur les genoux', 7, 2, 'Genoux au sol, bassin aligné entre épaules et genoux. Descends la poitrine près du sol sans cambrer.'),
    t('Pompes classiques', 7, 2, 'Corps en ligne droite de la tête aux talons. Coudes à 45°, descends sous contrôle. Repasse sur les genoux si la ligne se casse.')] },
  { id: 'planche', label: 'Gainage planche', muscles: 'Sangle abdominale', unit: 's', stress: ['epaule', 'dos'], rest: 45, tiers: [
    t('Planche sur les genoux', 20, 5, 'Avant-bras au sol, genoux posés. Serre fessiers et abdos, respire normalement, ne laisse pas le bas du dos se creuser.'),
    t('Planche avant-bras', 25, 5, 'Avant-bras au sol, corps aligné de la tête aux talons. Arrête dès que le bassin descend.'),
    t('Planche épaules touchées', 25, 5, 'Bras tendus, touche une épaule puis l’autre sans faire pivoter le bassin. Écarte les pieds pour plus de stabilité.')] },
  { id: 'fentes', label: 'Fentes', muscles: 'Cuisses, fessiers, équilibre', unit: 'reps', perSide: true, stress: ['genou', 'hanche', 'cheville'], rest: 60, tiers: [
    t('Fentes statiques avec appui', 6, 1, 'Une main sur un mur. Un pied devant, un derrière : descends à la verticale puis remonte. Petite amplitude pour commencer.'),
    t('Fentes arrière', 7, 1, 'Recule un pied, descends le genou arrière près du sol, pousse sur le talon avant pour revenir.'),
    t('Fentes marchées', 9, 1, 'Enchaîne les pas en avant, buste droit, genou avant au-dessus de la cheville.')] },
  { id: 'climbers', label: 'Mountain climbers', muscles: 'Cardio, abdos, épaules', unit: 's', stress: ['poignet', 'epaule', 'hanche'], rest: 60, tiers: [
    t('Climbers lents sur appui', 15, 5, 'Mains sur une table ou un canapé stable. Ramène un genou puis l’autre, lentement, en gardant le dos plat.'),
    t('Climbers au sol, rythme modéré', 20, 5, 'Position de pompe, alterne les genoux vers la poitrine sans lever les fesses.'),
    t('Climbers rapides', 20, 5, 'Même mouvement en accélérant, tant que le bassin reste stable et la respiration contrôlée.')] },
  { id: 'crunch', label: 'Abdominaux', muscles: 'Grand droit, obliques', unit: 'reps', stress: ['dos'], rest: 45, tiers: [
    t('Crunch court', 8, 2, 'Allongé, genoux pliés. Décolle seulement les omoplates en soufflant, sans tirer sur la nuque.'),
    t('Crunch croisé', 12, 2, 'Amène l’épaule vers le genou opposé en alternant les côtés. Le bas du dos reste au sol.'),
    t('Relevé de jambes', 9, 2, 'Allongé, jambes presque tendues, descends-les lentement tant que le bas du dos reste plaqué.')] },
  { id: 'pont', label: 'Pont fessier', muscles: 'Fessiers, ischios', unit: 'reps', stress: [], rest: 45, tiers: [
    t('Pont fessier', 10, 2, 'Allongé, pieds à plat. Monte le bassin en serrant les fessiers, marque 1 seconde en haut, redescends doucement.'),
    t('Pont fessier tenu 3 s', 11, 2, 'Même mouvement en tenant 3 secondes en haut, sans cambrer.'),
    t('Pont pieds rapprochés, tempo lent', 14, 2, 'Pieds joints, montée et descente en 3 secondes chacune.')] },
  { id: 'lateral', label: 'Gainage latéral', muscles: 'Obliques, hanches', unit: 's', perSide: true, stress: ['epaule'], rest: 45, tiers: [
    t('Gainage latéral sur le genou', 12, 3, 'Appui avant-bras et genou, bassin haut, corps aligné.'),
    t('Gainage latéral', 15, 4, 'Appui avant-bras et pied. Pousse le sol, ne laisse pas tomber la hanche.'),
    t('Gainage latéral jambe levée', 15, 4, 'Lève légèrement la jambe du dessus en gardant le bassin fixe.')] },
  { id: 'chaise', label: 'Chaise au mur', muscles: 'Cuisses', unit: 's', stress: ['genou'], rest: 60, tiers: [
    t('Chaise haute', 15, 5, 'Dos au mur, descends légèrement (angle ouvert). Respire, les mains ne poussent pas sur les cuisses.'),
    t('Chaise à 90°', 25, 5, 'Dos plaqué, cuisses proches de l’horizontale.'),
    t('Chaise à 90°, talons levés par alternance', 30, 5, 'Décolle un talon puis l’autre sans bouger le bassin.')] },
  { id: 'superman', label: 'Superman', muscles: 'Dos, fessiers', unit: 'reps', stress: ['dos'], rest: 45, tiers: [
    t('Oiseau-chien', 8, 2, 'À quatre pattes, tends un bras et la jambe opposée, marque 2 secondes, alterne. Le dos reste immobile.'),
    t('Superman alterné', 11, 2, 'Allongé sur le ventre, lève un bras et la jambe opposée, regard vers le sol.'),
    t('Superman complet', 11, 2, 'Lève bras et jambes ensemble de quelques centimètres, sans à-coup.')] },
  { id: 'deadbug', label: 'Dead bug', muscles: 'Abdos profonds', unit: 'reps', stress: [], rest: 45, tiers: [
    t('Dead bug, talons au sol', 8, 2, 'Allongé, bras vers le plafond. Descends un talon toucher le sol, reviens, alterne. Le bas du dos reste plaqué.'),
    t('Dead bug complet', 10, 2, 'Tends le bras et la jambe opposée en soufflant, sans décoller le bas du dos.'),
    t('Dead bug lent', 11, 2, 'Même mouvement, 3 secondes à l’aller et 3 au retour.')] },
  { id: 'mollets', label: 'Mollets', muscles: 'Mollets, chevilles', unit: 'reps', stress: ['cheville'], rest: 45, tiers: [
    t('Montées sur pointes', 12, 2, 'Une main au mur, monte haut, redescends lentement.'),
    t('Montées sur pointes tenues', 15, 2, 'Tiens 2 secondes en haut à chaque répétition.'),
    t('Montées sur une marche', 15, 2, 'Avant-pieds sur une marche, descends le talon sous le niveau de la marche puis monte.')] },
]

export const exById = (id: string) => EXERCISES.find(e => e.id === id)!

export const WORKOUTS: Record<'A' | 'B', string[]> = {
  A: ['squat', 'pompes', 'planche', 'fentes', 'climbers', 'crunch'],
  B: ['pont', 'pompes', 'lateral', 'squat', 'superman', 'deadbug', 'mollets'],
}

/** Niveau de force 0–20 → variante, séries, répétitions. Un palier ajoute au plus quelques répétitions ou une série. */
export const MAX_STRENGTH = 20
export function dose(ex: Exercise, level: number) {
  const L = Math.max(0, Math.min(MAX_STRENGTH, level))
  const tier = L < 6 ? 0 : L < 12 ? 1 : 2
  const s = L - tier * 6
  const { base, inc } = ex.tiers[tier]
  const [sets, k] = s < 2 ? [2, s] : s < 6 ? [3, s - 2] : [4, s - 4]
  return { tier, sets, reps: base + inc * k }
}
