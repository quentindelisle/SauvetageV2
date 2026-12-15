/* =========================================================
   CCF — barème de l'épreuve (référentiel CA2 Sauvetage, LMC Nantes)
   et diagnostic d'un passage (où l'élève perd du temps, ses manques).
   Module sans interface : utilisé par specifique.js.
   ========================================================= */
const CCF = (function(){
'use strict';

/* ---------- Libellés officiels (à ne jamais reformuler) ---------- */
const AFL = {
  1: "S’engager à l’aide d’une motricité spécifique pour réaliser en sécurité et à son meilleur niveau, un itinéraire dans un contexte incertain.",
  2: "S’entraîner individuellement et collectivement, pour se déplacer de manière efficiente et en toute sécurité.",
  3: "Coopérer pour réaliser un projet de déplacement, en toute sécurité.",
};

/* ---------- Parcours de l'épreuve ---------- */
const NIV = {
  1: { n:'Parcours 1', short:'P1', coef:1,   obs:4, rem:10, mq:'petit', txt:'175 m · 150 m avec 4 obstacles + remorquage du petit mannequin sur 10 m' },
  2: { n:'Parcours 2', short:'P2', coef:1.5, obs:6, rem:20, mq:'petit', txt:'175 m · 150 m avec 6 obstacles + remorquage du petit mannequin sur 20 m' },
  3: { n:'Parcours 3', short:'P3', coef:2,   obs:6, rem:25, mq:'grand', txt:'175 m · 150 m avec 6 obstacles + remorquage du grand mannequin sur 25 m' },
};
const PEN = 5;              // secondes par pénalité (cumulatives)
/* Distance de l'épreuve finale : 150 m de parcours + la longueur du remorquage = 175 m (7 longueurs).
   Les temps des leçons sont ramenés à cette distance avant d'être comparés aux degrés du temps. */
const EP_DIST = 175, EP_LEN = EP_DIST / 25;
const DEG_PTS = [0.5, 1, 1.5, 2];   // points du degré 1 → 4, avant coefficient

/* Temps Parcours estimé (bornes basses des degrés 1, 2, 3, en secondes) */
const T_THR = { F:[350, 310, 280], G:[320, 280, 255] };
const T_TXT = { F:["T > 5'50", "5'10 – 5'49", "4'40 – 5'09", "T < 4'39"], G:["T > 5'20", "4'40 – 5'19", "4'15 – 4'39", "T < 4'14"] };
function timeDeg(sec, sx){
  const t = T_THR[sx]; if (!t || sec == null) return null;
  const s = Math.floor(sec);
  return s >= t[0] ? 1 : s >= t[1] ? 2 : s >= t[2] ? 3 : 4;
}
/* temps à battre pour passer au degré suivant (null si degré 4) */
function nextTime(deg, sx){ const t = T_THR[sx]; if (!t || !deg || deg >= 4) return null; return t[deg - 1] - 1; }

/* Repères des autres éléments */
const LEC = [
  { n:'Absence de lecture des caractéristiques', d:"Parcours non abouti · abandon de l'épreuve · manque de connaissance de ses ressources" },
  { n:'Choix d’une difficulté peu appropriée à ses ressources', d:'Parcours conduit difficilement à son terme · régulations nécessaires pour terminer dans les temps' },
  { n:'Choix et conduite d’une difficulté appropriée à ses ressources', d:'Parcours réalisé en totalité dans le temps imparti, sans modifier la difficulté initialement choisie' },
  { n:'Choix et conduite d’une difficulté d’un niveau optimal au regard de ses ressources', d:'Parcours de difficulté choisie réalisé en totalité dans le temps imparti grâce à une bonne répartition de l’effort' },
];
const DEP = [
  { n:'Le milieu est subi', r:[0, 1] },
  { n:'Déplacement discontinu', r:[1.25, 2] },
  { n:'Déplacement continu', r:[2.25, 3] },
  { n:'Déplacement fluide', r:[3.25, 4] },
];
const depDeg = v => v == null ? null : v <= 1 ? 1 : v <= 2 ? 2 : v <= 3 ? 3 : 4;

/* ---------- AFL2 / AFL3 : degrés et points selon la valeur choisie par l'élève ---------- */
const AFL2_DEG = ['Entraînement inadapté', 'Entraînement partiellement adapté', 'Entraînement adapté', 'Entraînement optimisé'];
const AFL3_DEG = ['Coach inexistant ou très effacé', 'Coach présent mais partiellement pertinent', 'Coach présent mais partiel', 'Coach efficace'];
const AFL2_TXT = [
  "L’entrainement ne correspond pas aux capacités de l’élève ou n’est pas réalisé avec l’engagement nécessaire · Absence d'analyse du travail réalisé, le suivi est inexistant ou peu cohérent.",
  "L’entrainement effectué correspond en partie seulement aux capacités de l’élève ou est réalisé avec un engagement irrégulier · L’analyse est présente mais manque de cohérence.",
  "L’entrainement est en adéquation avec les capacités de l’élève, il concerne essentiellement l’amélioration d’un point fort ou les progrès sur un point faible identifié.",
  "L’entrainement est tout à fait adapté aux capacités de l’élève · L’analyse montre la perception de plusieurs axes de progrès et leur prise en compte permanente dans la pratique · La fiche est correctement tenue.",
];
const RANGES = {
  2: [[0, 0.3], [0.4, 0.8], [0.9, 1.5], [1.6, 2]],
  4: [[0, 0.9], [1, 1.8], [1.9, 3.1], [3.2, 4]],
  6: [[0, 1.6], [1.7, 2.9], [3, 4.5], [4.6, 6]],
};
/* moyenne des appréciations (1 → 4) → degré proposé et points dans la fourchette du degré */
function aflPropose(mean, value){
  if (mean == null || !RANGES[value]) return null;
  const m = Math.max(1, Math.min(4, mean)), d = Math.max(1, Math.min(4, Math.round(m)));
  const f = Math.max(0, Math.min(1, m - (d - 0.5))), [lo, hi] = RANGES[value][d - 1];
  return { deg:d, pts:Math.round((lo + f * (hi - lo)) * 10) / 10, range:[lo, hi] };
}

/* ---------- Parcours : niveau CCF (P1, P2, P3) ---------- */
const plannedOf = o => o.type === 'apnee' ? (o.depl || 0) : o.type === 'mannequin' ? Math.max(0, Math.min(o.remorque || 0, 25 - o.dist)) : 0;
const flat = p => { const L = []; p.obstacles.forEach((arr, li) => arr.slice().sort((a, b) => a.dist - b.dist).forEach(o => L.push({ li, o }))); return L; };
function guessNiv(p){
  if (!p) return null;
  if (p.niv) return { niv:+p.niv, sure:true };
  if (p.n !== EP_LEN) return null;
  const L = flat(p), mq = L.filter(x => x.o.type === 'mannequin'), nObs = L.length - mq.length;
  if (!mq.length) return null;
  const rem = Math.max(...mq.map(x => plannedOf(x.o)));
  let niv = null;
  if (nObs >= 6 && (p.mq === 'grand' || rem >= 25)) niv = 3;
  else if (nObs >= 6 && rem >= 20) niv = 2;
  else if (nObs >= 4 && rem >= 10) niv = 1;
  return niv ? { niv, sure:false } : null;
}

/* ---------- Pénalités d'un passage ----------
   pe : tableau aligné sur les obstacles du parcours, chaque case [manqué, saisi, mauvaise prise, voies resp. immergées] (ou 0) */
function penOf(pe){
  const c = { m:0, s:0, p:0, v:0 };
  (pe || []).forEach(a => { if (!a) return; c.m += a[0] || 0; c.s += a[1] || 0; c.p += a[2] || 0; c.v += a[3] || 0; });
  c.n = c.m + c.s + c.p + c.v; c.sec = c.n * PEN; return c;
}
const NV = { ab:'Abandon', nr:'Mannequin non ramené', vi:'Voies respiratoires du mannequin toujours immergées' };

/* ---------- Évaluation AFL1 d'un passage ----------
   base() : ce que le passage dit (parcours, temps, pénalités, régulation) ;
   score() : les degrés et les points, selon le sexe et le déplacement (enseignant).
   p : parcours · x : détail du passage (l, o, dd, sd, st, pe, nv) · raw : temps chrono (s) · reg : effort mal réparti */
function base(p, x, raw, reg){
  if (!p || !x || raw == null) return null;
  const g = guessNiv(p), pen = penOf(x.pe), dist = p.n * 25, tR = raw + pen.sec, est = dist !== EP_DIST, tEp = est ? (dist >= 100 ? tR * EP_DIST / dist : null) : tR;
  const L = flat(p), regul = L.some((q, i) => (q.o.type === 'apnee' || q.o.type === 'mannequin') && x.dd && x.dd[i] != null && x.dd[i] < plannedOf(q.o));
  return { niv:g ? g.niv : null, sure:!!(g && g.sure), pen, raw, tR, dist, est, tEp, t150:tEp, nv:x.nv || null, regul, reg:!!reg };   // t150 : ancien nom gardé
}
/* o : { sx:'F'|'G', dep: déplacement 0–4, lec: degré « choix et conduite » imposé par l'enseignant } */
function score(B, o = {}){
  if (!B) return null;
  const E = Object.assign({}, B, { dep:o.dep ?? null });
  E.tDeg = E.tEp == null ? null : timeDeg(E.tEp, o.sx);
  E.next = E.tDeg ? nextTime(E.tDeg, o.sx) : null;
  E.gap = E.next != null ? Math.max(0.1, E.tEp - E.next) * (E.est ? E.dist / EP_DIST : 1) : null;   // secondes à gagner sur CE parcours
  if (!E.niv || E.est) return E;                               // pas de note hors parcours de l'épreuve
  E.decl = E.pen.m > 2;
  E.nivEff = E.decl ? E.niv - 1 : E.niv;
  E.coef = NIV[Math.max(1, E.nivEff)].coef;
  if (E.nv || E.nivEff < 1) E.lecDeg = 1;
  else if (E.decl || E.regul) E.lecDeg = 2;
  else if (E.tDeg >= 3 && !E.reg && !E.pen.n) E.lecDeg = 4;   // aucune pénalité, effort bien réparti
  else E.lecDeg = 3;
  E.lecAuto = E.lecDeg;
  if (o.lec) E.lecDeg = o.lec;
  E.lecPts = DEG_PTS[E.lecDeg - 1] * E.coef;
  E.tPts = E.nv ? 0 : (E.tDeg ? DEG_PTS[E.tDeg - 1] * E.coef : null);
  E.sub8 = E.tPts == null ? null : E.lecPts + E.tPts;
  E.note = E.sub8 == null || E.dep == null ? null : E.sub8 + E.dep;
  return E;
}
const evalPassage = (p, x, raw, o = {}) => score(base(p, x, raw, o.reg), o);
/* format compact (QR de la leçon) */
const NVI = { ab:1, nr:2, vi:3 }, NVK = [null, 'ab', 'nr', 'vi'];
const r1 = v => v == null ? -1 : Math.round(v * 10) / 10;
const packBase = B => [B.niv || 0, B.sure ? 1 : 0, r1(B.raw), B.pen.m, B.pen.s, B.pen.p, B.pen.v, B.dist, NVI[B.nv] || 0, B.regul ? 1 : 0, B.reg ? 1 : 0];
function unpackBase(a){
  if (!Array.isArray(a)) return null;
  const pen = { m:a[3], s:a[4], p:a[5], v:a[6] }; pen.n = pen.m + pen.s + pen.p + pen.v; pen.sec = pen.n * PEN;
  const raw = a[2], dist = a[7], tR = raw + pen.sec, est = dist !== EP_DIST, tEp = est ? (dist >= 100 ? tR * EP_DIST / dist : null) : tR;
  return { niv:a[0] || null, sure:!!a[1], pen, raw, tR, dist, est, tEp, t150:tEp, nv:NVK[a[8]] || null, regul:!!a[9], reg:!!a[10] };
}

/* ---------- Diagnostic : où l'élève perd du temps ----------
   Chaque manque : { c: code, li: longueur (ou null), s: secondes perdues (estimation), a: ateliers conseillés } */
const OBS_DIST = { cerceau:1, objet:1, tapis:3 };
const ISSUES = {
  nv:  { t:'Parcours non terminé', a:['allure'] },
  man: { t:'Obstacle manqué (+5 s)', a:['immersion', 'enchainement'] },
  sai: { t:'Obstacle saisi (+5 s)', a:['immersion', 'enchainement'] },
  pri: { t:'Mauvaise prise du mannequin (+5 s)', a:['remorquage'] },
  vr:  { t:'Voies respiratoires du mannequin immergées (+5 s)', a:['remorquage'] },
  vit: { t:'Nage plus lente que ta vitesse cible', a:['vitesse', 'glisse'] },
  reg: { t:'Tu ralentis en fin de parcours : effort mal réparti', a:['allure'] },
  irr: { t:'Longueur nettement plus lente que les autres', a:['allure', 'virage'] },
  ent: { t:'Départ / entrée dans l’eau lents', a:['entree'] },
  cer: { t:'Temps perdu au cerceau', a:['immersion'] },
  tap: { t:'Temps perdu au tapis', a:['enchainement'] },
  obj: { t:'Temps perdu au ramassage de l’objet', a:['ramassage'] },
  apn: { t:'Apnée lente', a:['apnee'] },
  apc: { t:'Apnée écourtée (distance non faite)', a:['apnee'] },
  rem: { t:'Remorquage du mannequin lent', a:['remorquage'] },
  rec: { t:'Remorquage écourté (distance non faite)', a:['remorquage'] },
  pil: { t:'Critère du pilier non réussi', a:[] },
};
const OBS_CODE = { cerceau:'cer', tapis:'tap', objet:'obj', apnee:'apn', mannequin:'rem' };
const med = a => { const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : null; };
function diagnose(p, x, o = {}){
  const out = []; if (!p || !x) return out;
  const add = (c, li, s, extra) => out.push(Object.assign({ c, li: li ?? null, s: Math.max(0, s || 0), a:(ISSUES[c] || {}).a || [] }, extra || {}));
  const L = flat(p), ds = v => v == null ? null : v / 10;
  const lens = (x.l || []).map(ds), obs = (x.o || []).map(ds);
  // pénalités et non-validation
  if (x.nv) add('nv', null, 30, { d:NV[x.nv] });
  (x.pe || []).forEach((a, i) => { if (!a) return; const li = L[i] ? L[i].li : null;
    if (a[0]) add('man', li, PEN * a[0], { oi:i }); if (a[1]) add('sai', li, PEN * a[1], { oi:i });
    if (a[2]) add('pri', li, PEN * a[2], { oi:i }); if (a[3]) add('vr', li, PEN * a[3], { oi:i }); });
  // vitesse de nage seule
  const v = x.st ? x.sd / (x.st / 10) : null;
  if (v && o.target && v < o.target * 0.93) add('vit', null, x.st / 10 - x.sd / o.target, { v, t:o.target });
  // vitesse sur chaque longueur (hors obstacles)
  const lv = lens.map((Ln, li) => { if (Ln == null) return null; let od = 0, ot = 0;
    L.forEach((q, i) => { if (q.li !== li || obs[i] == null) return; ot += obs[i]; od += q.o.type === 'apnee' || q.o.type === 'mannequin' ? (x.dd && x.dd[i] != null ? x.dd[i] : plannedOf(q.o)) : (OBS_DIST[q.o.type] || 0); });
    return Ln - ot > 0 && 25 - od > 0 ? (25 - od) / (Ln - ot) : null; });
  // les longueurs avec le mannequin (saisie + remorquage) ne se comparent pas aux autres
  L.forEach(q => { if (q.o.type === 'mannequin') lv[q.li] = null; });
  const ok = lv.filter(a => a), m = med(ok);
  let regul = false;
  if (ok.length >= 4) {
    const h = Math.floor(lv.length / 2), A = lv.slice(0, h).filter(Boolean), B = lv.slice(h).filter(Boolean);
    const a1 = A.reduce((s, q) => s + q, 0) / A.length, b1 = B.reduce((s, q) => s + q, 0) / B.length;
    if (A.length && B.length && b1 < a1 * 0.88) { regul = true; add('reg', null, B.length * 25 * (1 / b1 - 1 / a1) * 0.7); }
  }
  if (m && ok.length >= 3) {
    lv.forEach((q, li) => { if (!q) return;
      if (li === 0 && lv.length > 1 && q < m * 0.95) add('ent', 0, 25 / q - 25 / m);
      else if (li > 0 && q < m * 0.82 && !regul) add('irr', li, 25 / q - 25 / m); });
  }
  // obstacles : temps perdu par rapport à la nage à sa vitesse
  const vref = v || (o.target || null);
  L.forEach((q, i) => { const d = obs[i]; if (d == null || !vref) return;
    const t = q.o.type, pl = plannedOf(q.o), done = x.dd && x.dd[i] != null ? x.dd[i] : pl;
    if (t === 'apnee' && done < pl) add('apc', q.li, PEN, { oi:i, d:`${done} / ${pl} m` });
    if (t === 'mannequin' && done < pl) add('rec', q.li, PEN, { oi:i, d:`${done} / ${pl} m` });
    const cover = t === 'apnee' || t === 'mannequin' ? done : (OBS_DIST[t] || 0);
    const lost = d - cover / vref, lim = t === 'mannequin' ? 6 : t === 'apnee' ? 3 : 2.5;
    const f1 = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
    if (lost > lim) add(OBS_CODE[t], q.li, lost - (t === 'mannequin' ? 3 : 1), { oi:i, dur:d, ref:cover / vref, lo:lost,
      d:`${f1(d)} s au lieu d’environ ${f1(cover / vref)} s` });
  });
  // critères des piliers non réussis
  (o.pil || []).forEach(q => add('pil', null, 1, { pid:q.pid, ci:q.ci, d:q.t, a:q.a || [] }));
  return out.sort((a, b) => b.s - a.s);
}

/* ---------- Format compact (QR de la leçon) ---------- */
const packIssue = i => i.c + (i.li != null ? '@' + i.li : '') + (i.pid ? '#' + i.pid + '.' + i.ci : '');
function unpackIssue(s){ const m = /^([a-z]+)(?:@(\d+))?(?:#([\w-]+)\.(\d))?$/.exec(s || ''); if (!m) return null;
  return { c:m[1], li:m[2] != null ? +m[2] : null, pid:m[3] || null, ci:m[4] != null ? +m[4] : null, s:0, a:(ISSUES[m[1]] || {}).a || [] }; }

const fmtT = s => { if (s == null || !isFinite(s)) return '—'; s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}'${String(Math.floor(r)).padStart(2, '0')}${r % 1 >= 0.05 ? ',' + Math.floor((r % 1) * 10 + 1e-6) : ''}`; };
const fmtP = v => v == null ? '—' : String(Math.round(v * 100) / 100).replace('.', ',');

return { AFL, NIV, PEN, EP_DIST, EP_LEN, DEG_PTS, T_THR, T_TXT, LEC, DEP, depDeg, AFL2_DEG, AFL3_DEG, AFL2_TXT, RANGES, ISSUES, NV,
  timeDeg, nextTime, aflPropose, guessNiv, plannedOf, flat, penOf, base, score, evalPassage, packBase, unpackBase, diagnose, packIssue, unpackIssue, fmtT, fmtP };
})();
