/* =====================================================================
   ACTIVITÉ — Sauvetage CA2 (V2 sur le socle N'EPS 1.0.0)
   Le seul fichier de configuration propre à l'appli. Les parties hors socle
   (parcours, animation, chrono par étapes, Test S1, piliers) sont dans
   specifique.js et sauvetage/ (modules repris de la V6.1).
   ===================================================================== */

/* ---------- Banque de piliers par défaut (modifiable dans l'appli : Espace enseignant → Piliers) ----------
   Un pilier = un nom (n), des contenus (c : ce que l'élève doit faire, une ligne par contenu)
   et 3 critères (t) avec leur observable (o : ce que l'observateur voit, oui / non). */
window.SAUV_PILIERS = [
  { id:'alignement', n:'Alignement du nageur', c:"Je m'allonge à la surface : tête, bassin et pieds sur une même ligne.\nJe gaine le ventre et les fesses pour que mes jambes ne coulent pas.\nMes jambes battent fin et dans l'axe, sans grands mouvements de côté.",
    cr:[ {t:'Corps horizontal', o:"Hanches et talons près de la surface : les jambes ne coulent pas"},
         {t:'Axe tête-bassin-pieds', o:"Le corps reste droit, il ne serpente pas de droite à gauche"},
         {t:'Gainage', o:"Jambes serrées, battements fins : les pieds ne sortent pas en grand de l'eau"} ] },
  { id:'regard', n:'Regard et placement de la tête', c:"Je regarde le fond, juste devant moi, la nuque relâchée.\nMa tête reste dans l'axe : je ne la relève pas pour regarder devant.\nPour respirer, je tourne la tête sur le côté, une oreille dans l'eau.",
    cr:[ {t:'Regard vers le fond', o:"Regarde le fond, devant lui (on voit le dessus du bonnet)"},
         {t:'Tête dans l’axe', o:"Ne relève pas la tête pour regarder devant pendant la nage"},
         {t:'Respiration latérale', o:"Inspire en tournant la tête sur le côté, une oreille dans l'eau"} ] },
  { id:'coulee', n:'Coulée', c:"Après le départ et chaque virage, je fais la flèche : bras tendus, mains l'une sur l'autre, tête serrée entre les bras.\nJe glisse sous l'eau, sans remonter tout de suite, au-delà de la marque des 5 m.\nJe reprends la nage en commençant par les jambes, sans m'arrêter.",
    cr:[ {t:'Flèche', o:"Bras tendus, mains superposées, tête serrée entre les bras"},
         {t:'Glisse sous l’eau', o:"Reste sous la surface et dépasse la marque des 5 m"},
         {t:'Reprise de nage', o:"Bat des jambes avant de ralentir, remonte en douceur sans s'arrêter"} ] },
  { id:'entree', n:"Entrer dans l'eau", c:"Je pars dès le signal.\nJ'entre dans l'eau corps gainé (tête ou pieds en premier selon le départ).\nJ'enchaîne directement avec une coulée, sans m'arrêter.",
    cr:[ {t:'Réaction au signal', o:"Part dès le signal, sans hésiter"},
         {t:'Corps gainé', o:"Corps droit et serré à l'entrée dans l'eau"},
         {t:'Enchaînement', o:"Enchaîne coulée puis nage sans s'arrêter"} ] },
  { id:'virage', n:'Virage efficace', c:"J'arrive au mur sans ralentir.\nJe pose les pieds au mur, jambes fléchies, et je pousse fort.\nJe repars en coulée, sous l'eau.",
    cr:[ {t:'Continuité', o:"Ne s'arrête pas au mur (aucune pause)"},
         {t:'Appui au mur', o:"Pieds posés au mur, jambes fléchies, poussée franche"},
         {t:'Départ en coulée', o:"Repart sous l'eau, bras tendus devant"} ] },
  { id:'immersion', n:"S'immerger et franchir les obstacles", c:"Je plonge en canard : tête la première, jambes à la verticale.\nJe passe dans le cerceau sans le toucher.\nJe remonte en regardant où je vais.",
    cr:[ {t:'Plongeon canard', o:"Tête la première, jambes à la verticale hors de l'eau"},
         {t:'Franchissement', o:"Passe l'obstacle sans le toucher ni s'arrêter"},
         {t:'Remontée orientée', o:"Remonte en regardant devant, dans la bonne direction"} ] },
  { id:'remorquage', n:'Ramasser et remorquer', c:"Je descends saisir l'objet ou le mannequin du premier coup.\nJe garde la tête du mannequin hors de l'eau.\nJe remorque sur le dos avec des battements réguliers.",
    cr:[ {t:'Saisie', o:"Saisit l'objet ou le mannequin du premier coup"},
         {t:'Tête hors de l’eau', o:"Visage du mannequin toujours hors de l'eau"},
         {t:'Propulsion', o:"Battements de jambes réguliers, sans s'arrêter"} ] },
  /* deux emplacements libres : à renommer et compléter dans l'appli (Piliers) */
  { id:'libre1', n:'Pilier libre 1', libre:true, c:'', cr:[ {t:'Critère 1', o:''}, {t:'Critère 2', o:''}, {t:'Critère 3', o:''} ] },
  { id:'libre2', n:'Pilier libre 2', libre:true, c:'', cr:[ {t:'Critère 1', o:''}, {t:'Critère 2', o:''}, {t:'Critère 3', o:''} ] },
];

/* ---------- Ateliers d'entraînement (AFL2) : l'élève en choisit un selon le problème identifié ----------
   n : nom · ico · but : ce qu'on travaille · mat : matériel conseillé · cons : consignes · obj : exemple d'objectif
   par : parcours simple proposé au départ (l'élève le modifie dans l'éditeur) */
window.SAUV_ATELIERS = [
  { id:'glisse', ico:'🐟', n:'Glisse et alignement', but:"Nager allongé, la tête dans l'axe, pour aller plus vite sans se fatiguer.",
    mat:['Planche', 'Pull-buoy', 'Palmes'], cons:"Battements avec planche, bras tendus, regard vers le fond.\nNage complète en comptant ses coups de bras par longueur.\nChercher à faire moins de coups de bras à la même vitesse.",
    obj:'Faire 2 coups de bras de moins par longueur sans être plus lent', par:{ n:4, entree:'water', o:[[], [], [], []] } },
  { id:'vitesse', ico:'⚡', n:'Vitesse de nage', but:'Augmenter sa vitesse de nage de sauveteur.',
    mat:['Chronomètre (partenaire)'], cons:"25 m vite, récupération 30 s, à répéter.\nGarder la même vitesse sur toutes les répétitions.",
    obj:'Nager chaque 25 m en moins de … s', par:{ n:2, entree:'dive', o:[[], []] } },
  { id:'allure', ico:'⏱️', n:'Répartir son effort', but:"Garder une allure régulière jusqu'au bout du parcours.",
    mat:['Chronomètre (partenaire)'], cons:"Nager 150 m en annonçant un temps par longueur.\nLe partenaire annonce les temps de passage.\nÉcart maximum de 2 s entre la longueur la plus rapide et la plus lente.",
    obj:'Moins de 2 s d’écart entre mes longueurs', par:{ n:6, entree:'dive', o:[[], [], [], [], [], []] } },
  { id:'entree', ico:'🤿', n:"Entrée dans l'eau et départ", but:"Partir vite et enchaîner la coulée.",
    mat:['Plots ou repère à 5 m'], cons:"Départ au signal du partenaire.\nEntrée corps gainé, coulée jusqu'au repère des 5 m, reprise de nage sans arrêt.",
    obj:'Dépasser le repère des 5 m en coulée à chaque départ', par:{ n:1, entree:'dive', o:[[]] } },
  { id:'virage', ico:'🔄', n:'Virages et coulées', but:'Ne pas perdre de temps au mur.',
    mat:['Plots ou repère à 5 m'], cons:"Arriver au mur sans ralentir, pieds au mur, poussée forte.\nCoulée bras tendus jusqu'au repère.",
    obj:'Aucun arrêt au mur, coulée au-delà de 5 m', par:{ n:4, entree:'water', o:[[], [], [], []] } },
  { id:'immersion', ico:'⭕', n:'Plongeon canard et passages sous obstacles', but:"Passer sous les obstacles sans les toucher et sans s'arrêter.",
    mat:['Cerceaux lestés'], cons:"Plongeon canard tête la première, jambes verticales.\nPasser dans le cerceau sans le toucher.\nRemonter en regardant devant et reprendre la nage tout de suite.",
    obj:'Passer tous les cerceaux sans les toucher ni les saisir', par:{ n:2, entree:'water', o:[[{ type:'cerceau', dist:8 }, { type:'cerceau', dist:17 }], [{ type:'cerceau', dist:12 }]] } },
  { id:'apnee', ico:'🫧', n:'Apnée', but:"Tenir l'apnée sur la distance prévue en restant efficace.",
    mat:['Cerceaux lestés ou lignes', 'Plots ou repères'], cons:"Grande inspiration, coulée puis nage sous l'eau.\nAllonger la distance de 2 m quand c'est réussi 2 fois.\nToujours un partenaire qui surveille au bord.",
    obj:'Réussir 10 m d’apnée 3 fois de suite', par:{ n:2, entree:'water', o:[[{ type:'apnee', dist:0, depl:8 }], [{ type:'apnee', dist:5, depl:10 }]] } },
  { id:'ramassage', ico:'🧱', n:"Ramasser un objet au fond", but:"Descendre et saisir l'objet du premier coup.",
    mat:['Objet lesté (brique, anneau)'], cons:"Plongeon canard au-dessus de l'objet.\nSaisir du premier coup, remonter en poussant le fond.\nRepartir sans s'arrêter.",
    obj:'Saisir l’objet du premier coup à chaque essai', par:{ n:2, entree:'water', o:[[{ type:'objet', dist:12 }], [{ type:'objet', dist:15 }]] } },
  { id:'remorquage', ico:'🛟', n:'Saisir et remorquer le mannequin', but:'Remorquer vite avec une bonne prise, voies respiratoires hors de l’eau.',
    mat:['Petit mannequin', 'Grand mannequin'], cons:"Saisir le mannequin sous le menton (jamais par le cou), près de son corps.\nVisage du mannequin toujours hors de l'eau.\nRemorquer sur le dos, battements ou rétropédalage réguliers.",
    obj:'Remorquer 20 m sans pénalité de prise ni d’immersion', par:{ n:2, entree:'water', o:[[{ type:'mannequin', dist:15, remorque:10 }], [{ type:'mannequin', dist:5, remorque:20 }]] } },
  { id:'enchainement', ico:'🔗', n:'Enchaîner obstacles et nage', but:'Enchaîner les obstacles sans temps mort.',
    mat:['Cerceaux lestés', 'Tapis', 'Petit mannequin'], cons:"Mémoriser le parcours (15 s) avant de partir.\nAnticiper l'obstacle suivant dès la remontée.",
    obj:'Faire le parcours sans arrêt ni pénalité', par:{ n:4, entree:'dive', o:[[{ type:'cerceau', dist:12 }], [{ type:'tapis', dist:12 }], [{ type:'apnee', dist:0, depl:8 }], [{ type:'mannequin', dist:15, remorque:10 }]] } },
  { id:'libre', ico:'✏️', n:'Mon atelier', but:'Un atelier que je construis moi-même.', mat:[], cons:'', obj:'', par:{ n:2, entree:'water', o:[[], []] } },
];
/* matériel proposé à l'étape 3 (l'élève peut en ajouter) */
window.SAUV_MATERIEL = ['Cerceaux lestés', 'Objet lesté (brique, anneau)', 'Tapis', 'Petit mannequin', 'Grand mannequin', 'Planche', 'Pull-buoy', 'Palmes', 'Frite', 'Lignes d’eau', 'Plots ou repères', 'Chronomètre (partenaire)'];

window.APP_CONFIG = {
  /* ---------- Identité ---------- */
  id: 'sauvetage-ca2-q7v2',          // NE JAMAIS CHANGER après diffusion : sépare les données et filtre les QR
  name: 'Sauvetage CA2',
  short: 'Sauvetage CA2',
  sub: 'CA2 · Parcours de sauvetage aquatique (bassin 25 m)',
  author: 'Quentin Delisle',
  url: '',                           // adresse en ligne : sinon saisie une fois dans l'espace enseignant (QR d'accès)
  color: '#0062C4',
  accent: '#F59A1B',
  version: '1.10.3',                  // à augmenter à chaque mise en ligne (sw.js : CACHE)

  /* ---------- Organisation ---------- */
  mode: 'cycle',
  lessons: 6,                        // leçon 1 = Test S1 (réglable dans Paramètres du cycle)
  attempts: 2,                       // passages chronométrés par élève et par leçon
  maxGroups: 8,                      // groupes de couleur = tablettes
  sexe: true,

  /* ---------- Saisies (1 essai = 1 passage) ----------
     Les passages sont remplis par le chrono de parcours (specifique.js) ; les cases restent corrigeables à la main. */
  fields: [
    { id:'tps', label:'Temps du parcours', type:'number', per:'try', unit:'s', step:0.1, dec:1, min:0, max:0, agg:'best', better:'low',
      help:'Temps retenu du passage (chrono + pénalités de 5 s), rempli par le chrono de parcours.' },
    { id:'vit', label:'Vitesse de nage seule', type:'number', per:'try', unit:'m/s', step:0.01, dec:2, min:0, max:0, agg:'mean', better:'high', target:true,
      help:'Partie nagée, sans les obstacles, virages compris. Cible = meilleure vitesse de nage de la 1re leçon.' },
    { id:'rat', label:'Obstacles manqués ou saisis', type:'counter', per:'try', min:0, max:10, step:1, agg:'sum', better:'low', dec:0,
      help:'Obstacles manqués ou saisis pendant le passage (pénalités de 5 s).' },
    { id:'pil', label:'Critères du pilier observé', type:'number', per:'try', unit:'%', min:0, max:100, step:1, dec:0, agg:'mean', better:'high', show:false,
      help:'Calculé automatiquement : % des 3 critères validés par l\'observateur.' },
    /* une saisie « critères » par pilier : seules celles des piliers programmés dans la leçon s'affichent */
    ...window.SAUV_PILIERS.map(p => ({ id:'P_' + p.id, label:'Pilier · ' + p.n, type:'criteres', per:'try', criteres:p.cr.map(x => x.t) })),
  ],

  /* ---------- Rôles : nageur / observateur choisis à chaque passage dans le chrono (pas de rotation du socle) ---------- */
  roles: [],

  /* ---------- Fils rouges (règles de la V6.1, calculées dans specifique.js) ---------- */
  filsRouges: [
    { id:'FN', nom:'Fil rouge · Nageur', ico:'🧶', couleur:'#D0161B',
      regle:{ type:'fonction', calcul:(n, sid) => window.SAUV.frNageur(n, sid) },
      explication:'Ne rater aucun obstacle et garder une vitesse de nage stable, proche de sa vitesse de sauveteur (Test S1). Écart moyen ≤ 5 % → très bonne ; ≤ 10 % → satisfaisante ; ≤ 20 % → fragile ; au-delà → insuffisante. Un obstacle raté par passage en moyenne retire un niveau, plus d\'un en retire deux.' },
    { id:'FO', nom:'Fil rouge · Observateur', ico:'🧵', couleur:'#1E5FD8',
      regle:{ type:'fonction', calcul:(n, sid) => window.SAUV.frObservateur(n, sid) },
      explication:'Rester concentré pour aider son partenaire : observer et renseigner les 3 critères du pilier sur les passages observés. 95 % des critères renseignés → très bonne ; 80 % → satisfaisante ; 50 % → fragile ; aucun passage observé ou moins de 50 % → insuffisante.' },
  ],

  /* ---------- Note sur 20 (les leçons Test S1 ne comptent pas) ---------- */
  grade: { on:true, total:20, items:[
    { field:'vit', from:'cible', pts:6, table:[[0,0],[100,6]], label:'Vitesse : leçons à la cible' },
    { field:'pil', from:'mean', pts:6, table:[[0,0],[100,6]], label:'Critères des piliers réussis' },
    { field:'fr:FN', pts:4, table:[[1,0],[4,4]], label:'Fil rouge nageur' },
    { field:'fr:FO', pts:4, table:[[1,0],[4,4]], label:'Fil rouge observateur' } ] },

  /* ---------- Outils de séance ---------- */
  tools: {
    serie:{ on:true, el:true },        // minuteur de séries (travail technique) : départs décalés, récupérations, temps et coups de bras
    timer:{ on:true, el:true },
    tirage:{ on:true, el:false },
  },
};
