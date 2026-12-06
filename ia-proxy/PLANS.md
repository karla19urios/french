# Les plans, et ce que chacun ouvre

Cinq plans. Aucun ne contient toute la plateforme.

| plan | identifiant | ce qu'il ouvre |
|---|---|---|
| Mobilité francophone · NCLC 5 | `mobilite` | A1 · A2 · B1 · Workshops B1/B2 · Assistant IA **TEF** · Vocabulaire B1/B2 · TEF examen |
| Objectif NCLC 7 | `nclc7` | A1 · A2 · B1 · B2 · Workshops B1/B2 · Assistant IA **TCF** · Workshops C1/C2 · Assistant IA TCF C1-C2 · Vocabulaire B1/B2 · Vocabulaire C1/C2 · TCF examen |
| TEF Canada Express | `tef-express` | TEF examen · Vocabulaire B1/B2 |
| TCF Canada Express | `tcf-express` | TCF examen · Vocabulaire C1/C2 |
| General French · A1–B2 | `general` | A1 · A2 · B1 · B2 · Vocabulaire C1/C2 |

## Où c'est écrit

**Un seul endroit** : `assets/planes.js`. Pour changer ce qu'un plan contient,
on change la table `PLANS` là, et rien d'autre.

La liste des identifiants est recopiée dans `ia-proxy/src/auth.js` (`PLANES`),
parce que le serveur ne peut pas lire un fichier du site. Si l'une change,
l'autre doit changer avec — c'est la seule duplication, et elle est volontaire.

## Les modules coupés en deux

Deux modules ne se vendent pas entiers :

**L'Assistant IA B1-B2** tenait six tâches — deux pour le TEF, quatre pour le
TCF. Mobilité n'achète que les premières, NCLC 7 que les secondes. Il s'ouvre
donc par moitié : `assistant-ia.html?g=tef` et `?g=tcf12`. L'ancienne entrée
`?g=b1b2` montre toujours les six : elle reste pour nous.

**Le vocabulaire** a deux moitiés dans la même page : la grille générale
(`voc-b1b2`) et les huit dossiers B2-C1 (`voc-c1c2`).

## Comment un plan arrive sur une élève

Trois chemins, et c'est tout :

1. **L'achat.** Le lien de paiement porte une métadonnée `plan` ; le Worker la
   lit dans l'avis signé de Stripe et l'écrit sur l'élève. Voir `PAIEMENT.md`.
2. **À la main.** Tableau de la professeure → une élève → « Son plan ».
3. **Rien.** Aucun plan : le menu reste entier. C'est l'état de la professeure
   et des élèves arrivées avant les plans.

Un plan inconnu — faute de frappe, nom inventé — n'est jamais accepté : ni par
le serveur, ni par le site. L'élève voit alors tout, ce qui se corrige en un
clic. L'inverse — une élève enfermée dehors par une coquille — aurait été pire.

## Ce que ceci n'est pas

**Ce n'est pas un verrou.** Les leçons sont des pages statiques servies par
GitHub Pages : qui connaît une adresse l'ouvre, plan ou pas, session ou pas.
Ceci range le menu pour que l'élève voie ce qu'elle a acheté — pas pour
empêcher quiconque d'aller ailleurs.

Un vrai verrou demanderait de servir les leçons depuis le Worker, qui
vérifierait la session et le plan à chaque page. C'est un autre chantier :
176 pages à déplacer, et le site cesse d'être gratuit à héberger.
