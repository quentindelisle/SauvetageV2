/* =========================================================
   TECH — situations de travail technique en nage (sans interface)
   Une situation = un ou plusieurs blocs ; un bloc = des variables
   (nage, partie du corps, matériel, mains, respiration, coulée, canards)
   + une série (répétitions : distance ou durée, récupération ou départ au cycle)
   + ce que l'on mesure (rien, temps, coups de bras, les deux).
   Calculs : pyramides, échelles, fractionnés, volume, durée estimée,
   indice de nage (temps + coups de bras), distance par coup de bras, fréquence.
   ========================================================= */
const TECH = (function(){
'use strict';

const FAM = {
  pyramide:   { n:'Pyramide',                ico:'🔺', c:'#7B4BD8' },
  amplitude:  { n:'Amplitude / fréquence',   ico:'📏', c:'#0062C4' },
  propulsion: { n:'Propulsion bras / jambes', ico:'💪', c:'#E8403B' },
  equilibre:  { n:'Équilibration',           ico:'⚖️', c:'#0E9AA7' },
  respiration:{ n:'Respiration',             ico:'🫁', c:'#3A9A1E' },
  coulee:     { n:'Coulées et canards',      ico:'🐬', c:'#1E5FD8' },
  approche:   { n:'Nage d’approche (sauvetage)', ico:'🛟', c:'#F59A1B' },
  vitesse:    { n:'Vitesse',                 ico:'⚡', c:'#C2185B' },
  endurance:  { n:'Endurance / allure',      ico:'⏱️', c:'#5B6478' },
};
const NAGES = { nd:'Non définie', crawl:'Crawl', brasse:'Brasse', dos:'Dos crawlé', papillon:'Papillon', apnee:'Apnée', approche:'Nage d’approche (tête hors de l’eau)', libre:'Nage au choix', rattrape:'Crawl rattrapé', cote:'Battements sur le côté' };
const PARTS = { complet:'Nage complète', jambes:'Jambes seules', bras:'Bras seuls' };
const MAT = { planche:'Planche', pullbuoy:'Pull Boy', palmes:'Palmes', plaquettes:'Plaquettes', frite:'Frite', anneaux:'Anneaux / objets lestés', cerceaux:'Cerceaux lestés' };
const MAINS = { ouverte:'Mains ouvertes', poing:'Poings fermés', contraste:'Poings fermés puis mains ouvertes', doigt:'Un doigt tendu', ecartes:'Doigts écartés', serres:'Doigts serrés' };
const OBST = { cerceau:'Cerceau', anneau:'Anneau lesté', tapis:'Tapis', mannequin:'Mannequin' };
const DISTS = [25, 50, 75, 100, 125, 150, 200, 400];
const RESP = { 0:'Respiration libre', 2:'Respirer tous les 2 coups de bras', 3:'Respirer tous les 3 coups de bras', 4:'Respirer tous les 4 coups de bras', 23:'Alterner 2 et 3 temps (une longueur chacun)', 234:'2 puis 3 puis 4 temps (une longueur chacun)' };
const JAMBES = { '':'—', crawl:'Battements crawl', brasse:'Jambes brasse', dauphin:'Ondulations', retro:'Rétropédalage' };
const MESURE = { aucune:'Rien à saisir', temps:'Temps de chaque longueur', coups:'Coups de bras par longueur', tc:'Temps + coups de bras par longueur' };

/* ---------- séries ---------- */
const clampI = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || 0)));
/* n × d, récupération r (s) ou départ toutes les cyc (s) */
function fract(n, d, r){ return Array.from({ length:clampI(n, 1, 40) }, () => ({ d:clampI(d, 5, 1500), r:clampI(r, 0, 600) })); }
/* pyramide : de « start » à « top » par « step », redescente facultative ;
   récupération fixe (r s) ou proportionnelle (rp s par 25 m nagés) */
function pyramide(start, step, top, desc = true, r = 15, rp = 0){
  start = clampI(start, 5, 1500); step = clampI(step, 5, 800); top = clampI(top, start, 1500);
  const up = []; for (let d = start; d <= top; d += step) up.push(d);
  const L = desc ? [...up, ...up.slice(0, -1).reverse()] : up;
  return L.map(d => ({ d, r: rp ? Math.round(rp * d / 25) : clampI(r, 0, 600) }));
}
/* échelle : distances qui augmentent (ou diminuent), même récupération */
function echelle(start, step, n, down = false, r = 20){ const L = Array.from({ length:clampI(n, 1, 20) }, (_, i) => start + i * step); return (down ? L.reverse() : L).map(d => ({ d:clampI(d, 5, 1500), r:clampI(r, 0, 600) })); }
/* durée (nage continue) */
const duree = (sec, r = 0) => [{ d:0, sec:clampI(sec, 10, 3600), r:clampI(r, 0, 600) }];

/* ---------- calculs ---------- */
const distOf = b => (b.reps || []).reduce((s, x) => s + (x.d || 0), 0);
/* durée estimée : allure en s / 25 m ; repos = r après chaque répétition, ou départ au cycle */
function dureeOf(b, allure = 30){
  const R = b.reps || []; if (!R.length) return 0;
  if (b.cyc) return R.reduce((s, x) => s + (x.sec || Math.max(b.cyc, (x.d || 0) / 25 * allure)), 0);
  return R.reduce((s, x, i) => s + (x.sec || (x.d || 0) / 25 * allure) + (i < R.length - 1 ? (x.r || 0) : 0), 0);
}
const totals = (s, allure = 30) => (s.blocs || []).reduce((o, b) => ({ d:o.d + distOf(b), t:o.t + dureeOf(b, allure) + (o.n ? 60 : 0), n:o.n + 1, reps:o.reps + (b.reps || []).length }), { d:0, t:0, n:0, reps:0 });
/* indice de nage (temps + coups de bras, ramené à 25 m) : plus il est petit, plus la nage est efficace */
const indice = (d, t, c) => d > 0 && t != null && c != null ? (t + c) / (d / 25) : null;
const distParCoup = (d, c) => d > 0 && c ? d / c : null;
const frequence = (t, c) => t > 0 && c ? c / t * 60 : null;      // coups de bras par minute
const allureTxt = sec => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m ? `${m}'${String(s).padStart(2, '0')}` : `${s}''`; };
function serieTxt(b){
  const R = b.reps || []; if (!R.length) return '—';
  if (R.length === 1 && R[0].sec) return `${allureTxt(R[0].sec)} de nage continue`;
  const same = R.every(x => x.d === R[0].d && x.r === R[0].r);
  const rec = b.cyc ? `départ toutes les ${allureTxt(b.cyc)}` : same ? (R[0].r ? `récup. ${R[0].r} s` : 'sans récup.') : 'récup. ' + R.slice(0, -1).map(x => x.r + ' s').join(' / ');
  return (same ? `${R.length} × ${R[0].d} m` : R.map(x => x.d).join(' – ') + ' m') + ' · ' + rec;
}
function varsTxt(b){
  const v = [b.nage !== 'nd' ? NAGES[b.nage] || '' : '', b.part && b.part !== 'complet' ? PARTS[b.part] : '', b.jambes ? JAMBES[b.jambes] : '', (b.mat || []).map(m => MAT[m] || m).join(', '), b.main ? MAINS[b.main] : '',
    b.resp ? RESP[b.resp] : '', b.coulee ? `coulée ventrale ${b.coulee} m à chaque départ / virage` : '', b.ob ? `${b.ob} obstacle${b.ob > 1 ? 's' : ''} / longueur${(b.obt || []).length ? ' (' + b.obt.map(k => OBST[k] || k).join(', ') + ')' : ''}` : b.canard ? `${b.canard} plongeon${b.canard > 1 ? 's' : ''} canard par longueur` : ''];
  return v.filter(Boolean);
}

/* ---------- le travail écrit en toutes lettres (fiche élève imprimable) ---------- */
const MAT_TXT = { planche:'avec une planche', pullbuoy:'avec un pull boy', palmes:'avec des palmes', tuba:'avec un tuba frontal', plaquettes:'avec des plaquettes', frite:'avec une frite', anneaux:'avec des anneaux lestés', cerceaux:'avec des cerceaux lestés' };
const NAGE_TXT = { nd:'nage', papillon:'papillon', apnee:'apnée', crawl:'crawl', brasse:'brasse', dos:'dos crawlé', approche:'nage d’approche (tête hors de l’eau)', libre:'nage au choix', rattrape:'crawl rattrapé', cote:'battements sur le côté' };
const JAMBES_TXT = { crawl:'Battements de jambes', brasse:'Jambes de brasse', dauphin:'Ondulations', retro:'Rétropédalage' };
const MAINS_TXT = { ouverte:'mains ouvertes', poing:'poings fermés', contraste:'poings fermés puis mains ouvertes', doigt:'un doigt tendu', ecartes:'doigts écartés', serres:'doigts serrés' };
const RESP_TXT = { 2:'respirer tous les 2 mouvements', 3:'respirer tous les 3 mouvements', 4:'respirer tous les 4 mouvements', 23:'respirer tous les 2 puis 3 mouvements', 234:'respirer tous les 2, 3 puis 4 mouvements' };
function actionTxt(b, lm){
  let a;
  if (b.part === 'jambes') a = (JAMBES_TXT[b.jambes] || 'Battements de jambes') + (b.nage === 'dos' ? ' sur le dos' : b.nage === 'cote' ? ' sur le côté' : '');
  else if (b.part === 'bras') a = 'Bras seuls ' + (b.nage === 'brasse' ? 'de brasse' : b.nage === 'dos' ? 'de dos' : 'de crawl');
  else { const t = NAGE_TXT[b.nage] || 'crawl'; a = t.charAt(0).toUpperCase() + t.slice(1); if (b.jambes && b.nage !== 'cote') a += ' (' + (JAMBES_TXT[b.jambes] || '').toLowerCase() + ')'; }
  const mat = (lm || b.mat || []).map(m => MAT_TXT[m]).filter(Boolean);
  return [a, mat.length ? mat.join(' et ') : '', b.main ? MAINS_TXT[b.main] : ''].filter(Boolean).join(' ');
}
/* consignes communes du bloc (respiration, coulée, canards) */
const blocQ = b => [b.resp ? RESP_TXT[b.resp] : '', b.coulee ? `coulée ventrale de ${b.coulee} m à chaque départ et virage` : '', b.ob ? `${b.ob} obstacle${b.ob > 1 ? 's' : ''} par longueur${(b.obt || []).length ? ' : ' + b.obt.map(k => (OBST[k] || k).toLowerCase()).join(', ') : ''}` : b.canard ? `${b.canard} plongeon${b.canard > 1 ? 's' : ''} canard par longueur` : ''].filter(Boolean);
/* une répétition en toutes lettres : « 25 m Battements de jambes avec une planche — Battements souples » */
function repTxt(b, x){
  const head = x.sec ? `${allureTxt(x.sec)} de` : `${x.d} m`;
  const a = actionTxt(b, x.m);
  return `${head} ${x.sec ? a.charAt(0).toLowerCase() + a.slice(1) : a}${x.q ? ' — ' + x.q : ''}`;
}
const recTxt = (b, x, last) => b.cyc ? `départ toutes les ${allureTxt(b.cyc)}` : last ? '' : x.r ? `récupération ${x.r} s` : 'enchaîner';
/* qualificatifs proposés pour une longueur */
const QUALIFS = ['Se concentrer sur l’entrée de la main dans l’eau', 'Respirer tous les 3 mouvements', 'Battements souples', 'Battements rapides et serrés', 'Allonger le mouvement', 'Coude haut', 'Pousser l’eau jusqu’à la cuisse', 'Regard vers le fond', 'Corps gainé, bassin haut', 'Coulée jusqu’aux 5 m', 'Compter ses coups de bras', 'Rythme régulier', 'Lent et ample', 'Accélérer sur la fin', 'Le plus vite possible', 'Souffler tout l’air dans l’eau', 'Glisser bras tendu devant', 'Pieds en crochet (brasse)'];

/* ---------- normalisation, échange compact ---------- */
const uid = () => 'K' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function newBloc(o = {}){ return Object.assign({ titre:'', nage:'crawl', part:'complet', jambes:'', mat:[], main:'', resp:0, coulee:0, canard:0, ob:0, obt:[], reps:fract(4, 25, 20), cyc:0, mesure:'temps', note:'' }, o); }
function normalize(s){
  s = JSON.parse(JSON.stringify(s || {}));
  s.id = s.id || uid(); s.name = String(s.name || 'Situation technique').slice(0, 80); s.fam = FAM[s.fam] ? s.fam : 'amplitude';
  s.but = s.but || ''; s.cons = s.cons || ''; s.crit = s.crit || ''; s.secu = s.secu || ''; s.pb = Array.isArray(s.pb) ? s.pb : [];
  s.blocs = (Array.isArray(s.blocs) && s.blocs.length ? s.blocs : [newBloc()]).map(b => { b = newBloc(b);
    const bm = (b.mat || []).filter(m => MAT[m]);   // ancien matériel du bloc → matériel de chaque longueur
    b.reps = (b.reps || []).filter(x => x && (x.d > 0 || x.sec > 0)).slice(0, 40).map(x => { const m = (Array.isArray(x.m) ? x.m : bm).filter(k => MAT[k]);
      return { d:clampI(x.d, 0, 1500), r:clampI(x.r, 0, 600), ...(x.sec ? { sec:clampI(x.sec, 10, 3600) } : {}), ...(x.q ? { q:String(x.q).slice(0, 120) } : {}), ...(m.length ? { m } : {}) }; });
    if (!b.reps.length) b.reps = fract(4, 25, 20); b.mat = []; b.ob = clampI(b.ob, 0, 6); b.obt = (b.obt || []).filter(k => OBST[k]); if (!NAGES[b.nage]) b.nage = 'nd'; return b; });
  return s;
}
const pack = s => JSON.parse(JSON.stringify(s));        // déjà compact (quelques centaines d'octets)

/* ---------- banque d'idées (modèles modifiables) ---------- */
const B = newBloc;
const TEMPLATES = [
  /* pyramides */
  { id:'T-pyr1', fam:'pyramide', name:'Pyramide 25 → 100 → 25 crawl', pb:['reg', 'irr', 'vit'],
    but:'Tenir une allure régulière quand la distance change.', cons:'Même vitesse sur chaque 25 m, quelle que soit la distance.\nRécupération proportionnelle : 15 s pour 25 m nagés.\nAnnonce ton temps de passage à chaque 25 m (partenaire).',
    crit:'Écart de moins de 2 s entre tes 25 m.', blocs:[B({ titre:'Pyramide', reps:pyramide(25, 25, 100, true, 0, 15), mesure:'temps' })] },
  { id:'T-pyr2', fam:'pyramide', name:'Pyramide 50 → 200 → 50 (endurance)', pb:['reg', 'nv'],
    but:'Construire l’endurance du sauveteur sans s’arrêter.', cons:'Allure « je peux parler ».\nRécupération 10 s par 25 m nagés.', crit:'Toute la pyramide sans s’arrêter au mur.',
    blocs:[B({ titre:'Pyramide', reps:pyramide(50, 50, 200, true, 0, 10), mesure:'temps' })] },
  { id:'T-pyr3', fam:'pyramide', name:'Pyramide respiratoire 2-3-4-3-2', pb:['reg', 'vit'],
    but:'Garder la même nage en changeant le rythme respiratoire.', cons:'Chaque 50 m avec un rythme respiratoire différent : 2, 3, 4, 3 puis 2 temps.\nExpiration complète dans l’eau, inspiration rapide sur le côté.',
    crit:'Pas de relevé de tête, pas de ralentissement sur les 4 temps.', secu:'Si tu manques d’air, respire : on ne force jamais l’apnée.',
    blocs:[B({ titre:'2 temps', resp:2, reps:fract(1, 50, 15) }), B({ titre:'3 temps', resp:3, reps:fract(1, 50, 15) }), B({ titre:'4 temps', resp:4, reps:fract(1, 50, 20) }), B({ titre:'3 temps', resp:3, reps:fract(1, 50, 15) }), B({ titre:'2 temps', resp:2, reps:fract(1, 50, 0) })] },
  { id:'T-ech', fam:'pyramide', name:'Échelle montante 25-50-75-100', pb:['reg'],
    but:'Allonger la distance sans perdre l’allure.', cons:'Même allure sur chaque 25 m.\nRécupération 20 s.', crit:'Le 100 m nagé à la même allure que le 25 m (± 2 s par 25 m).',
    blocs:[B({ reps:echelle(25, 25, 4, false, 20), mesure:'temps' })] },
  /* amplitude / fréquence */
  { id:'T-amp1', fam:'amplitude', name:'Compte tes coups de bras', pb:['vit', 'irr'],
    but:'Allonger le mouvement : avancer plus loin à chaque coup de bras.', cons:'Compte tes coups de bras sur chaque 25 m (chaque main qui entre dans l’eau = 1).\nÀ chaque répétition, essaie d’en faire 1 de moins sans ralentir.\nGlisse bras tendu devant avant de tirer.',
    crit:'2 coups de bras de moins entre le 1er et le dernier 25 m, au même temps.', blocs:[B({ reps:fract(6, 25, 20), mesure:'tc' })] },
  { id:'T-amp2', fam:'amplitude', name:'Indice de nage (temps + coups de bras)', pb:['vit', 'irr'],
    but:'Trouver le meilleur compromis entre amplitude et fréquence.', cons:'Indice = temps (s) + nombre de coups de bras sur 25 m.\nCherche le plus petit indice : ni trop lent, ni trop de coups de bras.',
    crit:'Ton indice baisse de 3 points sur la série.', blocs:[B({ reps:fract(8, 25, 25), mesure:'tc' })] },
  { id:'T-amp3', fam:'amplitude', name:'Lent – moyen – vite : la fréquence', pb:['vit'],
    but:'Sentir le lien entre fréquence des bras, coups de bras et vitesse.', cons:'3 × 50 m : le 1er lent, le 2e moyen, le 3e vite.\nCompte les coups de bras et note ton temps à chaque fois.',
    crit:'Plus vite sans exploser le nombre de coups de bras.', blocs:[B({ titre:'Lent', reps:fract(1, 50, 20), mesure:'tc' }), B({ titre:'Moyen', reps:fract(1, 50, 20), mesure:'tc' }), B({ titre:'Vite', reps:fract(1, 50, 0), mesure:'tc' })] },
  { id:'T-amp4', fam:'amplitude', name:'Crawl rattrapé', pb:['vit', 'irr'],
    but:'Allonger le corps et finir la poussée jusqu’à la cuisse.', cons:'Une main attend l’autre devant avant de tirer.\nPoussée jusqu’à la cuisse, coude haut au retour.',
    crit:'Mains qui se touchent devant à chaque cycle.', blocs:[B({ nage:'rattrape', reps:fract(4, 25, 20), mesure:'coups' })] },
  { id:'T-amp5', fam:'amplitude', name:'Distance fixe, coups de bras imposés', pb:['vit'],
    but:'Nager 25 m avec un nombre de coups de bras fixé.', cons:'Objectif : 25 m en 20 coups de bras maximum (à adapter).\nSi tu y arrives, enlève 1 coup de bras.', crit:'Objectif atteint 3 fois de suite.',
    blocs:[B({ reps:fract(6, 25, 20), mesure:'coups' })] },
  /* propulsion */
  { id:'T-edu1', fam:'propulsion', name:'Éducatifs crawl : jambes, bras, nage complète', pb:['vit', 'irr'],
    but:'Construire un crawl efficace, des jambes à la nage complète.', cons:'Lis le qualificatif de chaque longueur avant de partir : c\'est sur lui que tu te concentres.\nPartenaire au bord : il observe et te dit si c\'est réussi.',
    crit:'L’observateur valide le qualificatif de chaque longueur.', blocs:[
      B({ titre:'Jambes', part:'jambes', jambes:'crawl', mat:['planche'], mesure:'aucune', reps:[{ d:25, r:15, q:'Battements souples, à partir de la hanche' }, { d:25, r:15, q:'Battements rapides, pieds en extension' }] }),
      B({ titre:'Bras', part:'bras', mat:['pullbuoy'], resp:3, mesure:'coups', reps:[{ d:25, r:15, q:'Se concentrer sur l’entrée de la main dans l’eau' }, { d:25, r:15, q:'Pousser l’eau jusqu’à la cuisse' }] }),
      B({ titre:'Nage complète', resp:3, mesure:'tc', reps:[{ d:50, r:20, q:'Allonger le mouvement, compter ses coups de bras' }, { d:50, r:0, q:'Accélérer sur les 15 derniers mètres' }] })] },
  { id:'T-pro1', fam:'propulsion', name:'Jambes crawl avec planche', pb:['vit', 'rem'],
    but:'Des battements efficaces : ils propulsent et stabilisent.', cons:'Battements partant de la hanche, jambes presque tendues, pieds en extension.\nPeu d’écume : les pieds restent juste sous la surface.',
    crit:'25 m de battements en moins de … s.', blocs:[B({ part:'jambes', jambes:'crawl', mat:['planche'], reps:fract(6, 25, 20), mesure:'temps' })] },
  { id:'T-pro2', fam:'propulsion', name:'Jambes brasse avec planche', pb:['rem'],
    but:'Pieds en crochet, poussée vers l’arrière : le moteur du remorquage.', cons:'Talons vers les fesses, pieds en crochet, pousse avec la plante.\nTemps de glisse jambes serrées après chaque poussée.',
    crit:'Moins de 10 poussées pour 25 m.', blocs:[B({ nage:'brasse', part:'jambes', jambes:'brasse', mat:['planche'], reps:fract(4, 25, 20), mesure:'coups' })] },
  { id:'T-pro3', fam:'propulsion', name:'Bras seuls avec pull-buoy', pb:['vit'],
    but:'Une traction efficace : prendre appui sur l’eau et la pousser vers l’arrière.', cons:'Pull-buoy entre les cuisses, pas de battements.\nCoude haut sous l’eau, main qui pousse jusqu’à la cuisse.',
    crit:'Même nombre de coups de bras qu’en nage complète.', blocs:[B({ part:'bras', mat:['pullbuoy'], reps:fract(4, 50, 20), mesure:'tc' })] },
  { id:'T-pro4', fam:'propulsion', name:'Poings fermés puis mains ouvertes', pb:['vit'],
    but:'Sentir l’appui de la main et de l’avant-bras.', cons:'25 m poings fermés : l’avant-bras doit travailler.\n25 m mains ouvertes, doigts serrés : sens la différence.',
    crit:'Moins de coups de bras mains ouvertes.', blocs:[B({ main:'contraste', reps:fract(4, 50, 20), mesure:'coups' })] },
  { id:'T-pro5', fam:'propulsion', name:'Palmes : vitesse et sensations', pb:['vit', 'apn'],
    but:'Nager vite avec un corps bien placé, puis garder les sensations sans palmes.', cons:'4 × 25 m vite avec palmes, puis 2 × 25 m sans palmes en gardant le même placement.',
    crit:'Le 25 m sans palmes à moins de 3 s du 25 m avec.', blocs:[B({ titre:'Avec palmes', mat:['palmes'], reps:fract(4, 25, 30), mesure:'temps' }), B({ titre:'Sans palmes', reps:fract(2, 25, 30), mesure:'temps' })] },
  /* équilibration */
  { id:'T-equ1', fam:'equilibre', name:'Flèche et battements ventral / dorsal', pb:['vit', 'irr'],
    but:'Corps horizontal, tête dans l’axe, gainé.', cons:'Flèche : bras tendus, tête serrée entre les bras, regard vers le fond.\n12,5 m sur le ventre, 12,5 m sur le dos sans arrêter les battements.',
    crit:'Hanches et talons près de la surface tout le long.', blocs:[B({ nage:'cote', part:'jambes', jambes:'crawl', reps:fract(6, 25, 20), mesure:'aucune' })] },
  { id:'T-equ2', fam:'equilibre', name:'6 battements – 1 rotation', pb:['vit'],
    but:'Équilibre sur le côté et rotation des épaules.', cons:'Sur le côté, bras du dessous tendu devant : 6 battements.\nUn coup de bras pour passer sur l’autre côté, 6 battements…',
    crit:'Le visage ne sort qu’en rotation, sans relever la tête.', blocs:[B({ nage:'cote', mat:['palmes'], reps:fract(4, 25, 20), mesure:'aucune' })] },
  { id:'T-equ3', fam:'equilibre', name:'Tête dans l’axe (tuba frontal)', pb:['vit'],
    but:'Nager sans relever la tête : le corps reste aligné.', cons:'Regard vers le fond, juste devant.\nAvec tuba frontal (ou respiration sur le côté tous les 3 temps sans relever la tête).',
    crit:'L’observateur ne voit que le dessus du bonnet.', blocs:[B({ mat:['tuba'], resp:3, reps:fract(4, 50, 20), mesure:'coups' })] },
  /* respiration */
  { id:'T-res1', fam:'respiration', name:'Respirer tous les 2, 3 puis 4 temps', pb:['reg', 'vit'],
    but:'Adapter son rythme respiratoire sans perdre sa nage.', cons:'Une longueur respiration tous les 2 temps, une tous les 3, une tous les 4.\nSouffle tout l’air dans l’eau, par le nez et la bouche.',
    crit:'Même temps sur les 3 longueurs.', secu:'On ne force jamais l’apnée : si tu as besoin, respire.', blocs:[B({ resp:234, reps:fract(3, 25, 20), mesure:'tc' })] },
  { id:'T-res2', fam:'respiration', name:'Expiration aquatique : bulles et rythme', pb:['reg'],
    but:'Une expiration complète dans l’eau pour inspirer vite.', cons:'Au mur : 10 expirations dans l’eau (bulles), inspiration sur le côté.\nPuis 4 × 25 m respiration tous les 3 temps.',
    crit:'Pas de relevé de tête, pas de pause pour respirer.', blocs:[B({ resp:3, reps:fract(4, 25, 20), mesure:'aucune' })] },
  /* coulées, canards */
  { id:'T-cou1', fam:'coulee', name:'Coulée ventrale : 5 m puis 7 m', pb:['vir', 'ent'],
    but:'Glisser loin après chaque mur.', cons:'Poussée forte, flèche serrée, battements ou ondulations sous l’eau.\nCoulée jusqu’au repère (5 m, puis 7 m), reprise de nage sans s’arrêter.',
    crit:'Repère dépassé à chaque départ et virage.', blocs:[B({ coulee:5, reps:fract(4, 25, 20), mesure:'aucune' }), B({ coulee:7, reps:fract(4, 25, 20), mesure:'aucune' })] },
  { id:'T-cou2', fam:'coulee', name:'Plongeons canard en nageant', pb:['cer', 'obj', 'man', 'sai'],
    but:'Enchaîner nage et plongeon canard sans s’arrêter.', cons:'2 plongeons canard par longueur : tête la première, jambes à la verticale.\n3 m sous l’eau puis reprise de nage immédiate.',
    crit:'Jambes qui sortent de l’eau à chaque canard, pas d’arrêt.', secu:'Pas d’hyperventilation avant de plonger. Un partenaire surveille.', blocs:[B({ canard:2, reps:fract(4, 25, 25), mesure:'temps' })] },
  { id:'T-cou3', fam:'coulee', name:'Ramassage d’anneaux', pb:['obj'],
    but:'Descendre droit et saisir du premier coup.', cons:'Anneaux posés au fond tous les 5 m.\nCanard, saisie, remontée orientée vers l’anneau suivant.',
    crit:'Tous les anneaux ramassés du premier coup.', secu:'Un partenaire surveille au bord, pas d’hyperventilation.', blocs:[B({ canard:3, mat:['anneaux'], reps:fract(4, 25, 30), mesure:'temps' })] },
  /* nage d'approche */
  { id:'T-app1', fam:'approche', name:'Crawl tête hors de l’eau (regard cible)', pb:['vit'],
    but:'Nager vite en gardant la victime en vue.', cons:'Regard fixé sur une cible (plot, partenaire) au bout du bassin.\nBattements plus forts pour garder les hanches hautes.',
    crit:'La tête ne plonge jamais, la cible reste en vue.', blocs:[B({ nage:'approche', reps:fract(4, 25, 25), mesure:'temps' })] },
  { id:'T-app2', fam:'approche', name:'Rétropédalage : se maintenir', pb:['rem', 'vr', 'pri'],
    but:'Se maintenir haut dans l’eau, bras libres, comme pour tenir la victime.', cons:'30 s de rétropédalage mains sur la tête, 30 s de récupération.\nPuis 15 m de rétropédalage en se déplaçant sur le dos.',
    crit:'Le menton reste hors de l’eau 30 s.', blocs:[B({ nage:'approche', part:'jambes', jambes:'retro', reps:[{ d:0, sec:30, r:30 }, { d:0, sec:30, r:30 }, { d:0, sec:30, r:0 }], mesure:'aucune' })] },
  { id:'T-app3', fam:'approche', name:'Remorquage simulé avec une frite', pb:['rem', 'pri', 'vr'],
    but:'Jambes de remorquage efficaces, prise stable.', cons:'Sur le dos, une main tient la frite (la « tête » de la victime) hors de l’eau.\nJambes brasse ou ciseaux, rythme régulier.',
    crit:'La frite reste hors de l’eau tout le long.', blocs:[B({ nage:'dos', part:'jambes', jambes:'brasse', mat:['frite'], reps:fract(4, 25, 25), mesure:'temps' })] },
  /* vitesse / endurance */
  { id:'T-vit1', fam:'vitesse', name:'Fractionné 8 × 25 départ au cycle', pb:['vit'],
    but:'Répéter une vitesse élevée.', cons:'Départ toutes les 45 s : plus tu nages vite, plus tu récupères.\nMême temps sur chaque 25 m.', crit:'8 répétitions dans le même temps (± 1 s).',
    blocs:[B({ reps:fract(8, 25, 0), cyc:45, mesure:'temps' })] },
  { id:'T-vit2', fam:'vitesse', name:'Départs et 15 m vite', pb:['ent', 'vit'],
    but:'Réagir et accélérer sur les premiers mètres.', cons:'Départ au signal, coulée, 15 m le plus vite possible, retour tranquille.',
    crit:'15 m en moins de … s.', blocs:[B({ coulee:5, reps:fract(6, 15, 40), mesure:'temps' })] },
  { id:'T-end1', fam:'endurance', name:'Nage continue 8 minutes', pb:['reg', 'nv'],
    but:'Nager longtemps à une allure régulière.', cons:'8 minutes sans t’arrêter, compte tes longueurs.\nChange de nage si besoin, mais ne t’arrête pas.', crit:'Même nombre de longueurs la fois suivante, ou une de plus.',
    blocs:[B({ nage:'libre', reps:duree(480), mesure:'aucune' })] },
  { id:'T-end2', fam:'endurance', name:'4 × 100 allure 150 m de l’épreuve', pb:['reg', 'irr'],
    but:'Apprendre l’allure de l’épreuve (150 m).', cons:'Allure visée : ton temps de 150 m ÷ 6 par 25 m.\nRécupération 30 s.', crit:'Chaque 100 m à ± 3 s du temps visé.',
    blocs:[B({ reps:fract(4, 100, 30), mesure:'temps' })] },
];
const template = id => TEMPLATES.find(t => t.id === id) || null;

return { actionTxt, blocQ, repTxt, recTxt, QUALIFS, FAM, NAGES, PARTS, MAT, MAINS, OBST, DISTS, RESP, JAMBES, MESURE, fract, pyramide, echelle, duree, distOf, dureeOf, totals, indice, distParCoup, frequence, allureTxt, serieTxt, varsTxt,
  newBloc, normalize, pack, uid, TEMPLATES, template };
})();
