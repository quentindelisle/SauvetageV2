/* =====================================================================
   SPÉCIFIQUE — Sauvetage CA2 (V2 sur le socle N'EPS 1.0.0)
   Chargé APRÈS socle.js et outils.js. Ajoute au socle, sans le modifier :
   - la programmation de chaque leçon (Test S1 ou parcours, piliers, consignes,
     parcours du jour, attribution P1/P2…) transmise dans le QR de la leçon ;
   - la bibliothèque et l'éditeur de parcours, l'animation vue de dessus / de côté ;
   - le chrono de parcours par étapes (taps, annuler, obstacles ratés, télécommande),
     nageur / observateur, observation des 3 critères du pilier une fois par passage ;
   - la banque de piliers modifiable ;
   - les deux fils rouges de la V6.1 (nageur, observateur) ;
   - V1.2 : pénalités de l'épreuve au chrono, barème AFL1 (P1/P2/P3, degrés du temps F/G),
     diagnostic des passages, « Mon entraînement » de l'élève (AFL2 : problème → atelier →
     matériel → parcours, essais, envoi en fichier ou QR), appréciations AFL2 de l'enseignant.
   Modules repris de la V6.1 : sauvetage/store.js, schema.js, sim.js, chrono.js.
   ===================================================================== */
'use strict';
(function(){

/* =====================================================================
   1. Piliers (banque par défaut dans activite.js, modifications dans ROOT.pils)
   ===================================================================== */
const PDEF = window.SAUV_PILIERS || [];
const pilStore = () => (ROOT.pils = ROOT.pils || {});
function pilier(id){ const d = PDEF.find(p => p.id === id); if (!d) return null; const o = pilStore()[id]; return o ? { ...d, ...o, id } : d; }
const piliers = () => PDEF.map(p => pilier(p.id));
const pField = id => fieldById('P_' + id);
function applyPiliers(){ piliers().forEach(p => { const f = pField(p.id); if (!f) return; f.label = 'Pilier · ' + p.n; f.criteres = p.cr.map(x => x.t); }); }

/* =====================================================================
   2. Programmation d'une leçon (stockée dans lesson(n), comme le reste du socle)
   ===================================================================== */
const TEST_DISTS = [25, 50, 100];
const PCOL = ['#0062C4', '#E8403B', '#3A9A1E', '#7B4BD8', '#F59A1B', '#0E9AA7', '#C2185B', '#5B6478'];
function LP(n){
  const x = lesson(n);
  if (!x.kind) x.kind = n === 1 ? 'test' : 'parcours';
  if (!Array.isArray(x.pil)) x.pil = []; if (!Array.isArray(x.par)) x.par = []; if (!x.asg) x.asg = {};
  if (!x.tdist) x.tdist = 50; if (!x.tent) x.tent = 'dive'; if (x.obj == null) x.obj = ''; if (!x.au) x.au = { on:false, txt:'' };
  return x;
}
const isTest = n => LP(n).kind === 'test';
function testParcours(dist, entree){
  const n = Math.max(1, Math.round(dist / 25));
  return Store.normalize({ id:'test-' + dist + '-' + entree, name:`Test S1 · ${n * 25} m`, entree, data:{ nbLongueurs:n, entree, obstacles:Array.from({ length:n }, () => []) } });
}
const parsOf = n => isTest(n) ? [testParcours(LP(n).tdist, LP(n).tent)] : LP(n).par;
function asgOf(n, sid){ const x = LP(n), pid = x.asg[sid]; return pid && x.par.some(p => p.id === pid) ? pid : null; }
const entreeLbl = p => Store.ENTREES[Store.validEntree(p.entree)].label;

/* ---------- QR de la leçon : on ajoute la programmation (sx) au paquet du socle ---------- */
const packP = p => [p.id, p.name, p.n, Store.validEntree(p.entree), p.obstacles.map(a => a.map(o => [o.type, o.dist, o.type === 'apnee' ? o.depl : (o.type === 'mannequin' ? o.remorque : 0)])), p.niv || 0, p.mq || ''];
function unpackP(a){
  let k = 1;
  return Store.normalize({ id:a[0], name:a[1], entree:a[3], niv:a[5] || 0, mq:a[6] || '', data:{ nbLongueurs:a[2], entree:a[3],
    obstacles:a[4].map(arr => arr.map(o => { const r = { id:k++, type:o[0], dist:o[1] }; if (o[0] === 'apnee') r.depl = o[2]; if (o[0] === 'mannequin') r.remorque = o[2]; return r; })) } });
}
const _buildSeance = buildSeance;
buildSeance = function(n){
  const p = _buildSeance(n); n = n || curLesson(); const x = LP(n);
  p.sx = { k:x.kind, d:x.tdist, e:x.tent, o:x.obj || '', pil:x.pil,
    par: x.kind === 'test' ? [] : x.par.map(packP),
    asg: Object.fromEntries(Object.entries(x.asg).map(([s, pid]) => [s, x.par.findIndex(q => q.id === pid)]).filter(e => e[1] >= 0)),
    pd: Object.fromEntries(x.pil.map(id => { const q = pilier(id); return q ? [id, [q.n, q.c, q.cr.map(c => [c.t, c.o])]] : null; }).filter(Boolean)) };
  Object.assign(p.sx, seanceCCF(), seanceAuto(n));   // barème, manques, déplacement, retours (§ 15-16) · temps d'autonomie (§ 18)
  return p;
};
const _applySeance = applySeance;
applySeance = function(p){
  const r = _applySeance(p), sx = p.sx;
  if (sx) {
    const x = lesson(p.cur);
    Object.assign(x, { kind:sx.k || 'parcours', tdist:sx.d || 50, tent:sx.e || 'dive', obj:sx.o || '', pil:sx.pil || [], par:(sx.par || []).map(unpackP), asg:{} });
    Object.entries(sx.asg || {}).forEach(([s, i]) => { if (x.par[i]) x.asg[s] = x.par[i].id; });
    Object.entries(sx.pd || {}).forEach(([id, a]) => { pilStore()[id] = { n:a[0], c:a[1], cr:a[2].map(c => ({ t:c[0], o:c[1] })) }; });
    S.students.forEach(s => { const g = sx.g && sx.g[s.id]; if (g) s.sx = g; });
    S.depR = sx.dep || {}; S.dg = sx.dg || {}; S.fb = sx.fb || {}; applyAuto(sx, p.cur);
    applyPiliers(); save(); rerender();
  }
  return r;
};

/* =====================================================================
   3. Fils rouges (règles de la V6.1)
   ===================================================================== */
const FR_SPEED = e => e <= 0.05 ? 4 : e <= 0.10 ? 3 : e <= 0.20 ? 2 : 1;
const FR_OBS = x => x >= 0.95 ? 4 : x >= 0.80 ? 3 : x >= 0.50 ? 2 : 1;
function frNageur(n, sid){
  if (isTest(n)) return null;
  const fT = fieldById('tps'), fV = fieldById('vit'), fR = fieldById('rat');
  const done = Array.from({ length:tries(n) }, (_, j) => j).filter(j => rawVal(n, sid, fT, j) != null || rawVal(n, sid, fV, j) != null);
  if (!done.length) return null;
  const f = avg(done.map(j => rawVal(n, sid, fR, j) || 0)), pen = f === 0 ? 0 : f <= 1 ? 1 : 2;
  const fTxt = f === 0 ? 'aucun obstacle raté' : `${fmtN(f, 1)} obstacle(s) raté(s) par passage`;
  const vs = vals(done.map(j => rawVal(n, sid, fV, j))), t = targetOf(sid, fV);
  if (t == null || !vs.length) return { lv:null, why:`${done.length} passage(s) · ${fTxt} · sans vitesse de sauveteur (Test S1)` };
  const e = avg(vs.map(v => Math.abs(v / t - 1)));
  return { lv:Math.max(1, FR_SPEED(e) - pen), why:`${done.length} passage(s) · écart à la vitesse de sauveteur ${Math.round(e * 100)} % · ${fTxt}` };
}
function frObservateur(n, sid){
  const all = S.results[n] || {}; let any = false, obs = 0, tot = 0, fill = 0;
  Object.values(all).forEach(r => (r.x || []).forEach((x, k) => {
    if (!x) return; any = true; if (x.oi !== sid) return; obs++;
    if (x.pi) { const a = r.v['P_' + x.pi]?.[k]; tot += 3; fill += Array.isArray(a) ? a.filter(v => v === 0 || v === 1).length : 0; }
  }));
  if (!any) return null;
  if (!obs) return { lv:1, why:'aucun passage observé' };
  if (!tot) return { lv:null, why:`${obs} passage(s) observé(s) · sans pilier` };
  const x = fill / tot;
  return { lv:FR_OBS(x), why:`${obs} passage(s) observé(s) · critères renseignés ${Math.round(x * 100)} %` };
}
window.SAUV = { frNageur, frObservateur };

/* =====================================================================
   4. Ajustements du socle (sans le modifier)
   ===================================================================== */
const CRIT_IDS = () => FIELDS.filter(f => f.type === 'criteres').map(f => f.id);
/* % de critères du pilier observé, recalculé à chaque saisie de critères */
function syncPil(n, sid, k){
  const r = res(n, sid); if (!r) return;
  const x = r.x && r.x[k], ids = x && x.pi ? ['P_' + x.pi] : CRIT_IDS();
  let p = null; for (const id of ids) { const c = critPct(r.v[id]?.[k]); if (c != null) { p = c; break; } }
  _setVal(n, sid, fieldById('pil'), k, p == null ? null : Math.round(p));
}
const _setVal = setVal;
setVal = function(n, sid, f, k, v){ _setVal(n, sid, f, k, v); if (f && f.type === 'criteres' && k != null) syncPil(n, sid, k); };
/* une fiche est complète quand tous les passages ont un temps */
entryDone = function(n, sid){ const r = res(n, sid); if (!r) return false; const f = fieldById('tps');
  return Array.from({ length:tries(n) }, (_, j) => rawVal(n, sid, f, j)).every(v => v != null); };
/* bilan par leçon : un seul pilier est observé par passage → pas de « manque d'investissement » pour les autres */
const _lessonInsight = lessonInsight;
lessonInsight = function(n, sid){ const o = _lessonInsight(n, sid);
  if (o && o.inv) {
    const bad = FIELDS.filter(f => f.type === 'criteres' || ['pil', 'tps', 'vit', 'rat'].includes(f.id)).map(f => f.label + ' :');
    const had = o.inv.length; o.inv = o.inv.filter(s => !bad.some(b => s.startsWith(b)));
    if (o.inv.length < had && !o.inv.includes('aucune saisie')) { const f = fieldById('tps'), k = tries(n), d = Array.from({ length:k }, (_, j) => rawVal(n, sid, f, j)).filter(v => v != null).length; if (d < k) o.inv.unshift(`Passages : ${d}/${k}`); }
  }
  /* temps du parcours : non comparable d'une leçon à l'autre (parcours différents) */
  const tl = fieldById('tps').label; ['prog', 'enc'].forEach(k => { if (o && o[k]) o[k] = o[k].filter(s => !s.startsWith(tl)); });
  return o; };
const _profNotes = profNotes;
profNotes = function(){ const h = _profNotes(); return S.settings.nbLessons && !Array.from({ length:S.settings.nbLessons }, (_, i) => lesson(i + 1).ev).some(Boolean) ? h.replace("(leçons d'évaluation)", '(toutes les leçons sauf Test S1)') : h; };
/* notes : les leçons Test S1 ne comptent pas */
const _gradeLessons = gradeLessons;
gradeLessons = function(){ const a = _gradeLessons(), b = a.filter(n => !isTest(n)); return b.length ? b : a; };

/* =====================================================================
   5. Vignettes de parcours (canvas peints après chaque affichage)
   ===================================================================== */
let THUMBS = {}, thumbN = 0;
function thumb(p, cls = '', opts = { compact:true }){ const k = 't' + (++thumbN); THUMBS[k] = { p, opts }; return `<canvas class="sv-thumb ${cls}" data-svp="${k}"></canvas>`; }
function paintThumbs(){ requestAnimationFrame(() => { $$('canvas[data-svp]').forEach(cv => { const t = THUMBS[cv.dataset.svp]; if (t) try { Schema.render(cv, t.p, t.opts); } catch(e){} }); }); }

/* =====================================================================
   6. Saisie d'un élève : carte « Passages » + bouton chrono
   ===================================================================== */
const ds = ms => ms == null ? null : Math.round(ms / 100);
const fmtS = v => v == null ? '—' : Chrono.fmt(v * 1000);
const fmtV = v => v == null ? '—' : fmtN(v, 2) + ' m/s';
function gapTxt(v, t){ if (v == null || t == null) return ''; const e = v / t - 1; return `${e >= 0 ? '+' : '−'}${Math.abs(Math.round(e * 100))} %`; }
function nextTry(n, sid){ const f = fieldById('tps'); for (let j = 0; j < tries(n); j++) if (rawVal(n, sid, f, j) == null) return j; return null; }
function passCard(n, sid, k){
  const r = res(n, sid), x = r && r.x && r.x[k], fV = fieldById('vit');
  const tps = rawVal(n, sid, fieldById('tps'), k), v = rawVal(n, sid, fV, k), rat = rawVal(n, sid, fieldById('rat'), k), t = targetOf(sid, fV);
  const par = x && x.p ? (parsOf(n).find(p => p.id === x.p) || null) : null;
  const P = x && x.pi ? pilier(x.pi) : null, cr = P ? (r.v['P_' + P.id]?.[k] || []) : [];
  const done = tps != null || v != null;
  return `<div class="sv-pc ${done ? 'done' : ''}"><div class="sv-pc-h"><b>Passage ${k + 1}</b>
      <button class="btn small ${done ? 'ghost' : 'green'}" data-action="svChrono" data-sid="${sid}" data-k="${k}">${done ? '↻ Refaire' : '⏱️ Chronométrer'}</button></div>
    ${par ? `<div class="muted small" style="margin:-2px 0 6px">🗺️ ${esc(par.name)}</div>` : ''}${done ? `<div class="sv-pc-v"><span class="pill">⏱️ ${fmtS(tps)}</span><span class="pill strong" ${t != null && v != null ? gapCell(fV, v, t) : ''}>🏊 ${fmtV(v)}${t != null && v != null ? ' · ' + gapTxt(v, t) : ''}</span>
      ${x && x.pe ? (() => { const q = CCF.penOf(x.pe); return `<span class="pill ${q.n ? 'sv-short' : ''}">${q.n ? '⚠️ ' + q.n + ' pénalité' + (q.n > 1 ? 's' : '') + ' (+' + q.sec + ' s)' : '✓ aucune pénalité'}</span>`; })()
        : `<span class="pill">${rat ? '❌ ' + rat + ' raté' + (rat > 1 ? 's' : '') : '✓ aucun obstacle raté'}</span>`}${x && x.nv ? `<span class="pill sv-short">⛔ ${esc(CCF.NV[x.nv])}</span>` : ''}${x && x.oi ? `<span class="pill">👀 ${esc(nameOf(x.oi))}</span>` : ''}
      ${par && x && Array.isArray(x.dd) ? (() => { const L = []; par.obstacles.forEach(arr => arr.slice().sort((a, b) => a.dist - b.dist).forEach(o => L.push(o)));
        return L.map((o, i) => isDistObs(o) && x.dd[i] != null ? `<span class="pill ${x.dd[i] < plannedOf(o) ? 'sv-short' : ''}">${distTxt(o, x.dd[i])}</span>` : '').join(''); })() : ''}</div>
      ${P ? `<div class="sv-pc-c"><b>${esc(P.n)} :</b> ${P.cr.map((c, i) => `<span class="sv-cr ${cr[i] === 1 ? 'ok' : cr[i] === 0 ? 'ko' : ''}">${cr[i] === 1 ? '✓' : cr[i] === 0 ? '✗' : '·'} ${esc(c.t)}</span>`).join('')}</div>` : ''}
      ${passMini(n, sid, k)}`
      : '<div class="muted">Pas encore fait.</div>'}</div>`;
}
function passagesCard(n, sid){
  const x = LP(n), k = tries(n), nx = nextTry(n, sid), a = attOf(n, sid);
  if (isOff(a)) return `<div class="card sv-pass"><b>${ATT[a].ico} ${ATT[a].n}</b> : pas de passage pour cette leçon.</div>`;
  return `<div class="card sv-pass"><div class="btn-row spread"><h3 style="margin:0">🏊 Passages${x.kind === 'test' ? ` · ⏱️ Test S1 (${x.tdist} m, sans obstacle)` : ''}</h3>
      <button class="btn small ghost" data-action="svManual">${UI.svManual ? 'Masquer la saisie manuelle' : '✎ Saisie manuelle'}</button></div>
    ${x.obj ? `<p class="sv-obj">📌 ${esc(x.obj)}</p>` : ''}
    <div class="sv-plist">${Array.from({ length:k }, (_, j) => passCard(n, sid, j)).join('')}</div>
    ${nx != null ? `<button class="btn green sv-big" data-action="svChrono" data-sid="${sid}" data-k="${nx}">⏱️ Chronométrer le passage ${nx + 1}</button>` : '<p class="center"><b>✓ Tous les passages sont faits.</b></p>'}</div>`;
}
const _viewEntry = viewEntry, _lessonVal = lessonVal;
viewEntry = function(){
  const n = curLesson(), sid = UI.sid, x = LP(n);
  /* cases du socle : seulement en « saisie manuelle » (correction) ; piliers de la leçon uniquement */
  const keep = f => !UI.svManual ? false : f.type === 'criteres' ? x.pil.includes(f.id.slice(2)) : f.id !== 'pil';
  const all = FIELDS.slice(); let h;
  /* l'historique reçu est indexé sur la liste complète des saisies */
  lessonVal = (l, s2, f) => { if (res(l, s2)) return calcAll(l, s2).L[f.id]; const hh = S.hist?.[s2]?.[l]; if (hh) { const i = all.indexOf(f); return hh[i] ?? null; } return null; };
  FIELDS.length = 0; FIELDS.push(...all.filter(keep));
  try { h = _viewEntry(); } finally { FIELDS.length = 0; FIELDS.push(...all); lessonVal = _lessonVal; }
  const card = passagesCard(n, sid);
  let i = h.indexOf('<div class="card field-card">'); if (i < 0) i = h.indexOf('<div class="btn-row spread entry-foot">');
  return i < 0 ? h + card : h.slice(0, i) + card + h.slice(i);
};

/* =====================================================================
   7. Chrono de parcours
   ===================================================================== */
const CH_KEY = ROOT_KEY + '.chrono';
let CH = null, chTimer = null, wakeLock = null, lastTap = 0;
try { CH = JSON.parse(localStorage.getItem(CH_KEY)); } catch(e){ CH = null; }
const persistCH = () => { try { CH ? localStorage.setItem(CH_KEY, JSON.stringify(CH)) : localStorage.removeItem(CH_KEY); } catch(e){} };
const OBS_DIST = { cerceau:2, objet:2, tapis:3 };
function swimOf(p, lens, obsList, timed){
  let d = 0, t = 0;
  for (let i = 0; i < p.n; i++) {
    const Ln = lens[i]; if (Ln == null) continue;
    let od = 0, ot = 0;
    if (timed) (obsList || []).filter(o => o.li === i).forEach(o => { if (o.dur != null) { ot += o.dur; od += o.type === 'apnee' ? (o.depl || 0) : o.type === 'mannequin' ? Math.min(o.remorque || 0, 25 - o.dist) : (OBS_DIST[o.type] || 0); } });
    if (Ln - ot > 0 && 25 - od > 0) { d += 25 - od; t += Ln - ot; }
  }
  return { sd:Math.round(d * 10) / 10, swt:t, v:t > 0 ? d / (t / 1000) : null };
}
/* Apnée / remorquage : l'observateur indique la distance réellement faite (5, 10, 15, 20, 25 m… jusqu'à la distance prévue) */
const DIST_STEPS = [5, 10, 15, 20, 25];
const isDistObs = o => !!o && (o.type === 'apnee' || o.type === 'mannequin');
const plannedOf = o => o.type === 'apnee' ? (o.depl || 0) : Math.max(0, Math.min(o.remorque || 0, 25 - o.dist));
const distOpts = o => { const pl = plannedOf(o); return [...DIST_STEPS.filter(d => d < pl), pl].filter(d => d > 0); };
const stepObs = st => st && st.kind === 'obsEnd' ? (CH.s.parcours.obstacles[st.li] || []).find(o => o.id === st.obsId) || null : null;
function achievedList(c){   // aligné sur c.obstacles : distance faite (null si l'obstacle n'a pas de distance)
  return c.obstacles.map(x => { if (!isDistObs(x.o)) return null;
    const k = c.steps.findIndex(st => st.kind === 'obsEnd' && st.li === x.li && st.obsId === x.o.id), d = CH.dd && CH.dd[k];
    return d != null ? d : plannedOf(x.o); });
}
const obsName = o => Store.TYPES[o.type].short;
const distTxt = (o, d) => `${o.type === 'apnee' ? '🫧' : '🛟'} ${obsName(o)} ${d === plannedOf(o) ? d + ' m ✓' : d + ' / ' + plannedOf(o) + ' m'}`;
function swimCalc(c){
  const p = CH.s.parcours;
  if (CH.test) return { sd:p.n * 25, swt:c.total, v:c.total ? p.n * 25 / (c.total / 1000) : null };
  const ach = achievedList(c);
  return swimOf(p, c.lengths.map(l => l.dur), c.obstacles.map((x, i) => ({ li:x.li, type:x.o.type, dist:x.o.dist,
    depl: x.o.type === 'apnee' && ach[i] != null ? ach[i] : x.o.depl, remorque: x.o.type === 'mannequin' && ach[i] != null ? ach[i] : x.o.remorque, dur:x.dur })), CH.s.timeObstacles);
}
function newCH(n, sid, k, p, keep = {}){
  const x = LP(n), pi = keep.pi !== undefined ? keep.pi : (x.pil[0] || null);
  CH = { n, sid, k, cid:S.id, oid:keep.oid || null, pi: pi && x.pil.includes(pi) ? pi : null, test:!keep.sit && x.kind === 'test',
    s:Chrono.newSession(p, { timeObstacles:true })   /* les obstacles sont toujours chronométrés : ça fait partie de la tâche */, ob:[null, null, null], dd:{}, pe:{}, nv:null, saved:false, sit:keep.sit || null };
  persistCH();
}
function defaultParcours(n, sid){
  const L = parsOf(n), a = asgOf(n, sid);
  return (a && L.find(p => p.id === a)) || L[0] || null;
}
async function openChrono(sid, k, keep){
  const n = curLesson();
  if (CH && CH.s.taps.length && !CH.saved && !(CH.n === n && CH.sid === sid && CH.k === k && CH.cid === S.id)) {
    if (!(await confirmBox('Passage en cours', `Le passage de ${esc(nameOf(CH.sid))} n'est pas enregistré. L'abandonner ?`, 'Abandonner', true))) return;
    CH = null;
  }
  if (!(CH && CH.n === n && CH.sid === sid && CH.k === k && CH.cid === S.id && !CH.saved)) {
    let p = defaultParcours(n, sid);
    if (!p) { p = await pickParcoursBox(n, null); if (!p) return; }
    newCH(n, sid, k, p, keep || {});
  }
  go('chrono');
}
function stopChrono(){ if (chTimer) { clearInterval(chTimer); chTimer = null; } try { wakeLock && wakeLock.release(); } catch(e){} wakeLock = null; }
async function lockScreen(){ try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch(e){} }

function obsCard(){
  const P = CH.pi ? pilier(CH.pi) : null; if (!P) return '';
  return `<div class="card sv-obs"><div class="sv-eyebrow">👀 Observation du passage${CH.oid ? ' · par ' + esc(nameOf(CH.oid)) : ''}</div><h3>${esc(P.n)}</h3>
    ${P.cr.map((c, i) => { const v = CH.ob[i]; return `<div class="sv-ob-row"><div class="sv-ob-t"><b>${esc(c.t)}</b>${c.o ? `<span>${esc(c.o)}</span>` : ''}</div>
      <div class="sv-ob-b"><button class="yes ${v === 1 ? 'on' : ''}" data-action="svOb" data-i="${i}" data-v="1">Oui</button><button class="no ${v === 0 ? 'on' : ''}" data-action="svOb" data-i="${i}" data-v="0">Non</button></div></div>`; }).join('')}</div>`;
}
function finishCard(c){
  const w = swimCalc(c), t = targetOf(CH.sid, fieldById('vit')), total = chTotal(c), pen = CCF.penOf(peList(c));
  let sp = '';
  if (w.v && CH.nv !== 'ab') {
    if (CH.test) sp = `⏱️ Vitesse de nage de sauveteur : <b>${fmtV(w.v)}</b>${t != null ? ` <span class="muted">(cible actuelle : ${fmtV(t)})</span>` : ''}`;
    else if (t != null) { const e = w.v / t - 1, ok = Math.abs(e) <= 0.10; sp = `🏊 Nage seule : <b>${fmtV(w.v)}</b> · vitesse de sauveteur ${fmtV(t)} · <span class="${ok ? 'sv-ok' : 'sv-ko'}">${gapTxt(w.v, t)}${ok ? ' · vitesse stable 👍' : ''}</span>`; }
    else sp = `🏊 Nage seule : <b>${fmtV(w.v)}</b> <span class="muted">(pas encore de vitesse de sauveteur)</span>`;
  }
  const n = CH.n, more = CH.saved && !CH.sit ? nextTry(n, CH.sid) : null, I = CH.test ? null : chInfo(c);
  return `<div class="card sv-finish"><div class="sv-fin-t">${CH.nv === 'ab' ? '🏳️ Abandon · ' : 'Arrivée · '}${Chrono.fmt(total)}${pen.n ? ` <small>+ ${pen.n} × 5 s = <b>${Chrono.fmt(total + pen.sec * 1000)}</b></small>` : ''}</div>
    ${sp ? `<div class="sv-fin-s">${sp}</div>` : ''}
    ${(() => { const a = achievedList(c), L = c.obstacles.map((x, i) => a[i] != null ? `<span class="pill ${a[i] < plannedOf(x.o) ? 'sv-short' : ''}">${distTxt(x.o, a[i])}</span>` : '').join(''); return L ? `<div class="sv-pc-v" style="margin-bottom:10px">${L}</div>` : ''; })()}
    ${CH.saved ? '' : penGridHTML(c)}
    ${I ? (CH.sit ? '' : baremeHTML(I.E, CH.sid)) + `<div class="sv-eyebrow" style="margin-top:12px">🔍 Où le temps se perd</div>` + issuesHTML(I.issues, I.p, 3) : ''}
    ${CH.saved ? `<p><b>✓ ${CH.sit ? 'Essai' : 'Passage'} enregistré.</b></p><div class="btn-row">
        ${CH.sit ? `<button class="btn primary" data-action="svSitMore">▶ Nouvel essai</button><button class="btn" data-action="svSitBack">← Ma situation</button>`
        : `${CH.oid && !isOff(attOf(n, CH.oid)) && attOf(n, CH.oid) !== 3 ? `<button class="btn orange" data-action="svSwap">↔ On inverse : ${esc(nameOf(CH.oid))} nage, ${esc(nameOf(CH.sid))} observe</button>` : ''}
        ${more != null ? `<button class="btn primary" data-action="svMore">▶ Passage ${more + 1} de ${esc(nameOf(CH.sid))}</button>` : ''}
        <button class="btn" data-action="svDone">▦ Retour aux élèves</button>`}</div>`
      : `<div class="btn-row"><button class="btn green sv-big" data-action="svSave">✓ Enregistrer ${CH.sit ? 'l’essai' : 'le passage'}</button></div>`}</div>`;
}
function timelineHTML(c){
  const t = CH.s.taps;
  return c.steps.map((st, k) => {
    const cls = k < t.length ? 'done' : k === t.length ? 'now' : '';
    let dur = '';
    if (st.kind === 'obsEnd' && k < t.length) { const x = c.obstacles.find(x => x.li === st.li && x.o.id === st.obsId); if (x && x.dur != null) dur = 'durée ' + Chrono.fmt(x.dur); if (x && isDistObs(x.o)) { const d = CH.dd && CH.dd[k] != null ? CH.dd[k] : plannedOf(x.o); dur += (dur ? ' · ' : '') + (d === plannedOf(x.o) ? d + ' m ✓' : d + ' / ' + plannedOf(x.o) + ' m'); } }
    if ((st.kind === 'turn' || st.kind === 'finish') && k < t.length) { const l = c.lengths[st.li]; if (l.dur != null) dur = `${Store.lenLabel(st.li)} : ${Chrono.fmt(l.dur)}`; }
    const isLen = ['start', 'turn', 'finish'].includes(st.kind);
    return `<li class="${cls} ${isLen ? 'len' : ''}" ${cls === 'now' ? 'id="sv-now"' : ''}><i></i><div>${esc(st.label)} <span class="d">· ${esc(st.sub)}</span>${dur ? `<div class="d">${dur}</div>` : ''}</div><span class="t">${k < t.length ? Chrono.fmt(t[k]) : ''}</span></li>`;
  }).join('');
}
function viewChrono(){
  if (!CH || CH.cid !== S.id) { UI.view = 'saisie'; return render(); }
  if (!CH.s.timeObstacles && !CH.s.taps.length) { CH.s.timeObstacles = true; persistCH(); }
  if (!CH.pe) CH.pe = {};
  const n = CH.n, x = CH.sit ? { pil:[], kind:'parcours' } : LP(n), c = Chrono.compute(CH.s), p = CH.s.parcours, locked = CH.s.taps.length > 0, ab = CH.nv === 'ab';
  const t = targetOf(CH.sid, fieldById('vit')), pars = CH.sit ? [p] : parsOf(n);
  setTop('⏱️ ' + nameOf(CH.sid), CH.sit ? 'Ma situation de travail · essai ' + (CH.k + 1) : lessonLabel(n) + ' · passage ' + (CH.k + 1), `<button class="btn small" data-action="svClose">✕ Fermer</button>`);
  $('#main').innerHTML = `<div class="sv-chrono"><div class="sv-col">
    <div class="card sv-ctx">
      ${CH.test ? `<div class="sv-test">⏱️ <b>Test de vitesse de nage de sauveteur</b> · ${p.n * 25} m sans obstacle</div>` : ''}
      <button class="sv-par" data-action="svPickPar" ${locked || CH.test || CH.sit ? 'disabled' : ''}>${thumb(p)}<span><small>Parcours</small><b>${esc(p.name)}</b>
        <small>${p.n * 25} m · ${esc(entreeLbl(p))}${(g => g ? ' · ' + CCF.NIV[g.niv].short + (g.sure ? '' : ' (estimé)') : '')(CCF.guessNiv(p))}${!locked && !CH.test && !CH.sit && pars.length !== 1 ? ' · toucher pour changer' : ''}</small></span></button>
      <div class="sv-duo"><div class="sv-who"><small>🏊 Nageur</small><b>${esc(nameOf(CH.sid))}</b><small>${t != null ? 'Vitesse de sauveteur : ' + fmtV(t) : CH.test ? 'Test : sa vitesse sera mesurée' : 'Pas encore de vitesse de sauveteur'}</small></div>
        <button class="sv-who obs ${CH.oid ? '' : 'empty'}" data-action="svPickObs"><small>👀 Observateur</small><b>${CH.oid ? esc(nameOf(CH.oid)) : 'Choisir…'}</b><small>Il observe et coche les critères</small></button></div>
      ${x.pil.length ? `<label class="sv-pilsel"><small>Pilier observé</small><select id="sv-pil">${x.pil.map(id => pilier(id)).filter(Boolean).map(P => `<option value="${P.id}" ${CH.pi === P.id ? 'selected' : ''}>${esc(P.n)}</option>`).join('')}<option value="" ${!CH.pi ? 'selected' : ''}>Pas d'observation</option></select></label>` : ''}
    </div>
    ${!c.finished ? `<div class="card sv-live"><canvas class="sv-schema" id="sv-schema"></canvas></div>` : ''}
    <div class="sv-clock ${!c.started ? 'idle' : c.finished || ab ? 'done' : ''}" id="sv-clock">${Chrono.fmt(ab ? chTotal(c) : c.elapsed)}</div>
    ${ab ? '<div class="sv-nv">🏳️ Abandon : passage non validé</div>' : ''}
    ${(() => { const o = stepObs(c.next);
      if (isDistObs(o) && !ab) { const pl = plannedOf(o);
        return `<div class="sv-dist"><div class="sv-dist-h"><b>${esc(c.next.label)}</b> · ${esc(c.next.sub)}<br>Touchez la distance réalisée :</div>
          <div class="sv-dist-g">${distOpts(o).map(d => `<button class="sv-tap k-obsEnd sv-dbtn ${d === pl ? 'full' : ''}" data-dd="${d}"><span class="sv-tl">${d} m</span><span class="sv-ts">${d === pl ? 'complet ✓' : 'arrêt'}</span></button>`).join('')}</div></div>`; }
      return `<button class="sv-tap ${c.next ? 'k-' + c.next.kind : ''}" id="sv-tap" ${c.finished || ab ? 'disabled' : ''}><span class="sv-tl">${c.next ? esc(c.next.label) : 'Terminé'}</span><span class="sv-ts">${c.next ? esc(c.next.sub) : 'Temps final ' + Chrono.fmt(c.total)}</span></button>`; })()}
    ${penToolsHTML(c, locked)}
    ${c.finished || ab ? obsCard() + finishCard(c) : ''}
  </div><div class="sv-col">
    <div class="card"><div class="sv-kpis"><div><small>Longueurs</small><b>${c.lenTotal ? Chrono.fmt(c.lenTotal) : '—'}</b></div><div><small>Obstacles</small><b>${!CH.test ? (c.obsTotal ? Chrono.fmt(c.obsTotal) : '—') : '—'}</b></div><div><small>Nage seule</small><b>${c.lenTotal ? Chrono.fmt(c.swimTotal) : '—'}</b></div></div>
      <ol class="sv-tlist">${timelineHTML(c)}</ol></div>
  </div></div>`;
  // liaisons
  const tap = $('#sv-tap'); if (tap) tap.addEventListener('pointerdown', e => { e.preventDefault(); doTap(); });
  $$('.sv-dbtn').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); doTap(+b.dataset.dd); }));
  const ps = $('#sv-pil'); if (ps) ps.onchange = () => { CH.pi = ps.value || null; CH.ob = [null, null, null]; CH.saved = false; persistCH(); rerender(); };
  let done = -1; c.lengths.forEach((l, i) => { if (l.dur != null) done = i; });
  const hl = c.next ? { li:c.next.kind === 'start' ? 0 : c.next.li, obsId:c.next.obsId ?? null } : null;
  requestAnimationFrame(() => { const cv = $('#sv-schema'); if (cv) Schema.render(cv, p, { theme:'light', highlight:hl, doneUpTo:done }); const nw = $('#sv-now'); if (nw) { const ol = nw.parentElement; ol.scrollTop = Math.max(0, nw.offsetTop - ol.offsetTop - 60); } });
  const running = c.started && !c.finished && !ab;
  if (running && !chTimer) chTimer = setInterval(() => { const el = $('#sv-clock'); if (el && CH) el.textContent = Chrono.fmt(Chrono.elapsed(CH.s)); }, 100);
  if (!running && chTimer) { clearInterval(chTimer); chTimer = null; }
  lockScreen();
}
function doTap(dd){
  if (!CH || UI.view !== 'chrono' || CH.nv === 'ab') return;
  const t = Date.now(); if (t - lastTap < 350) return; lastTap = t;
  const o = stepObs(Chrono.compute(CH.s).next); if (isDistObs(o) && dd == null) dd = plannedOf(o);   // clavier / télécommande : distance complète
  if (Chrono.tap(CH.s, t)) { if (isDistObs(o)) { CH.dd = CH.dd || {}; CH.dd[CH.s.taps.length - 1] = dd; } if (navigator.vibrate) navigator.vibrate(Chrono.compute(CH.s).finished ? [60, 60, 120] : 30); CH.saved = false; persistCH(); rerender(); }
}
async function saveCH(){
  if (!CH || CH.saved) return;
  const c = Chrono.compute(CH.s); if (!c.finished && CH.nv !== 'ab') return;
  const x = chX(c), pen = CCF.penOf(x.pe);
  if (CH.sit) {   // essai d'une situation de travail (Mon entraînement)
    const st = sitById(CH.sit); if (!st) return;
    st.es = st.es || []; st.es[CH.k] = { ts:now(), n:LP(curLesson()).au.on ? curLesson() : null, t:x.raw, pn:pen.n, l:x.l, o:x.o, dd:x.dd, pe:x.pe, nv:x.nv, oi:x.oi, sd:x.sd, st:x.st };
    st.v = now(); save(); CH.saved = true; persistCH(); toast('✓ Essai enregistré'); return rerender();
  }
  if (!CH.oid && !(await confirmBox('Sans observateur ?', 'Aucun observateur n\'est indiqué pour ce passage. Enregistrer quand même ?', 'Enregistrer'))) return pickObserver();
  if (CH.pi && CH.ob.some(v => v == null) && !(await confirmBox('Observation incomplète', 'Certains critères ne sont pas renseignés. Enregistrer quand même ?', 'Enregistrer'))) return;
  const n = CH.n, sid = CH.sid, k = CH.k, w = swimCalc(c), K = tries(n);
  const put = (r, id, v) => { const a = r.v[id] = Array.isArray(r.v[id]) ? r.v[id] : []; while (a.length < K) a.push(null); a[k] = v; touch(r, id, k); };   // touch : fusion case par case (socle 1.3.1)
  setRes(n, sid, r => {
    put(r, 'tps', r10(chTotal(c) / 1000 + pen.sec, 1)); put(r, 'vit', w.v && CH.nv !== 'ab' ? r10(w.v, 2) : null); put(r, 'rat', pen.m + pen.s);
    CRIT_IDS().forEach(id => { if (id === 'P_' + CH.pi) put(r, id, CH.ob.slice()); else if (Array.isArray(r.v[id])) put(r, id, null); });
    const pc = CH.pi ? critPct(CH.ob) : null; put(r, 'pil', pc == null ? null : Math.round(pc));
    r.x = Array.isArray(r.x) ? r.x : []; while (r.x.length < K) r.x.push(null);
    r.x[k] = x;
  });
  CH.saved = true; persistCH(); toast(`✓ Passage de ${nameOf(sid)} enregistré${CH.oid ? ' · observé par ' + nameOf(CH.oid) : ''}`); rerender();
}
function pickObserver(){
  const n = CH.n, g = student(CH.sid)?.grp || 0;
  const list = sortedStudents().filter(s => s.id !== CH.sid && attOf(n, s.id) !== 1).sort((a, b) => ((a.grp || 0) === g ? 0 : 1) - ((b.grp || 0) === g ? 0 : 1));
  const m = modal(`<h2>👀 Qui observe ${esc(nameOf(CH.sid))} ?</h2><div class="tiles sv-pick">${list.map(s => `<button class="tile ${CH.oid === s.id ? 'done' : ''}" data-o="${s.id}">${band(s.id)}<span class="name">${esc(nameOf(s.id))}</span>${attOf(n, s.id) ? `<span class="tag ${ATT[attOf(n, s.id)].cls}">${ATT[attOf(n, s.id)].n}</span>` : ''}</button>`).join('')}</div>
    <div class="btn-row spread" style="margin-top:12px"><button class="btn ghost" data-o="">Personne</button><button class="btn ghost" data-x>Annuler</button></div>`, { wide:true });
  m.querySelector('[data-x]').onclick = closeModal;
  m.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { CH.oid = b.dataset.o || null; CH.saved = false; persistCH(); closeModal(); rerender(); });
}
function pickParcoursBox(n, cur){
  return new Promise(res => {
    const day = parsOf(n), lib = Store.library(), pool = day.length ? day : [...lib.user, ...lib.builtins];
    const m = modal(`<h2>🗺️ Quel parcours ?</h2>${day.length ? '' : '<p class="muted">Aucun parcours programmé pour cette leçon : choisissez dans la bibliothèque.</p>'}
      <div class="sv-grid">${pool.map((p, i) => `<button class="sv-pcard ${cur && cur.id === p.id ? 'on' : ''}" data-i="${i}" style="--pc:${PCOL[i % PCOL.length]}">${thumb(p)}<b>${day.length ? `<span class="sv-pn">P${i + 1}</span> ` : ''}${esc(p.name)}</b><small>${p.n * 25} m · ${esc(Store.summary(p))}</small></button>`).join('')}</div>
      <div class="btn-row spread" style="margin-top:12px"><span></span><button class="btn ghost" data-x>Annuler</button></div>`, { wide:true });
    paintThumbs();
    m.querySelector('[data-x]').onclick = () => { closeModal(); res(null); };
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closeModal(); res(pool[+b.dataset.i]); });
  });
}
document.addEventListener('keydown', e => {
  if (UI.view !== 'chrono' || !CH || e.target.matches('input,select,textarea') || $('#modal-root').innerHTML) return;
  if (['Space', 'Enter', 'NumpadEnter', 'PageDown', 'ArrowRight', 'ArrowDown'].includes(e.code)) { e.preventDefault(); doTap(); }
  else if (['PageUp', 'ArrowLeft', 'Backspace'].includes(e.code)) { e.preventDefault(); ACT.svUndo(); }
  else if (e.key === 'f' || e.key === 'F') ACT.svFault({ d:'1' });
  else if (e.key === 's' || e.key === 'S') ACT.svFault({ d:'1', j:'1' });
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && UI.view === 'chrono') lockScreen(); });

/* =====================================================================
   8. Animation du parcours (vue de dessus + vue de côté)
   ===================================================================== */
let simOn = false;
function stopSim(){ if (simOn) { try { Sim.pause(); Sim.setActive(false); } catch(e){} simOn = false; } }
const backBtn = () => UI.svBackView ? `<button class="btn small" data-action="go" data-view="${UI.svBackView}">← Retour</button>` : isProf() && UI.profUnlocked ? (UI.svBack ? `<button class="btn small" data-action="tab" data-tab="${UI.svBack}">← Retour</button>` : menuBtn) : homeBtn;
function viewAnim(){
  const n = curLesson(), list = UI.svAnimList || parsOf(n);
  setTop('🏊 ' + (UI.svAnimList ? 'Voir le parcours' : 'Parcours du jour'), UI.svAnimList ? '' : lessonLabel(n), backBtn());
  if (!list.length) { $('#main').innerHTML = `<div class="card center"><b>Pas de parcours pour cette leçon.</b><br><span class="muted">${isProf() ? 'Ajoutez-en dans Paramètres du cycle.' : 'Recevez d\'abord la leçon.'}</span></div>`; return; }
  const i = Math.min(UI.svAnimI || 0, list.length - 1), p = list[i], x = LP(n);
  const who = UI.svAnimList ? [] : sortedStudents().filter(s => asgOf(n, s.id) === p.id).map(s => nameOf(s.id));
  $('#main').innerHTML = `${list.length > 1 ? `<div class="filters">${list.map((q, j) => `<button class="chip ${j === i ? 'on' : ''}" data-action="svAnimI" data-i="${j}"><span class="dot" style="background:${PCOL[j % PCOL.length]}"></span>P${j + 1} · ${esc(q.name)}</button>`).join('')}</div>` : ''}
    <div class="card"><div class="btn-row spread"><div><h3 style="margin:0">${esc(p.name)}</h3><div class="muted">${p.n} longueur${p.n > 1 ? 's' : ''} (${p.n * 25} m) · ${esc(Store.summary(p))}</div>
      ${!UI.svAnimList && x.par.length > 1 ? `<div class="muted">👥 ${who.length ? esc(who.join(', ')) : 'au choix'}</div>` : ''}</div>
      <div class="btn-row"><button class="btn green" id="sv-play">▶ Lancer</button><button class="btn ghost" id="sv-sreset">↺ Recommencer</button>
      ${[1, 2, 4].map(v => `<button class="chip ${(UI.svSpeed || 1) === v ? 'on' : ''}" data-action="svSpeed" data-v="${v}">×${v}</button>`).join('')}</div></div>
      <div class="sv-sim-st"><span id="sv-sst">Prêt</span><div class="sv-bar"><i id="sv-sprog"></i></div></div></div>
    <div class="sv-sim"><figure class="card"><figcaption>Vue de dessus <small id="sv-pair"></small></figcaption><div class="sv-host"><canvas id="sv-top"></canvas></div></figure>
      <figure class="card"><figcaption>Vue de côté</figcaption><div class="sv-host"><canvas id="sv-side"></canvas></div></figure></div>
    <div class="card">${thumb(p, 'sv-plan', { theme:'light' })}</div>`;
  const LBL = { ready:'Prêt', running:'En cours', paused:'En pause', done:'Terminé' };
  const frame = st => { const a = $('#sv-sst'); if (!a) return;
    a.textContent = st.state === 'done' ? 'Parcours terminé' : `${LBL[st.state]} — ${st.dir} ${st.pair} (longueur ${st.len}/${st.n}) · ${st.meters.toFixed(0)} m`;
    $('#sv-sprog').style.width = (st.progress * 100).toFixed(1) + '%'; const k = Math.floor((st.len - 1) / 2) * 2 + 1; $('#sv-pair').textContent = `Aller ${st.pair}${k + 1 <= st.n ? ' / Retour ' + st.pair : ''}`; };
  Sim.on('state', st => { const b = $('#sv-play'); if (b) { const on = st.state === 'running'; b.className = 'btn ' + (on ? 'orange' : 'green'); b.textContent = on ? '⏸ Pause' : st.state === 'paused' ? '▶ Reprendre' : st.state === 'done' ? '▶ Revoir' : '▶ Lancer'; } frame(st); });
  let last = 0; Sim.on('frame', st => { const t = performance.now(); if (t - last > 120) { last = t; frame(st); } });
  requestAnimationFrame(() => { Sim.attach($('#sv-top'), $('#sv-side')); simOn = true; Sim.setSpeed(UI.svSpeed || 1); Sim.setActive(true); Sim.load(p); });
  $('#sv-play').onclick = () => Sim.toggle(); $('#sv-sreset').onclick = () => Sim.reset();
}

/* =====================================================================
   9. Piliers du jour (élève) et dessins des piliers (repris de la V6.1)
   ===================================================================== */
function swimmerG(x, y, rot = 0, o = {}){
  const arms = o.arms === 'side' ? `<path d="M10 2 L-6 6" stroke="#F2C29B" stroke-width="4.5" stroke-linecap="round"/>`
    : o.arms === 'stroke' ? `<path d="M10 0 Q18 -12 28 -4" fill="none" stroke="#F2C29B" stroke-width="4.5" stroke-linecap="round"/><path d="M10 2 L2 9" stroke="#D9A57E" stroke-width="4.5" stroke-linecap="round"/>`
    : `<path d="M10 -1 L34 -2" stroke="#F2C29B" stroke-width="4.5" stroke-linecap="round"/>`;
  const legs = o.legs === 'tuck' ? `<path d="M-14 0 L-6 -10 L-18 -14" fill="none" stroke="#F2C29B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M-14 1 L-34 ${o.kick ? -3 : 1}" stroke="#F2C29B" stroke-width="5" stroke-linecap="round"/><path d="M-14 2 L-33 ${o.kick ? 6 : 3}" stroke="#D9A57E" stroke-width="5" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y}) rotate(${rot})">${legs}
    <rect x="-17" y="-5.5" width="30" height="11" rx="5.5" fill="#F2C29B"/><rect x="-17" y="-5.5" width="12" height="11" rx="4" fill="#0D47A1"/>
    ${arms}<circle cx="18" cy="-1" r="6.5" fill="#F2C29B"/><path d="M12.5 -2 A6.5 6.5 0 0 1 24 -4.5 L22 1 Z" fill="#E53935"/></g>`;
}
const WATER = (y = 30) => `<rect x="0" y="${y}" width="120" height="${80 - y}" fill="#BFE6FF"/><path d="M0 ${y} q7.5 -3 15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0" fill="none" stroke="#5AB4F0" stroke-width="2"/>`;
function pilArt(id, size = 72){
  let g = '';
  if (id === 'alignement') g = WATER(30) + swimmerG(64, 33, 0, { kick:true }) + `<path d="M18 33 L104 33" stroke="#3A9A1E" stroke-width="2.5" stroke-dasharray="5 4"/><path d="M98 28 l8 5 -8 5" fill="none" stroke="#3A9A1E" stroke-width="2.5"/>`;
  else if (id === 'regard') g = WATER(26) + swimmerG(52, 29, 0, { arms:'stroke' }) + `<path d="M74 33 L88 66" stroke="#F59A1B" stroke-width="2.5" stroke-dasharray="4 3"/><path d="M84 62 l4 6 2 -7" fill="none" stroke="#F59A1B" stroke-width="2.5"/><rect x="0" y="72" width="120" height="8" fill="#7FC3EE"/><circle cx="74" cy="29" r="2" fill="#002E6E"/>`;
  else if (id === 'coulee') g = WATER(20) + swimmerG(52, 48, 0) + `<path d="M14 58 h20 M10 50 h18" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/><path d="M96 26 V74" stroke="#E8403B" stroke-width="2.5" stroke-dasharray="4 3"/><text x="98" y="36" font-size="11" font-weight="900" fill="#E8403B">5 m</text>`;
  else if (id === 'entree') g = WATER(46) + `<rect x="0" y="34" width="20" height="46" fill="#CFC6B8"/><path d="M14 32 Q50 0 76 44" fill="none" stroke="#F59A1B" stroke-width="2" stroke-dasharray="4 3"/>` + swimmerG(70, 40, 48) + `<path d="M78 46 l-6 -7 M84 46 l2 -9 M90 46 l7 -6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
  else if (id === 'virage') g = WATER(18) + `<rect x="104" y="18" width="16" height="62" fill="#CFC6B8"/>` + swimmerG(86, 44, 180, { legs:'tuck', arms:'side' }) + `<path d="M60 30 Q96 14 98 40 Q96 64 58 60" fill="none" stroke="#F59A1B" stroke-width="3"/><path d="M62 55 l-6 5 7 3" fill="none" stroke="#F59A1B" stroke-width="3"/>`;
  else if (id === 'immersion') g = WATER(18) + `<path d="M70 76 a14 14 0 0 1 28 0" fill="none" stroke="#222" stroke-width="3.5"/><rect x="0" y="76" width="120" height="4" fill="#7FC3EE"/>` + swimmerG(46, 40, 65, {});
  else if (id === 'remorquage') g = WATER(36) + `<g transform="translate(72 38) rotate(-8)"><rect x="-4" y="-6" width="30" height="12" rx="6" fill="#FFB300" stroke="#C77F00"/><circle cx="32" cy="-3" r="7" fill="#FFD54F" stroke="#C77F00"/></g>` + swimmerG(48, 42, 180, { arms:'side', kick:true });
  else g = WATER(30) + swimmerG(60, 33, 0, { arms:'stroke', kick:true });
  return `<svg class="sv-art" viewBox="0 0 120 80" style="width:${size * 1.5}px;height:${size}px" aria-hidden="true"><rect width="120" height="80" rx="10" fill="#EAF6FF"/>${g}</svg>`;
}
function pilCardHTML(P, big){
  return `<div class="card sv-pil"><div class="sv-pil-h">${pilArt(P.id, big ? 90 : 60)}<h3>${esc(P.n)}</h3></div>
    ${P.c ? `<h4>🏊 Ce que je dois faire</h4><ul class="sv-cont">${P.c.split('\n').filter(Boolean).map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
    <h4>👀 Ce que l'observateur regarde (oui / non, une fois par passage)</h4>
    <ol class="sv-crits">${P.cr.map(x => `<li><b>${esc(x.t)}</b>${x.o ? `<span>${esc(x.o)}</span>` : ''}</li>`).join('')}</ol></div>`;
}
function viewPdj(){
  const n = curLesson(), x = LP(n);
  setTop('📖 Piliers du jour', lessonLabel(n), backBtn());
  $('#main').innerHTML = `${x.obj ? `<div class="card"><div class="sv-eyebrow">Consignes de la leçon</div><p class="sv-obj">📌 ${esc(x.obj)}</p></div>` : ''}
    ${x.kind === 'test' ? `<div class="card sv-test">⏱️ <b>Test de vitesse de nage de sauveteur</b> : ${x.tdist} m sans obstacle (départ : ${esc(Store.ENTREES[Store.validEntree(x.tent)].label.toLowerCase())}). Ta vitesse devient ta cible pour les parcours.</div>` : ''}
    ${x.pil.length ? x.pil.map(pilier).filter(Boolean).map(P => pilCardHTML(P, true)).join('') : '<div class="card center muted">Pas de pilier pour cette leçon.</div>'}`;
}

/* =====================================================================
   10. Éditeur de parcours (repris de la V6.1, présenté avec le thème du socle)
   ===================================================================== */
let ED = null;
const T = Store.TYPES;
function openEditor(p, opts = {}){ ED = { draft:Store.clone(p), dirty:!!opts.isNew, toLesson:opts.toLesson || null, back:opts.back || 'parcours', sit:opts.sit || null }; go('editor'); }
function edNextId(){ return ED.draft.obstacles.flat().reduce((m, o) => Math.max(m, o.id), 0) + 1; }
function edRange(label, key, o, min, max){ return `<label class="sv-rg"><small>${label}</small><span><input type="range" min="${min}" max="${max}" step="1" value="${o[key]}" data-rg="${key}"><input type="number" min="${min}" max="${max}" step="1" value="${o[key]}" inputmode="numeric" data-rg="${key}"></span></label>`; }
function edWarn(){ const w = Store.warnings(ED.draft); return w.length ? w.map(x => `<li>${esc(x)}</li>`).join('') : (Store.countObstacles(ED.draft) ? '<li class="sv-ok">Parcours cohérent.</li>' : '<li>Ajoutez des obstacles dans les longueurs.</li>'); }
function edPreview(){ const cv = $('#ed-schema'); if (cv) Schema.render(cv, ED.draft, { theme:'light' }); const w = $('#ed-warn'); if (w) w.innerHTML = edWarn(); }
function viewEditor(){
  if (!ED) { UI.view = 'prof'; UI.profTab = 'parcours'; return render(); }
  const d = ED.draft;
  setTop('✎ ' + (d.name || 'Nouveau parcours'), 'Éditeur de parcours', `<button class="btn small" data-action="edCancel">✕ Annuler</button>`);
  $('#main').innerHTML = `<div class="sv-ed"><div class="sv-col">
      <div class="card"><label class="sv-lbl">Nom du parcours<input type="text" id="ed-name" maxlength="80" value="${esc(d.name)}" placeholder="ex. Niveau 2 — 2nde 4" style="width:100%"></label>
        <div class="form-row"><span>Longueurs de 25 m</span><span class="stepper"><button class="cbtn" data-action="edLen" data-d="-1" ${d.n <= 1 ? 'disabled' : ''}>−</button><b>${d.n}</b><button class="cbtn" data-action="edLen" data-d="1" ${d.n >= Store.MAX_LEN ? 'disabled' : ''}>+</button><span class="muted">${d.n * 25} m</span></span></div>
        <div class="form-row"><span>Entrée dans l'eau</span><span class="btn-row">${Store.ENTREE_ORDER.map(e => `<button class="btn small ${Store.validEntree(d.entree) === e ? 'primary' : ''}" data-action="edEntree" data-e="${e}">${esc(Store.ENTREES[e].short)}</button>`).join('')}</span></div>
        ${ED.sit ? '' : `<div class="form-row"><span>Difficulté de l'épreuve <small class="muted">${(g => g && !g.sure ? '(estimée : ' + CCF.NIV[g.niv].short + ')' : '')(CCF.guessNiv(d))}</small></span><span class="btn-row">${[0, 1, 2, 3].map(v => `<button class="btn small ${(d.niv || 0) === v ? 'primary' : ''}" data-action="edNiv" data-v="${v}" title="${v ? esc(CCF.NIV[v].txt) : 'Parcours d\'entraînement'}">${v ? CCF.NIV[v].short : '—'}</button>`).join('')}</span></div>`}
        ${d.obstacles.flat().some(o => o.type === 'mannequin') ? `<div class="form-row"><span>Mannequin</span><span class="btn-row">${Object.entries(Store.MQ).map(([k, l]) => `<button class="btn small ${d.mq === k ? 'primary' : ''}" data-action="edMq" data-v="${k}">${esc(l)}</button>`).join('')}</span></div>` : ''}</div>
      <div class="card"><canvas class="sv-schema" id="ed-schema"></canvas><ul class="sv-warn" id="ed-warn">${edWarn()}</ul></div>
      <div class="btn-row"><button class="btn green sv-big" data-action="edSave">✓ Enregistrer${ED.toLesson ? ' et ajouter à la leçon ' + ED.toLesson : ''}</button></div></div>
    <div class="sv-col">${d.obstacles.map((arr, i) => `<div class="card sv-len" data-li="${i}" style="--c:${PCOL[Math.floor(i / 2) % PCOL.length]}">
        <div class="sv-len-h"><span class="sv-lentag">${Store.lenLabel(i)}</span><span class="muted">${arr.length ? arr.length + ' obstacle' + (arr.length > 1 ? 's' : '') : 'Nage libre'} · ${i % 2 === 0 ? 'départ mur A →' : '← départ mur B'}</span></div>
        ${arr.map(o => { const ex = T[o.type].extra; return `<div class="sv-obsrow" data-id="${o.id}"><label class="sv-rg"><small>Obstacle</small><select data-k="type">${Store.TYPE_ORDER.map(t => `<option value="${t}" ${o.type === t ? 'selected' : ''}>${T[t].label}</option>`).join('')}</select></label>
          ${edRange('Placement (m)', 'dist', o, 0, 25)}${ex ? edRange(ex.label + ' (m)', ex.key, o, ex.key === 'depl' ? 1 : 0, 25) : '<span></span>'}
          <button class="btn small ghost" data-action="edDel" data-li="${i}" data-id="${o.id}" title="Supprimer">🗑</button></div>`; }).join('')}
        <button class="btn small ${arr.length >= Store.MAX_OBS_PER_LEN ? 'ghost' : ''}" data-action="edAdd" data-li="${i}" ${arr.length >= Store.MAX_OBS_PER_LEN ? 'disabled' : ''}>${arr.length >= Store.MAX_OBS_PER_LEN ? 'Maximum ' + Store.MAX_OBS_PER_LEN + ' obstacles' : '＋ Ajouter un obstacle'}</button></div>`).join('')}</div></div>`;
  requestAnimationFrame(edPreview);
  $('#ed-name').oninput = e => { d.name = e.target.value; ED.dirty = true; };
  $$('.sv-obsrow').forEach(row => {
    const li = +row.closest('.sv-len').dataset.li, o = d.obstacles[li].find(x => x.id === +row.dataset.id); if (!o) return;
    row.querySelector('[data-k="type"]').onchange = e => { o.type = e.target.value; delete o.depl; delete o.remorque; const ex = T[o.type].extra; if (ex) o[ex.key] = ex.def; ED.dirty = true; rerender(); };
    row.querySelectorAll('[data-rg]').forEach(inp => {
      inp.oninput = () => { let v = parseInt(inp.value, 10); if (!isFinite(v)) return; v = Math.max(+inp.min, Math.min(+inp.max, v)); o[inp.dataset.rg] = v;
        row.querySelectorAll(`[data-rg="${inp.dataset.rg}"]`).forEach(y => { if (y !== inp) y.value = v; }); ED.dirty = true; edPreview(); };
      inp.onchange = () => { const b = d.obstacles[li].map(x => x.id).join(); d.obstacles[li].sort((a, c) => a.dist - c.dist); if (b !== d.obstacles[li].map(x => x.id).join()) rerender(); };
    });
  });
}

/* =====================================================================
   11. Espace enseignant : bibliothèque, piliers, programmation de la leçon
   ===================================================================== */
/* v1.5 du socle : Préparer le cycle · Mes leçons (outils de la leçon, dans l'ordre) · Suivi et bilans */
PTABS.parcours = { n:'Bibliothèque de parcours', ico:'🗺️' };
PTABS.piliers = { n:'Banque de piliers', ico:'🏛️' };
PTABS.lecon.n = 'Programmer la leçon';
PTABS.svPar = { n:'Parcours du jour', ico:'🗺️' };
PTABS.svAuto = { n:'Temps d\'autonomie', ico:'🧭' };
PTABS.svAnim = { n:'Animation du parcours', ico:'🏊' };
PTABS.svPdj = { n:'Piliers du jour', ico:'📖' };
PSECT.prep.tabs.push('parcours', 'piliers');
Object.defineProperty(PSECT.prep, 'sub', { value:'Élèves · groupes · leçons et réglages · cibles · parcours · piliers', writable:true });
{ const T = PSECT.jour.tabs; T.splice(T.indexOf('lecon') + 1, 0, 'svPar', 'svAuto'); T.splice(T.indexOf('qr') + 1, 0, 'svAnim', 'svPdj'); }
const _tabOK = tabOK;
/* Test S1 : pas de « Parcours du jour » (le test se nage sans obstacle) */
const tabOK2 = k => k === 'svPar' ? !isTest(curLesson()) : _tabOK(k);

function profParcours(){
  const L = Store.library(), n = curLesson(), inL = id => LP(n).par.some(p => p.id === id);
  const card = (p, user) => `<div class="card sv-lib">${thumb(p)}<div><b>${esc(p.name)}</b><div class="muted small">${p.n} longueur${p.n > 1 ? 's' : ''} · ${esc(Store.summary(p))}</div></div>
    <div class="btn-row"><button class="btn small" data-action="svAnimLib" data-pid="${esc(p.id)}">▶ Voir</button>
      ${user ? `<button class="btn small" data-action="svEdit" data-pid="${esc(p.id)}">✎ Modifier</button>` : ''}<button class="btn small ghost" data-action="svDup" data-pid="${esc(p.id)}">⧉ Dupliquer</button>
      ${isTest(n) ? '' : `<button class="btn small ${inL(p.id) ? 'green' : 'primary'}" data-action="svToLesson" data-pid="${esc(p.id)}">${inL(p.id) ? '✓ Leçon ' + n : '＋ Leçon ' + n}</button>`}
      ${user ? `<button class="btn small ghost" data-action="svDelLib" data-pid="${esc(p.id)}">🗑</button>` : ''}</div></div>`;
  return `<div class="card"><div class="btn-row"><button class="btn primary" data-action="svNew">＋ Nouveau parcours</button>
      <label class="btn">📂 Importer (.json)<input type="file" id="sv-imp" accept=".json,application/json" multiple hidden></label>
      <button class="btn" data-action="svExport" ${L.user.length ? '' : 'disabled'}>💾 Exporter mes parcours</button></div>
    <p class="muted">Les parcours de la V6 présents sur cet appareil ont été repris automatiquement. Fichiers .json de la V4c / V5 / V6 acceptés.</p></div>
    <h3>Mes parcours</h3><div class="sv-libgrid">${L.user.map(p => card(p, true)).join('') || '<div class="card muted">Aucun parcours personnel pour l\'instant.</div>'}</div>
    <h3 style="margin-top:16px">Modèles</h3><div class="sv-libgrid">${L.builtins.map(p => card(p, false)).join('')}</div>`;
}
function profPiliers(){
  return `<div class="card"><p class="muted" style="margin:0">Un pilier = un nom, des contenus (ce que l'élève doit faire) et 3 critères avec leur observable (ce que l'observateur voit : oui / non). Les piliers programmés dans une leçon sont envoyés aux tablettes avec le QR de la leçon.</p></div>
    ${piliers().map(P => `<div class="sv-pilwrap">${pilCardHTML(P, false)}<div class="btn-row"><button class="btn small" data-action="svPilEdit" data-id="${P.id}">✎ Modifier</button>${pilStore()[P.id] ? `<button class="btn small ghost" data-action="svPilReset" data-id="${P.id}">↺ Texte par défaut</button>` : ''}</div></div>`).join('')}`;
}
/* ---------- ✏️ Programmer la leçon : réglages du socle + type, piliers, consignes ---------- */
function progHTML(){
  const n = curLesson(), x = LP(n), test = x.kind === 'test';
  return `<div class="card sv-prog"><h3>Déroulement de la leçon ${n}</h3>
    <div class="form-row"><span>Type de leçon</span><span class="btn-row"><button class="btn small ${!test ? 'primary' : ''}" data-action="svKind" data-k="parcours">🏊 Parcours</button><button class="btn small ${test ? 'primary' : ''}" data-action="svKind" data-k="test">⏱️ Test S1</button></span></div>
    ${test ? `<div class="form-row"><span>Distance du test</span><span class="btn-row">${TEST_DISTS.map(d => `<button class="btn small ${x.tdist === d ? 'primary' : ''}" data-action="svTdist" data-d="${d}">${d} m</button>`).join('')}</span></div>
      <div class="form-row"><span>Départ</span><span class="btn-row">${Store.ENTREE_ORDER.map(e => `<button class="btn small ${x.tent === e ? 'primary' : ''}" data-action="svTent" data-e="${e}">${esc(Store.ENTREES[e].short)}</button>`).join('')}</span></div>
      <p class="muted">Chaque élève nage ${x.tdist} m sans obstacle : sa vitesse devient sa <b>vitesse de nage de sauveteur</b>, c'est-à-dire sa cible sur les parcours des leçons suivantes.</p>
      <div class="btn-row"><button class="btn orange" data-action="svTestTargets">🎯 Vitesses de ce test → cibles</button></div>` : ''}
    <div class="form-row"><span>Objectif / consignes <small class="muted">(transmis aux tablettes)</small></span><button class="btn small" data-action="svObj">${esc(x.obj || '—')} ✎</button></div>
    <div><b>Piliers observés</b> <small class="muted">(l'observateur en choisit un à chaque passage)</small>
      <div class="sv-chips">${piliers().map(P => `<button class="chip ${x.pil.includes(P.id) ? 'on' : ''}" data-action="svPil" data-id="${P.id}">${esc(P.n)}</button>`).join('')}</div></div>
    <div class="form-row"><span>🧭 Temps d'autonomie <small class="muted">(chaque élève travaille sa situation)</small></span><button class="btn small ${x.au.on ? 'green' : ''}" data-action="svAuOn">${x.au.on ? '✓ Prévu' : 'Non'}</button></div></div>`;
}
const _profLecon = profLecon;
profLecon = function(){
  const n = curLesson(), nx = isTest(n) ? ['svAuto', '🧭 Suivant : temps d\'autonomie'] : ['svPar', '🗺️ Suivant : parcours du jour'];
  return _profLecon().replace("Nombre d'essais par élève", 'Nombre de passages par élève').replace(/<div class="flow-next">[\s\S]*$/, '') + progHTML() + flowNext(nx[0], nx[1]);
};
/* ---------- 🗺️ Parcours du jour et attribution P1 / P2… ---------- */
function parDuJourHTML(){
  const n = curLesson(), x = LP(n), st = sortedStudents();
  if (x.kind === 'test') return `<div class="card center"><b>⏱️ Leçon Test S1</b> : ${x.tdist} m sans obstacle, pas de parcours à choisir.</div>` + flowNext('svAuto', '🧭 Suivant : temps d\'autonomie');
  let h = `<div class="card"><div class="btn-row spread"><h3 style="margin:0">Parcours de la leçon ${n}</h3><span class="btn-row"><button class="btn small" data-action="svAddPar">＋ De la bibliothèque</button><button class="btn small primary" data-action="svNewPar">＋ Créer un parcours</button></span></div>
    ${x.par.length ? `<div class="sv-grid">${x.par.map((p, i) => `<div class="sv-pcard" style="--pc:${PCOL[i % PCOL.length]}">${thumb(p)}<b><span class="sv-pn">P${i + 1}</span> ${esc(p.name)}</b><small>${p.n * 25} m · ${esc(Store.summary(p))}${(g => g ? ' · ' + CCF.NIV[g.niv].short + (g.sure ? '' : ' ?') : '')(CCF.guessNiv(p))}</small>
      <small><b>${st.filter(s => x.asg[s.id] === p.id).length}</b> élève(s) attribué(s)</small><span class="btn-row"><button class="btn small" data-action="svAnimDay" data-i="${i}">▶ Voir</button><button class="btn small ghost" data-action="svEditDay" data-pid="${esc(p.id)}">✎</button><button class="btn small ghost" data-action="svRmPar" data-pid="${esc(p.id)}">✕ Retirer</button></span></div>`).join('')}</div>`
      : '<p class="muted">Aucun parcours : ajoutez-en un (sans parcours, les tablettes proposeront les modèles).</p>'}</div>`;
  if (x.par.length > 1 && st.length) h += `<div class="card"><h3>🧭 Qui fait quel parcours ?</h3><p class="muted">« Au choix » : le parcours se choisit au chrono. Sinon il se sélectionne tout seul pour l'élève.</p>
    <div class="btn-row"><b>Tout le monde :</b><button class="chip" data-action="svAsgAll" data-pid="">Au choix</button>${x.par.map((p, i) => `<button class="chip" data-action="svAsgAll" data-pid="${esc(p.id)}"><span class="dot" style="background:${PCOL[i % PCOL.length]}"></span>P${i + 1}</button>`).join('')}</div>
    <div class="sv-asg">${st.map(s => `<div class="sv-asg-r">${band(s.id).replace('class="band"', 'class="band inl"')}<span class="st-n">${esc(nameOf(s.id))}</span><span class="btn-row">
      <button class="chip ${!x.asg[s.id] ? 'on' : ''}" data-action="svAsg" data-sid="${s.id}" data-pid="">Au choix</button>${x.par.map((p, i) => `<button class="chip ${x.asg[s.id] === p.id ? 'on' : ''}" data-action="svAsg" data-sid="${s.id}" data-pid="${esc(p.id)}"><span class="dot" style="background:${PCOL[i % PCOL.length]}"></span>P${i + 1}</button>`).join('')}</span></div>`).join('')}</div></div>`;
  return h + flowNext('svAuto', '🧭 Suivant : temps d\'autonomie');
}
/* ---------- 📅 Paramètres du cycle : vue d'ensemble de la programmation ---------- */
function cycleOverview(){
  const N = S.settings.nbLessons;
  return `<div class="card"><h3>📅 Programmation du cycle</h3><p class="muted">Touchez une leçon pour la programmer (type, piliers, parcours, temps d'autonomie).</p>
    <div class="scroll-x"><table class="tbl sv-cyc"><thead><tr><th>Leçon</th><th>Type</th><th>Piliers</th><th>Parcours</th><th>🧭 Autonomie</th><th>État</th></tr></thead><tbody>
    ${Array.from({ length:N }, (_, i) => i + 1).map(l => { const x = LP(l), L = lesson(l);
      return `<tr><td class="nm"><button class="lnk" data-action="openLesson" data-n="${l}" data-tab="lecon">${l}${L.title ? ' · ' + esc(L.title) : ''}${L.ev ? ' 📝' : ''}</button></td>
        <td>${x.kind === 'test' ? `⏱️ Test S1 · ${x.tdist} m` : '🏊 Parcours'}</td><td>${x.pil.map(id => esc(pilier(id)?.n || id)).join(', ') || '—'}</td>
        <td>${x.kind === 'test' ? '—' : x.par.map((p, j) => `P${j + 1} ${esc(p.name)}`).join('<br>') || '<span class="muted">à choisir</span>'}</td><td>${x.au.on ? '✓' : '—'}</td><td>${lessonStatus(l).t}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}
const _profLecons = profLecons;
profLecons = function(){ return _profLecons().replace("Nombre d'essais par élève", 'Nombre de passages par élève') + cycleOverview(); };
const _viewProf = viewProf;
viewProf = function(){
  const t = UI.profTab, F = { parcours:profParcours, piliers:profPiliers, svPar:parDuJourHTML, svAuto:profAuto, afl1:profAfl1, afl2:profAfl2 }[t];
  if (F && sectOf(t)) return sectHeader(sectOf(t)) + F();
  return _viewProf();
};
/* outils de la leçon (🧰) : on ajoute la programmation sauvetage dans l'ordre du déroulement */
const _profHub = profHub;
profHub = function(){
  const n = curLesson(), x = LP(n), h = _profHub();
  const b = (tab, ico, t, sub) => tabOK2(tab) ? `<button class="hub-btn" data-action="tab" data-tab="${tab}"><span class="ico">${ico}</span><b>${t}</b><small>${sub}</small></button>` : '';
  const add = b('svPar', '🗺️', 'Parcours du jour', x.par.length ? x.par.map((p, i) => 'P' + (i + 1) + ' ' + esc(p.name)).join(' · ') : 'à choisir dans la bibliothèque')
    + b('svAuto', '🧭', 'Temps d\'autonomie', x.au.on ? '✓ prévu · ' + autoCount(n) + ' essai(s) reçu(s)' : 'non prévu dans cette leçon');
  const anim = b('svAnim', '🏊', 'Animation du parcours', 'à projeter ou montrer aux élèves') + b('svPdj', '📖', 'Piliers du jour', x.pil.length ? x.pil.map(id => esc(pilier(id)?.n || id)).join(' · ') : 'aucun pilier');
  return h.replace(/(<button class="hub-btn[^"]*" data-action="tab" data-tab="appel">)/, add + '$1').replace(/(<button class="hub-btn[^"]*" data-action="tab" data-tab="saisie">)/, anim + '$1')
    .replace(/(data-tab="lecon"><span class="ico">✏️<\/span><b>)[^<]*/, `$1Programmer la ${LECON}`)
    .replace(/(data-tab="lecon">[\s\S]*?<small>)/, `$1${isTest(n) ? '⏱️ Test S1 · ' : '🏊 Parcours · '}${x.pil.length ? x.pil.length + ' pilier(s) · ' : ''}`).replace(/(\d+) essai\(s\)/, '$1 passage(s)');
};
/* tuiles « Mes leçons » : repère ⏱️ des leçons Test S1 */
const _lessonTile = lessonTile;
lessonTile = function(n){ return _lessonTile(n).replace('</b><small>', isTest(n) ? ' ⏱️</b><small>' : '</b><small>'); };
const _afterProf = afterProf;
afterProf = function(){ _afterProf();
  const imp = $('#sv-imp'); if (imp) imp.onchange = async e => { const files = [...e.target.files]; e.target.value = ''; let ok = 0;
    for (const f of files) { try { const j = JSON.parse(await f.text()); (Array.isArray(j) ? j : [j]).forEach(it => { const p = Store.normalize(it); p.builtin = false; if (Store.findParcours(p.id)?.builtin) p.id = Store.uid(); Store.saveToLibrary(p); ok++; }); } catch(err){ toast('⚠️ Import impossible : ' + f.name); } }
    if (ok) { toast(`✓ ${ok} parcours importé(s)`); rerender(); } };
  if (UI.profTab === 'lecons') $$('[data-action="setLesson"]').forEach(b => { if (isTest(+b.dataset.n) && !b.textContent.includes('⏱️')) b.insertAdjacentText('beforeend', ' ⏱️'); });
};

/* ---------- Accueil tablette élève : Parcours du jour / Piliers du jour ---------- */
const _viewHomeEleve = viewHomeEleve;
viewHomeEleve = function(){
  const h = _viewHomeEleve(); if (!S.students.length) return h.replace('<button class="btn ghost small" data-action="unlock">', '<button class="btn orange" data-action="go" data-view="train">🎯 Mon entraînement</button><button class="btn ghost small" data-action="unlock">');
  const au = LP(curLesson()).au;
  const add = `${au.on ? `<button class="btn orange sv-big sv-au-b" data-action="go" data-view="train">🧭 Temps d'autonomie : ma situation de travail${au.txt ? `<small>${esc(au.txt)}</small>` : ''}</button>` : ''}<div class="btn-row sv-home"><button class="btn primary" data-action="go" data-view="anim">🏊 Parcours du jour</button><button class="btn primary" data-action="go" data-view="pdj">📖 Piliers du jour</button><button class="btn orange" data-action="go" data-view="train">🎯 Mon entraînement</button></div>`;
  const i = h.indexOf('<button class="btn ghost small" data-action="unlock">');
  return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i);
};

/* =====================================================================
   15. Épreuve (AFL1) : pénalités au chrono, barème, diagnostic des passages
   ===================================================================== */
const PIL_AT = { alignement:['glisse'], regard:['glisse'], coulee:['virage', 'entree'], entree:['entree'], virage:['virage'], immersion:['immersion'], remorquage:['remorquage', 'ramassage'] };
const PEN_K = [['❌', 'Manqué'], ['✋', 'Saisi'], ['🫱', 'Mauvaise prise'], ['🫧', 'Voies resp. immergées']];
const ccfStore = () => (S.ccf = S.ccf || {});            // tablette enseignant : { sid: { dep, lec } }
const sexOf = sid => student(sid)?.sx || (ROOT.me && ROOT.me.cid === S.id && ROOT.me.sid === sid ? ROOT.me.sx : null) || null;
const depOf = sid => ccfStore()[sid]?.dep ?? S.depR?.[sid] ?? null;
const nonTest = () => Array.from({ length:S.settings.nbLessons }, (_, i) => i + 1).filter(n => !isTest(n));
function evalLessons(){ const all = nonTest(), ev = all.filter(n => lesson(n).ev); return ev.length ? ev : all; }

/* ---------- chrono : pénalités sur l'obstacle en cours ---------- */
const chTotal = c => c.finished ? c.total : (CH.s.taps.length ? CH.s.taps[CH.s.taps.length - 1] : 0);
const peList = c => c.obstacles.map((x, i) => CH.pe && CH.pe[i] && CH.pe[i].some(Boolean) ? CH.pe[i].slice() : 0);
function syncFaults(){ const c = Chrono.compute(CH.s), q = CCF.penOf(peList(c)); CH.s.faults = q.m + q.s; CH.saved = false; }
function curObs(c){
  const L = c.obstacles; if (!L.length) return -1;
  const nx = c.next;
  if (nx && nx.kind === 'obsEnd') return L.findIndex(x => x.li === nx.li && x.o.id === nx.obsId);
  let last = -1; L.forEach((x, i) => { if (x.end != null) last = i; });
  return last >= 0 ? last : 0;
}
function chX(c){
  const w = swimCalc(c);
  return { p:CH.s.parcours.id, oi:CH.oid || null, pi:CH.pi || null, t:CH.test ? 1 : 0, to:CH.s.timeObstacles ? 1 : 0,
    l:c.lengths.map(l => ds(l.dur)), o:c.obstacles.map(o => ds(o.dur)), dd:achievedList(c), sd:w.sd, st:ds(w.swt),
    pe:peList(c), nv:CH.nv || null, raw:ds(chTotal(c)) };
}
function chInfo(c){
  const x = chX(c), p = CH.s.parcours, raw = chTotal(c) / 1000, P = CH.pi ? pilier(CH.pi) : null;
  const pil = P ? CH.ob.map((v, i) => v === 0 ? { pid:P.id, ci:i, d:`${P.n} : ${P.cr[i].t}`, a:PIL_AT[P.id] || [] } : null).filter(Boolean) : [];
  const issues = CCF.diagnose(p, x, { target:targetOf(CH.sid, fieldById('vit')), pil });
  return { p, x, raw, issues, E:CCF.evalPassage(p, x, raw, { sx:sexOf(CH.sid), dep:depOf(CH.sid), reg:issues.some(i => i.c === 'reg') }) };
}
function penToolsHTML(c, locked){
  const i = CH.test ? -1 : curObs(c), x = i >= 0 ? c.obstacles[i] : null, a = x ? (CH.pe[i] || [0, 0, 0, 0]) : null, tot = CCF.penOf(peList(c)).n, ab = CH.nv === 'ab';
  const tools = `<div class="btn-row sv-tools"><button class="btn ghost" data-action="svUndo" ${locked || ab ? '' : 'disabled'}>↶ Annuler le dernier</button><button class="btn ghost" data-action="svReset" ${locked || tot ? '' : 'disabled'}>↺ Recommencer</button>${c.started && !c.finished && !ab ? '<button class="btn ghost" data-action="svAbandon">🏳️ Abandon</button>' : ''}</div>`;
  if (!x || c.finished || ab) return tools;
  const js = x.o.type === 'mannequin' ? [2, 3] : [0, 1];
  return `<div class="card sv-pen"><div class="sv-pen-h">⚠️ Pénalités <small class="muted">· ${esc(Store.TYPES[x.o.type].short)} · ${esc(Store.lenLabel(x.li))} à ${x.o.dist} m</small>${tot ? ` <span class="pill strong">${tot} × 5 s</span>` : ''}</div>
    <div class="btn-row">${js.map(j => `<span class="sv-penb"><button class="btn ${a[j] ? 'red' : 'orange'}" data-action="svPen" data-i="${i}" data-j="${j}" data-d="1">${PEN_K[j][0]} ${PEN_K[j][1]}${a[j] ? ' <b>' + a[j] + '</b>' : ''}</button>${a[j] ? `<button class="cbtn" data-action="svPen" data-i="${i}" data-j="${j}" data-d="-1">−</button>` : ''}</span>`).join('')}</div>${tools}</div>`;
}
function penGridHTML(c){
  if (CH.test || !c.obstacles.length) return '';
  const mq = c.obstacles.some(x => x.o.type === 'mannequin');
  return `<div class="sv-pgrid"><div class="sv-eyebrow">✅ Validation des obstacles (observateur) · 5 s par pénalité</div>${c.obstacles.map((x, i) => { const a = CH.pe[i] || [0, 0, 0, 0];
    return `<div class="sv-pg-r"><span><b>${esc(Store.TYPES[x.o.type].short)}</b> <small class="muted">${esc(Store.lenLabel(x.li))} · ${x.o.dist} m</small></span><span class="btn-row">${x.o.type === 'mannequin'
      ? [2, 3].map(j => `<span class="sv-pc2"><small>${PEN_K[j][0]} ${PEN_K[j][1]}</small><span class="stepper"><button class="cbtn" data-action="svPen" data-i="${i}" data-j="${j}" data-d="-1" ${a[j] ? '' : 'disabled'}>−</button><b>${a[j]}</b><button class="cbtn" data-action="svPen" data-i="${i}" data-j="${j}" data-d="1">+</button></span></span>`).join('')
      : `<button class="chip ${!a[0] && !a[1] ? 'on' : ''}" data-action="svPenSet" data-i="${i}" data-v="">✓ Réussi</button><button class="chip ${a[1] ? 'on' : ''}" data-action="svPenSet" data-i="${i}" data-v="1">✋ Saisi</button><button class="chip ${a[0] ? 'on' : ''}" data-action="svPenSet" data-i="${i}" data-v="0">❌ Manqué</button>`}</span></div>`; }).join('')}
    ${mq ? `<div class="btn-row" style="margin-top:8px"><button class="chip ${CH.nv === 'nr' ? 'on' : ''}" data-action="svNv" data-v="nr">⛔ Mannequin non ramené</button><button class="chip ${CH.nv === 'vi' ? 'on' : ''}" data-action="svNv" data-v="vi">⛔ Voies resp. toujours immergées</button></div>` : ''}</div>`;
}

/* ---------- barème et diagnostic d'un passage enregistré ---------- */
function parOfPass(n, x){ if (!x || !x.p) return null; return parsOf(n).find(p => p.id === x.p) || LP(n).par.find(p => p.id === x.p) || Store.findParcours(x.p) || null; }
function pilIssues(n, sid, k, x){
  const r = res(n, sid); if (!x || !x.pi || !r) return [];
  const P = pilier(x.pi), a = r.v['P_' + x.pi]?.[k]; if (!P || !Array.isArray(a)) return [];
  return a.map((v, i) => v === 0 ? { pid:P.id, ci:i, d:`${P.n} : ${P.cr[i] ? P.cr[i].t : ''}`, a:PIL_AT[P.id] || [] } : null).filter(Boolean);
}
function passInfo(n, sid, k){
  const r = res(n, sid), x = r && r.x && r.x[k]; if (!x || x.t) return null;     // pas de barème pour le Test S1
  const p = parOfPass(n, x); if (!p) return null;
  const raw = x.raw != null ? x.raw / 10 : rawVal(n, sid, fieldById('tps'), k); if (raw == null) return null;
  const issues = CCF.diagnose(p, x, { target:targetOf(sid, fieldById('vit')), pil:pilIssues(n, sid, k, x) });
  const B = CCF.base(p, x, raw, issues.some(i => i.c === 'reg'));
  return { n, k, p, x, raw, B, E:CCF.score(B, { sx:sexOf(sid), dep:depOf(sid) }), issues };
}
function bestPass(sid, ls){
  let best = null;
  (ls || nonTest()).forEach(n => { for (let k = 0; k < tries(n); k++) { const I = passInfo(n, sid, k); if (!I) continue;
    const sc = I.E.sub8 ?? -1, bs = best ? (best.E.sub8 ?? -1) : -2;
    if (!best || sc > bs || (sc === bs && (I.E.t150 ?? 1e9) < (best.E.t150 ?? 1e9))) best = I; } });
  return best;
}
function aggIssues(lists){
  const m = {};
  lists.forEach(L => L.forEach(i => { const key = CCF.packIssue(i); const e = m[key] = m[key] || Object.assign({}, i, { nb:0, s:0 }); e.nb++; e.s += i.s; }));
  return Object.values(m).sort((a, b) => b.s - a.s);
}
function latestIssues(sid){   // manques de la dernière leçon où l'élève a des passages
  for (const n of nonTest().reverse()) { const L = []; for (let k = 0; k < tries(n); k++) { const I = passInfo(n, sid, k); if (I) L.push(I); }
    if (L.length) return { n, list:aggIssues(L.map(I => I.issues)) }; }
  return null;
}
function issueTxt(i, p){
  const I = CCF.ISSUES[i.c] || { t:i.c }; let where = '';
  if (p && i.oi != null) { const q = CCF.flat(p)[i.oi]; if (q) where = `${Store.TYPES[q.o.type].short} · ${Store.lenLabel(q.li)} à ${q.o.dist} m`; }
  else if (i.li != null) where = Store.lenLabel(i.li);
  if (i.c === 'pil') { const P = pilier(i.pid); return { t:i.d || (P ? `${P.n} : ${P.cr[i.ci] ? P.cr[i.ci].t : ''}` : I.t), where:'', det:'' }; }
  return { t:I.t, where, det:i.d || '' };
}
function issuesHTML(list, p, max = 6){
  if (!list || !list.length) return '<p class="sv-ok">✓ Aucun manque repéré.</p>';
  const top = Math.max(...list.map(i => i.s), 1);
  return `<ol class="sv-iss">${list.slice(0, max).map(i => { const T = issueTxt(i, p), at = i.a.length ? i.a : (i.pid ? PIL_AT[i.pid] || [] : []);
    return `<li><div><b>${esc(T.t)}</b>${T.where ? ` <span class="muted">· ${esc(T.where)}</span>` : ''}${T.det ? ` <span class="pill">${esc(T.det)}</span>` : ''}${i.nb > 1 ? ` <span class="pill">${i.nb} fois</span>` : ''}</div>
      ${i.s >= 0.5 ? `<span class="sv-lost"><i style="width:${Math.max(4, Math.round(i.s / top * 100))}%"></i><em>≈ ${fmtN(i.s, 1)} s</em></span>` : ''}
      ${at.length ? `<small class="muted">Atelier conseillé : ${at.map(a => esc(atelier(a)?.n || a)).join(' ou ')}</small>` : ''}</li>`; }).join('')}</ol>`;
}
const degChip = (d, txt) => `<span class="sv-deg sv-d${d}">Degré ${d}${txt ? ' · ' + esc(txt) : ''}</span>`;
function baremeHTML(E, sid){
  if (!E) return '';
  const sx = sexOf(sid), N = E.niv ? CCF.NIV[E.niv] : null, rows = [];
  rows.push(`<div class="sv-bl"><span>Parcours</span><b>${N ? `${N.short}${E.sure ? '' : ' <small class="muted">(estimé)</small>'} · coef ${fmtN(N.coef, 1)}` : 'Entraînement'}</b><small>${N ? esc(N.txt) : 'pas un parcours de l’épreuve : temps ramené à 150 m'}</small></div>`);
  rows.push(`<div class="sv-bl"><span>Temps retenu</span><b>${CCF.fmtT(E.tR)}</b><small>${E.pen.n ? `${CCF.fmtT(E.raw)} + ${E.pen.n} pénalité${E.pen.n > 1 ? 's' : ''} × 5 s` : 'aucune pénalité'}</small></div>`);
  if (E.est && E.t150 != null) rows.push(`<div class="sv-bl"><span>Sur 150 m</span><b>≈ ${CCF.fmtT(E.t150)}</b><small>estimation à la même allure</small></div>`);
  if (!sx) rows.push(`<div class="sv-bl"><span>Degré du temps</span><b class="muted">F ou G ?</b><small>${isProf() ? 'à indiquer dans Classe & élèves' : 'indique F ou G dans 🎯 Mon entraînement'}</small></div>`);
  else if (E.tDeg) rows.push(`<div class="sv-bl"><span>Temps (${sx === 'F' ? 'filles' : 'garçons'})</span><b>${degChip(E.tDeg, CCF.T_TXT[sx][E.tDeg - 1])}</b><small>${E.tPts != null ? `${fmtN(CCF.DEG_PTS[E.tDeg - 1], 1)} × coef ${fmtN(E.coef, 1)} = <b>${CCF.fmtP(E.tPts)} pt</b>` : E.est ? 'repère à 150 m' : ''}</small></div>`);
  if (E.lecDeg) rows.push(`<div class="sv-bl"><span>Choix et conduite de l’itinéraire</span><b>${degChip(E.lecDeg)}</b><small>${esc(CCF.LEC[E.lecDeg - 1].n)} · <b>${CCF.fmtP(E.lecPts)} pt</b>${E.lecDeg !== E.lecAuto ? ' (enseignant)' : ''}</small></div>`);
  if (N && !E.est) rows.push(`<div class="sv-bl"><span>Déplacement</span><b>${E.dep != null ? CCF.fmtP(E.dep) + ' / 4' : '… / 4'}</b><small>${E.dep != null ? esc(CCF.DEP[CCF.depDeg(E.dep) - 1].n) : 'observé par l’enseignant'}</small></div>`);
  const head = E.nv ? `<div class="sv-nv">⛔ Épreuve non validée : ${esc(CCF.NV[E.nv])}</div>` : E.decl ? `<div class="sv-nv">⚠️ Plus de 2 obstacles manqués : parcours déclassé en ${E.nivEff >= 1 ? CCF.NIV[E.nivEff].short : 'difficulté inférieure'}</div>` : '';
  const tot = E.note != null ? `<div class="sv-btot">AFL1 estimée : <b>${CCF.fmtP(E.note)} / 12</b></div>` : E.sub8 != null ? `<div class="sv-btot">Itinéraire + temps : <b>${CCF.fmtP(E.sub8)} / 8</b> <small>(+ déplacement sur 4)</small></div>` : '';
  const nx = sx && E.gap != null ? `<div class="sv-next">🎯 Pour le degré ${E.tDeg + 1} du temps : gagner <b>${fmtN(E.gap, 1)} s</b>${E.est ? ' sur ce parcours' : ` (temps à battre : ${CCF.fmtT(E.next)})`}</div>` : sx && E.tDeg === 4 ? '<div class="sv-next">🏆 Degré 4 du temps atteint</div>' : '';
  return `<div class="sv-bcard"><div class="sv-eyebrow">📏 Barème de l’épreuve (AFL1)</div>${head}<div class="sv-bgrid">${rows.join('')}</div>${tot}${nx}</div>`;
}
function passMini(n, sid, k){
  const I = passInfo(n, sid, k); if (!I) return '';
  const E = I.E, top = I.issues[0];
  return `<div class="sv-mini">${E.niv ? `<span class="pill strong">${CCF.NIV[E.niv].short}${E.sure ? '' : '?'}</span>` : ''}<span class="pill">⏱️ retenu ${CCF.fmtT(E.tR)}${E.est && E.t150 ? ' · ≈ ' + CCF.fmtT(E.t150) + ' / 150 m' : ''}</span>
    ${E.tDeg ? degChip(E.tDeg) : ''}${E.sub8 != null ? `<span class="pill">${CCF.fmtP(E.sub8)} / 8</span>` : ''}${top ? `<span class="muted small">🔍 ${esc(issueTxt(top, I.p).t)}</span>` : ''}
    <button class="btn small" data-action="svAna" data-sid="${sid}" data-n="${n}" data-k="${k}">🔍 Analyse</button></div>`;
}
function segHTML(I){
  const L = CCF.flat(I.p), x = I.x;
  return `<div class="scroll-x"><table class="tbl sv-seg"><thead><tr><th>Partie</th><th>Temps</th><th>Remarque</th></tr></thead><tbody>${Array.from({ length:I.p.n }, (_, li) => {
    const ob = L.map((q, i) => ({ q, i })).filter(e => e.q.li === li);
    return `<tr class="sv-len-r"><td>${esc(Store.lenLabel(li))}</td><td>${x.l && x.l[li] != null ? fmtS(x.l[li] / 10) : '—'}</td><td></td></tr>` + ob.map(e => {
      const pe = x.pe && x.pe[e.i], pn = pe ? PEN_K.map((t, j) => pe[j] ? (pe[j] > 1 ? pe[j] + ' × ' : '') + t[1].toLowerCase() : '').filter(Boolean).join(', ') : '', pl = CCF.plannedOf(e.q.o);
      return `<tr><td>↳ ${esc(Store.TYPES[e.q.o.type].short)} ${e.q.o.dist} m</td><td>${x.o && x.o[e.i] != null ? fmtS(x.o[e.i] / 10) : '—'}</td><td>${pn ? `<span class="sv-ko">${esc(pn)}</span>` : ''}${x.dd && x.dd[e.i] != null && x.dd[e.i] < pl ? ` <span class="sv-ko">${x.dd[e.i]} / ${pl} m</span>` : ''}</td></tr>`; }).join(''); }).join('')}</tbody></table></div>`;
}
function showAnalysis(I, sid){
  const m = modal(`<h2>🔍 ${esc(nameOf(sid))} <small class="muted">· ${esc(lessonLabel(I.n))} · passage ${I.k + 1}</small></h2><div class="muted">🗺️ ${esc(I.p.name)} · ${I.p.n * 25} m</div>
    ${baremeHTML(I.E, sid)}<h3>Où le temps se perd</h3>${issuesHTML(I.issues, I.p, 10)}<details><summary><b>Temps détaillés</b></summary>${segHTML(I)}</details>
    <div class="btn-row spread" style="margin-top:12px">${!isProf() ? '<button class="btn orange" data-n>🎯 Travailler ces manques</button>' : '<span></span>'}<button class="btn primary" data-x>Fermer</button></div>`, { wide:true });
  m.querySelector('[data-x]').onclick = closeModal;
  const b = m.querySelector('[data-n]'); if (b) b.onclick = () => { closeModal(); ROOT.me = { cid:S.id, sid, sx:sexOf(sid) || undefined }; save(); newSit(I.issues.slice(0, 3).map(pbCode)); };
}

/* ---------- ce que la leçon transmet aux tablettes et téléphones ---------- */
function seanceCCF(){
  const list = sortedStudents(), A = afl2(), out = { g:{}, dep:{}, dg:{}, fb:{} };
  list.forEach(s => {
    if (s.sx) out.g[s.id] = s.sx;
    const d = ccfStore()[s.id]?.dep; if (d != null) out.dep[s.id] = d;
    const b = bestPass(s.id), li = latestIssues(s.id);
    if (b || li) out.dg[s.id] = [b ? [b.n, b.k, ...CCF.packBase(b.B)] : 0, li ? li.n : 0, li ? li.list.slice(0, 6).map(i => CCF.packIssue(i) + '~' + i.nb + '~' + Math.round(i.s)) : []];
    const fb = Object.values(S.sits?.[s.id] || {}).filter(x => A.ev[x.id]).sort((a, c) => (a.ts || 0) - (c.ts || 0)).slice(-3).map(x => [x.id, A.ev[x.id].lv, (A.ev[x.id].c || '').slice(0, 160)]);
    if (fb.length) out.fb[s.id] = fb;
  });
  return out;
}
/* sur la tablette ou le téléphone de l'élève : barème et manques reçus avec la leçon */
function dgOf(sid){
  const d = S.dg && S.dg[sid]; if (!d) return null;
  const B = d[0] ? CCF.unpackBase(d[0].slice(2)) : null;
  return { n:d[0] ? d[0][0] : null, k:d[0] ? d[0][1] : null, E:B ? CCF.score(B, { sx:sexOf(sid), dep:depOf(sid) }) : null,
    ln:d[1], issues:(d[2] || []).map(t => { const [c, nb, sec] = t.split('~'), i = CCF.unpackIssue(c); if (i) { i.nb = +nb || 1; i.s = +sec || 0; } return i; }).filter(Boolean) };
}

/* =====================================================================
   16. Mon entraînement (AFL2) : 1. problème · 2. atelier · 3. matériel · 4. parcours
   ===================================================================== */
const ATL = () => window.SAUV_ATELIERS || [];
const atelier = id => ATL().find(a => a.id === id) || null;
const PBS = [
  ['vit', 'Je nage moins vite que ma vitesse de sauveteur'], ['reg', 'Je ralentis en fin de parcours'], ['irr', 'Mes longueurs ne sont pas régulières'],
  ['ent', 'Je perds du temps au départ, à l’entrée dans l’eau'], ['vir', 'Je perds du temps aux virages'], ['cer', 'Je perds du temps sous les cerceaux'],
  ['man', 'Je manque des obstacles'], ['sai', 'Je touche ou je saisis les obstacles'], ['tap', 'Je perds du temps au tapis'],
  ['apn', 'Mon apnée est trop lente ou trop courte'], ['obj', 'Je ne ramasse pas l’objet du premier coup'], ['rem', 'Mon remorquage est lent ou trop court'],
  ['pri', 'Ma prise du mannequin est mauvaise (cou, trop loin du corps)'], ['vr', 'Le visage du mannequin passe sous l’eau'],
  ['nv', 'Je n’arrive pas au bout du parcours'], ['dif', 'Je ne sais pas quel parcours choisir (P1, P2, P3)'] ];
const PB_ALIAS = { apc:'apn', rec:'rem' };
const PB_AT = { vir:['virage'], dif:['enchainement', 'allure'] };
const pbCode = i => i.c === 'pil' ? `pil:${i.pid}:${i.ci}` : (PB_ALIAS[i.c] || i.c);
function pbLabel(code){
  if (String(code).startsWith('pil:')) { const [, pid, ci] = code.split(':'), P = pilier(pid); return P ? `${P.n} : ${P.cr[+ci] ? P.cr[+ci].t : ''}` : code; }
  const e = PBS.find(p => p[0] === code); return e ? e[1] : code;
}
const pbAteliers = code => String(code).startsWith('pil:') ? PIL_AT[code.split(':')[1]] || [] : PB_AT[code] || (CCF.ISSUES[code] || {}).a || [];
const sits = () => (ROOT.sits = ROOT.sits || []);
const sitById = id => sits().find(s => s.id === id) || null;
const meOk = () => ROOT.me && ROOT.me.cid === S.id && student(ROOT.me.sid) ? ROOT.me : null;
const mySits = () => { const me = meOk(); return me ? sits().filter(s => s.cid === me.cid && s.sid === me.sid).sort((a, b) => b.ts - a.ts) : []; };
const fmtD = ts => ts ? new Date(ts).toLocaleDateString('fr-FR', { weekday:'short', day:'numeric', month:'short' }) : '';
function atelierParcours(a){
  const P = a && a.par || { n:2, entree:'water', o:[[], []] };
  return Store.normalize({ id:Store.uid('S'), name:'Atelier · ' + (a ? a.n : 'libre'), entree:P.entree, data:{ nbLongueurs:P.n, entree:P.entree, obstacles:P.o.map(arr => arr.map(o => ({ ...o }))) } });
}
function newSit(pb){
  const me = meOk(); if (!me) return go('train');
  const s = { id:Store.uid('T'), cid:S.id, sid:me.sid, ts:now(), v:now(), pb:[...new Set(pb || [])], pbt:'', at:null, mat:[], par:null, obj:'', ne:4, es:[], an:'' };
  sits().push(s); save(); go('sit', { sitId:s.id, sitStep:1 });
}
/* manques de l'élève : passages de cette tablette, sinon ceux reçus avec la leçon */
function myIssues(sid){
  const li = latestIssues(sid); if (li) return { n:li.n, list:li.list, src:'local' };
  const d = dgOf(sid); return d && d.issues.length ? { n:d.ln, list:d.issues, src:'lecon' } : null;
}
function myAfl1(sid){ const b = bestPass(sid); if (b) return b.E; const d = dgOf(sid); return d ? d.E : null; }
function essaisTxt(s){
  const es = (s.es || []).filter(Boolean); if (!es.length) return 'aucun essai pour l’instant';
  const T = es.map(e => e.t / 10 + 5 * (e.pn || 0));
  return `${es.length} essai${es.length > 1 ? 's' : ''}${s.ne ? ' / ' + s.ne + ' prévus' : ''} · ${T.map(t => CCF.fmtT(t)).join(' → ')}${es.length > 1 ? ` · ${T[T.length - 1] <= T[0] ? '−' : '+'}${fmtN(Math.abs(T[T.length - 1] - T[0]), 1)} s` : ''}`;
}
function sitCardHTML(s, mode){
  const a = atelier(s.at), fb = mode === 'eleve' ? (S.fb?.[s.sid] || []).find(f => f[0] === s.id) : null;
  return `<div class="card sv-sit"><div class="sv-sit-h"><b>${a ? a.ico + ' ' + esc(a.n) : '🎯 Situation en préparation'}</b><small class="muted">${fmtD(s.ts)}${s.sent ? ' · 📤 envoyée' : ''}${s.rc ? ' · 📥 reçue le ' + fmtD(s.rc) : ''}</small></div>
    <div class="sv-sit-g">${s.par ? `<div>${thumb(s.par)}</div>` : ''}<div class="sv-sit-l">
      <div><span class="sv-st">1</span><b>Problème</b> ${s.pb.length ? s.pb.map(c => esc(pbLabel(c))).join(' · ') : '<span class="muted">—</span>'}${s.pbt ? ` <i>« ${esc(s.pbt)} »</i>` : ''}</div>
      <div><span class="sv-st">2</span><b>Atelier</b> ${a ? esc(a.n) : '<span class="muted">—</span>'}</div>
      <div><span class="sv-st">3</span><b>Matériel</b> ${s.mat.length ? s.mat.map(esc).join(', ') : '<span class="muted">—</span>'}</div>
      <div><span class="sv-st">4</span><b>Parcours</b> ${s.par ? `${esc(s.par.name)} · ${s.par.n * 25} m · ${esc(Store.summary(s.par))}` : '<span class="muted">—</span>'}${s.obj ? `<br>🎯 <b>Objectif :</b> ${esc(s.obj)}` : ''}</div>
      <div>⏱️ <b>Essais</b> ${esc(essaisTxt(s))}</div>${s.an ? `<div>💬 <b>Analyse :</b> « ${esc(s.an)} »</div>` : ''}</div></div>
    ${fb ? `<div class="sv-fb">${degChip(fb[1], CCF.AFL2_DEG[fb[1] - 1])}${fb[2] ? `<div>💬 ${esc(fb[2])}</div>` : ''}</div>` : ''}
    ${mode === 'eleve' ? `<div class="btn-row"><button class="btn small primary" data-action="svSitOpen" data-id="${s.id}">Ouvrir</button><button class="btn small ghost" data-action="svSitDel" data-id="${s.id}">🗑</button></div>` : ''}</div>`;
}
function viewTrain(){
  setTop('🎯 Mon entraînement', className(), isProf() && UI.profUnlocked ? menuBtn : homeBtn);
  const M = $('#main');
  if (!S.students.length) { M.innerHTML = `<div class="card center"><h3>Reçois d'abord la leçon</h3><p>En classe : <b>📷 Recevoir la leçon</b> (QR de l’enseignant).<br>À la maison : le fichier de la leçon déposé sur l’ENT → <b>📷 Recevoir la leçon → 📂 Importer un fichier</b>.</p><button class="btn primary" data-action="go" data-view="receive">📷 Recevoir la leçon</button></div>`; return; }
  const me = meOk();
  if (!me) { M.innerHTML = `<div class="card strong center"><b style="font-size:20px">Qui es-tu ?</b><div class="muted">Ton nom reste sur cet appareil pour retrouver tes situations de travail.</div></div>
      <div class="tiles">${sortedStudents().map(s => `<button class="tile" data-action="svMe" data-sid="${s.id}">${band(s.id)}<span class="name">${esc(nameOf(s.id))}</span></button>`).join('')}</div>`; return; }
  const sid = me.sid, E = myAfl1(sid), I = myIssues(sid), L = mySits(), au = LP(curLesson()).au;
  M.innerHTML = `${au.on ? `<div class="card sv-au"><b>🧭 Temps d'autonomie · leçon ${curLesson()}</b>${au.txt ? `<div>${esc(au.txt)}</div>` : ''}
      ${L[0] ? `<div class="btn-row" style="margin-top:8px"><button class="btn green" data-action="svSitGo" data-id="${L[0].id}">⏱️ Essai sur « ${esc(atelier(L[0].at)?.n || 'ma situation')} »</button><button class="btn" data-action="svSitOpen" data-id="${L[0].id}">Ouvrir ma situation</button></div>` : '<div class="muted">Crée d’abord ta situation de travail (bouton plus bas).</div>'}</div>` : ''}<div class="card sv-me"><div class="btn-row spread"><b style="font-size:22px">👋 ${esc(nameOf(sid))}</b><span class="btn-row">${student(sid).sx ? `<span class="pill">${student(sid).sx}</span>` : ['F', 'G'].map(x => `<button class="chip ${me.sx === x ? 'on' : ''}" data-action="svSx" data-v="${x}">${x}</button>`).join('')}<button class="btn small ghost" data-action="svMeReset">Changer d’élève</button></span></div></div>
    <div class="card"><h3 style="margin-top:0">📏 Où j’en suis (AFL1)</h3>${E ? baremeHTML(E, sid) : '<p class="muted">Pas encore de passage chronométré : ton barème apparaîtra après tes passages en classe.</p>'}
      <p class="sv-afl"><b>AFL1</b> « ${esc(CCF.AFL[1])} »</p></div>
    <div class="card"><h3 style="margin-top:0">🔍 Mes manques${I && I.n ? ` <small class="muted">· leçon ${I.n}</small>` : ''}</h3>${I ? issuesHTML(I.list, null, 6) : '<p class="muted">Rien pour l’instant : fais un passage chronométré, ou reçois la leçon pour récupérer ton analyse.</p>'}
      <button class="btn orange sv-big" data-action="svSitNew">＋ Créer une situation de travail</button></div>
    <h3>📒 Mes situations de travail</h3>${L.length ? L.map(s => sitCardHTML(s, 'eleve')).join('') : '<div class="card muted">Aucune situation : crée la première avec le bouton ci-dessus.</div>'}
    <p class="sv-afl"><b>AFL2</b> « ${esc(CCF.AFL[2])} »</p>`;
}
const STEPS = ['Problème', 'Atelier', 'Matériel', 'Parcours', 'Essais & envoi'];
function viewSit(){
  const s = sitById(UI.sitId); if (!s || !meOk()) { UI.view = 'train'; return viewTrain(); }
  const st = Math.max(1, Math.min(5, UI.sitStep || 1)), a = atelier(s.at);
  setTop('🎯 Ma situation de travail', nameOf(s.sid) + ' · ' + fmtD(s.ts), `<button class="btn small" data-action="go" data-view="train">← Mon entraînement</button>`);
  let b = '';
  if (st === 1) {
    const I = myIssues(s.sid), det = I ? I.list.slice(0, 8) : [], dc = det.map(pbCode);
    b = `<div class="card"><h3>1. J’identifie le problème</h3>${det.length ? `<div class="sv-eyebrow">Repéré sur tes passages${I.n ? ' (leçon ' + I.n + ')' : ''}</div>
      <div class="sv-chips">${det.map(i => { const c = pbCode(i); return `<button class="chip ${s.pb.includes(c) ? 'on' : ''}" data-action="svPb" data-c="${esc(c)}">${esc(issueTxt(i, null).t)}${i.li != null ? ' · ' + esc(Store.lenLabel(i.li)) : ''}${i.s >= 1 ? ` <small>≈ ${fmtN(i.s, 0)} s</small>` : ''}</button>`; }).join('')}</div>` : ''}
      <div class="sv-eyebrow" style="margin-top:10px">Ce que je ressens, ce que j’ai vu</div>
      <div class="sv-chips">${PBS.filter(p => !dc.includes(p[0])).map(p => `<button class="chip ${s.pb.includes(p[0]) ? 'on' : ''}" data-action="svPb" data-c="${p[0]}">${esc(p[1])}</button>`).join('')}</div>
      <label class="sv-lbl">Mon problème avec mes mots<textarea id="sit-pbt" rows="2" maxlength="300" style="width:100%">${esc(s.pbt)}</textarea></label></div>`;
  } else if (st === 2) {
    const score = x => s.pb.reduce((n, c) => n + (pbAteliers(c).includes(x.id) ? 1 : 0), 0);
    const L = ATL().map(x => ({ x, sc:score(x) })).sort((p, q) => q.sc - p.sc);
    b = `<div class="card"><h3>2. Je choisis l’atelier sur lequel je travaille</h3>${s.pb.length ? '' : '<p class="muted">Astuce : choisis d’abord un problème (étape 1), les ateliers adaptés passeront en tête.</p>'}
      <div class="sv-atl">${L.map(({ x, sc }) => `<button class="sv-atc ${s.at === x.id ? 'on' : ''}" data-action="svAt" data-id="${x.id}"><span class="ico">${x.ico}</span><b>${esc(x.n)}</b><small>${esc(x.but)}</small>${sc ? `<span class="sv-rec">⭐ conseillé</span>` : ''}</button>`).join('')}</div></div>`;
  } else if (st === 3) {
    const base = [...new Set([...(a ? a.mat : []), ...(window.SAUV_MATERIEL || []), ...s.mat])];
    b = `<div class="card"><h3>3. J’identifie le matériel dont j’ai besoin</h3>${a && a.mat.length ? `<p class="muted">Conseillé pour « ${esc(a.n)} » : ${a.mat.map(esc).join(', ')}</p>` : ''}
      <div class="sv-chips">${base.map(m => `<button class="chip ${s.mat.includes(m) ? 'on' : ''}" data-action="svMat" data-m="${esc(m)}">${s.mat.includes(m) ? '☑' : '☐'} ${esc(m)}</button>`).join('')}<button class="chip" data-action="svMatAdd">＋ Autre…</button></div></div>`;
  } else if (st === 4) {
    if (!s.par) { s.par = atelierParcours(a); save(); }
    b = `<div class="card"><h3>4. Je crée un parcours simple pour mon atelier</h3><div class="sv-sit-g"><div>${thumb(s.par)}</div><div><b>${esc(s.par.name)}</b><div class="muted">${s.par.n * 25} m · ${esc(Store.summary(s.par))}</div>
        <div class="btn-row" style="margin-top:8px"><button class="btn primary" data-action="svSitEdit">✎ Modifier le parcours</button><button class="btn" data-action="svSitAnim">▶ Voir l’animation</button>${a ? `<button class="btn ghost small" data-action="svSitParReset">↺ Parcours de l’atelier</button>` : ''}</div></div></div>
      ${a && a.cons ? `<div class="sv-cons"><b>Consignes de l’atelier</b><ul>${a.cons.split('\n').filter(Boolean).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}
      <label class="sv-lbl">🎯 Mon objectif (ce que je veux réussir, avec un chiffre)<input id="sit-obj" maxlength="160" style="width:100%" value="${esc(s.obj)}" placeholder="${esc(a ? a.obj : '')}"></label>
      <div class="form-row"><span>Nombre d’essais chronométrés prévus</span>${stepper('svNe', s.ne || 4)}</div></div>`;
  } else {
    b = `${sitCardHTML(s, 'resume')}
      <div class="card"><h3>⏱️ Mes essais chronométrés</h3>${(s.es || []).filter(Boolean).length ? `<div class="sv-plist">${s.es.map((e, i) => e ? `<div class="sv-pc done"><b>Essai ${i + 1}</b> <small class="muted">${fmtD(e.ts)}</small><div class="sv-pc-v"><span class="pill strong">⏱️ ${CCF.fmtT(e.t / 10 + 5 * (e.pn || 0))}</span>${e.pn ? `<span class="pill sv-short">${e.pn} × 5 s</span>` : '<span class="pill">✓ sans pénalité</span>'}${e.nv ? `<span class="pill sv-short">⛔ ${esc(CCF.NV[e.nv])}</span>` : ''}${e.oi ? `<span class="pill">👀 ${esc(nameOf(e.oi))}</span>` : ''}</div></div>` : '').join('')}</div>` : '<p class="muted">À faire au bord du bassin, avec un partenaire qui chronomètre et valide les obstacles.</p>'}
        <button class="btn green sv-big" data-action="svSitChrono">⏱️ Essai chronométré ${(s.es || []).filter(Boolean).length + 1}</button>
        <label class="sv-lbl" style="margin-top:12px">💬 Mon analyse : ce que j’ai réussi, ce que je change pour la suite<textarea id="sit-an" rows="3" maxlength="600" style="width:100%">${esc(s.an)}</textarea></label></div>
      <div class="card"><h3>📤 Envoyer à mon enseignant</h3><p class="muted">À la maison : envoie le fichier (ENT, messagerie…). En classe : montre le QR, ton enseignant le scanne. Tu peux renvoyer ta situation après de nouveaux essais.</p>
        <div class="btn-row"><button class="btn primary" data-action="svSitFile">📤 Envoyer le fichier</button><button class="btn orange" data-action="go" data-view="sitSend">📲 Montrer le QR</button></div>${s.sent ? `<p class="muted">Dernier envoi : ${fmtD(s.sent)}</p>` : ''}</div>`;
  }
  $('#main').innerHTML = `<div class="sv-steps">${STEPS.map((t, i) => `<button class="sv-stp ${st === i + 1 ? 'on' : ''} ${sitStepDone(s, i + 1) ? 'ok' : ''}" data-action="svStep" data-s="${i + 1}"><span>${sitStepDone(s, i + 1) ? '✓' : i + 1}</span>${t}</button>`).join('')}</div>${b}
    <div class="btn-row spread entry-foot">${st > 1 ? `<button class="btn" data-action="svStep" data-s="${st - 1}">← ${STEPS[st - 2]}</button>` : '<span></span>'}${st < 5 ? `<button class="btn primary" data-action="svStep" data-s="${st + 1}">${STEPS[st]} →</button>` : ''}</div>`;
  const bind = (id, k) => { const el = $('#' + id); if (el) el.oninput = () => { s[k] = el.value; s.v = now(); save(); }; };
  bind('sit-pbt', 'pbt'); bind('sit-obj', 'obj'); bind('sit-an', 'an');
}
const sitStepDone = (s, i) => i === 1 ? s.pb.length > 0 || !!s.pbt : i === 2 ? !!s.at : i === 3 ? s.mat.length > 0 : i === 4 ? !!s.par && !!s.obj : (s.es || []).some(Boolean);
const packSit = s => ({ id:s.id, ts:s.ts, v:s.v, pb:s.pb, pbt:s.pbt, at:s.at, mat:s.mat, par:s.par ? packP(s.par) : null, obj:s.obj, ne:s.ne, es:(s.es || []).filter(Boolean), an:s.an });
const sitPacket = s => ({ k:'sit', a:CFG.id, an:CFG.name, cid:s.cid, sid:s.sid, nm:nameOf(s.sid), at:now(), s:packSit(s) });
function viewSitSend(){
  const s = sitById(UI.sitId); if (!s) { UI.view = 'train'; return viewTrain(); }
  setTop('📲 Envoyer ma situation', 'QR à scanner par l’enseignant', `<button class="btn small" data-action="svSitBack5">← Ma situation</button>`);
  $('#main').innerHTML = `<div class="card strong center"><b style="font-size:20px">Ton enseignant scanne ce QR dans 📥 Récupérer les saisies.</b></div><div id="qr-area" class="center">Préparation…</div>`;
  (async () => { const pay = await encodePacket(sitPacket(s)), area = $('#qr-area'); if (area && UI.view === 'sitSend') { showQRSeries(chunkQR(pay, 'R', 300), area, esc(nameOf(s.sid))); s.sent = now(); save(); } })();
}
function openSitChrono(s, oid){
  const me = meOk(); if (!me || !s.par) return;
  if (CH && CH.s.taps.length && !CH.saved) { toast('Un chrono est en cours : terminez-le d’abord'); return go('chrono'); }
  const k = (s.es || []).length;
  newCH(curLesson(), me.sid, k, s.par, { sit:s.id, pi:null, oid:oid || null }); go('chrono');
}

/* =====================================================================
   17. Espace enseignant : barème AFL1, entraînement AFL2
   ===================================================================== */
const afl2 = () => { const a = S.afl2 = S.afl2 || {}; a.obs = a.obs || {}; a.ev = a.ev || {}; a.val = a.val || {}; a.fin = a.fin || {}; return a; };
const DCOL = ['#D0161B', '#F07000', '#3FB65C', '#1E8E3E'];
const lvChips = (action, attrs, cur, names) => `<span class="sv-lv">${[1, 2, 3, 4].map(d => `<button class="sv-lvb ${cur === d ? 'on' : ''}" style="--c:${DCOL[d - 1]}" data-action="${action}" ${attrs} data-v="${d}" title="${esc(names[d - 1])}">${d}</button>`).join('')}</span>`;
function afl2Means(sid){
  const A = afl2(), o = vals(Object.values(A.obs).map(L => L[sid] && L[sid].lv)), ss = Object.values(S.sits?.[sid] || {}), sv = vals(ss.map(x => A.ev[x.id] && A.ev[x.id].lv));
  const mo = avg(o), ms = avg(sv);
  return { o, sv, mo, ms, nSit:ss.length, m:mo != null && ms != null ? (mo + ms) / 2 : (mo ?? ms) };
}
PTABS.afl1 = { n:'Barème AFL1 (épreuve)', ico:'📏' };
PTABS.afl2 = { n:'Entraînement AFL2', ico:'🎯' };
PSECT.bilans.tabs.unshift('afl1', 'afl2');
function profAfl1(){
  const ls = evalLessons(), st = sortedStudents();
  return `<div class="card"><p class="sv-afl" style="margin:0"><b>AFL1</b> « ${esc(CCF.AFL[1])} »</p>
      <p class="muted">Meilleur passage de chaque élève sur un parcours de l’épreuve (P1, P2, P3) · leçons ${ls.join(', ')}${ls.some(n => lesson(n).ev) ? ' (leçons d’évaluation)' : ''}. Temps retenu = chrono + pénalités de 5 s. Le choix et la conduite de l’itinéraire sont proposés : touchez un degré pour le fixer. Le déplacement (0 à 4) est votre observation.</p>
      <div class="legend">${CCF.DEP.map((d, i) => `<span class="lg" style="background:${DCOL[i]};color:#fff">D${i + 1} ${esc(d.n)} · ${fmtN(d.r[0], 2)}–${fmtN(d.r[1], 2)}</span>`).join('')}</div></div>
    <div class="card scroll-x"><table class="tbl sv-a1"><thead><tr><th>Élève</th><th>F/G</th><th>Passage</th><th>Temps retenu</th><th>Temps</th><th>Choix et conduite de l’itinéraire</th><th>Déplacement</th><th>Note /12</th><th></th></tr></thead><tbody>
    ${st.map(s => { const I = bestPass(s.id, ls), C = ccfStore()[s.id] || {}, E = I ? CCF.score(I.B, { sx:s.sx, dep:C.dep, lec:C.lec }) : null;
      return `<tr><td class="nm">${band(s.id)}${esc(nameOf(s.id))}</td><td><button class="sx-b ${s.sx || ''}" data-action="cycleSx" data-sid="${s.id}">${s.sx || '?'}</button></td>
        <td>${I ? `L${I.n} · P${I.k + 1}<br><small>${E.niv ? CCF.NIV[E.niv].short + (E.sure ? '' : ' ?') : '<span class="muted">entraînement</span>'}</small>` : '—'}</td>
        <td>${E ? `<b>${CCF.fmtT(E.tR)}</b>${E.pen.n ? `<br><small>${CCF.fmtT(E.raw)} + ${E.pen.n}×5 s</small>` : ''}${E.nv ? '<br><small class="sv-ko">NV</small>' : ''}` : '—'}</td>
        <td>${E && E.tDeg ? `${degChip(E.tDeg)}${E.tPts != null ? `<br><b>${CCF.fmtP(E.tPts)}</b>` : ''}` : '—'}</td>
        <td>${E && E.lecDeg ? `${lvChips('svLec', `data-sid="${s.id}"`, C.lec ? E.lecDeg : null, CCF.LEC.map(x => x.n))}<br><small>${C.lec ? 'fixé' : 'proposé'} : D${E.lecDeg} · <b>${CCF.fmtP(E.lecPts)}</b></small>` : '—'}</td>
        <td><button class="btn small ${C.dep != null ? 'primary' : ''}" data-action="svDep" data-sid="${s.id}">${C.dep != null ? CCF.fmtP(C.dep) + ' / 4' : '✎ 0–4'}</button></td>
        <td><b class="note">${E && E.note != null ? CCF.fmtP(E.note) : E && E.sub8 != null ? CCF.fmtP(E.sub8) + '<small> /8</small>' : '—'}</b></td>
        <td>${I ? `<button class="btn small ghost" data-action="svAna" data-sid="${s.id}" data-n="${I.n}" data-k="${I.k}">🔍</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="card"><b>Repères du temps (Temps Parcours estimé)</b><div class="scroll-x"><table class="tbl"><thead><tr><th></th>${[1, 2, 3, 4].map(d => `<th>Degré ${d}</th>`).join('')}</tr></thead><tbody>
      ${['F', 'G'].map(x => `<tr><td>${x === 'F' ? 'Filles' : 'Garçons'}</td>${CCF.T_TXT[x].map(t => `<td>${t}</td>`).join('')}</tr>`).join('')}<tr><td>Points</td>${CCF.DEG_PTS.map(p => `<td>${fmtN(p, 1)} × coef</td>`).join('')}</tr></tbody></table></div>
      <p class="muted" style="margin-bottom:0">Coefficients : P1 × 1 · P2 × 1,5 · P3 × 2. Plus de 2 obstacles manqués : parcours déclassé dans la difficulté inférieure. NV : abandon, mannequin non ramené, voies respiratoires du mannequin toujours immergées.</p></div>`;
}
function profAfl2(){
  const A = afl2(), t = UI.a2t || 'obs', n = UI.a2n || curLesson(), st = sortedStudents();
  let h = `<div class="card"><p class="sv-afl" style="margin:0"><b>AFL2</b> « ${esc(CCF.AFL[2])} »</p>
    <div class="legend" style="margin-bottom:0">${CCF.AFL2_DEG.map((d, i) => `<span class="lg" style="background:${DCOL[i]};color:#fff" title="${esc(CCF.AFL2_TXT[i])}">${i + 1} · ${esc(d)}</span>`).join('')}</div></div>
    <div class="filters"><button class="chip ${t === 'obs' ? 'on' : ''}" data-action="svA2t" data-t="obs">👀 Observations en classe</button><button class="chip ${t === 'sit' ? 'on' : ''}" data-action="svA2t" data-t="sit">📨 Situations reçues (${st.reduce((k, s) => k + Object.keys(S.sits?.[s.id] || {}).length, 0)})</button><button class="chip ${t === 'syn' ? 'on' : ''}" data-action="svA2t" data-t="syn">🧮 Synthèse et note</button></div>`;
  if (t === 'obs') {
    const L = A.obs[n] || {};
    h += `<div class="card"><div class="btn-row"><b>Leçon</b>${Array.from({ length:S.settings.nbLessons }, (_, i) => i + 1).map(l => `<button class="chip ${l === n ? 'on' : ''}" data-action="svA2n" data-n="${l}">${l}${A.obs[l] && Object.keys(A.obs[l]).length ? ' ·' + Object.keys(A.obs[l]).length : ''}</button>`).join('')}</div>
      <p class="muted">Situation de travail de l’élève pendant la leçon : degré 1 à 4 et commentaire.</p>
      <div class="sv-asg">${st.map(s => { const o = L[s.id] || {}; return `<div class="sv-asg-r">${band(s.id).replace('class="band"', 'class="band inl"')}<span class="st-n">${esc(nameOf(s.id))}${attOf(n, s.id) ? ` <span class="tag ${ATT[attOf(n, s.id)].cls}">${ATT[attOf(n, s.id)].n}</span>` : ''}</span>
        ${lvChips('svObs', `data-sid="${s.id}" data-n="${n}"`, o.lv, CCF.AFL2_DEG)}<button class="btn small ${o.c ? '' : 'ghost'}" data-action="svObsC" data-sid="${s.id}" data-n="${n}">${o.c ? '💬 ' + esc(o.c.slice(0, 40)) + (o.c.length > 40 ? '…' : '') : '💬'}</button></div>`; }).join('')}</div></div>`;
  } else if (t === 'sit') {
    const any = st.filter(s => Object.keys(S.sits?.[s.id] || {}).length);
    h += any.length ? any.map(s => `<h3>${band(s.id).replace('class="band"', 'class="band inl"')} ${esc(nameOf(s.id))}</h3>` + Object.values(S.sits[s.id]).sort((a, b) => b.ts - a.ts).map(x => { const e = A.ev[x.id] || {};
        return sitCardHTML(x, 'prof').replace(/<\/div>$/, `<div class="btn-row sv-sit-ev"><b>Appréciation</b>${lvChips('svSitEv', `data-id="${x.id}"`, e.lv, CCF.AFL2_DEG)}<button class="btn small ${e.c ? '' : 'ghost'}" data-action="svSitEvC" data-id="${x.id}">${e.c ? '💬 ' + esc(e.c.slice(0, 50)) + (e.c.length > 50 ? '…' : '') : '💬 Commentaire'}</button>${x.par ? `<button class="btn small ghost" data-action="svSitAnimP" data-sid="${s.id}" data-id="${x.id}">▶ Parcours</button>` : ''}</div></div>`); }).join('')).join('')
      : `<div class="card center"><b>Aucune situation reçue pour l’instant.</b><br><span class="muted">Les élèves l’envoient depuis 🎯 Mon entraînement : fichier (à importer dans 📥 Récupérer les saisies) ou QR à scanner au même endroit.</span><br><button class="btn" data-action="tab" data-tab="recup">📥 Récupérer les saisies</button></div>`;
  } else {
    h += `<div class="card"><p class="muted" style="margin-top:0">Proposition : moyenne des deux axes (observations en classe, situations envoyées), puis points dans la fourchette du degré selon la valeur choisie par l’élève (AFL2 + AFL3 = 8 points). La décision finale vous appartient.</p>
      <div class="scroll-x"><table class="tbl"><thead><tr><th>Élève</th><th>Valeur AFL2</th><th>Observations</th><th>Situations</th><th>Proposé</th><th>Degré final</th><th>Points AFL2</th><th>AFL3</th></tr></thead><tbody>
      ${st.map(s => { const M = afl2Means(s.id), v = A.val[s.id] || 4, P = CCF.aflPropose(M.m, v), F = A.fin[s.id] || {}, fd = F.deg || null, rg = fd ? CCF.RANGES[v][fd - 1] : null;
        return `<tr><td class="nm">${band(s.id)}${esc(nameOf(s.id))}</td><td>${[2, 4, 6].map(x => `<button class="chip ${v === x ? 'on' : ''}" data-action="svVal" data-sid="${s.id}" data-v="${x}">${x}</button>`).join('')}</td>
          <td>${M.o.length ? `${fmtN(M.mo, 1)} <small>(${M.o.length})</small>` : '—'}</td><td>${M.sv.length ? `${fmtN(M.ms, 1)} <small>(${M.sv.length}/${M.nSit})</small>` : M.nSit ? `<small>${M.nSit} à apprécier</small>` : '—'}</td>
          <td>${P ? `${degChip(P.deg)}<br><b>${fmtN(P.pts, 1)}</b> / ${v}` : '—'}</td>
          <td>${lvChips('svFin', `data-sid="${s.id}"`, fd, CCF.AFL2_DEG)}</td>
          <td>${fd ? `<button class="btn small primary" data-action="svFinPts" data-sid="${s.id}">${F.pts != null ? fmtN(F.pts, 1) : '✎'} / ${v}</button><br><small>${fmtN(rg[0], 1)} à ${fmtN(rg[1], 1)}</small>` : '—'}</td>
          <td>${8 - v} pts</td></tr>`; }).join('')}</tbody></table></div></div>`;
  }
  return h;
}
const _profRecup = profRecup;
profRecup = function(){ return _profRecup().replace('<span class="muted">La caméra reste allumée', '<span class="muted">Même endroit pour les <b>situations de travail</b> des élèves (🎯 Mon entraînement), en QR ou en fichier. La caméra reste allumée'); };

/* situations reçues (QR ou fichier) */
const _applyPacket = applyPacket;
applyPacket = async function(p){
  if (p && p.k === 'sit') {
    if (p.a && p.a !== CFG.id) throw new Error(`Ce QR vient d'une autre appli (${p.an || p.a})`);
    if (!isProf()) throw new Error('Situation de travail : à scanner ou importer sur la tablette enseignant');
    const c = ROOT.classes[p.cid]; if (!c) throw new Error('Classe inconnue sur cette tablette');
    if (!c.students.some(x => x.id === p.sid)) throw new Error('Élève inconnu dans cette classe');
    c.sits = c.sits || {}; const old = (c.sits[p.sid] || {})[p.s.id]; mergeSitsTeacher(c, [[p.sid, p.s]]);
    save(); toast(`✓ Situation de travail de ${p.nm || 'l’élève'} reçue${old ? ' (mise à jour)' : ''}`, 3500);
    return 1;
  }
  const r = await _applyPacket(p);
  if (p.k === 'res' && p.sits && p.sits.length && ROOT.classes[p.cid]) { const k = mergeSitsTeacher(ROOT.classes[p.cid], p.sits); save(); if (k) toast(`✓ ${k} situation(s) de travail mise(s) à jour (🧭 autonomie)`, 3000); }
  return r;
};

/* Excel : feuilles AFL1, AFL2 et situations ajoutées à l'export du socle */
const _exportExcel = exportExcel;
exportExcel = function(){
  if (!window.XLSX) return _exportExcel();
  const w = XLSX.writeFile;
  XLSX.writeFile = (wb, name, o) => {
    try {
      const list = sortedStudents(), ls = evalLessons(), A = afl2();
      const a1 = [['Nom', 'Prénom', 'F/G', 'Leçon', 'Passage', 'Parcours', 'Temps chrono (s)', 'Pénalités', 'Temps retenu (s)', 'NV', 'Degré temps', 'Points temps', 'Degré choix/conduite', 'Points choix/conduite', 'Déplacement /4', 'Note AFL1 /12']];
      list.forEach(s => { const I = bestPass(s.id, ls), C = ccfStore()[s.id] || {}, E = I ? CCF.score(I.B, { sx:s.sx, dep:C.dep, lec:C.lec }) : null;
        a1.push([s.nom || s.disp || '', s.prenom || '', s.sx || '', I ? I.n : '', I ? I.k + 1 : '', E && E.niv ? CCF.NIV[E.niv].short : '', E ? r10(E.raw, 1) : '', E ? E.pen.n : '', E ? r10(E.tR, 1) : '',
          E && E.nv ? CCF.NV[E.nv] : '', E && E.tDeg || '', E && E.tPts != null ? E.tPts : '', E && E.lecDeg || '', E && E.lecPts != null ? E.lecPts : '', C.dep ?? '', E && E.note != null ? E.note : '']); });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a1), 'AFL1');
      const nL = S.settings.nbLessons, a2 = [['Nom', 'Prénom', ...Array.from({ length:nL }, (_, i) => 'Obs. L' + (i + 1)), 'Moyenne obs.', 'Situations reçues', 'Moyenne situations', 'Valeur AFL2', 'Degré proposé', 'Points proposés', 'Degré final', 'Points AFL2', 'Valeur AFL3']];
      list.forEach(s => { const M = afl2Means(s.id), v = A.val[s.id] || 4, P = CCF.aflPropose(M.m, v), F = A.fin[s.id] || {};
        a2.push([s.nom || s.disp || '', s.prenom || '', ...Array.from({ length:nL }, (_, i) => A.obs[i + 1]?.[s.id]?.lv || ''), M.mo != null ? r10(M.mo, 2) : '', M.nSit, M.ms != null ? r10(M.ms, 2) : '', v, P ? P.deg : '', P ? P.pts : '', F.deg || '', F.pts ?? '', 8 - v]); });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a2), 'AFL2');
      const a3 = [['Nom', 'Prénom', 'Date', 'Problème', 'Problème (mots de l’élève)', 'Atelier', 'Matériel', 'Parcours', 'Objectif', 'Essais (s)', 'Analyse', 'Degré', 'Commentaire']];
      list.forEach(s => Object.values(S.sits?.[s.id] || {}).sort((a, b) => a.ts - b.ts).forEach(x => { const e = A.ev[x.id] || {};
        a3.push([s.nom || s.disp || '', s.prenom || '', x.ts ? new Date(x.ts).toLocaleDateString('fr-FR') : '', (x.pb || []).map(pbLabel).join(' ; '), x.pbt || '', atelier(x.at)?.n || '', (x.mat || []).join(', '),
          x.par ? `${x.par.name} (${x.par.n * 25} m · ${Store.summary(x.par)})` : '', x.obj || '', (x.es || []).filter(Boolean).map(q => r10(q.t / 10 + 5 * (q.pn || 0), 1)).join(' ; '), x.an || '', e.lv || '', e.c || '']); }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a3), 'Situations AFL2');
    } catch(e){ console.warn(e); }
    return w.call(XLSX, wb, name, o);
  };
  try { _exportExcel(); } finally { XLSX.writeFile = w; }
};

/* actions des sections 15 à 17 */
Object.assign(ACT, {
  svAna: d => { const I = passInfo(+d.n, d.sid, +d.k); if (I) showAnalysis(I, d.sid); },
  svMe: d => { ROOT.me = { cid:S.id, sid:d.sid }; save(); rerender(); },
  svMeReset: () => { ROOT.me = null; save(); rerender(); },
  svSx: d => { const me = meOk(); if (!me) return; me.sx = me.sx === d.v ? undefined : d.v; save(); rerender(); },
  svSitNew: () => { const I = meOk() && myIssues(meOk().sid); newSit(I ? I.list.slice(0, 2).map(pbCode) : []); },
  svSitOpen: d => go('sit', { sitId:d.id, sitStep:sitById(d.id) && sitById(d.id).at ? 5 : 1 }),
  svSitDel: async d => { if (await confirmBox('Supprimer cette situation ?', 'Elle sera effacée de cet appareil.', 'Supprimer', true)) { ROOT.sits = sits().filter(s => s.id !== d.id); save(); rerender(); } },
  svStep: d => { UI.sitStep = +d.s; go('sit'); },
  svPb: d => { const s = sitById(UI.sitId); if (!s) return; s.pb = s.pb.includes(d.c) ? s.pb.filter(c => c !== d.c) : [...s.pb, d.c]; s.v = now(); save(); rerender(); },
  svAt: d => { const s = sitById(UI.sitId), a = atelier(d.id); if (!s || !a) return; const ch = s.at !== a.id; s.at = a.id;
    if (ch && !s.parEdited) s.par = atelierParcours(a); if (!s.mat.length) s.mat = a.mat.slice(); s.v = now(); save(); toast(`✓ ${a.n}`); rerender(); },
  svMat: d => { const s = sitById(UI.sitId); if (!s) return; s.mat = s.mat.includes(d.m) ? s.mat.filter(m => m !== d.m) : [...s.mat, d.m]; s.v = now(); save(); rerender(); },
  svMatAdd: async () => { const s = sitById(UI.sitId); if (!s) return; const t = await textBox('Autre matériel', ''); if (!t) return; if (!s.mat.includes(t.trim())) s.mat.push(t.trim().slice(0, 60)); s.v = now(); save(); rerender(); },
  svNe: d => { const s = sitById(UI.sitId); if (!s) return; s.ne = Math.max(1, Math.min(20, (s.ne || 4) + (+d.d))); save(); rerender(); },
  svSitEdit: () => { const s = sitById(UI.sitId); if (!s) return; if (!s.par) s.par = atelierParcours(atelier(s.at)); openEditor(s.par, { sit:s.id }); },
  svSitParReset: async () => { const s = sitById(UI.sitId); if (!s) return; if (s.parEdited && !(await confirmBox('Revenir au parcours de l’atelier ?', 'Tes modifications du parcours seront perdues.', 'Revenir', true))) return; s.par = atelierParcours(atelier(s.at)); s.parEdited = false; save(); rerender(); },
  svSitAnim: () => { const s = sitById(UI.sitId); if (!s || !s.par) return; UI.svAnimList = [s.par]; UI.svAnimI = 0; UI.svBackView = 'sit'; UI.view = 'anim'; render(); },
  svSitChrono: () => { const s = sitById(UI.sitId); if (s) openSitChrono(s); },
  svSitGo: d => { const s = sitById(d.id); if (!s) return; UI.sitId = s.id; if (!s.par) return go('sit', { sitStep:4 }); openSitChrono(s); },
  svSitFile: async () => { const s = sitById(UI.sitId); if (!s) return; await downloadJSON(sitPacket(s), `${CFG.short}-situation-${nameOf(s.sid)}-${new Date().toISOString().slice(0, 10)}.json`.replace(/[\\/:*?"<>|\s]+/g, '-')); s.sent = now(); save(); rerender(); },
  svSitBack5: () => go('sit', { sitStep:5 }),
  /* enseignant */
  svDep: async d => { const C = ccfStore()[d.sid] = ccfStore()[d.sid] || {}; const v = await numberBox('Déplacement · ' + nameOf(d.sid) + ' (0 à 4)', C.dep ?? 2, { step:0.25, min:0, max:4 });
    if (v === undefined) return; if (v === null) delete C.dep; else C.dep = Math.max(0, Math.min(4, Math.round(v * 4) / 4)); save(); rerender(); },
  svLec: d => { const C = ccfStore()[d.sid] = ccfStore()[d.sid] || {}; C.lec = C.lec === +d.v ? undefined : +d.v; if (!C.lec) delete C.lec; save(); rerender(); },
  svA2t: d => { UI.a2t = d.t; rerender(); },
  svA2n: d => { UI.a2n = +d.n; rerender(); },
  svObs: d => { const A = afl2(), L = A.obs[d.n] = A.obs[d.n] || {}, o = L[d.sid] = L[d.sid] || {}; o.lv = o.lv === +d.v ? undefined : +d.v; if (!o.lv && !o.c) delete L[d.sid]; save(); rerender(); },
  svObsC: async d => { const A = afl2(), L = A.obs[d.n] = A.obs[d.n] || {}, o = L[d.sid] = L[d.sid] || {}; const t = await textBox('Commentaire · ' + nameOf(d.sid) + ' · leçon ' + d.n, o.c || ''); if (t == null) return; o.c = t.slice(0, 300); if (!o.lv && !o.c) delete L[d.sid]; save(); rerender(); },
  svSitEv: d => { const A = afl2(), e = A.ev[d.id] = A.ev[d.id] || {}; e.lv = e.lv === +d.v ? undefined : +d.v; if (!e.lv && !e.c) delete A.ev[d.id]; save(); rerender(); },
  svSitEvC: async d => { const A = afl2(), e = A.ev[d.id] = A.ev[d.id] || {}; const t = await textBox('Commentaire sur la situation', e.c || ''); if (t == null) return; e.c = t.slice(0, 300); if (!e.lv && !e.c) delete A.ev[d.id]; save(); rerender(); },
  svSitAnimP: d => { const x = S.sits?.[d.sid]?.[d.id]; if (!x || !x.par) return; UI.svAnimList = [x.par]; UI.svAnimI = 0; UI.svBack = 'afl2'; go('anim'); },
  svVal: d => { afl2().val[d.sid] = +d.v; const F = afl2().fin[d.sid]; if (F) delete F.pts; save(); rerender(); },
  svFin: d => { const A = afl2(), F = A.fin[d.sid] = A.fin[d.sid] || {}; if (F.deg === +d.v) { delete A.fin[d.sid]; } else { F.deg = +d.v; const v = A.val[d.sid] || 4, M = afl2Means(d.sid), P = CCF.aflPropose(M.m, v), rg = CCF.RANGES[v][F.deg - 1];
      F.pts = P && P.deg === F.deg ? P.pts : Math.round((rg[0] + rg[1]) / 2 * 10) / 10; } save(); rerender(); },
  svFinPts: async d => { const A = afl2(), F = A.fin[d.sid]; if (!F || !F.deg) return; const v = A.val[d.sid] || 4, rg = CCF.RANGES[v][F.deg - 1];
    const x = await numberBox(`Points AFL2 · ${nameOf(d.sid)} (${fmtN(rg[0], 1)} à ${fmtN(rg[1], 1)})`, F.pts ?? rg[0], { step:0.1, min:rg[0], max:rg[1] }); if (x == null || !isFinite(x)) return; F.pts = Math.max(rg[0], Math.min(rg[1], Math.round(x * 10) / 10)); save(); rerender(); },
});

/* =====================================================================
   18. Temps d'autonomie dans une leçon : chaque élève travaille SA situation de travail
       Leçon → tablettes : les dernières situations des élèves (QR de la leçon)
       Tablettes → enseignant : situations et essais avec « 📤 Envoyer mes saisies »
   ===================================================================== */
const esLite = e => ({ ts:e.ts, n:e.n ?? null, t:e.t, pn:e.pn || 0, nv:e.nv || null });
function mergeSit(old, s){
  if (!old) return s;
  const out = (s.v || 0) >= (old.v || 0) ? Object.assign({}, old, s) : Object.assign({}, s, old), m = {};
  [...(old.es || []), ...(s.es || [])].filter(Boolean).forEach(e => { const k = e.ts; if (!m[k] || Object.keys(e).length > Object.keys(m[k]).length) m[k] = e; });
  out.es = Object.values(m).sort((a, b) => a.ts - b.ts);
  return out;
}
const unpackSit = (ps, cid, sid) => Object.assign({}, ps, { cid, sid, par:ps.par ? unpackP(ps.par) : null });
function mergeSitsTeacher(c, list){   // list : [[sid, situation compacte], …]
  let k = 0; c.sits = c.sits || {};
  (list || []).forEach(([sid, ps]) => { if (!ps || !c.students.some(x => x.id === sid)) return; const m = c.sits[sid] = c.sits[sid] || {}, s = unpackSit(ps, c.id, sid);
    const merged = mergeSit(m[s.id], s); merged.rc = now(); if (JSON.stringify(m[s.id] && m[s.id].es) !== JSON.stringify(merged.es) || !m[s.id] || (s.v || 0) > (m[s.id].v || 0)) k++; m[s.id] = merged; });
  return k;
}
function autoCount(n){ return S.students.reduce((k, s) => k + Object.values(S.sits?.[s.id] || {}).reduce((j, x) => j + (x.es || []).filter(e => e && e.n === n).length, 0), 0); }

/* QR de la leçon : temps d'autonomie + dernière situation de chaque élève */
function seanceAuto(n){
  const x = LP(n), out = { au:[x.au.on ? 1 : 0, x.au.txt || ''] };
  if (x.au.on) { out.ss = {}; sortedStudents().forEach(s => { const L = Object.values(S.sits?.[s.id] || {}).sort((a, b) => (b.v || 0) - (a.v || 0)); if (!L[0]) return;
    const q = packSit(L[0]); q.es = (q.es || []).map(esLite); out.ss[s.id] = q; }); }
  return out;
}
function applyAuto(sx, n){
  const x = lesson(n); x.au = { on:!!(sx.au && sx.au[0]), txt:(sx.au && sx.au[1]) || '' };
  const t = now(), dirty = y => !y.rs || (y.v || 0) > y.rs || (y.es || []).some(e => e && e.ts > y.rs);
  Object.entries(sx.ss || {}).forEach(([sid, ps]) => { const s = unpackSit(ps, S.id, sid), i = sits().findIndex(y => y.id === s.id);
    if (i >= 0) { const o = sits()[i], d = dirty(o), m = mergeSit(o, s); m.rs = d ? o.rs : t; sits()[i] = m; } else { s.rs = t; sits().push(s); } });   // rs : déjà connu de l'enseignant
}
/* saisies envoyées : + les situations de travail modifiées sur cette tablette */
const sitsToSend = all => sits().filter(x => x.cid === S.id && (all || !x.rs || (x.v || 0) > x.rs || (x.es || []).some(e => e && e.ts > x.rs)));
const _buildMine = buildMine;
buildMine = function(all){ const o = _buildMine(all), L = sitsToSend(all); if (L.length) o.pkt.sits = L.map(x => [x.sid, packSit(x)]); o.nSit = L.length; return o; };
const _afterSend = afterSend;
afterSend = async function(){ const L = sitsToSend(false); await _afterSend(); const t = now(); L.forEach(x => x.rs = t); save(); };
const _viewSend = viewSend;
viewSend = function(){ const n = sitsToSend(false).length; return _viewSend().replace('</b></div>', `</b>${n ? `<div>+ ${n} situation${n > 1 ? 's' : ''} de travail (🧭 autonomie)</div>` : ''}</div>`); };
/* fusion des fiches : on garde le détail des passages (r.x), que la fusion case par case du socle ne connaît pas */
const _mergeRes = mergeRes;
mergeRes = function(R){
  const keep = [];
  Object.entries(R || {}).forEach(([l, byS]) => Object.entries(byS || {}).forEach(([sid, r]) => { if (!r || !Array.isArray(r.x)) return; const cur = res(l, sid);
    keep.push({ l, sid, A:cur ? { x:cur.x || [], c:cellsOf(cur) } : null, B:{ x:r.x, c:cellsOf(r) } }); }));
  const n = _mergeRes(R);
  keep.forEach(({ l, sid, A, B }) => { const out = res(l, sid); if (!out) return; const K = Math.max(B.x.length, A ? A.x.length : 0), xs = [];
    for (let k = 0; k < K; k++) { const ta = A ? (A.c['tps#' + k] || {}).t || 0 : -1, tb = (B.c['tps#' + k] || {}).t || 0, xa = A && A.x[k], xb = B.x[k];
      xs[k] = xb && (!xa || tb >= ta) ? xb : (xa || null); }
    out.x = xs; });
  return n;
};

/* ---------- 🧭 outil « Temps d'autonomie » de la leçon (enseignant) ---------- */
function profAuto(){
  const n = curLesson(), x = LP(n), A = afl2(), st = sortedStudents();
  let h = `<div class="card"><div class="form-row"><span><b>🧭 Temps d'autonomie · leçon ${n}</b><br><small class="muted">Pendant ce temps, chaque élève travaille <b>sa</b> situation de travail (🎯 Mon entraînement : problème, atelier, matériel, parcours simple, essais chronométrés). Les essais reviennent avec « 📤 Envoyer mes saisies ».</small></span>
      <button class="btn ${x.au.on ? 'green' : ''}" data-action="svAuOn">${x.au.on ? '✓ Prévu dans la leçon' : 'Prévoir un temps d\'autonomie'}</button></div>
    ${x.au.on ? `<div class="form-row"><span>Consigne affichée aux élèves</span><button class="btn small" data-action="svAuTxt">${esc(x.au.txt || '—')} ✎</button></div>
      <p class="muted small" style="margin-bottom:0">Le QR de la leçon emporte la dernière situation de chaque élève (envoyée de la maison ou faite en classe) : il la retrouve sur la tablette de son groupe.</p>` : ''}</div>`;
  if (x.au.on) h += `<div class="card scroll-x"><table class="tbl sv-auto"><thead><tr><th>Élève</th><th>Sa situation</th><th>Essais (leçon ${n})</th><th>Observation en classe</th><th>Situation</th></tr></thead><tbody>
    ${st.map(s => { const L = Object.values(S.sits?.[s.id] || {}).sort((a, b) => (b.v || 0) - (a.v || 0)), cur = L[0], a = cur ? atelier(cur.at) : null;
      const es = L.flatMap(y => (y.es || []).filter(e => e && e.n === n)).sort((p, q) => p.ts - q.ts), T = es.map(e => e.t / 10 + 5 * (e.pn || 0)), o = (A.obs[n] || {})[s.id] || {}, ev = cur ? A.ev[cur.id] || {} : {};
      return `<tr><td class="nm">${band(s.id)}${esc(nameOf(s.id))}${attOf(n, s.id) ? ` <span class="tag ${ATT[attOf(n, s.id)].cls}">${ATT[attOf(n, s.id)].n}</span>` : ''}</td>
        <td class="sv-wrap">${cur ? `${a ? a.ico + ' ' + esc(a.n) : '🎯 en préparation'}${cur.obj ? `<br><small>🎯 ${esc(cur.obj)}</small>` : ''}` : '<span class="muted">pas encore de situation</span>'}</td>
        <td>${T.length ? T.map(t => CCF.fmtT(t)).join(' → ') : '—'}</td>
        <td>${lvChips('svObs', `data-sid="${s.id}" data-n="${n}"`, o.lv, CCF.AFL2_DEG)}</td>
        <td>${cur ? lvChips('svSitEv', `data-id="${cur.id}"`, ev.lv, CCF.AFL2_DEG) : ''}</td></tr>`; }).join('')}</tbody></table>
    <p class="muted small">Appréciations de 1 à 4 (repères de l'AFL2) : elles alimentent l'onglet 🎯 Entraînement AFL2 (Suivi et bilans). Détail des situations : <button class="btn small" data-action="tab" data-tab="afl2">🎯 Entraînement AFL2</button></p></div>`;
  return h + flowNext('appel', '✅ Suivant : faire l\'appel');
}
/* =====================================================================
   19. Sauvegardes : la bibliothèque de parcours voyage avec la sauvegarde (.neps et copies automatiques)
   ===================================================================== */
const LIB_KEY = 'sauv2.library';
window.NEPS_AUTOSAVE_EXTRA = {
  get(){ try { return { lib:JSON.parse(localStorage.getItem(LIB_KEY) || '[]') }; } catch(e){ return { lib:[] }; } },
  set(o){ if (!o || !Array.isArray(o.lib)) return; let k = 0; o.lib.forEach(p => { try { if (!Store.findParcours(p.id)) { Store.saveToLibrary(Store.normalize(p)); k++; } } catch(e){} }); if (k) toast(`✓ ${k} parcours de la bibliothèque récupéré(s)`); },
};
const _encodeBackup = encodeBackup;
encodeBackup = function(o){ return _encodeBackup(o && o.classes && !o.extra ? { ...o, extra:window.NEPS_AUTOSAVE_EXTRA.get() } : o); };
const _decodeBackup = decodeBackup;
decodeBackup = async function(x){ const o = await _decodeBackup(x); if (o && o.extra) { window.NEPS_AUTOSAVE_EXTRA.set(o.extra); delete o.extra; } return o; };

/* =====================================================================
   12. Affichage : vues ajoutées au socle
   ===================================================================== */
const VIEWS = { chrono:viewChrono, anim:viewAnim, pdj:viewPdj, editor:viewEditor, train:viewTrain, sit:viewSit, sitSend:viewSitSend };
const _render = render;
render = function(){
  THUMBS = {};
  const v = UI.view;
  if (v !== 'chrono') stopChrono();
  if (v !== 'anim') stopSim();
  if (VIEWS[v] && ROOT.role && !(v === 'editor' && !(ED && ED.sit) && !(isProf() && UI.profUnlocked))) { stopScan(); VIEWS[v](); paintThumbs(); return; }
  if (VIEWS[v]) UI.view = 'home';
  _render(); paintThumbs();
};

/* =====================================================================
   13. Actions (boutons data-action)
   ===================================================================== */
const _tab = ACT.tab;
const libP = id => Store.findParcours(id);
Object.assign(ACT, {
  tab: d => { UI.svBack = null; UI.svBackView = null; if (d.tab === 'svAnim') { UI.svAnimList = null; UI.svAnimI = 0; UI.svBack = 'hub'; return go('anim'); } if (d.tab === 'svPdj') { UI.svBack = 'hub'; return go('pdj'); } return _tab(d); },
  go: d => { if (d.view === 'anim') { UI.svAnimList = null; UI.svAnimI = 0; } UI.svBackView = null; go(d.view); },
  svManual: () => { UI.svManual = !UI.svManual; rerender(); },
  svChrono: d => openChrono(d.sid, +d.k),
  svClose: async () => { if (CH && CH.s.taps.length && !CH.saved && !(await confirmBox('Quitter le chrono ?', 'Le passage en cours n\'est pas enregistré : il sera perdu.', 'Quitter', true))) return;
    const sid = CH ? CH.sid : null, sit = CH ? CH.sit : null; CH = null; persistCH(); if (sit) return go('sit', { sitId:sit, sitStep:5 }); sid ? go('entry', { sid }) : go('saisie'); },
  svDone: () => { CH = null; persistCH(); go('saisie'); },
  svMore: () => { const o = CH, k = nextTry(o.n, o.sid); CH = null; openChrono(o.sid, k, { oid:o.oid, pi:o.pi, to:o.s.timeObstacles }); },
  svSitMore: () => { const o = CH; CH = null; const st = sitById(o.sit); if (st) openSitChrono(st, o.oid); },
  svSitBack: () => { const sit = CH && CH.sit; CH = null; persistCH(); go('sit', { sitId:sit, sitStep:5 }); },
  svSwap: () => { const o = CH, k = nextTry(o.n, o.oid); CH = null;
    if (k == null) { toast(`Les passages de ${nameOf(o.oid)} sont déjà faits`); return go('entry', { sid:o.oid }); }
    UI.sid = o.oid; openChrono(o.oid, k, { oid:o.sid, pi:o.pi, to:o.s.timeObstacles }); },
  svPickObs: () => pickObserver(),
  svPickPar: async () => { if (!CH || CH.s.taps.length || CH.test) return; const p = await pickParcoursBox(CH.n, CH.s.parcours); if (!p || p.id === CH.s.parcours.id) return;
    const keep = { oid:CH.oid, pi:CH.pi, to:CH.s.timeObstacles }; newCH(CH.n, CH.sid, CH.k, p, keep); rerender(); },
  svOb: d => { const i = +d.i, v = +d.v; CH.ob[i] = CH.ob[i] === v ? null : v; CH.saved = false; if (navigator.vibrate) navigator.vibrate(15); persistCH(); rerender(); },
  svFault: d => { if (!CH || CH.test) return; const i = curObs(Chrono.compute(CH.s)); if (i < 0) return; ACT.svPen({ i, j:d.j || '0', d:d.d }); },
  svPen: d => { if (!CH || CH.saved) return; CH.pe = CH.pe || {}; const i = +d.i, j = +d.j, a = CH.pe[i] = CH.pe[i] || [0, 0, 0, 0];
    a[j] = Math.max(0, Math.min(j < 2 ? 1 : 9, a[j] + (+d.d))); if (j < 2 && a[j]) a[1 - j] = 0;
    if (!a.some(Boolean)) delete CH.pe[i]; syncFaults(); if (navigator.vibrate) navigator.vibrate(20); persistCH(); rerender(); },
  svPenSet: d => { if (!CH || CH.saved) return; CH.pe = CH.pe || {}; const i = +d.i, a = CH.pe[i] = CH.pe[i] || [0, 0, 0, 0]; a[0] = 0; a[1] = 0; if (d.v !== '') a[+d.v] = 1;
    if (!a.some(Boolean)) delete CH.pe[i]; syncFaults(); persistCH(); rerender(); },
  svNv: d => { if (!CH || CH.saved) return; CH.nv = CH.nv === d.v ? null : d.v; persistCH(); rerender(); },
  svAbandon: async () => { if (!CH || CH.saved) return; if (!(await confirmBox('Abandon ?', 'Le passage s\'arrête ici et sera noté « non validé » (abandon). « Annuler le dernier » permet de revenir en arrière.', 'Abandon', true))) return;
    CH.nv = 'ab'; persistCH(); rerender(); },
  svUndo: () => { if (CH && CH.nv === 'ab' && !CH.saved) { CH.nv = null; persistCH(); rerender(); return toast('Abandon annulé'); }
    if (CH && Chrono.undo(CH.s)) { if (CH.dd) delete CH.dd[CH.s.taps.length]; CH.saved = false; persistCH(); rerender(); toast('Dernier top annulé'); } },
  svReset: async () => { if (!CH) return; if (CH.s.taps.length && !CH.saved && !(await confirmBox('Recommencer le passage ?', 'Les temps et les observations de ce passage seront effacés.', 'Recommencer', true))) return;
    newCH(CH.n, CH.sid, CH.k, CH.s.parcours, { oid:CH.oid, pi:CH.pi, to:CH.s.timeObstacles, sit:CH.sit }); rerender(); },
  svSave: () => saveCH(),
  /* animation */
  svAnimI: d => { UI.svAnimI = +d.i; rerender(); },
  svSpeed: d => { UI.svSpeed = +d.v; Sim.setSpeed(UI.svSpeed); $$('[data-action="svSpeed"]').forEach(b => b.classList.toggle('on', +b.dataset.v === UI.svSpeed)); },
  svAnimLib: d => { const p = libP(d.pid); if (!p) return; UI.svAnimList = [p]; UI.svAnimI = 0; UI.svBack = 'parcours'; go('anim'); },
  svAnimDay: d => { UI.svAnimList = null; UI.svAnimI = +d.i; UI.svBack = 'svPar'; go('anim'); },
  /* bibliothèque */
  svNew: () => openEditor(Store.emptyParcours(4), { isNew:true, back:'parcours' }),
  svEdit: d => { const p = libP(d.pid); if (p) openEditor(p, { back:'parcours' }); },
  svDup: d => { const p = libP(d.pid); if (!p) return; const c = Store.clone(p); c.id = Store.uid(); c.builtin = false; c.name = p.name + ' (copie)'; openEditor(c, { isNew:true, back:'parcours' }); },
  svDelLib: async d => { const p = libP(d.pid); if (p && await confirmBox('Supprimer ce parcours ?', `« ${esc(p.name)} » sera retiré de la bibliothèque (les leçons qui l'utilisent gardent leur copie).`, 'Supprimer', true)) { Store.deleteFromLibrary(p.id); rerender(); } },
  svExport: () => downloadJSON(Store.library().user.map(Store.toExchange), `Sauvetage-parcours-${new Date().toISOString().slice(0, 10)}.json`),
  svToLesson: d => { const n = curLesson(), x = LP(n), p = libP(d.pid); if (!p) return;
    if (x.par.some(q => q.id === p.id)) { x.par = x.par.filter(q => q.id !== p.id); Object.keys(x.asg).forEach(k => { if (x.asg[k] === p.id) delete x.asg[k]; }); }
    else { const c = Store.clone(p); c.builtin = false; x.par.push(c); toast(`✓ Ajouté à la leçon ${n}`); }
    save(); rerender(); },
  /* piliers */
  svPilEdit: d => { const P = pilier(d.id); if (!P) return;
    const m = modal(`<h2>✎ Pilier</h2><label class="sv-lbl">Nom<input id="pe-n" value="${esc(P.n)}" style="width:100%"></label>
      <label class="sv-lbl">Contenus (une ligne par contenu)<textarea id="pe-c" rows="4" style="width:100%">${esc(P.c || '')}</textarea></label>
      ${P.cr.map((c, i) => `<div class="sv-pe"><b>Critère ${i + 1}</b><input id="pe-t${i}" value="${esc(c.t)}" placeholder="Critère" style="width:100%"><input id="pe-o${i}" value="${esc(c.o || '')}" placeholder="Observable (ce que l'observateur voit)" style="width:100%"></div>`).join('')}
      <div class="btn-row spread" style="margin-top:12px"><button class="btn ghost" data-x>Annuler</button><button class="btn primary" data-ok>Enregistrer</button></div>`, { wide:true });
    m.querySelector('[data-x]').onclick = closeModal;
    m.querySelector('[data-ok]').onclick = () => { const v = id => m.querySelector('#' + id).value.trim();
      pilStore()[P.id] = { n:v('pe-n') || P.n, c:v('pe-c'), cr:[0, 1, 2].map(i => ({ t:v('pe-t' + i) || ('Critère ' + (i + 1)), o:v('pe-o' + i) })) };
      applyPiliers(); save(); closeModal(); rerender(); }; },
  svPilReset: d => { delete pilStore()[d.id]; applyPiliers(); save(); rerender(); },
  /* programmation de la leçon */
  svKind: d => { LP(curLesson()).kind = d.k; save(); rerender(); },
  svTdist: d => { LP(curLesson()).tdist = +d.d; save(); rerender(); },
  svTent: d => { LP(curLesson()).tent = d.e; save(); rerender(); },
  svObj: async () => { const x = LP(curLesson()), t = await textBox('Objectif / consignes de la leçon ' + curLesson(), x.obj); if (t == null) return; x.obj = t.slice(0, 200); save(); rerender(); },
  svPil: d => { const x = LP(curLesson()); x.pil = x.pil.includes(d.id) ? x.pil.filter(i => i !== d.id) : [...x.pil, d.id]; save(); rerender(); },
  svAddPar: async () => { const n = curLesson(), lib = Store.library(), pool = [...lib.user, ...lib.builtins];
    const m = modal(`<h2>＋ Parcours de la bibliothèque · leçon ${n}</h2><div class="sv-grid">${pool.map((p, i) => `<button class="sv-pcard ${LP(n).par.some(q => q.id === p.id) ? 'on' : ''}" data-i="${i}" style="--pc:#0062C4">${thumb(p)}<b>${esc(p.name)}</b><small>${p.n * 25} m · ${esc(Store.summary(p))}</small></button>`).join('')}</div>
      <div class="btn-row spread" style="margin-top:12px"><span></span><button class="btn ghost" data-x>Fermer</button></div>`, { wide:true });
    paintThumbs(); m.querySelector('[data-x]').onclick = () => { closeModal(); rerender(); };
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const p = pool[+b.dataset.i], x = LP(n); if (!x.par.some(q => q.id === p.id)) { const c = Store.clone(p); c.builtin = false; x.par.push(c); save(); } b.classList.add('on'); toast('✓ ' + p.name); }); },
  svNewPar: () => openEditor(Store.emptyParcours(4), { isNew:true, toLesson:curLesson(), back:'svPar' }),
  svEditDay: d => { const p = LP(curLesson()).par.find(q => q.id === d.pid); if (p) openEditor(p, { toLesson:curLesson(), back:'svPar' }); },
  svAuOn: () => { const x = LP(curLesson()); x.au.on = !x.au.on; save(); rerender(); },
  svAuTxt: async () => { const x = LP(curLesson()), t = await textBox('Consigne du temps d\'autonomie', x.au.txt); if (t == null) return; x.au.txt = t.slice(0, 200); save(); rerender(); },
  svRmPar: d => { const x = LP(curLesson()); x.par = x.par.filter(p => p.id !== d.pid); Object.keys(x.asg).forEach(k => { if (x.asg[k] === d.pid) delete x.asg[k]; }); save(); rerender(); },
  svAsg: d => { const x = LP(curLesson()); if (d.pid) x.asg[d.sid] = d.pid; else delete x.asg[d.sid]; save(); rerender(); },
  svAsgAll: d => { const x = LP(curLesson()); S.students.forEach(s => { if (d.pid) x.asg[s.id] = d.pid; else delete x.asg[s.id]; }); save(); rerender(); },
  svTestTargets: async () => { const n = curLesson(), f = fieldById('vit');
    const best = sid => { const a = vals(Array.from({ length:tries(n) }, (_, j) => rawVal(n, sid, f, j))); return a.length ? Math.max(...a) : null; };
    const got = S.students.filter(s => best(s.id) != null);
    if (!got.length) return toast('Aucune vitesse mesurée pour cette leçon (récupérez d\'abord les saisies)');
    if (!(await confirmBox('Mettre à jour les cibles ?', `${got.length} élève(s) : la meilleure vitesse du test de la leçon ${n} devient la cible (vitesse de nage de sauveteur).`, 'Mettre à jour'))) return;
    got.forEach(s => { (S.targets[s.id] = S.targets[s.id] || {}).vit = r10(best(s.id), 2); }); save(); rerender(); toast(`✓ ${got.length} cible(s) mise(s) à jour`); },
  /* éditeur */
  edLen: async d => { const x = ED.draft;
    if (+d.d > 0) { if (x.n >= Store.MAX_LEN) return; x.n++; x.obstacles.push([]); }
    else { if (x.n <= 1) return; const lost = x.obstacles[x.n - 1].length; if (lost && !(await confirmBox('Retirer la dernière longueur ?', `${Store.lenLabel(x.n - 1)} contient ${lost} obstacle(s) qui seront supprimés.`, 'Retirer', true))) return; x.n--; x.obstacles.pop(); }
    ED.dirty = true; rerender(); },
  edEntree: d => { ED.draft.entree = d.e; ED.dirty = true; rerender(); },
  edNiv: d => { if (+d.v) ED.draft.niv = +d.v; else delete ED.draft.niv; if (+d.v && !ED.draft.mq) ED.draft.mq = CCF.NIV[+d.v].mq; ED.dirty = true; rerender(); },
  edMq: d => { ED.draft.mq = ED.draft.mq === d.v ? undefined : d.v; if (!ED.draft.mq) delete ED.draft.mq; ED.dirty = true; rerender(); },
  edAdd: d => { const arr = ED.draft.obstacles[+d.li]; if (arr.length >= Store.MAX_OBS_PER_LEN) return; const last = arr.length ? Math.max(...arr.map(o => o.dist + (o.depl || 0))) : 5;
    arr.push({ id:edNextId(), type:'cerceau', dist:Math.min(22, arr.length ? last + 4 : 10) }); ED.dirty = true; rerender(); },
  edDel: d => { const li = +d.li; ED.draft.obstacles[li] = ED.draft.obstacles[li].filter(o => o.id !== +d.id); ED.dirty = true; rerender(); },
  edCancel: async () => { if (ED && ED.dirty && !(await confirmBox('Quitter sans enregistrer ?', 'Les modifications de ce parcours seront perdues.', 'Quitter', true))) return; const b = ED ? ED.back : 'parcours', sit = ED && ED.sit; ED = null; if (sit) return go('sit', { sitId:sit, sitStep:4 }); go('prof', { profTab:b }); },
  edSave: async () => { const x = ED.draft; let name = (x.name || '').trim();
    if (ED.sit) { const st = sitById(ED.sit); if (!st) return; x.name = name || 'Mon atelier'; x.obstacles.forEach(a => a.sort((p, q) => p.dist - q.dist));
      st.par = Store.normalize(x); st.parEdited = true; st.v = now(); save(); const id = ED.sit; ED = null; toast('✓ Parcours de ma situation enregistré'); return go('sit', { sitId:id, sitStep:4 }); }
    if (!name) { name = await textBox('Nom du parcours', ''); if (!name) return; }
    if (Store.nameExists(name, x.id) && !(await confirmBox('Nom déjà utilisé', `Un autre parcours s'appelle déjà « ${esc(name)} ». Enregistrer quand même ?`, 'Enregistrer'))) return;
    x.name = name; x.obstacles.forEach(a => a.sort((p, q) => p.dist - q.dist));
    const saved = Store.normalize(Store.saveToLibrary(x));
    if (ED.toLesson) { const L = LP(ED.toLesson), c = Store.clone(saved); c.builtin = false; const i = L.par.findIndex(p => p.id === c.id); if (i >= 0) L.par[i] = c; else L.par.push(c); save(); }
    // les leçons qui utilisent ce parcours gardent leur copie : on propose de la mettre à jour pour la leçon en cours
    else { const L = LP(curLesson()), i = L.par.findIndex(p => p.id === saved.id); if (i >= 0) { const c = Store.clone(saved); c.builtin = false; L.par[i] = c; save(); } }
    toast('✓ Parcours enregistré'); const b = ED.back; ED = null; go('prof', { profTab:b }); },
});

/* =====================================================================
   14. Démarrage (après celui du socle)
   ===================================================================== */
window.addEventListener('DOMContentLoaded', () => { applyPiliers(); rerender(); });

})();
