# Objectif Forme

Coach personnel : programme course + renforcement sur 12 semaines, hydratation, sommeil, poids, statistiques et bilans mensuels. Application web installable (PWA), utilisable hors connexion.

## Mettre en ligne

**Le plus simple, sans outil** : dépose le dossier `dist/` sur [app.netlify.com/drop](https://app.netlify.com/drop), puis ouvre l'adresse obtenue sur ton téléphone.
- iPhone : Safari, Partager, « Sur l'écran d'accueil ».
- Android : menu de Chrome, « Installer l'application ».

**Depuis le code** : `npm install`, `npm run dev` pour développer, `npm run build` pour produire `dist/`. Sur Vercel ou Netlify : commande `npm run build`, dossier `dist`.

L'installation, le mode hors connexion et les notifications exigent une adresse HTTPS (ou `localhost`) : ouvrir `index.html` par double-clic ne suffit pas.

## Activer les comptes et la synchronisation (facultatif)

1. Crée un projet sur [supabase.com](https://supabase.com), en région Europe.
2. SQL Editor : exécute `supabase/migrations/0001_init.sql`.
3. Authentication > URL Configuration : mets l'adresse de l'application dans « Site URL ».
4. Copie `.env.example` en `.env`, renseigne l'URL et la clé publique `anon`, puis relance `npm run build`.

La clé `anon` est publique par conception : c'est la sécurité par ligne (RLS) qui isole chaque utilisateur. Ne mets jamais la clé `service_role` dans l'application.

## Choix techniques

| Besoin | Choix | Raison |
|---|---|---|
| Interface | React, TypeScript, Vite, Tailwind | Application sans rendu serveur : hébergeable partout, y compris hors connexion |
| Données | Local d'abord (`localStorage`), Supabase en option | Une saisie est enregistrée immédiatement, même sans réseau |
| Synchronisation | Un enregistrement par donnée, le plus récent gagne | Plusieurs appareils sans perte |
| Graphiques | Recharts | Interactifs, avec vue tableau |
| PWA | vite-plugin-pwa (Workbox) | Installation, cache complet, mise à jour automatique |

```
src/domain/    règles métier pures et testées (programme, coach, sommeil, eau, bilans, rappels)
src/data/      enregistrements, stockage local, synchronisation
src/ui/        composants, graphiques, séance guidée, notifications
src/pages/     les 11 rubriques et le questionnaire
supabase/      schéma, sécurité par ligne, suppression de compte
tests/         unitaires, synchronisation sur Postgres embarqué, parcours navigateur
```

La progression n'est jamais stockée : elle est recalculée depuis les séances, l'effort, la fatigue et les douleurs saisies. Les dates sont des dates civiles locales, et les durées de sommeil tiennent compte des changements d'heure.

## Tests

`npm test` (moteur, synchronisation, sécurité SQL), puis `npm run build && npm run test:e2e` (parcours complet, hors connexion, notifications, mise en page). Les tests navigateur demandent Playwright et Chromium.

## Limites connues

- **Repas** : calories et protéines sont calculées depuis une table d'aliments usuelle ; ce sont des estimations. Aucun déficit n'est proposé avant 18 ans ni sans feu vert médical.
- **Rappels application fermée** : un site web ne peut pas se réveiller seul. Utilise « Exporter vers l'agenda » dans le profil, dont les alarmes sonnent toujours. Des notifications push demanderaient un serveur d'envoi.
- **Capteurs** : aucune donnée de pas, de sommeil ou de fréquence cardiaque n'est lue ni inventée. Une PWA n'a pas accès à Apple Santé ni à Health Connect.
- **Sans compte**, les données restent sur l'appareil : exporte régulièrement une sauvegarde.

Les conseils sont des repères généraux et ne remplacent pas un avis médical.
