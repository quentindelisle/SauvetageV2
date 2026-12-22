# Sauvetage CA2 — V2 (Kit N'EPS, socle 1.5.0)

PWA hors-ligne : parcours de sauvetage aquatique (bassin 25 m), tablette enseignant ↔ tablettes élèves par QR codes.
Quentin Delisle · N'EPS numérique. Reconstruite sur le socle du **Kit N'EPS 1.0.0** à partir de la V6.1.

## Espace enseignant (socle 1.5)

- **🛠 Préparer le cycle** : Classe & élèves · Groupes · Paramètres du cycle (+ tableau « Programmation du cycle ») · Cibles · Bibliothèque de parcours · Banque de piliers.
- **📅 Mes leçons** : une tuile par leçon (⏱️ = Test S1) → **🧰 Ma leçon**, outils dans l'ordre : ✏️ Programmer la leçon (titre, passages, évaluation, type Test S1 / Parcours, consignes, piliers, temps d'autonomie) → 🗺️ Parcours du jour (P1/P2…, attribution) → 🧭 Temps d'autonomie → ✅ Appel → 🎭 Rôles → 📲 QR → 🏊 Animation · 📖 Piliers du jour → ✍️ Saisie · ⏱ Outils → 📥 Récupérer → 🏁 Bilan.
- **📊 Suivi et bilans** : Barème AFL1 · Entraînement AFL2 · Résultats · Bilan par leçon · Classement · Fils rouges · Notes · Export & sauvegarde.

## PDF élèves par Pronote (V1.13, `sauvetage/pdf.js`)

- **V1.14.1 : le code enseignant n'est plus dans les PDF des élèves.** Changer le code si des PDF ont été envoyés avec une version précédente.
- **V1.14 : l'élève reçoit TOUTES ses données** : chaque passage de chaque leçon (temps de chaque longueur et de chaque obstacle, pénalités, apnée / remorquage, critères) et les parcours. Son appareil refait la même analyse que la tablette : « 🔎 Le détail de mes passages » dans Mon entraînement (bouton par passage → barème, vitesses, temps de passage, où il perd du temps, ateliers conseillés, temps de chaque obstacle) ; ses manques sont calculés sur ses vrais passages. Le PDF de résultats contient aussi le détail des passages de la dernière leçon.

- **📊 Suivi et bilans → 📄 PDF élèves (Pronote)** : un PDF par élève (ou tous en ZIP, un fichier par élève) : meilleur passage et barème estimé, **chronos pris en cours** (chrono, pénalités, temps retenu, temps ramené à 175 m, vitesse de nage), **courbe du temps ramené à 175 m** leçon après leçon avec les bandes des degrés (F / G), « où je perds du temps » et ateliers conseillés, puis les étapes de la situation de travail avec **un lien et un QR** qui ouvrent l'appli en mode élève, ses données chargées (`#eleve=…`). Il faut avoir saisi l'adresse en ligne de l'appli (Export & sauvegarde → Réglages).
- Si le lien ne s'ouvre pas, l'élève importe le PDF lui-même : **📷 Recevoir la leçon → 📂 Importer un fichier** (les données sont cachées dans le PDF). Sur son appareil, sa classe est séparée (`cid~sid`) : une tablette de groupe n'est pas écrasée ; le lien refuse de s'ouvrir sur une tablette enseignant.
- **🎯 Mon entraînement** affiche « ⏱️ Mes chronos » reçus ; à la fin de la situation : **📄 Mon PDF à rendre (Pronote)** : besoin, atelier, matériel, plan du parcours (ou série), consignes, objectif, essais, analyse et **cadre de correction AFL2** vide (annotable dans Pronote). Le .json et le QR restent possibles.
- Enseignant : **📂 Importer les PDF rendus** (plusieurs d'un coup, aussi dans AFL2 → Situations reçues) → appréciation AFL2 habituelle → **📄 PDF corrigé** (degré coché + commentaire) à renvoyer.
- `sauvetage/pdf.js` : générateur PDF sans dépendance (Helvetica WinAnsi, tableaux, graphique, image JPEG du parcours, liens, QR, données cachées `NEPSDATA`), ZIP sans compression.

## Temps d'autonomie (V1.3)

Dans « Programmer la leçon » ou « 🧭 Temps d'autonomie » : la leçon prévoit un temps où chaque élève travaille **sa** situation de travail (🎯 Mon entraînement). Le QR de la leçon emporte la dernière situation de chaque élève (faite à la maison ou en classe) vers les tablettes ; l'accueil élève affiche « 🧭 Temps d'autonomie » ; les essais chronométrés (rattachés à la leçon) reviennent avec « 📤 Envoyer mes saisies ». L'outil enseignant liste situation, essais, observation en classe et appréciation de la situation (degrés AFL2).

## Libellés d'obstacles et temps de passage (V1.7)

- Plan du parcours (éditeur, chrono, visualisation) et animation (vue de dessus et de côté) : chaque obstacle est écrit en toutes lettres (« Cerceau lesté : passer dedans », « Apnée 8 m », « Mannequin : remorquer 10 m », « Objet lesté : ramasser », « Tapis : passer dessus » ; version courte sur petit écran).
- Fin de passage (chrono) et analyse 🔍 : tableau des temps de passage avec la **vitesse de chaque 25 m** et de **chaque 50 m** (m/s, obstacles compris) + vitesse de nage seule ; **« Où le nageur perd du temps »** : pertes classées (longueur nagée plus lentement que la meilleure, obstacle, apnée / remorquage, pénalités, ralentissement en fin de parcours) avec l'endroit précis.

## Déroulé chronologique et fiches imprimables (V1.6)

- **✏️ Programmer la leçon → 📋 Déroulé** : les exercices dans l'ordre (1, 2, 3…), chacun en **classe entière** ou en **demi-groupes A / B** (une activité par demi-groupe) ; durée ± 5 min, ⬆ ⬇, « ⇉ En demi-groupes », « ⇇ Classe entière », « ⇄ Puis on inverse ». Composition des demi-groupes (par couleurs, alphabétique, mixte F/G, au hasard, ou élève par élève) : **organisation de l'enseignant uniquement**. Minuteur du déroulé dans l'outil 📋 Déroulé et minuteur.
- Sur les tablettes : « 📋 Les exercices de la leçon » (dans l'ordre, sans demi-groupes ni minuteur) : les élèves ouvrent seulement le contenu dont ils ont besoin (fiche technique, parcours + chrono, autonomie).
- **Fiche technique en toutes lettres** : « 25 m Battements de jambes avec une planche », consigne commune du bloc (respiration, coulée…) et **qualificatif facultatif pour chaque répétition** (liste de suggestions : entrée de la main dans l'eau, respirer tous les 3 mouvements, battements souples…). Aperçu dans l'éditeur.
- **🖨 Imprimer / PDF** (une situation ou tout le travail technique de la leçon, depuis la bibliothèque ou la fiche de l'élève) : fiche A4 prête pour les élèves en autonomie (cases à cocher, travail en toutes lettres, récupération, critère de réussite, sécurité), **réduite automatiquement pour tenir sur une seule page A4** ; « Tout imprimer » met toutes les situations de la leçon sur une seule page ; dans la fenêtre d'impression, choisir « Enregistrer au format PDF ».

## Déroulement par groupe (V1.5)

- **Ma leçon → 📋 Déroulement (groupes)** : des temps successifs (durée réglable) et, pour chaque temps, l'activité de chaque groupe de couleur : échauffement, travail technique (toutes les situations ou une seule), parcours chronométré (tous ou P1, P2…), temps d'autonomie, observation, retour au calme.
- Modèles : 🔁 rotation technique ↔ parcours (groupe A en technique pendant que B fait le parcours, puis on inverse), rotation à 3 (technique · parcours · autonomie), tous ensemble (technique puis parcours, ou l'inverse) ; + temps, + temps inversé, + échauffement, + retour au calme.
- Envoyé avec le QR de la leçon : sur la tablette de chaque groupe, l'accueil montre « son » déroulement et l'activité en cours ; minuteur du déroulement (signal à chaque changement de temps), aussi sur la tablette enseignant.
- **Chronométrie depuis le parcours** : dans la visualisation du parcours (élève ou enseignant), « ⏱️ Chronométrer un élève sur ce parcours » → choix du nageur (groupe ou classe) → chrono → le passage est enregistré dans sa fiche (perfs gardées, envoyées avec « 📤 Envoyer mes saisies »).

## Travail technique de la nage (V1.4, `sauvetage/technique.js`)

- **Préparer le cycle → 🏊 Situations techniques** : vos situations + une banque de 29 idées (pyramides, amplitude / fréquence, propulsion bras / jambes, équilibration, respiration, coulées et canards, nage d'approche, vitesse, endurance) à copier et adapter.
- Éditeur : blocs avec nage, partie (complète / jambes / bras), jambes, matériel (planche, pull-buoy, palmes, tuba frontal, plaquettes, frite…), mains (ouvertes / poings fermés / contraste), respiration (2, 3, 4 temps…), coulée ventrale (m), canards par longueur, ce que l'élève saisit (rien, temps, coups de bras, les deux). Séries calculées : n × distance, pyramide (récupération fixe ou proportionnelle aux 25 m nagés), échelle, durée ; repos après chaque répétition ou départ au cycle ; volume et durée estimés (allure de référence réglable).
- **Ma leçon → 🏊 Travail technique** : situations de la leçon (par groupe), saisie activée ou non, projection, saisies reçues (temps, coups de bras, indice de nage = temps + coups de bras ramené à 25 m).
- **Tablettes** : « 🏊 Travail technique » (fiches lisibles au bord du bassin) et outil **⏱️ Minuteur de séries** pour le groupe : départs décalés, récupérations ou départ au cycle décomptés avec bips, bouton « Arrivée » par nageur, coups de bras, indice ; les temps partent avec « 📤 Envoyer mes saisies ».
- **Mon entraînement** : les situations techniques sont aussi des ateliers ; l'élève adapte la série et fait ses essais avec le minuteur.

## Sauvegarde automatique (V1.3, `autosave.js`)

- Copie de sécurité à chaque modification dans un second espace de l'appareil (IndexedDB) : 20 dernières + une par jour sur 30 jours ; **Export & sauvegarde → 🛟 Restaurer une copie** (l'état actuel est copié avant).
- Stockage persistant demandé au navigateur (installer l'appli sur l'écran d'accueil le garantit sur iPad).
- Chrome / Edge sur ordinateur : **📁 Choisir le dossier** une fois → `Sauvetage CA2-sauvegarde-auto.neps` réécrit automatiquement + une copie par jour ; après un redémarrage du navigateur, bouton « ▶ Réactiver ».
- La bibliothèque de parcours est incluse dans les copies et dans le fichier `.neps`.
- `autosave.js` ne dépend pas de l'activité : candidat pour le socle.

## Déroulement d'une leçon

1. **Préparer (tablette enseignant)** — Classe & élèves (import Pronote, F/G) → Groupes (automatiques : hétérogènes, par besoin, aléatoire, mixité) → **Paramètres du cycle · leçons** : leçon du jour, nombre de passages, puis le *déroulement* :
   - **Test S1** (leçon 1 par défaut) : 25 / 50 / 100 m, départ ; après la leçon, « 🎯 Vitesses de ce test → cibles » (vitesse de nage de sauveteur = cible) ;
   - ou **Parcours** : parcours du jour (bibliothèque ou création), attribution P1 / P2… par élève ;
   - piliers observés, objectif / consignes.
2. **📲 QR de la leçon** → chaque tablette élève : « Recevoir la leçon » (élèves, groupes, appel, cibles, parcours, piliers, consignes).
3. **Pendant la leçon (tablette élève)** — 🏊 Parcours du jour (animation), 📖 Piliers du jour, ✍️ Saisie → élève → **⏱️ Chronométrer le passage** : parcours, nageur, observateur, pilier observé ; un top par étape (départ, obstacles, virages, arrivée), ❌ obstacle raté, observation des 3 critères (oui / non), enregistrer → « ↔ On inverse » ou passage suivant.
4. **📤 Envoyer mes saisies** (QR) → tablette enseignant : **📥 Récupérer les saisies**.
5. **Pénalités de l'épreuve au chrono** — sur l'obstacle en cours : ❌ manqué / ✋ saisi (mannequin : mauvaise prise, voies respiratoires immergées), 5 s chacune ; 🏳️ abandon ; à l'arrivée, validation obstacle par obstacle + NV (mannequin non ramené, voies resp. toujours immergées). Clavier : F = manqué, S = saisi.
6. **Barème AFL1 et analyse** — après chaque passage : parcours P1 / P2 / P3 (réglé dans l'éditeur ou estimé), temps retenu, degré du temps F / G, choix et conduite de l'itinéraire, note estimée, temps à gagner pour le degré suivant, et « Où le temps se perd » (vitesse, régularité, chaque obstacle, pénalités, critères du pilier) avec l'atelier conseillé.
7. **🎯 Mon entraînement (AFL2, élève, en classe ou à la maison sur son téléphone)** — l'élève reçoit la leçon (QR ou fichier de l'ENT), choisit son nom, voit son barème et ses manques, puis crée une situation de travail : 1. problème → 2. atelier → 3. matériel → 4. parcours simple (éditeur) + objectif ; essais chronométrés et analyse ; envoi par fichier (ENT, mail) ou QR en classe → tablette enseignant « 📥 Récupérer les saisies ».
8. **Bilans** — **📏 Barème AFL1** (meilleur passage sur parcours de l'épreuve, leçons d'évaluation si cochées, déplacement 0–4 et degré de l'itinéraire fixés par l'enseignant), **🎯 Entraînement AFL2** (observations en classe par leçon, appréciation des situations reçues, synthèse : valeur 2 / 4 / 6, degré et points proposés, décision finale, AFL3 = 8 − valeur),  bilan par leçon (📈 / ⚠️ / 💬, critères collectifs, 📺 projection sans noms), résultats, classement, fils rouges (nageur, observateur ; décision finale de l'enseignant), notes /20, export Excel. **Sauvegarde .json en fin de cycle** (aucune donnée ne quitte les tablettes).

## Fichiers

```
index.html, socle.js, outils.js, styles.css, lib/   socle N'EPS 1.5.0 (ne pas modifier)
autosave.js        sauvegarde automatique (générique, chargé après le socle)
activite.js        configuration : saisies, piliers par défaut, fils rouges, barème, outils
specifique.js/.css partie propre au sauvetage (programmation, bibliothèque, éditeur, animation, chrono, piliers)
sauvetage/         modules repris de la V6.1 : store.js (parcours), schema.js (plan), sim.js (animation), chrono.js
                   + ccf.js (V1.2) : barème de l'épreuve, degrés AFL1/AFL2/AFL3, diagnostic des passages
                   + pdf.js (V1.13) : PDF élèves (résultats, situation, corrigé) et ZIP
sw.js, manifest.webmanifest, icons/, .gitlab-ci.yml
```

- Saisies (1 essai = 1 passage) : temps du parcours, vitesse de nage seule (cible = vitesse S1), obstacles ratés, % de critères du pilier observé (calculé), une saisie « critères » par pilier (seules celles des piliers de la leçon s'affichent).
- Détail de chaque passage (parcours, temps par longueur et par obstacle, observateur, pilier) dans `results[n][élève].x[passage]`.
- Ateliers d'entraînement (AFL2) et liste de matériel : `SAUV_ATELIERS`, `SAUV_MATERIEL` dans activite.js.
- Excel : feuilles AFL1, AFL2 et Situations AFL2 en plus de l'export du socle.
- Note : vitesse (leçons à la cible) 6 · critères des piliers 6 · fil rouge nageur 4 · fil rouge observateur 4 ; les leçons Test S1 ne comptent pas.
- Données : `localStorage` clé `neps_app_sauvetage-ca2-q7v2` (+ `.chrono` pour le passage en cours) ; bibliothèque de parcours `sauv2.library` (les parcours de la V6 présents sur l'appareil sont recopiés au premier lancement).

## Mise en ligne

La Forge (`.gitlab-ci.yml`) ou GitHub Pages. **Toute mise à jour = `version` dans activite.js + `CACHE` dans sw.js augmentés.** Ne jamais changer l'`id` de l'appli.
