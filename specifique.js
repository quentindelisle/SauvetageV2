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
  if (!x.tdist) x.tdist = 50; if (!x.tent) x.tent = 'dive'; if (x.obj == null) x.obj = ''; if (!x.au) x.au = { on:false, txt:'' }; if (!Array.isArray(x.tk)) x.tk = [];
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
  Object.assign(p.sx, seanceCCF(), seanceAuto(n), { tk:x.tk, plan:x.plan && x.plan.t ? x.plan : { t:[] } });   // barème, manques, déplacement, retours (§ 15-16) · temps d'autonomie (§ 18)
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
    S.depR = sx.dep || {}; S.dg = sx.dg || {}; S.fb = sx.fb || {}; applyAuto(sx, p.cur); lesson(p.cur).tk = Array.isArray(sx.tk) ? sx.tk : []; lesson(p.cur).plan = sx.plan && Array.isArray(sx.plan.t) ? sx.plan : { t:[] };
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
  if (t == null || !vs.length) return { lv:null, why:`${done.length} passage(s) · ${fTxt} · sans vitesse cible` };
  const e = avg(vs.map(v => Math.abs(v / t - 1)));
  return { lv:Math.max(1, FR_SPEED(e) - pen), why:`${done.length} passage(s) · écart à la vitesse cible ${Math.round(e * 100)} % · ${fTxt}` };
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
const OBS_DIST = { cerceau:1, objet:1, tapis:3 };   // distance comptée dans l'obstacle (apnée, mannequin : distance annoncée);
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
  const same = CH && CH.n === n && CH.sid === sid && CH.k === k && CH.cid === S.id && !CH.saved;
  if (!same || (keep && keep.par && !CH.s.taps.length && CH.s.parcours.id !== keep.par.id)) {
    let p = (keep && keep.par) || defaultParcours(n, sid);
    if (!p) { p = await pickParcoursBox(n, null); if (!p) return; }
    newCH(n, sid, k, p, keep || {});
  }
  CH.from = keep && keep.from || CH.from || null; persistCH();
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
    else if (t != null) { const e = w.v / t - 1, ok = Math.abs(e) <= 0.10; sp = `🏊 Vitesse de nage (sans obstacle) : <b>${fmtV(w.v)}</b> · vitesse cible ${fmtV(t)} · <span class="${ok ? 'sv-ok' : 'sv-ko'}">${gapTxt(w.v, t)}${ok ? ' · vitesse stable 👍' : ''}</span>`; }
    else sp = `🏊 Vitesse de nage (sans obstacle) : <b>${fmtV(w.v)}</b> <span class="muted">(pas encore de vitesse cible)</span>`;
  }
  const n = CH.n, more = CH.saved && !CH.sit ? nextTry(n, CH.sid) : null, I = CH.test ? null : chInfo(c);
  return `<div class="card sv-finish"><div class="sv-fin-t">${CH.nv === 'ab' ? '🏳️ Abandon · ' : 'Arrivée · '}${Chrono.fmt(total)}${pen.n ? ` <small>+ ${pen.n} × 5 s = <b>${Chrono.fmt(total + pen.sec * 1000)}</b></small>` : ''}</div>
    ${sp ? `<div class="sv-fin-s">${sp}</div>` : ''}
    ${(() => { const a = achievedList(c), L = c.obstacles.map((x, i) => a[i] != null ? `<span class="pill ${a[i] < plannedOf(x.o) ? 'sv-short' : ''}">${distTxt(x.o, a[i])}</span>` : '').join(''); return L ? `<div class="sv-pc-v" style="margin-bottom:10px">${L}</div>` : ''; })()}
    ${I ? splitsHTML(I.p, I.x, I.issues, 5) : CH.test ? splitsHTML(CH.s.parcours, chX(c), [], 3) : ''}
    ${CH.saved ? '' : penGridHTML(c)}
    ${I && !CH.sit ? baremeHTML(I.E, CH.sid) : ''}
    ${CH.saved ? `<p><b>✓ ${CH.sit ? 'Essai' : 'Passage'} enregistré.</b></p><div class="btn-row">
        ${CH.sit ? `<button class="btn primary" data-action="svSitMore">▶ Nouvel essai</button><button class="btn" data-action="svSitBack">← Ma situation</button>`
        : `${CH.oid && !isOff(attOf(n, CH.oid)) && attOf(n, CH.oid) !== 3 ? `<button class="btn orange" data-action="svSwap">↔ On inverse : ${esc(nameOf(CH.oid))} nage, ${esc(nameOf(CH.sid))} observe</button>` : ''}
        ${more != null ? `<button class="btn primary" data-action="svMore">▶ Passage ${more + 1} de ${esc(nameOf(CH.sid))}</button>` : ''}
        ${CH.from === 'anim' ? `<button class="btn primary" data-action="svChronoPar" data-pid="${esc(CH.s.parcours.id)}">⏱️ Élève suivant sur ce parcours</button>` : ''}
        <button class="btn" data-action="svDone">${CH.from === 'anim' ? '🏊 Retour au parcours' : '▦ Retour aux élèves'}</button>`}</div>`
      : `<div class="btn-row"><button class="btn green sv-big" data-action="svSave">✓ Enregistrer ${CH.sit ? 'l’essai' : 'le passage'}</button></div>`}</div>`;
}
function timelineHTML(c){
  const t = CH.s.taps;
  return c.steps.map((st, k) => {
    const cls = k < t.length ? 'done' : k === t.length ? 'now' : '';
    let dur = '';
    if (st.kind === 'obsEnd' && k < t.length) { const x = c.obstacles.find(x => x.li === st.li && x.o.id === st.obsId); if (x && x.dur != null) dur = 'durée ' + Chrono.fmt(x.dur); if (x && isDistObs(x.o)) { const d = CH.dd && CH.dd[k] != null ? CH.dd[k] : plannedOf(x.o); dur += (dur ? ' · ' : '') + (d === plannedOf(x.o) ? d + ' m ✓' : d + ' / ' + plannedOf(x.o) + ' m'); } }
    if ((st.kind === 'turn' || st.kind === 'finish') && k < t.length) { const l = c.lengths[st.li]; if (l.dur != null) { dur = `${Store.lenLabel(st.li)} : ${Chrono.fmt(l.dur)} · <b class="sv-lv">${fmtN(25000 / l.dur, 2)} m/s</b>`;
      const pv = st.li % 2 === 1 ? c.lengths[st.li - 1] : null; if (pv && pv.dur != null) dur += ` · 50 m : <b class="sv-lv">${fmtN(50000 / (pv.dur + l.dur), 2)} m/s</b>`; } }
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
      <div class="sv-duo"><div class="sv-who"><small>🏊 Nageur</small><b>${esc(nameOf(CH.sid))}</b><small>${t != null ? 'Vitesse de nage cible : ' + fmtV(t) : CH.test ? 'Test : sa vitesse sera mesurée' : 'Pas encore de vitesse de sauveteur'}</small></div>
        <button class="sv-who obs ${CH.oid ? '' : 'empty'}" data-action="svPickObs"><small>👀 Observateur</small><b>${CH.oid ? esc(nameOf(CH.oid)) : 'Choisir…'}</b><small>Il observe et coche les critères</small></button></div>
      ${x.pil.length ? `<label class="sv-pilsel"><small>Pilier observé</small><select id="sv-pil">${x.pil.map(id => pilier(id)).filter(Boolean).map(P => `<option value="${P.id}" ${CH.pi === P.id ? 'selected' : ''}>${esc(P.n)}</option>`).join('')}<option value="" ${!CH.pi ? 'selected' : ''}>Pas d'observation</option></select></label>` : ''}
    </div>
    ${!c.finished ? `<div class="card sv-live"><canvas class="sv-schema" id="sv-schema"></canvas></div>` : ''}
    <div class="sv-clock ${!c.started ? 'idle' : c.finished || ab ? 'done' : ''}" id="sv-clock">${Chrono.fmt(ab ? chTotal(c) : c.elapsed)}</div>
    ${ab ? '<div class="sv-nv">🏳️ Abandon : passage non validé</div>' : ''}
    ${(() => { const o = stepObs(c.next);
      const wh = (() => { const lk = CH.s.taps.length - 1, st = c.steps[lk], lo = st && st.kind === 'obsEnd' ? stepObs(st) : null; return isDistObs(lo) && !ab && !c.finished ? wheelHTML(lk, lo, st) : ''; })();
      return wh + `<button class="sv-tap ${c.next ? 'k-' + c.next.kind : ''}" id="sv-tap" ${c.finished || ab ? 'disabled' : ''}><span class="sv-tl">${c.next ? esc(c.next.label) : 'Terminé'}</span><span class="sv-ts">${c.next ? esc(c.next.sub) : 'Temps final ' + Chrono.fmt(c.total)}</span></button>`; })()}
    ${penToolsHTML(c, locked)}
    ${c.finished || ab ? obsCard() + finishCard(c) : ''}
  </div><div class="sv-col">
    <div class="card"><div class="sv-kpis"><div><small>Longueurs</small><b>${c.lenTotal ? Chrono.fmt(c.lenTotal) : '—'}</b></div><div><small>Obstacles</small><b>${!CH.test ? (c.obsTotal ? Chrono.fmt(c.obsTotal) : '—') : '—'}</b></div><div><small>Nage seule</small><b>${c.lenTotal ? Chrono.fmt(c.swimTotal) : '—'}</b></div></div>
      <ol class="sv-tlist">${timelineHTML(c)}</ol></div>
  </div></div>`;
  // liaisons
  const tap = $('#sv-tap'); if (tap) tap.addEventListener('pointerdown', e => { e.preventDefault(); doTap(); });
  $$('.sv-dbtn').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); doTap(+b.dataset.dd); }));
  bindWheels();
  const ps = $('#sv-pil'); if (ps) ps.onchange = () => { CH.pi = ps.value || null; CH.ob = [null, null, null]; CH.saved = false; persistCH(); rerender(); };
  let done = -1; c.lengths.forEach((l, i) => { if (l.dur != null) done = i; });
  const hl = c.next ? { li:c.next.kind === 'start' ? 0 : c.next.li, obsId:c.next.obsId ?? null } : null;
  requestAnimationFrame(() => { const cv = $('#sv-schema'); if (cv) Schema.render(cv, p, { theme:'light', highlight:hl, doneUpTo:done }); const nw = $('#sv-now'); if (nw) { const ol = nw.parentElement; ol.scrollTop = Math.max(0, nw.offsetTop - ol.offsetTop - 60); } });
  const running = c.started && !c.finished && !ab;
  if (running && !chTimer) chTimer = setInterval(() => { const el = $('#sv-clock'); if (el && CH) el.textContent = Chrono.fmt(Chrono.elapsed(CH.s)); }, 100);
  if (!running && chTimer) { clearInterval(chTimer); chTimer = null; }
  lockScreen();
}
/* roue graduée : distance exacte (au mètre) réalisée en apnée ou en remorquage, saisie par l'observateur */
const WH_STEP = 36;
function wheelHTML(k, o, st){
  const pl = plannedOf(o), v = CH.dd && CH.dd[k] != null ? CH.dd[k] : pl;
  return `<div class="sv-wh" data-k="${k}" data-max="${pl}"><div class="sv-wh-h"><span>${o.type === 'apnee' ? '🫧' : '🛟'} <b>${esc(Store.TYPES[o.type].short)}</b>${st ? ` · ${esc(Store.lenLabel(st.li))}` : ''} — distance réalisée</span>
      <span class="sv-wh-val"><b class="sv-wh-v">${v}</b> m <small>/ ${pl} m</small></span></div>
    <div class="sv-wh-box"><button class="sv-wh-b" data-d="-1" aria-label="moins 1 m">−</button><div class="sv-wh-rw"><div class="sv-wh-r"><div class="sv-wh-in"><b class="sv-wh-sp"></b>${Array.from({ length:pl + 1 }, (_, m) => `<span class="${m % 5 === 0 ? 'maj' : ''}" data-m="${m}"><i></i><em>${m % 5 === 0 || m === pl ? m : ''}</em></span>`).join('')}<b class="sv-wh-sp"></b></div></div><div class="sv-wh-c"></div></div><button class="sv-wh-b" data-d="1" aria-label="plus 1 m">+</button></div>
    <small class="muted">Faites tourner la roue (ou − / +) jusqu'à l'endroit où l'élève s'est arrêté. ${pl} m = obstacle complet.</small></div>`;
}
function bindWheels(){
  $$('.sv-wh').forEach(w => { const r = w.querySelector('.sv-wh-r'), k = +w.dataset.k, mx = +w.dataset.max, lab = w.querySelector('.sv-wh-v');
    const get = () => CH.dd && CH.dd[k] != null ? CH.dd[k] : mx;
    const put = (v, re) => { if (!r.isConnected) return; v = Math.max(0, Math.min(mx, Math.round(v))); CH.dd = CH.dd || {}; if (CH.dd[k] === v) return; CH.dd[k] = v; CH.saved = false; persistCH(); lab.textContent = v; if (re) rerender(); };
    let ready = false; requestAnimationFrame(() => { w.querySelectorAll('.sv-wh-sp').forEach(b => { b.style.width = Math.max(0, r.clientWidth / 2 - WH_STEP / 2) + 'px'; }); r.scrollLeft = get() * WH_STEP; setTimeout(() => { ready = true; }, 150); });
    let tm = null; r.addEventListener('scroll', () => { if (!ready) return; lab.textContent = Math.max(0, Math.min(mx, Math.round(r.scrollLeft / WH_STEP))); clearTimeout(tm); tm = setTimeout(() => { if (r.isConnected && ready) put(r.scrollLeft / WH_STEP, true); }, 350); }, { passive:true });
    w.querySelectorAll('.sv-wh-b').forEach(b => b.onclick = () => { put(get() + (+b.dataset.d), false); r.scrollTo({ left:get() * WH_STEP, behavior:'smooth' }); });
    w.querySelectorAll('.sv-wh-in span').forEach(sp => sp.onclick = () => r.scrollTo({ left:+sp.dataset.m * WH_STEP, behavior:'smooth' })); });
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
  setTop('🏊 ' + (UI.svAnimList ? 'Voir le parcours' : isTest(n) ? 'Test S1 du jour' : 'Parcours du jour'), UI.svAnimList ? '' : lessonLabel(n) + (isTest(n) ? '' : ' · ' + list.length + ' parcours'), backBtn());
  if (!list.length) { $('#main').innerHTML = `<div class="card center"><b>Pas de parcours pour la leçon ${n}.</b><br><span class="muted">${isProf() ? 'Choisissez-les dans Ma leçon → 🗺️ Parcours du jour.' : 'Recevez d\'abord la leçon.'}</span>${isProf() && UI.profUnlocked ? '<div class="btn-row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-action="tab" data-tab="svPar">🗺️ Choisir les parcours</button></div>' : ''}</div>`; return; }
  const i = Math.min(UI.svAnimI || 0, list.length - 1), p = list[i], x = LP(n);
  const who = UI.svAnimList ? [] : sortedStudents().filter(s => asgOf(n, s.id) === p.id).map(s => nameOf(s.id));
  $('#main').innerHTML = `${list.length > 1 ? `<div class="filters">${list.map((q, j) => `<button class="chip ${j === i ? 'on' : ''}" data-action="svAnimI" data-i="${j}"><span class="dot" style="background:${PCOL[j % PCOL.length]}"></span>P${j + 1} · ${esc(q.name)}</button>`).join('')}</div>` : ''}
    <div class="card"><div class="btn-row spread"><div><h3 style="margin:0">${esc(p.name)}</h3><div class="muted">${p.n} longueur${p.n > 1 ? 's' : ''} (${p.n * 25} m) · ${esc(Store.summary(p))}</div>
      ${!UI.svAnimList && x.par.length > 1 ? `<div class="muted">👥 ${who.length ? esc(who.join(', ')) : 'au choix'}</div>` : ''}</div>
      ${!UI.svAnimList ? `<div class="btn-row" style="margin-top:8px"><button class="btn orange sv-chr-b" data-action="svChronoPar" data-pid="${esc(p.id)}">⏱️ Chronométrer un élève sur ce parcours</button></div>` : ''}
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
function edWarn(){ const w = Store.warnings(ED.draft); if (ED.draft.niv && ED.draft.n !== CCF.EP_LEN) w.unshift(`Parcours de l'épreuve : ${CCF.EP_DIST} m, soit ${CCF.EP_LEN} longueurs (150 m + la longueur du remorquage). Avec ${ED.draft.n} longueurs, le temps sera ramené à ${CCF.EP_DIST} m et aucune note ne sera calculée.`); return w.length ? w.map(x => `<li>${esc(x)}</li>`).join('') : (Store.countObstacles(ED.draft) ? '<li class="sv-ok">Parcours cohérent.</li>' : '<li>Ajoutez des obstacles dans les longueurs.</li>'); }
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
      ${user ? `<button class="btn small ghost" data-action="svDelLib" data-pid="${esc(p.id)}">🗑</button>` : ''}</div>
    <div class="sv-lcs"><small>Leçons :</small>${Array.from({ length:S.settings.nbLessons }, (_, i) => i + 1).map(l => { const on = LP(l).par.some(q => q.id === p.id);
      return `<button class="sv-lc ${on ? 'on' : ''} ${isTest(l) ? 'test' : ''}" data-action="svParL" data-pid="${esc(p.id)}" data-n="${l}" title="${isTest(l) ? 'Leçon ' + l + ' : Test S1' : 'Leçon ' + l}">${l}${isTest(l) ? '⏱️' : ''}</button>`; }).join('')}</div></div>`;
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
  const n = curLesson(), nx = isTest(n) ? ['svTech', '🏊 Suivant : travail technique'] : ['svPar', '🗺️ Suivant : parcours du jour'];
  return _profLecon().replace("Nombre d'essais par élève", 'Nombre de passages par élève').replace(/<div class="flow-next">[\s\S]*$/, '') + progHTML() + planChronoHTML(n) + flowNext(nx[0], nx[1]);
};
/* ---------- 🗺️ Parcours du jour et attribution P1 / P2… ---------- */
function parDuJourHTML(){
  const n = curLesson(), x = LP(n), st = sortedStudents(), lib = Store.library(), pool = [...lib.user, ...lib.builtins];
  const sel = id => x.par.findIndex(p => p.id === id);
  let h = x.kind === 'test' ? `<div class="card sv-test"><b>⏱️ La leçon ${n} est programmée en Test S1</b> (${x.tdist} m sans obstacle) : c'est le test qui s'affiche dans la visualisation.
      <div class="btn-row" style="margin-top:8px"><button class="btn primary" data-action="svKind" data-k="parcours">🏊 En faire une leçon Parcours</button></div></div>` : '';
  h += `<div class="card"><div class="btn-row spread"><h3 style="margin:0">🗺️ Parcours utilisés dans la leçon ${n} <small class="muted">(${x.par.length})</small></h3>
      <span class="btn-row">${x.par.length ? `<button class="btn small" data-action="svAnimDay" data-i="0">▶ Visualiser</button>` : ''}<button class="btn small primary" data-action="svNewPar">＋ Créer un parcours</button></span></div>
    ${x.par.length ? `<div class="sv-grid">${x.par.map((p, i) => `<div class="sv-pcard on" style="--pc:${PCOL[i % PCOL.length]}">${thumb(p)}<b><span class="sv-pn">P${i + 1}</span> ${esc(p.name)}</b><small>${p.n * 25} m · ${esc(Store.summary(p))}${(g => g ? ' · ' + CCF.NIV[g.niv].short + (g.sure ? '' : ' ?') : '')(CCF.guessNiv(p))}</small>
      ${x.par.length > 1 ? `<small><b>${st.filter(s => x.asg[s.id] === p.id).length}</b> élève(s) attribué(s)</small>` : ''}<span class="btn-row"><button class="btn small" data-action="svAnimDay" data-i="${i}">▶ Voir</button><button class="btn small ghost" data-action="svEditDay" data-pid="${esc(p.id)}">✎</button>${i ? `<button class="btn small ghost" data-action="svParUp" data-i="${i}">⬅</button>` : ''}<button class="btn small ghost" data-action="svRmPar" data-pid="${esc(p.id)}">✕ Retirer</button></span></div>`).join('')}</div>`
      : '<p class="muted"><b>Aucun parcours choisi.</b> Touchez ci-dessous le ou les parcours de cette leçon.</p>'}</div>
    <div class="card"><h3 style="margin-top:0">Choisir dans la bibliothèque <small class="muted">· touchez pour ajouter ou retirer (plusieurs possibles)</small></h3>
      <div class="sv-grid">${pool.map(p => { const i = sel(p.id); return `<button class="sv-pcard sv-pick ${i >= 0 ? 'on' : ''}" data-action="svParToggle" data-pid="${esc(p.id)}" style="--pc:${i >= 0 ? PCOL[i % PCOL.length] : '#9AA3B5'}">${thumb(p)}<b>${i >= 0 ? `<span class="sv-pn">P${i + 1}</span> ` : ''}${esc(p.name)}</b><small>${p.n * 25} m · ${esc(Store.summary(p))}</small><span class="sv-chk">${i >= 0 ? '✓ Dans la leçon' : '＋ Ajouter'}</span></button>`; }).join('')}</div></div>`;
  if (x.par.length > 1 && st.length) h += `<div class="card"><h3>🧭 Qui fait quel parcours ?</h3><p class="muted">« Au choix » : le parcours se choisit au chrono. Sinon il se sélectionne tout seul pour l'élève.</p>
    <div class="btn-row"><b>Tout le monde :</b><button class="chip" data-action="svAsgAll" data-pid="">Au choix</button>${x.par.map((p, i) => `<button class="chip" data-action="svAsgAll" data-pid="${esc(p.id)}"><span class="dot" style="background:${PCOL[i % PCOL.length]}"></span>P${i + 1}</button>`).join('')}</div>
    <div class="sv-asg">${st.map(s => `<div class="sv-asg-r">${band(s.id).replace('class="band"', 'class="band inl"')}<span class="st-n">${esc(nameOf(s.id))}</span><span class="btn-row">
      <button class="chip ${!x.asg[s.id] ? 'on' : ''}" data-action="svAsg" data-sid="${s.id}" data-pid="">Au choix</button>${x.par.map((p, i) => `<button class="chip ${x.asg[s.id] === p.id ? 'on' : ''}" data-action="svAsg" data-sid="${s.id}" data-pid="${esc(p.id)}"><span class="dot" style="background:${PCOL[i % PCOL.length]}"></span>P${i + 1}</button>`).join('')}</span></div>`).join('')}</div></div>`;
  return h + flowNext('svTech', '🏊 Suivant : travail technique');
}
/* ---------- 📅 Paramètres du cycle : vue d'ensemble de la programmation ---------- */
function cycleOverview(){
  const N = S.settings.nbLessons;
  return `<div class="card"><h3>📅 Programmation du cycle</h3><p class="muted">Touchez une leçon pour la programmer (type, piliers, parcours, temps d'autonomie).</p>
    <div class="scroll-x"><table class="tbl sv-cyc"><thead><tr><th>Leçon</th><th>Type</th><th>Piliers</th><th>Parcours</th><th>🏊 Technique</th><th>📋 Déroulement</th><th>🧭 Autonomie</th><th>État</th></tr></thead><tbody>
    ${Array.from({ length:N }, (_, i) => i + 1).map(l => { const x = LP(l), L = lesson(l);
      return `<tr><td class="nm"><button class="lnk" data-action="openLesson" data-n="${l}" data-tab="lecon">${l}${L.title ? ' · ' + esc(L.title) : ''}${L.ev ? ' 📝' : ''}</button></td>
        <td>${x.kind === 'test' ? `⏱️ Test S1 · ${x.tdist} m` : '🏊 Parcours'}</td><td>${x.pil.map(id => esc(pilier(id)?.n || id)).join(', ') || '—'}</td>
        <td>${x.kind === 'test' ? '—' : x.par.map((p, j) => `P${j + 1} ${esc(p.name)}`).join('<br>') || '<span class="muted">à choisir</span>'}</td><td>${x.tk.map(t => esc(t.name)).join('<br>') || '—'}</td><td>${x.plan && x.plan.t && x.plan.t.length ? x.plan.t.length + ' temps' : '—'}</td><td>${x.au.on ? '✓' : '—'}</td><td>${lessonStatus(l).t}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}
const _profLecons = profLecons;
profLecons = function(){ return _profLecons().replace("Nombre d'essais par élève", 'Nombre de passages par élève') + cycleOverview(); };
const _viewProf = viewProf;
viewProf = function(){
  const t = UI.profTab, F = { parcours:profParcours, piliers:profPiliers, svPar:parDuJourHTML, svAuto:profAuto, afl1:profAfl1, afl2:profAfl2, tech:profTech, svTech:profSvTech, svPlan:profPlan, svFait:profFait }[t];
  if (F && sectOf(t)) return sectHeader(sectOf(t)) + F();
  return _viewProf();
};
/* outils de la leçon (🧰) : on ajoute la programmation sauvetage dans l'ordre du déroulement */
const _profHub = profHub;
profHub = function(){
  const n = curLesson(), x = LP(n), h = _profHub();
  const b = (tab, ico, t, sub) => tabOK2(tab) ? `<button class="hub-btn" data-action="tab" data-tab="${tab}"><span class="ico">${ico}</span><b>${t}</b><small>${sub}</small></button>` : '';
  const add = b('svPar', '🗺️', 'Parcours du jour', x.par.length ? x.par.map((p, i) => 'P' + (i + 1) + ' ' + esc(p.name)).join(' · ') : 'à choisir dans la bibliothèque')
    + b('svTech', '🏊', 'Travail technique', x.tk.length ? x.tk.map(t => esc(t.name)).join(' · ') : 'pyramides, amplitude, propulsion…')
    + b('svPlan', '📋', 'Déroulement par groupe', planOf(n).t.length ? planOf(n).t.length + ' temps · ' + planOf(n).t.reduce((a, t) => a + t.min, 0) + ' min' : 'qui fait quoi, et quand')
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
  const tkb = tkMine().length && !planOf(curLesson()).t.length ? `<button class="btn primary sv-big sv-au-b" data-action="go" data-view="tkList">🏊 Travail technique du jour<small>${tkMine().map(t => esc(t.name)).join(' · ')}</small></button>` : '';
  const add = `${planHomeHTML()}${tkb}${au.on ? `<button class="btn orange sv-big sv-au-b" data-action="go" data-view="train">🧭 Temps d'autonomie : ma situation de travail${au.txt ? `<small>${esc(au.txt)}</small>` : ''}</button>` : ''}<div class="btn-row sv-home"><button class="btn primary" data-action="go" data-view="anim">🏊 Parcours du jour</button><button class="btn primary" data-action="go" data-view="pdj">📖 Piliers du jour</button><button class="btn orange" data-action="go" data-view="train">🎯 Mon entraînement</button></div>`;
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
    const kk = isDistObs(x.o) ? c.steps.findIndex(st => st.kind === 'obsEnd' && st.li === x.li && st.obsId === x.o.id) : -1;
    return (kk >= 0 && kk < CH.s.taps.length ? wheelHTML(kk, x.o, c.steps[kk]) : '') + `<div class="sv-pg-r"><span><b>${esc(Store.TYPES[x.o.type].short)}</b> <small class="muted">${esc(Store.lenLabel(x.li))} · ${x.o.dist} m</small></span><span class="btn-row">${x.o.type === 'mannequin'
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
    if (!best || sc > bs || (sc === bs && (I.E.tEp ?? 1e9) < (best.E.tEp ?? 1e9))) best = I; } });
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
      ${i.s >= 0.5 ? `<span class="sv-lost"><i style="width:${Math.max(4, Math.round(i.s / top * 100))}%"></i><em>≈ ${fmtN(i.lo != null ? i.lo : i.s, 1)} s perdues</em></span>` : ''}
      ${at.length ? `<small class="muted">Atelier conseillé : ${at.map(a => esc(atelier(a)?.n || a)).join(' ou ')}</small>` : ''}</li>`; }).join('')}</ol>`;
}
const degChip = (d, txt) => `<span class="sv-deg sv-d${d}">Degré ${d}${txt ? ' · ' + esc(txt) : ''}</span>`;
function baremeHTML(E, sid){
  if (!E) return '';
  const sx = sexOf(sid), N = E.niv ? CCF.NIV[E.niv] : null, rows = [];
  rows.push(`<div class="sv-bl"><span>Parcours</span><b>${N ? `${N.short}${E.sure ? '' : ' <small class="muted">(estimé)</small>'} · coef ${fmtN(N.coef, 1)}` : 'Entraînement'}</b><small>${N ? esc(N.txt) : `pas un parcours de l’épreuve : temps de ce parcours (${E.dist} m) ramené à ${CCF.EP_DIST} m`}</small></div>`);
  rows.push(`<div class="sv-bl"><span>Temps retenu</span><b>${CCF.fmtT(E.tR)}</b><small>${E.pen.n ? `${CCF.fmtT(E.raw)} + ${E.pen.n} pénalité${E.pen.n > 1 ? 's' : ''} × 5 s` : 'aucune pénalité'}</small></div>`);
  if (E.est && E.tEp != null) rows.push(`<div class="sv-bl"><span>Sur ${CCF.EP_DIST} m (épreuve)</span><b>≈ ${CCF.fmtT(E.tEp)}</b><small>${CCF.fmtT(E.tR)} sur ${E.dist} m, à la même allure</small></div>`);
  if (!sx) rows.push(`<div class="sv-bl"><span>Degré du temps</span><b class="muted">F ou G ?</b><small>${isProf() ? 'à indiquer dans Classe & élèves' : 'indique F ou G dans 🎯 Mon entraînement'}</small></div>`);
  else if (E.tDeg) rows.push(`<div class="sv-bl"><span>Temps (${sx === 'F' ? 'filles' : 'garçons'})</span><b>${degChip(E.tDeg, CCF.T_TXT[sx][E.tDeg - 1])}</b><small>${E.tPts != null ? `${fmtN(CCF.DEG_PTS[E.tDeg - 1], 1)} × coef ${fmtN(E.coef, 1)} = <b>${CCF.fmtP(E.tPts)} pt</b>` : E.est ? `repère à ${CCF.EP_DIST} m` : ''}</small></div>`);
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
  return `<div class="sv-mini">${E.niv ? `<span class="pill strong">${CCF.NIV[E.niv].short}${E.sure ? '' : '?'}</span>` : ''}<span class="pill">⏱️ retenu ${CCF.fmtT(E.tR)}${E.est && E.tEp ? ' · ≈ ' + CCF.fmtT(E.tEp) + ' / ' + CCF.EP_DIST + ' m' : ''}</span>
    ${E.tDeg ? degChip(E.tDeg) : ''}${E.sub8 != null ? `<span class="pill">${CCF.fmtP(E.sub8)} / 8</span>` : ''}${top ? `<span class="muted small">🔍 ${esc(issueTxt(top, I.p).t)}</span>` : ''}
    <button class="btn small" data-action="svAna" data-sid="${sid}" data-n="${n}" data-k="${k}">🔍 Analyse</button></div>${speedStrip(I.p, I.x)}`;
}
/* ---------- temps de passage : vitesse de chaque 25 m et de chaque 50 m, pertes de temps localisées ---------- */
const OBSD = { cerceau:1, objet:1, tapis:3 };
const tS = v => v == null ? '—' : fmtN(v, 1) + ' s';
function splitData(p, x){
  const L = CCF.flat(p), lens = (x.l || []).map(v => v == null ? null : v / 10), obs = (x.o || []).map(v => v == null ? null : v / 10);
  const rows = lens.map((t, li) => { let od = 0, ot = 0, mq = false;
    L.forEach((q, i) => { if (q.li !== li || obs[i] == null) return; ot += obs[i]; if (q.o.type === 'mannequin') mq = true;
      od += q.o.type === 'apnee' || q.o.type === 'mannequin' ? (x.dd && x.dd[i] != null ? x.dd[i] : CCF.plannedOf(q.o)) : (OBSD[q.o.type] || 0); });
    const sw = t != null && t - ot > 0 && 25 - od > 0 ? (25 - od) / (t - ot) : null;
    return { li, t, v:t ? 25 / t : null, sw, sd:25 - od, st:t != null ? t - ot : null, mq, nObs:L.filter(q => q.li === li).length }; });
  const pairs = []; for (let i = 0; i < rows.length; i += 2) { const a = rows[i], b = rows[i + 1]; const T = a.t != null && (!b || b.t != null) ? a.t + (b ? b.t : 0) : null; pairs.push({ i, d:b ? 50 : 25, t:T, v:T ? (b ? 50 : 25) / T : null }); }
  return { rows, pairs, L, obs };
}
function lossList(p, x, issues){
  const D = splitData(p, x), out = [];
  const ref = vals(D.rows.filter(r => !r.mq).map(r => r.sw)); const vref = ref.length ? Math.max(...ref) : null;
  if (vref) D.rows.forEach(r => { if (r.mq || !r.sw || !r.sd) return; const lost = r.sd / r.sw - r.sd / vref;
    if (lost >= 0.8) out.push({ s:lost, where:`${Store.lenLabel(r.li)} (${r.li * 25} → ${(r.li + 1) * 25} m)`, what:`nage seule : ${fmtN(r.sd / r.sw, 1)} s pour ${fmtN(r.sd, 0)} m (${fmtN(r.sw, 2)} m/s), au lieu de ${fmtN(r.sd / vref, 1)} s à ta meilleure vitesse (${fmtN(vref, 2)} m/s)` }); });
  (issues || []).forEach(i => { if (['vit', 'irr', 'reg', 'ent', 'pil'].includes(i.c) || i.s < 0.8 && !['man', 'sai', 'pri', 'vr'].includes(i.c)) return;
    const T = issueTxt(i, p); out.push({ s:i.lo != null ? i.lo : i.s, where:T.where || (i.li != null ? Store.lenLabel(i.li) : ''), what:T.t + (T.det ? ' : ' + T.det + (i.lo != null ? ' à ta vitesse de nage' : '') : '') }); });
  const g = (issues || []).find(i => i.c === 'reg'); if (g && g.s >= 0.8) out.push({ s:g.s, where:'2e moitié du parcours', what:'tu ralentis : effort mal réparti' });
  return out.sort((a, b) => b.s - a.s);
}
/* les trois vitesses d'un passage : sauveteur (parcours complet), nage (partie nagée, virages compris), obstacles */
function speeds3(p, x){
  const D = splitData(p, x), tot = vals(D.rows.map(r => r.t)).reduce((a, b) => a + b, 0), dist = D.rows.filter(r => r.t != null).length * 25;
  const sd = vals(D.rows.map(r => r.st != null ? r.sd : null)).reduce((a, b) => a + b, 0), st = vals(D.rows.map(r => r.st)).reduce((a, b) => a + b, 0);
  const ot = vals(D.obs).reduce((a, b) => a + b, 0), od = Math.max(0, dist - sd);
  return { sauv:{ v:tot ? dist / tot : null, d:dist, t:tot }, nage:{ v:st ? sd / st : null, d:sd, t:st }, obs:{ v:ot && od ? od / ot : null, d:od, t:ot } };
}
function speeds3HTML(p, x, tg){
  if (!p || !x || !x.l) return ''; const K = speeds3(p, x), box = (cls, ico, t, sub, o) => `<div class="v3 ${cls}"><small>${ico} ${t}</small><b>${o.v ? fmtN(o.v, 2) : '—'} <i>m/s</i></b><span>${fmtN(o.d, 0)} m en ${tS(o.t)}</span><em>${sub}</em></div>`;
  return `<div class="v3-row">${box('v3-s', '🛟', 'Vitesse de sauveteur', 'parcours complet, obstacles compris', K.sauv)}${box('v3-n', '🏊', 'Vitesse de nage', 'partie nagée sans les obstacles, virages compris' + (tg ? ` · cible ${fmtN(tg, 2)} m/s` : ''), K.nage)}${K.obs.t ? box('v3-o', '🚧', 'Vitesse moyenne dans les obstacles', 'temps du début à la fin de chaque obstacle · cerceau, objet : 1 m · tapis : 3 m · apnée, remorquage : distance annoncée', K.obs) : ''}</div>`;
}
function speedStrip(p, x){
  if (!p || !x || !x.l) return '';
  const D = splitData(p, x); if (!D.rows.some(r => r.v)) return '';
  return `<div class="sv-vstrip"><span class="sv-vlab">🚀 Chaque 25 m</span>${D.rows.map(r => `<span class="sv-vc"><small>${esc(Store.lenLabel(r.li))}</small><b>${r.v ? fmtN(r.v, 2) : '—'} <i>m/s</i></b><em>${tS(r.t)}</em></span>`).join('')}</div>
    <div class="sv-vstrip"><span class="sv-vlab">🚀 Chaque 50 m</span>${D.pairs.map(q => `<span class="sv-vc sv-v50"><small>${q.i * 25} → ${q.i * 25 + q.d} m</small><b>${q.v ? fmtN(q.v, 2) : '—'} <i>m/s</i></b><em>${tS(q.t)}</em></span>`).join('')}</div>`;
}
function splitsHTML(p, x, issues, max = 6){
  if (!p || !x || !x.l) return '';
  const D = splitData(p, x), Lo = lossList(p, x, issues), top = Math.max(1, ...Lo.map(l => l.s));
  const vs = vals(D.rows.map(r => r.v)), vb = vs.length ? Math.max(...vs) : null;
  return `<div class="sv-splits"><div class="sv-eyebrow">📊 Vitesses et temps de passage</div>${speeds3HTML(p, x)}${speedStrip(p, x)}
    <div class="scroll-x"><table class="tbl sv-split"><thead><tr><th>25 m</th><th>Temps</th><th>Vitesse de sauveteur</th><th>Vitesse de nage</th><th>50 m</th></tr></thead><tbody>
    ${D.rows.map((r, i) => { const pr = i % 2 === 0 ? D.pairs[i / 2] : null;
      return `<tr><td class="nm">${esc(Store.lenLabel(r.li))}${r.nObs ? ` <small class="muted">· ${r.nObs} obst.</small>` : ''}</td><td>${tS(r.t)}</td><td class="${r.v && vb && r.v === vb ? 'sv-best' : ''}"><b>${r.v ? fmtN(r.v, 2) : '—'}</b> m/s</td><td>${r.sw ? fmtN(r.sw, 2) + ' m/s' : '—'}</td>
        ${pr ? `<td rowspan="${pr.d === 50 ? 2 : 1}" class="sv-50"><small>${pr.i * 25} → ${pr.i * 25 + pr.d} m</small><b>${pr.v ? fmtN(pr.v, 2) : '—'} m/s</b><small>${tS(pr.t)}</small></td>` : ''}</tr>`; }).join('')}</tbody></table></div>
    <small class="muted">Vitesse de sauveteur = 25 m ÷ temps de la longueur, obstacles compris · vitesse de nage = partie nagée sans les obstacles, virages compris.</small></div>
    <div class="sv-eyebrow" style="margin-top:12px">🔍 Où le nageur perd du temps</div>
    ${Lo.length ? `<ol class="sv-iss">${Lo.slice(0, max).map(l => `<li><div><b>${esc(l.where)}</b> : ${esc(l.what)}</div><span class="sv-lost"><i style="width:${Math.max(4, Math.round(l.s / top * 100))}%"></i><em>≈ ${fmtN(l.s, 1)} s perdues</em></span></li>`).join('')}</ol>`
      : '<p class="sv-ok">✓ Pas de perte de temps nette repérée : parcours régulier.</p>'}`;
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
    ${baremeHTML(I.E, sid)}${splitsHTML(I.p, I.x, I.issues, 8)}<details><summary><b>Ateliers conseillés et temps de chaque obstacle</b></summary>${issuesHTML(I.issues, I.p, 10)}${segHTML(I)}</details>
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
  ['vit', 'Je nage moins vite que ma vitesse cible'], ['reg', 'Je ralentis en fin de parcours'], ['irr', 'Mes longueurs ne sont pas régulières'],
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
  const a = sitAt(s), fb = mode === 'eleve' ? (S.fb?.[s.sid] || []).find(f => f[0] === s.id) : null;
  return `<div class="card sv-sit"><div class="sv-sit-h"><b>${a ? a.ico + ' ' + esc(a.n) : '🎯 Situation en préparation'}</b><small class="muted">${fmtD(s.ts)}${s.sent ? ' · 📤 envoyée' : ''}${s.rc ? ' · 📥 reçue le ' + fmtD(s.rc) : ''}</small></div>
    <div class="sv-sit-g">${s.par ? `<div>${thumb(s.par)}</div>` : ''}<div class="sv-sit-l">
      <div><span class="sv-st">1</span><b>Problème</b> ${s.pb.length ? s.pb.map(c => esc(pbLabel(c))).join(' · ') : '<span class="muted">—</span>'}${s.pbt ? ` <i>« ${esc(s.pbt)} »</i>` : ''}</div>
      <div><span class="sv-st">2</span><b>Atelier</b> ${a ? esc(a.n) : '<span class="muted">—</span>'}</div>
      <div><span class="sv-st">3</span><b>Matériel</b> ${s.mat.length ? s.mat.map(esc).join(', ') : '<span class="muted">—</span>'}</div>
      <div><span class="sv-st">4</span><b>${s.tk ? 'Série' : 'Parcours'}</b> ${s.tk ? s.tk.blocs.map(b => esc(TECH.serieTxt(b)) + (TECH.varsTxt(b).length ? ' · ' + esc(TECH.varsTxt(b).join(', ')) : '')).join(' + ') : s.par ? `${esc(s.par.name)} · ${s.par.n * 25} m · ${esc(Store.summary(s.par))}` : '<span class="muted">—</span>'}${s.obj ? `<br>🎯 <b>Objectif :</b> ${esc(s.obj)}` : ''}</div>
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
      ${L[0] ? `<div class="btn-row" style="margin-top:8px"><button class="btn green" data-action="svSitGo" data-id="${L[0].id}">⏱️ Essai sur « ${esc(sitAt(L[0])?.n || 'ma situation')} »</button><button class="btn" data-action="svSitOpen" data-id="${L[0].id}">Ouvrir ma situation</button></div>` : '<div class="muted">Crée d’abord ta situation de travail (bouton plus bas).</div>'}</div>` : ''}<div class="card sv-me"><div class="btn-row spread"><b style="font-size:22px">👋 ${esc(nameOf(sid))}</b><span class="btn-row">${student(sid).sx ? `<span class="pill">${student(sid).sx}</span>` : ['F', 'G'].map(x => `<button class="chip ${me.sx === x ? 'on' : ''}" data-action="svSx" data-v="${x}">${x}</button>`).join('')}<button class="btn small ghost" data-action="svMeReset">Changer d’élève</button></span></div></div>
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
  const st = Math.max(1, Math.min(5, UI.sitStep || 1)), a = sitAt(s);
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
      <div class="sv-eyebrow">🗺️ Ateliers parcours (obstacles)</div><div class="sv-atl">${L.map(({ x, sc }) => `<button class="sv-atc ${s.at === x.id ? 'on' : ''}" data-action="svAt" data-id="${x.id}"><span class="ico">${x.ico}</span><b>${esc(x.n)}</b><small>${esc(x.but)}</small>${sc ? `<span class="sv-rec">⭐ conseillé</span>` : ''}</button>`).join('')}</div>
      <div class="sv-eyebrow" style="margin-top:12px">🏊 Ateliers techniques (nage)</div>${(() => { const lt = LP(curLesson()).tk, ids = new Set(lt.map(t => t.src)), T = [...lt, ...TECH.TEMPLATES.filter(t => !ids.has(t.id)).map(TECH.normalize)];
        const sc = t => s.pb.reduce((n, c) => n + ((t.pb || []).includes(c) ? 1 : 0), 0);
        return `<div class="sv-atl">${T.map(t => ({ t, k:sc(t) })).sort((p, q) => q.k - p.k).map(({ t, k }, i) => `<button class="sv-atc ${s.at === 'tk:' + t.id ? 'on' : ''}" data-action="svAtT" data-id="${esc(t.id)}"><span class="ico">${TECH.FAM[t.fam].ico}</span><b>${esc(t.name)}</b><small>${esc(t.but)}</small>${lt.includes(t) ? '<span class="sv-rec tk">📅 leçon</span>' : k && i < 4 ? '<span class="sv-rec">⭐ conseillé</span>' : ''}</button>`).join('')}</div>`; })()}</div>`;
  } else if (st === 3) {
    const base = [...new Set([...(a ? a.mat : []), ...(window.SAUV_MATERIEL || []), ...s.mat])];
    b = `<div class="card"><h3>3. J’identifie le matériel dont j’ai besoin</h3>${a && a.mat.length ? `<p class="muted">Conseillé pour « ${esc(a.n)} » : ${a.mat.map(esc).join(', ')}</p>` : ''}
      <div class="sv-chips">${base.map(m => `<button class="chip ${s.mat.includes(m) ? 'on' : ''}" data-action="svMat" data-m="${esc(m)}">${s.mat.includes(m) ? '☑' : '☐'} ${esc(m)}</button>`).join('')}<button class="chip" data-action="svMatAdd">＋ Autre…</button></div></div>`;
  } else if (st === 4 && s.tk) {
    b = `<div class="card"><h3>4. J’adapte la série de mon atelier technique</h3>${tkFicheHTML(s.tk)}
      <div class="btn-row"><button class="btn primary" data-action="svSitTkEdit">✎ Adapter la série (distances, matériel, respiration…)</button><button class="btn" data-action="tkPrintSit">🖨 Imprimer / PDF</button></div>
      <label class="sv-lbl">🎯 Mon objectif (ce que je veux réussir, avec un chiffre)<input id="sit-obj" maxlength="160" style="width:100%" value="${esc(s.obj)}" placeholder="${esc(s.tk.crit || '')}"></label>
      <div class="form-row"><span>Nombre d’essais prévus</span>${stepper('svNe', s.ne || 4)}</div></div>`;
  } else if (st === 4) {
    if (!s.par) { s.par = atelierParcours(a); save(); }
    b = `<div class="card"><h3>4. Je crée un parcours simple pour mon atelier</h3><div class="sv-sit-g"><div>${thumb(s.par)}</div><div><b>${esc(s.par.name)}</b><div class="muted">${s.par.n * 25} m · ${esc(Store.summary(s.par))}</div>
        <div class="btn-row" style="margin-top:8px"><button class="btn primary" data-action="svSitEdit">✎ Modifier le parcours</button><button class="btn" data-action="svSitAnim">▶ Voir l’animation</button>${a ? `<button class="btn ghost small" data-action="svSitParReset">↺ Parcours de l’atelier</button>` : ''}</div></div></div>
      ${a && a.cons ? `<div class="sv-cons"><b>Consignes de l’atelier</b><ul>${a.cons.split('\n').filter(Boolean).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}
      <label class="sv-lbl">🎯 Mon objectif (ce que je veux réussir, avec un chiffre)<input id="sit-obj" maxlength="160" style="width:100%" value="${esc(s.obj)}" placeholder="${esc(a ? a.obj : '')}"></label>
      <div class="form-row"><span>Nombre d’essais chronométrés prévus</span>${stepper('svNe', s.ne || 4)}</div></div>`;
  } else {
    b = `${sitCardHTML(s, 'resume')}
      <div class="card"><h3>⏱️ Mes essais chronométrés</h3>${(s.es || []).filter(Boolean).length ? `<div class="sv-plist">${s.es.map((e, i) => e ? `<div class="sv-pc done"><b>Essai ${i + 1}</b> <small class="muted">${fmtD(e.ts)}</small><div class="sv-pc-v"><span class="pill strong">⏱️ ${CCF.fmtT(e.t / 10 + 5 * (e.pn || 0))}</span>${e.reps ? e.reps.map((q, j) => `<span class="pill">${j + 1}. ${q[1] != null ? fmtS(q[1] / 10) : '—'}${q[2] != null ? ' · ' + q[2] + ' c.' : ''}</span>`).join('') : ''}${e.pn ? `<span class="pill sv-short">${e.pn} × 5 s</span>` : '<span class="pill">✓ sans pénalité</span>'}${e.nv ? `<span class="pill sv-short">⛔ ${esc(CCF.NV[e.nv])}</span>` : ''}${e.oi ? `<span class="pill">👀 ${esc(nameOf(e.oi))}</span>` : ''}</div></div>` : '').join('')}</div>` : '<p class="muted">À faire au bord du bassin, avec un partenaire qui chronomètre et valide les obstacles.</p>'}
        <button class="btn green sv-big" data-action="${s.tk ? 'svSitTk' : 'svSitChrono'}">⏱️ ${s.tk ? 'Minuteur de séries · essai' : 'Essai chronométré'} ${(s.es || []).filter(Boolean).length + 1}</button>
        <label class="sv-lbl" style="margin-top:12px">💬 Mon analyse : ce que j’ai réussi, ce que je change pour la suite<textarea id="sit-an" rows="3" maxlength="600" style="width:100%">${esc(s.an)}</textarea></label></div>
      <div class="card"><h3>📤 Envoyer à mon enseignant</h3><p class="muted">À la maison : envoie le fichier (ENT, messagerie…). En classe : montre le QR, ton enseignant le scanne. Tu peux renvoyer ta situation après de nouveaux essais.</p>
        <div class="btn-row"><button class="btn primary" data-action="svSitFile">📤 Envoyer le fichier</button><button class="btn orange" data-action="go" data-view="sitSend">📲 Montrer le QR</button></div>${s.sent ? `<p class="muted">Dernier envoi : ${fmtD(s.sent)}</p>` : ''}</div>`;
  }
  $('#main').innerHTML = `<div class="sv-steps">${STEPS.map((t, i) => `<button class="sv-stp ${st === i + 1 ? 'on' : ''} ${sitStepDone(s, i + 1) ? 'ok' : ''}" data-action="svStep" data-s="${i + 1}"><span>${sitStepDone(s, i + 1) ? '✓' : i + 1}</span>${t}</button>`).join('')}</div>${b}
    <div class="btn-row spread entry-foot">${st > 1 ? `<button class="btn" data-action="svStep" data-s="${st - 1}">← ${STEPS[st - 2]}</button>` : '<span></span>'}${st < 5 ? `<button class="btn primary" data-action="svStep" data-s="${st + 1}">${STEPS[st]} →</button>` : ''}</div>`;
  const bind = (id, k) => { const el = $('#' + id); if (el) el.oninput = () => { s[k] = el.value; s.v = now(); save(); }; };
  bind('sit-pbt', 'pbt'); bind('sit-obj', 'obj'); bind('sit-an', 'an');
}
const sitStepDone = (s, i) => i === 1 ? s.pb.length > 0 || !!s.pbt : i === 2 ? !!s.at : i === 3 ? s.mat.length > 0 : i === 4 ? (!!s.par || !!s.tk) && !!s.obj : (s.es || []).some(Boolean);
const packSit = s => ({ id:s.id, ts:s.ts, v:s.v, pb:s.pb, pbt:s.pbt, at:s.at, mat:s.mat, par:s.par ? packP(s.par) : null, tk:s.tk || null, obj:s.obj, ne:s.ne, es:(s.es || []).filter(Boolean), an:s.an });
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
/* import des situations envoyées par fichier (avant la leçon) : plusieurs fichiers d'un coup */
function sitImportCard(){
  return `<div class="card sv-imp-sit"><div class="btn-row spread"><div><b>📨 Situations envoyées par fichier</b><div class="muted small">Les élèves envoient leur fichier « …situation….json » depuis 🎯 Mon entraînement (ENT, messagerie, mail). Enregistrez-les puis importez-les ici, même plusieurs d'un coup, avant la leçon.</div></div>
    <label class="btn primary">📂 Importer les fichiers<input type="file" class="sit-imp" accept=".json,application/json" multiple hidden></label></div></div>`;
}
document.addEventListener('change', async e => { if (!e.target.classList || !e.target.classList.contains('sit-imp')) return;
  const files = [...e.target.files]; e.target.value = ''; let ok = 0, ko = 0;
  for (const f of files) { try { const o = JSON.parse(await f.text()); if (!o || o.k !== 'sit') throw new Error('pas une situation'); await applyPacket(o); ok++; } catch(err) { ko++; } }
  toast(`✓ ${ok} situation(s) importée(s)${ko ? ` · ⚠️ ${ko} fichier(s) non reconnu(s)` : ''}`, 4000); rerender(); });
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
    h += sitImportCard();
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
        a3.push([s.nom || s.disp || '', s.prenom || '', x.ts ? new Date(x.ts).toLocaleDateString('fr-FR') : '', (x.pb || []).map(pbLabel).join(' ; '), x.pbt || '', sitAt(x)?.n || '', (x.mat || []).join(', '),
          x.par ? `${x.par.name} (${x.par.n * 25} m · ${Store.summary(x.par)})` : '', x.obj || '', (x.es || []).filter(Boolean).map(q => r10(q.t / 10 + 5 * (q.pn || 0), 1)).join(' ; '), x.an || '', e.lv || '', e.c || '']); }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a3), 'Situations AFL2');
      const a4 = [['Nom', 'Prénom', 'Leçon', 'Situation', 'Répétition', 'Distance (m)', 'Temps (s)', 'Coups de bras', 'Indice de nage']];
      Object.entries(S.tkr || {}).forEach(([n, byS]) => list.forEach(s => (byS[s.id] || []).forEach(r => r.reps.forEach((q, j) => a4.push([s.nom || s.disp || '', s.prenom || '', +n, r.nm || '', j + 1, q[0] || '', q[1] != null ? q[1] / 10 : '', q[2] ?? '', q[1] != null && q[2] != null && q[0] ? r10(TECH.indice(q[0], q[1] / 10, q[2]), 1) : ''])))));
      if (a4.length > 1) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a4), 'Travail technique');
      const a5 = [['Nom', 'Prénom', 'Leçon', 'Situation', 'Exercice', 'Réalisé']];
      for (let n = 1; n <= S.settings.nbLessons; n++) { const I = faitItems(n); if (!I.length) continue;
        list.forEach(s => { const F = faitOf(n, s.id); if (!Object.keys(F).length && isOff(attOf(n, s.id))) return;
          I.forEach(c => { const A = faitInfo(c, n); a5.push([s.nom || s.disp || '', s.prenom || '', n, A.sit.replace(/^\S+ /, ''), A.ex, F[c] ? FAIT_LV[F[c]].n : 'Pas fait']); }); }); }
      if (a5.length > 1) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a5), 'Ce qu’ils ont fait');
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
  svOpenSits: () => { UI.a2t = 'sit'; go('prof', { profTab:'afl2' }); },
  svSitOpen: d => go('sit', { sitId:d.id, sitStep:sitById(d.id) && sitById(d.id).at ? 5 : 1 }),
  svSitDel: async d => { if (await confirmBox('Supprimer cette situation ?', 'Elle sera effacée de cet appareil.', 'Supprimer', true)) { ROOT.sits = sits().filter(s => s.id !== d.id); save(); rerender(); } },
  svStep: d => { UI.sitStep = +d.s; go('sit'); },
  svPb: d => { const s = sitById(UI.sitId); if (!s) return; s.pb = s.pb.includes(d.c) ? s.pb.filter(c => c !== d.c) : [...s.pb, d.c]; s.v = now(); save(); rerender(); },
  svAt: d => { const s = sitById(UI.sitId), a = atelier(d.id); if (!s || !a) return; const ch = s.at !== a.id; s.at = a.id; s.tk = null;
    if (ch && !s.parEdited) s.par = atelierParcours(a); if (!s.mat.length) s.mat = a.mat.slice(); s.v = now(); save(); toast(`✓ ${a.n}`); rerender(); },
  svMat: d => { const s = sitById(UI.sitId); if (!s) return; s.mat = s.mat.includes(d.m) ? s.mat.filter(m => m !== d.m) : [...s.mat, d.m]; s.v = now(); save(); rerender(); },
  svMatAdd: async () => { const s = sitById(UI.sitId); if (!s) return; const t = await textBox('Autre matériel', ''); if (!t) return; if (!s.mat.includes(t.trim())) s.mat.push(t.trim().slice(0, 60)); s.v = now(); save(); rerender(); },
  svNe: d => { const s = sitById(UI.sitId); if (!s) return; s.ne = Math.max(1, Math.min(20, (s.ne || 4) + (+d.d))); save(); rerender(); },
  svSitEdit: () => { const s = sitById(UI.sitId); if (!s) return; if (!s.par) s.par = atelierParcours(atelier(s.at)); openEditor(s.par, { sit:s.id }); },
  svSitParReset: async () => { const s = sitById(UI.sitId); if (!s) return; if (s.parEdited && !(await confirmBox('Revenir au parcours de l’atelier ?', 'Tes modifications du parcours seront perdues.', 'Revenir', true))) return; s.par = atelierParcours(atelier(s.at)); s.parEdited = false; save(); rerender(); },
  svSitAnim: () => { const s = sitById(UI.sitId); if (!s || !s.par) return; UI.svAnimList = [s.par]; UI.svAnimI = 0; UI.svBackView = 'sit'; UI.view = 'anim'; render(); },
  svSitChrono: () => { const s = sitById(UI.sitId); if (s) openSitChrono(s); },
  svSitGo: d => { const s = sitById(d.id); if (!s) return; UI.sitId = s.id; if (s.tk) return ACT.svSitTk(); if (!s.par) return go('sit', { sitStep:4 }); openSitChrono(s); },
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
    ${st.map(s => { const L = Object.values(S.sits?.[s.id] || {}).sort((a, b) => (b.v || 0) - (a.v || 0)), cur = L[0], a = cur ? sitAt(cur) : null;
      const es = L.flatMap(y => (y.es || []).filter(e => e && e.n === n)).sort((p, q) => p.ts - q.ts), T = es.map(e => e.t / 10 + 5 * (e.pn || 0)), o = (A.obs[n] || {})[s.id] || {}, ev = cur ? A.ev[cur.id] || {} : {};
      return `<tr><td class="nm">${band(s.id)}${esc(nameOf(s.id))}${attOf(n, s.id) ? ` <span class="tag ${ATT[attOf(n, s.id)].cls}">${ATT[attOf(n, s.id)].n}</span>` : ''}</td>
        <td class="sv-wrap">${cur ? `${a ? a.ico + ' ' + esc(a.n) : '🎯 en préparation'}${cur.obj ? `<br><small>🎯 ${esc(cur.obj)}</small>` : ''}` : '<span class="muted">pas encore de situation</span>'}</td>
        <td>${T.length ? T.map(t => CCF.fmtT(t)).join(' → ') : '—'}</td>
        <td>${lvChips('svObs', `data-sid="${s.id}" data-n="${n}"`, o.lv, CCF.AFL2_DEG)}</td>
        <td>${cur ? lvChips('svSitEv', `data-id="${cur.id}"`, ev.lv, CCF.AFL2_DEG) : ''}</td></tr>`; }).join('')}</tbody></table>
    <p class="muted small">Appréciations de 1 à 4 (repères de l'AFL2) : elles alimentent l'onglet 🎯 Entraînement AFL2 (Suivi et bilans). Détail des situations : <button class="btn small" data-action="tab" data-tab="afl2">🎯 Entraînement AFL2</button></p></div>`;
  return h + flowNext('svPlan', '📋 Suivant : déroulement par groupe');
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
   20. Travail technique de la nage : situations (séries, variables), banque d'idées,
       programmation dans la leçon, fiche élève, minuteur de séries pour un groupe,
       saisies facultatives (temps, coups de bras) et ateliers techniques pour « Mon entraînement »
   ===================================================================== */
const tkLib = () => (ROOT.techLib = ROOT.techLib || []);
const tkFind = id => tkLib().find(x => x.id === id) || LP(curLesson()).tk.find(x => x.id === id) || TECH.template(id) || null;
const tkAt = t => t ? { id:'tk:' + t.id, ico:(TECH.FAM[t.fam] || {}).ico || '🏊', n:t.name, but:t.but || '', mat:[...new Set((t.blocs || []).flatMap(b => (b.mat || []).map(m => TECH.MAT[m])))], cons:t.cons || '', obj:t.crit || '' } : null;
const sitAt = s => s ? (s.tk ? tkAt(s.tk) : atelier(s.at)) : null;
const ALLURE = () => ROOT.tkAllure || 30;
function tkTot(t){ const T = TECH.totals(t, ALLURE()); return `${T.d ? T.d + ' m' : ''}${T.d && T.t ? ' · ' : ''}${T.t ? '≈ ' + TECH.allureTxt(T.t) : ''}`; }
function tkVarsHTML(b){ return TECH.varsTxt(b).map(v => `<span class="pill">${esc(v)}</span>`).join(''); }
function tkRepsTable(b, big){
  const R = b.reps || [], Q = TECH.blocQ(b);
  return `${Q.length || b.note ? `<div class="tk-bq">${[...Q, b.note].filter(Boolean).map(q => `<span>👉 ${esc(q.charAt(0).toUpperCase() + q.slice(1))}</span>`).join('')}</div>` : ''}
    <table class="tbl tk-reps ${big ? 'big' : ''}"><thead><tr><th>#</th><th>Travail</th><th>${b.cyc ? 'Départ' : 'Récupération'}</th></tr></thead><tbody>
    ${R.map((x, i) => `<tr><td>${i + 1}</td><td class="tk-wrap"><b>${esc(TECH.repTxt(b, x).split(' — ')[0])}</b>${x.q ? `<div class="tk-q">Critère : ${esc(x.q)}</div>` : ''}</td><td>${esc(TECH.recTxt(b, x, i === R.length - 1)) || 'fin'}</td></tr>`).join('')}</tbody></table>`;
}
/* ---------- impression / PDF : fiche élève prête à l'emploi ---------- */
function tkPrintHTML(t, ctx, sec){
  const F = TECH.FAM[t.fam] || {};
  return `<${sec ? 'div class="pr-sec"' : 'section class="pr-page"'}><header class="pr-h"><div><div class="pr-fam">${F.ico || ''} ${esc(F.n || '')}</div><h1>${esc(t.name)}</h1>${t.but ? `<p class="pr-but">🎯 ${esc(t.but)}</p>` : ''}</div>
      <div class="pr-id">${esc(ctx)}</div></header>
    ${(t.blocs || []).map((b, i) => { const R = b.reps, Q = [...TECH.blocQ(b), b.note].filter(Boolean);
      return `<div class="pr-bloc"><h2>${t.blocs.length > 1 ? `${i + 1}. ` : ''}${esc(b.titre || 'Bloc')} <small>${TECH.distOf(b) ? TECH.distOf(b) + ' m' : ''}${b.cyc ? ' · départ toutes les ' + TECH.allureTxt(b.cyc) : ''}</small></h2>
        ${Q.length ? `<p class="pr-q">👉 ${Q.map(q => esc(q.charAt(0).toUpperCase() + q.slice(1))).join(' · ')}</p>` : ''}
        <table class="pr-t"><thead><tr><th>✓</th><th>#</th><th>Travail</th><th>${b.cyc ? 'Départ' : 'Récup.'}</th></tr></thead><tbody>
        ${R.map((x, j) => `<tr><td class="pr-ck">☐</td><td>${j + 1}</td><td class="pr-w"><b>${esc(TECH.repTxt(b, x).split(' — ')[0])}</b>${x.q ? `<div>Critère : ${esc(x.q)}</div>` : ''}</td><td class="pr-r">${esc(TECH.recTxt(b, x, j === R.length - 1)) || '—'}</td></tr>`).join('')}</tbody></table></div>`; }).join('')}
    ${t.crit ? `<div class="pr-box ok"><b>✅ Je réussis si…</b> ${esc(t.crit)}</div>` : ''}
    ${sec ? '' : `<footer class="pr-f">${esc(CFG.name)} · ${esc(TECH.totals(t, ALLURE()).d)} m · ${esc(CFG.author)} · N'EPS</footer>`}</${sec ? 'div' : 'section'}>`;
}
function tkPrint(list, ctx, onePage){
  if (!list.length) return toast('Rien à imprimer');
  printPages(onePage && list.length > 1
    ? `<section class="pr-page">${list.map(t => tkPrintHTML(TECH.normalize(t), ctx, true)).join('')}<footer class="pr-f">${esc(CFG.name)} · ${esc(ctx)} · ${esc(CFG.author)} · N'EPS</footer></section>`
    : list.map(t => tkPrintHTML(TECH.normalize(t), ctx)).join(''), `Travail technique - ${ctx}`);
}
/* ---------- récap de la leçon pour les élèves (PDF anonymisé : prénom + initiale, à déposer sur un drive) ---------- */
const rcName = s => `${s.prenom || ''} ${(s.nom || '').trim() ? (s.nom || '').trim()[0].toUpperCase() + '.' : ''}`.trim() || '?';
function rcSplits(p, x){
  if (!p || !x || !x.l || !x.l.some(v => v != null)) return '';
  const D = splitData(p, x);
  return `<table class="pr-t rc-sp"><tr><th>Chaque 25 m</th>${D.rows.map(r => `<th>${esc(Store.lenLabel(r.li))}</th>`).join('')}</tr>
      <tr><td>Durée</td>${D.rows.map(r => `<td>${tS(r.t)}</td>`).join('')}</tr>
      <tr><td>Vitesse</td>${D.rows.map(r => `<td><b>${r.v ? fmtN(r.v, 2) : '—'}</b> m/s</td>`).join('')}</tr></table>
    ${D.pairs.length > 1 || D.pairs[0]?.d === 50 ? `<table class="pr-t rc-sp"><tr><th>Chaque 50 m</th>${D.pairs.map(q => `<th>${q.i * 25} → ${q.i * 25 + q.d} m</th>`).join('')}</tr>
      <tr><td>Durée</td>${D.pairs.map(q => `<td>${tS(q.t)}</td>`).join('')}</tr>
      <tr><td>Vitesse</td>${D.pairs.map(q => `<td><b>${q.v ? fmtN(q.v, 2) : '—'}</b> m/s</td>`).join('')}</tr></table>` : ''}`;
}
function rcPlan(p){   // plan du parcours (image) avec les obstacles écrits en toutes lettres
  try { const W = 760, H = 24 + p.n * 22, cv = document.createElement('canvas'), z = 2; cv.width = W * z; cv.height = H * z;
    const ctx = cv.getContext('2d'); ctx.setTransform(z, 0, 0, z, 0, 0); Schema.draw(ctx, p, W, H, { theme:'light' });
    return `<img class="rc-plan" src="${cv.toDataURL('image/png')}" alt="Plan du parcours">`; } catch(e) { return ''; }
}
function rcValid(o, a){   // validation de l'obstacle, faits bruts
  if (!a) a = [0, 0, 0, 0];
  if (o.type === 'mannequin') { const t = [a[2] ? `${PEN_K[2][1]}${a[2] > 1 ? ' × ' + a[2] : ''} (+${5 * a[2]} s)` : '', a[3] ? `${PEN_K[3][1]}${a[3] > 1 ? ' × ' + a[3] : ''} (+${5 * a[3]} s)` : ''].filter(Boolean);
    return t.length ? `<span class="ko">${esc(t.join(' · '))}</span>` : '<span class="ok">✓ sans pénalité</span>'; }
  return a[0] ? `<span class="ko">✗ Manqué (+${5 * a[0]} s)</span>` : a[1] ? `<span class="ko">✋ Saisi (+${5 * a[1]} s)</span>` : '<span class="ok">✓ Réussi</span>';
}
function rcDetail(p, x){   // une ligne par longueur (ses obstacles empilés dans la même ligne) : compact en hauteur
  const D = splitData(p, x), ob = D.obs, sumO = vals(ob).reduce((a, b) => a + b, 0), tot = vals(D.rows.map(r => r.t)).reduce((a, b) => a + b, 0);
  const sdT = vals(D.rows.map(r => r.st != null ? r.sd : null)).reduce((a, b) => a + b, 0), stT = vals(D.rows.map(r => r.st)).reduce((a, b) => a + b, 0);
  const rows = D.rows.map(r => {
    const L = D.L.map((q, i) => ({ q, i })).filter(e => e.q.li === r.li);
    const ob1 = e => { const o = e.q.o, t = ob[e.i], pl = CCF.plannedOf(o), dn = x.dd && x.dd[e.i] != null ? x.dd[e.i] : (t != null ? pl : null), dist = o.type === 'apnee' || o.type === 'mannequin';
      return { nom:`${esc(Store.obsLabel(o))} <small>à ${o.dist} m</small>`, t:`${tS(t)}${dist && dn && t ? ` <small>(${fmtN(dn / t, 2)} m/s)</small>` : ''}`,
        ok:`${dist && dn != null ? `<b class="${dn < pl ? 'ko' : 'ok'}">${dn}/${pl} m</b> · ` : ''}${rcValid(o, x.pe && x.pe[e.i])}` }; };
    const O = L.map(ob1), col = k => O.length ? O.map(o => `<div>${o[k]}</div>`).join('') : '—';
    return `<tr><td class="rc-lt"><b>${esc(Store.lenLabel(r.li))}</b><small>${r.li * 25}→${(r.li + 1) * 25} m</small></td><td><b>${tS(r.t)}</b></td><td><b>${r.v ? fmtN(r.v, 2) : '—'}</b></td>
      <td>${r.st != null ? `${tS(r.st)} <small>/ ${fmtN(r.sd, 0)} m</small>` : '—'}</td><td><b>${r.sw ? fmtN(r.sw, 2) : '—'}</b></td>
      <td>${O.length ? col('nom') : '<span class="muted">nage seule</span>'}</td><td>${col('t')}</td><td>${col('ok')}</td></tr>`;
  }).join('');
  const pen = CCF.penOf(x.pe);
  return `<table class="pr-t rc-det"><thead><tr><th>Longueur</th><th>Temps</th><th>Vitesse de sauveteur<br><small>m/s, obstacles compris</small></th><th>Temps sans obstacle</th><th>Vitesse de nage<br><small>m/s, sans obstacle, virages compris</small></th><th>Obstacle</th><th>Temps obstacle</th><th>Réalisé</th></tr></thead><tbody>${rows}
      <tr class="rc-tot"><td><b>Total</b></td><td><b>${tS(tot)}</b></td><td><b>${tot ? fmtN(p.n * 25 / tot, 2) : '—'}</b></td><td><b>${tS(stT)}</b> <small>/ ${fmtN(sdT, 0)} m</small></td><td><b>${stT ? fmtN(sdT / stT, 2) : '—'}</b></td>
        <td colspan="2">dans les obstacles : <b>${tS(sumO)}</b></td><td>${pen.n ? `pénalités : ${pen.n} × 5 s` : 'aucune pénalité'}</td></tr></tbody></table>
    ${D.pairs.length > 1 ? `<p class="rc-50"><b>Chaque 50 m :</b> ${D.pairs.map(q => `${q.i * 25}→${q.i * 25 + q.d} m : <b>${tS(q.t)}</b> · ${q.v ? fmtN(q.v, 2) : '—'} m/s`).join(' &nbsp;|&nbsp; ')}</p>` : ''}
    <p class="rc-def">Vitesse de sauveteur = distance ÷ temps, obstacles compris · vitesse de nage = distance nagée ÷ temps de nage (temps de la longueur moins le temps chronométré sur ses obstacles, virages compris) · vitesse dans les obstacles = distance des obstacles (cerceau et objet lesté : 1 m ; tapis : 3 m ; apnée et remorquage : distance annoncée) ÷ temps passé du début à la fin de chaque obstacle.</p>`;
}
const RC_Q = ['Sur quelle(s) longueur(s) ta vitesse baisse-t-elle ? Que se passe-t-il à cet endroit ?',
  'Quel obstacle te prend le plus de temps ? Combien de temps mettrais-tu pour nager la même distance ?',
  'Compare tes trois vitesses : laquelle est la plus faible ? Ta vitesse de nage est-elle proche de ta vitesse cible et régulière d’une longueur à l’autre ?',
  'Quels obstacles ou quelles distances as-tu manqués ? Quelles pénalités as-tu prises ?',
  'Ce que je décide de travailler la prochaine fois :'];
function rcPilier(n, sid, k, X){
  const r = res(n, sid); if (!X || !X.pi || !r) return '';
  const P = pilier(X.pi), a = r.v['P_' + X.pi]?.[k]; if (!P || !Array.isArray(a) || !a.some(v => v === 0 || v === 1)) return '';
  return `<div class="rc-pil"><b>👀 ${esc(P.n)}</b>${P.cr.map((c, i) => a[i] == null ? '' : `<span class="${a[i] ? 'ok' : 'ko'}">${a[i] ? '✓' : '✗'} ${esc(c.t)}</span>`).join('')}</div>`;
}
function rcPass(n, s, k){
  const r = res(n, s.id), X = r && r.x && r.x[k]; if (!X) return null;
  if (X.t) {   // test S1 : vitesse de nage de sauveteur
    const v = rawVal(n, s.id, fieldById('vit'), k), L = (X.l || []).filter(t => t != null), tt = L.reduce((a, b) => a + b, 0) / 10;
    if (v == null && !L.length) return null;
    const p = { n:L.length, obstacles:L.map(() => []) };
    return { s:null, html:`<div class="rc-pass"><h3>Essai ${k + 1} · Test de vitesse <small>${L.length * 25} m</small></h3>
      <p>${L.length ? `Temps : <b>${tS(tt)}</b> · ` : ''}Vitesse de nage de sauveteur : <b>${v != null ? fmtV(v) : '—'}</b></p>${rcSplits(p, X)}</div>` };
  }
  const I = passInfo(n, s.id, k); if (!I) return null;
  const E = I.E, sx = sexOf(s.id), w = I.x.st ? I.x.sd / (I.x.st / 10) : null, tg = targetOf(s.id, fieldById('vit'));
  return { I, html:`<div class="rc-pass"><h3>Passage ${k + 1} · ${esc(I.p.name)} <small>${I.p.n * 25} m · ${esc(Store.summary(I.p))}</small></h3>
    <p>Temps : <b>${CCF.fmtT(E.raw)}</b>${E.pen.n ? ` + ${E.pen.n} pénalité${E.pen.n > 1 ? 's' : ''} × 5 s = <b>${CCF.fmtT(E.tR)}</b>` : ' · aucune pénalité'}
      ${E.est && E.tEp != null ? ` · ≈ ${CCF.fmtT(E.tEp)} sur ${CCF.EP_DIST} m` : ''}${sx && E.tDeg ? ` · <b>Degré ${E.tDeg}</b> du temps` : ''}${E.nv ? ` · ⛔ ${esc(CCF.NV[E.nv])}` : ''}</p>
    ${speeds3HTML(I.p, I.x, tg)}
    ${rcDetail(I.p, I.x)}
    ${rcPilier(n, s.id, k, X)}
    ${sx && E.gap != null ? `<p class="rc-next">🎯 Pour le degré ${E.tDeg + 1} du temps : gagner <b>${fmtN(E.gap, 1)} s</b>${E.est ? ' sur ce parcours' : ` (temps à battre : ${CCF.fmtT(E.next)})`}</p>` : sx && E.tDeg === 4 ? '<p class="rc-next">🏆 Degré 4 du temps atteint</p>' : ''}</div>` };
}
function rcStudent(n, s, ctx){
  const P = []; for (let k = 0; k < tries(n); k++) { const q = rcPass(n, s, k); if (q) P.push(q); }
  if (!P.length) return '';
  const x = LP(n);
  const pil = (x.pil || []).map(id => pilier(id)?.n).filter(Boolean), tk = (x.tk || []).map(t => t && t.name).filter(Boolean);
  return `<section class="pr-page rc-page"><header class="pr-h"><div><div class="pr-fam">Récap de la leçon</div><h1>${esc(rcName(s))}</h1></div><div class="pr-id">${esc(ctx)}</div></header>
    ${x.obj || pil.length || tk.length ? `<div class="pr-box">${x.obj ? `<div>📌 ${esc(x.obj)}</div>` : ''}${pil.length ? `<div><b>Pilier${pil.length > 1 ? 's' : ''} du jour :</b> ${esc(pil.join(' · '))}</div>` : ''}${tk.length ? `<div><b>Travail technique :</b> ${esc(tk.join(' · '))}</div>` : ''}</div>` : ''}
    ${P.map((q, j) => (q.I && !P.slice(0, j).some(o => o.I && o.I.p.id === q.I.p.id) ? `<div class="rc-pbox"><b>🗺️ Le parcours : ${esc(q.I.p.name)}</b>${rcPlan(q.I.p)}</div>` : '') + q.html).join('')}
    ${P.some(q => q.I) ? `<div class="pr-box rc-q"><b>🧐 À toi d’analyser ta performance</b><ol>${RC_Q.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>` : ''}</section>`;
}
function printPages(html, title){
  let root = document.getElementById('sv-print'); if (!root) { root = document.createElement('div'); root.id = 'sv-print'; document.body.appendChild(root); }
  root.innerHTML = html;
  /* une fiche = une page A4 : on réduit si elle dépasse (après chargement des images) */
  root.style.cssText = 'display:block;position:absolute;left:-10000px;top:0;width:210mm;background:#fff';
  Promise.all([...root.querySelectorAll('img')].map(i => i.decode ? i.decode().catch(() => {}) : null)).then(() => printFit(root, title));
}
function printFit(root, title){
  const mm = 3.7795, maxH = 272 * mm;
  /* récap trop long (plusieurs passages) : on le répartit sur plusieurs pages, sans couper un bloc */
  root.querySelectorAll('.rc-page').forEach(pg => {
    if (pg.scrollHeight <= maxH * 1.4) return;   // un passage : réduit sur une page
    const kids = [...pg.children], head = kids.shift(); let cur = pg, after = pg; pg.innerHTML = ''; pg.appendChild(head);
    kids.forEach(k => { cur.appendChild(k);
      if (cur.scrollHeight > maxH * 1.3 && cur.children.length > 1 + (cur === pg ? 0 : 0) && !(cur.children.length === 2 && cur !== pg)) {
        const np = document.createElement('section'); np.className = 'pr-page rc-page'; const h = head.cloneNode(true); const h1 = h.querySelector('h1'); if (h1) h1.textContent += ' (suite)';
        np.appendChild(h); np.appendChild(k); after.after(np); after = np; cur = np; } });
  });
  /* réduction pour tenir sur la page, en élargissant d'autant la fiche : elle garde toute la largeur de la feuille */
  root.querySelectorAll('.pr-page').forEach(pg => { pg.style.zoom = ''; pg.style.width = ''; let z = 1;
    for (let k = 0; k < 5; k++) { pg.style.width = (210 / z) + 'mm'; const h = pg.scrollHeight, nz = Math.max(0.45, Math.min(1, Math.floor(maxH / h * 100) / 100)); if (Math.abs(nz - z) < 0.01) { z = nz; break; } z = nz; }
    pg.style.width = (210 / z) + 'mm'; if (pg.scrollHeight * z > maxH) z = Math.max(0.45, Math.floor(maxH / pg.scrollHeight * 100) / 100);
    pg.style.width = (210 / z) + 'mm'; pg.style.zoom = z < 1 ? String(z) : ''; });
  root.style.cssText = '';
  const t0 = document.title; if (title) document.title = title;   // nom proposé pour le fichier PDF
  document.body.classList.add('sv-printing');
  const done = () => { document.body.classList.remove('sv-printing'); root.innerHTML = ''; document.title = t0; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => window.print(), 60); setTimeout(() => { if (!window.matchMedia('print').matches) done(); }, 4000);
}
function recapPrint(n){
  const d = lesson(n).done ? new Date(lesson(n).done) : new Date(), ds = d.toLocaleDateString('fr-FR');
  const ctx = `${className()} · ${lessonLabel(n)} · ${ds}`;
  const st = [...S.students].sort((a, b) => rcName(a).localeCompare(rcName(b), 'fr'));
  const pages = st.map(s => rcStudent(n, s, ctx)).filter(Boolean);
  if (!pages.length) return toast('Aucun passage enregistré dans cette leçon');
  printPages(pages.join(''), `Récap ${className()} - Leçon ${n} - ${ds.replace(/\//g, '-')}`);
}
function recapCard(n){
  const nb = S.students.filter(s => { for (let k = 0; k < tries(n); k++) if (res(n, s.id)?.x?.[k]) return true; return false; }).length;
  return `<div class="card"><div class="btn-row spread"><div><h3 style="margin:0">📄 Récap pour les élèves</h3>
      <div class="muted small">Un PDF, une page par élève (${nb} élève${nb > 1 ? 's' : ''} avec des passages) : plan du parcours, temps de chaque longueur et de chaque obstacle, vitesses, distances réalisées, pénalités, pilier observé et questions pour qu’il analyse lui-même sa performance. Uniquement le prénom et l’initiale du nom : à déposer sur le drive de la classe.</div></div>
    <button class="btn primary" data-action="svRecap" data-n="${n}" ${nb ? '' : 'disabled'}>📄 Générer le PDF</button></div>
    <p class="muted small" style="margin:6px 0 0">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</p></div>`;
}
const _profFin = profFin;
profFin = function(){ return recapCard(curLesson()) + _profFin(); };

/* fiche lisible au bord du bassin (tablette de groupe, projection) */
function tkFicheHTML(t, opts = {}){
  const F = TECH.FAM[t.fam] || {};
  return `<div class="card tk-fiche" style="--fc:${F.c || '#0062C4'}"><div class="tk-fh"><span class="tk-fam">${F.ico || ''} ${esc(F.n || '')}</span><h2>${esc(t.name)}</h2>${t.but ? `<p class="tk-but">🎯 ${esc(t.but)}</p>` : ''}</div>
    ${(t.blocs || []).map((b, i) => `<div class="tk-bloc"><div class="tk-bh"><b>${t.blocs.length > 1 ? `Bloc ${i + 1}${b.titre ? ' · ' + esc(b.titre) : ''}` : esc(b.titre || 'Bloc')}</b><span class="muted">${esc(TECH.serieTxt(b))} · ${TECH.distOf(b) ? TECH.distOf(b) + ' m' : ''}</span></div>
      <div class="sv-pc-v">${tkVarsHTML(b)}${b.mesure !== 'aucune' ? `<span class="pill strong">✍️ ${esc(TECH.MESURE[b.mesure])}</span>` : ''}</div>
      ${tkRepsTable(b, opts.big)}${opts.timer ? `<button class="btn green" data-action="tkTimer" data-id="${esc(t.id)}" data-b="${i}">⏱️ Minuteur de séries${t.blocs.length > 1 ? ' · bloc ' + (i + 1) : ''}</button>` : ''}</div>`).join('')}
    ${t.crit ? `<div class="tk-sec ok"><b>✅ Critère de réussite</b> ${esc(t.crit)}</div>` : ''}
    <div class="muted small">Volume : ${tkTot(t)} <small>(estimation à ${ALLURE()} s / 25 m)</small></div></div>`;
}

/* ---------- enseignant : banque de situations techniques (Préparer le cycle) ---------- */
PTABS.tech = { n:'Situations techniques', ico:'🏊' };
PSECT.prep.tabs.push('tech');
PTABS.svTech = { n:'Travail technique du jour', ico:'🏊' };
{ const T = PSECT.jour.tabs; T.splice(T.indexOf('svAuto'), 0, 'svTech'); }
function tkCard(t, kind){
  const F = TECH.FAM[t.fam] || {}, n = curLesson(), inL = LP(n).tk.some(x => x.id === t.id || x.src === t.id);
  return `<div class="card tk-card" style="--fc:${F.c}"><div class="tk-ch"><span class="tk-fam">${F.ico} ${esc(F.n)}</span><b>${esc(t.name)}</b><small class="muted">${t.blocs.map(b => esc(TECH.serieTxt(b))).join(' + ')} · ${tkTot(t)}</small></div>
    <div class="btn-row"><button class="btn small" data-action="tkSee" data-id="${esc(t.id)}">👁 Fiche</button><button class="btn small" data-action="tkPrintId" data-id="${esc(t.id)}">🖨 PDF</button>${kind === 'user' ? `<button class="btn small" data-action="tkEdit" data-id="${esc(t.id)}">✎ Modifier</button>` : ''}
      <button class="btn small ghost" data-action="tkDup" data-id="${esc(t.id)}">⧉ ${kind === 'user' ? 'Dupliquer' : 'Copier et modifier'}</button>
      <button class="btn small ${inL ? 'green' : 'primary'}" data-action="tkToLesson" data-id="${esc(t.id)}">${inL ? '✓ Leçon ' + n : '＋ Leçon ' + n}</button>
      ${kind === 'user' ? `<button class="btn small ghost" data-action="tkDel" data-id="${esc(t.id)}">🗑</button>` : ''}</div></div>`;
}
function profTech(){
  const f = UI.tkF || '', L = tkLib(), I = TECH.TEMPLATES.filter(t => !f || t.fam === f);
  return `<div class="card"><div class="btn-row spread"><div><b>Situations de travail technique</b><div class="muted small">Séries (pyramides, fractionnés, échelles), variables (nage, matériel, mains, respiration, coulée, canards) et ce que l'élève saisit. Elles se programment dans une leçon et servent d'ateliers dans « Mon entraînement ».</div></div>
      <button class="btn primary" data-action="tkNew">＋ Nouvelle situation</button></div>
      <div class="form-row"><span>Allure de référence pour estimer les durées</span>${stepper('tkAll', ALLURE(), ALLURE() + ' s / 25 m')}</div></div>
    <h3>Mes situations</h3><div class="tk-grid">${L.map(t => tkCard(t, 'user')).join('') || '<div class="card muted">Aucune pour l\'instant : créez-en une, ou copiez une idée ci-dessous.</div>'}</div>
    <h3 style="margin-top:16px">💡 Banque d'idées <small class="muted">(${TECH.TEMPLATES.length} situations à copier et adapter)</small></h3>
    <div class="filters"><button class="chip ${!f ? 'on' : ''}" data-action="tkF" data-f="">Toutes</button>${Object.entries(TECH.FAM).map(([k, F]) => `<button class="chip ${f === k ? 'on' : ''}" data-action="tkF" data-f="${k}">${F.ico} ${esc(F.n)}</button>`).join('')}</div>
    <div class="tk-grid">${I.map(t => tkCard(TECH.normalize(t), 'idee')).join('')}</div>`;
}
/* ---------- enseignant : travail technique de la leçon (Ma leçon) ---------- */
function profSvTech(){
  const n = curLesson(), x = LP(n), R = S.tkr?.[n] || {};
  const res = Object.entries(R).flatMap(([sid, L]) => L.map(r => ({ sid, r })));
  return `<div class="card"><div class="btn-row spread"><div><b>🏊 Travail technique du jour · leçon ${n}</b><div class="muted small">Envoyé aux tablettes avec le QR de la leçon : fiche à lire, minuteur de séries pour le groupe, saisie si vous l'activez.</div></div>
      <span class="btn-row">${x.tk.length ? '<button class="btn small" data-action="tkPrintL" data-i="">🖨 Tout imprimer / PDF</button>' : ''}<button class="btn small" data-action="tkAdd">＋ Choisir dans la banque</button><button class="btn small primary" data-action="tkNewL">＋ Créer pour cette leçon</button></span></div></div>
    ${x.tk.length ? x.tk.map((t, i) => `<div class="tk-lrow">${tkFicheHTML(t)}<div class="btn-row tk-lctl"><button class="btn small primary" data-action="tkEditL" data-i="${i}">✎ Modifier</button>
      <button class="btn small ${t.sai ? 'green' : ''}" data-action="tkSai" data-i="${i}">${t.sai ? '✍️ Saisie des élèves : oui' : '✍️ Saisie : non (lecture seule)'}</button>
      <button class="btn small" data-action="tkProj" data-i="${i}">📺 Projeter</button><button class="btn small" data-action="tkPrintL" data-i="${i}">📄 PDF</button>${i ? `<button class="btn small ghost" data-action="tkUp" data-i="${i}">⬆</button>` : ''}<button class="btn small ghost" data-action="tkRm" data-i="${i}">✕ Retirer</button></div></div>`).join('')
      : '<div class="card muted center">Aucune situation technique dans cette leçon. ＋ Ajouter : vos situations ou la banque d\'idées.</div>'}
    ${res.length ? `<div class="card scroll-x"><h3>✍️ Saisies reçues</h3><table class="tbl"><thead><tr><th>Élève</th><th>Situation</th><th>Répétitions (temps · coups de bras)</th><th>Total</th><th>Indice moyen</th></tr></thead><tbody>
      ${res.sort((a, b) => nameOf(a.sid).localeCompare(nameOf(b.sid), 'fr')).map(({ sid, r }) => { const T = r.reps.filter(q => q[1] != null), tot = T.reduce((s, q) => s + q[1] / 10, 0), ix = vals(r.reps.map(q => TECH.indice(q[0], q[1] != null ? q[1] / 10 : null, q[2])));
        return `<tr><td class="nm">${band(sid)}${esc(nameOf(sid))}</td><td>${esc(r.nm || '')}${r.b ? ' · bloc ' + (r.b + 1) : ''}</td><td class="tk-wrap">${r.reps.map(q => `${q[0] ? q[0] + ' m' : ''} ${q[1] != null ? fmtS(q[1] / 10) : '—'}${q[2] != null ? ' · ' + q[2] + ' c.' : ''}`).join(' | ')}</td><td>${T.length ? fmtS(tot) : '—'}</td><td>${ix.length ? fmtN(avg(ix), 1) : '—'}</td></tr>`; }).join('')}</tbody></table>
      <p class="muted small">Indice de nage = temps (s) + coups de bras, ramené à 25 m : plus il est petit, plus la nage est efficace.</p></div>` : ''}`;
}

/* ---------- éditeur de situation technique (enseignant, ou élève pour sa situation de travail) ---------- */
let TKE = null;
function openTkEditor(t, o = {}){ TKE = { d:TECH.normalize(t), isNew:!!o.isNew, lesson:o.lesson || null, li:o.li ?? null, sit:o.sit || null, gen:{} }; go('tkEd'); }
const opt = (obj, cur) => Object.entries(obj).map(([k, l]) => `<option value="${k}" ${String(cur) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('');
function genHTML(i){
  const g = TKE.gen[i] = TKE.gen[i] || { t:'fract', n:4, d:25, r:20, start:25, step:25, top:100, desc:1, rp:0, sec:300 };
  const num = (k, lab, min, max, st = 1) => `<label class="tk-num"><small>${lab}</small><input type="number" inputmode="numeric" min="${min}" max="${max}" step="${st}" value="${g[k]}" data-g="${k}" data-i="${i}"></label>`;
  return `<div class="tk-gen"><div class="btn-row">${[['fract', 'n × distance'], ['pyr', 'Pyramide'], ['ech', 'Échelle'], ['dur', 'Durée']].map(([k, l]) => `<button class="chip ${g.t === k ? 'on' : ''}" data-action="tkGenT" data-i="${i}" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="tk-gen-f">${g.t === 'fract' ? num('n', 'Répétitions', 1, 40) + num('d', 'Distance (m)', 5, 1500, 5) + num('r', 'Récup. (s)', 0, 600, 5)
      : g.t === 'pyr' ? num('start', 'Départ (m)', 5, 1500, 5) + num('step', 'Pas (m)', 5, 800, 5) + num('top', 'Sommet (m)', 5, 1500, 5) + num('r', 'Récup. fixe (s)', 0, 600, 5) + num('rp', 'ou s par 25 m nagés', 0, 120) + `<label class="tk-num"><small>Redescente</small><select data-g="desc" data-i="${i}"><option value="1" ${g.desc ? 'selected' : ''}>oui</option><option value="0" ${!g.desc ? 'selected' : ''}>non</option></select></label>`
      : g.t === 'ech' ? num('start', 'Départ (m)', 5, 1500, 5) + num('step', 'Pas (m)', 5, 800, 5) + num('n', 'Paliers', 1, 20) + num('r', 'Récup. (s)', 0, 600, 5) + `<label class="tk-num"><small>Sens</small><select data-g="desc" data-i="${i}"><option value="0" ${!g.desc ? 'selected' : ''}>montante</option><option value="1" ${g.desc ? 'selected' : ''}>descendante</option></select></label>`
      : num('sec', 'Durée (s)', 10, 3600, 10)}
      <button class="btn small primary" data-action="tkGen" data-i="${i}">↻ Calculer la série</button></div></div>`;
}
/* enregistrement automatique dans la leçon (pas de bouton « Enregistrer » : on est dans la page de la leçon) */
function tkAutoSave(){
  const o = TKE; if (!o || !o.lesson || o.sit) return;
  const L = LP(o.lesson).tk, t = TECH.normalize(o.d);
  if (o.li != null && L[o.li]) L[o.li] = Object.assign(t, { grp:L[o.li].grp, sai:L[o.li].sai, src:L[o.li].src });
  else { t.sai = t.blocs.some(b => b.mesure !== 'aucune'); L.push(t); o.li = L.length - 1; }
  o.d.id = t.id; save();
}
function tkLineHTML(b, i, x, j){
  const dl = TECH.DISTS.includes(x.d) ? TECH.DISTS : [...TECH.DISTS, x.d].sort((a, c) => a - c), lm = x.m || [];
  return `<div class="tk-line"><span class="tk-ln">${j + 1}</span>
    ${x.sec ? `<label class="tk-num"><small>Durée (s)</small><input type="number" min="10" max="3600" step="10" data-rep="sec" data-i="${i}" data-j="${j}" value="${x.sec}"></label>`
      : `<label class="tk-num"><small>Distance</small><select data-rep="d" data-i="${i}" data-j="${j}">${dl.map(d => `<option value="${d}" ${d === x.d ? 'selected' : ''}>${d} m</option>`).join('')}</select></label>`}
    <div class="tk-lmat"><small>Matériel</small><span>${Object.entries(TECH.MAT).map(([k, l]) => `<button class="chip mini ${lm.includes(k) ? 'on' : ''}" data-action="tkLM" data-i="${i}" data-j="${j}" data-m="${k}">${esc(l)}</button>`).join('')}</span></div>
    <label class="tk-lq"><small>Critère</small><input list="tk-qs" maxlength="120" data-rep="q" data-i="${i}" data-j="${j}" value="${esc(x.q || '')}" placeholder="ex. Regard vers le fond, coude haut…"></label>
    <label class="tk-num"><small>Récup. (s)</small><input type="number" min="0" max="600" step="5" data-rep="r" data-i="${i}" data-j="${j}" value="${x.r}"></label>
    <button class="lnk tk-lrm" data-action="tkRepRm" data-i="${i}" data-j="${j}" title="Supprimer la ligne">✕</button></div>`;
}
function viewTkEd(){
  if (!TKE) { UI.view = isProf() ? 'prof' : 'home'; return render(); }
  const d = TKE.d, stu = !!TKE.sit, auto = !!TKE.lesson && !stu, T = TECH.totals(d, ALLURE());
  setTop('🏊 ' + (d.name || 'Situation technique'), stu ? 'J’adapte ma série' : auto ? `Leçon ${TKE.lesson} · enregistrement automatique` : 'Situation de travail technique',
    auto ? `<button class="btn small" data-action="tkCancel">← Travail technique du jour</button>` : `<button class="btn small" data-action="tkCancel">✕ Annuler</button>`);
  $('#main').innerHTML = `<div class="tk-ed1">
    <div class="card"><label class="sv-lbl">Nom<input id="tk-name" maxlength="80" value="${esc(d.name)}" style="width:100%"></label>
      ${stu ? '' : `<div class="sv-eyebrow" style="margin-top:8px">Famille</div><div class="sv-chips">${Object.entries(TECH.FAM).map(([k, F]) => `<button class="chip ${d.fam === k ? 'on' : ''}" data-action="tkFam" data-f="${k}">${F.ico} ${esc(F.n)}</button>`).join('')}</div>`}
      <label class="sv-lbl">But<input id="tk-but" maxlength="160" value="${esc(d.but)}" style="width:100%"></label>
      <label class="sv-lbl">Critère de réussite<input id="tk-crit" maxlength="200" value="${esc(d.crit)}" style="width:100%"></label></div>
    ${d.blocs.map((b, i) => `<div class="card tk-bloc-ed"><div class="btn-row spread"><b>Bloc ${i + 1}</b>${d.blocs.length > 1 ? `<button class="btn small ghost" data-action="tkBlocRm" data-i="${i}">🗑 Supprimer le bloc</button>` : ''}</div>
      <label class="sv-lbl">Titre du bloc<input data-bk="titre" data-i="${i}" maxlength="60" value="${esc(b.titre)}" placeholder="ex. Échauffement, Corps de séance…" style="width:100%"></label>
      <div class="tk-sel"><label><small>Nage</small><select data-bk="nage" data-i="${i}">${opt(TECH.NAGES, b.nage)}</select></label>
        <label><small>Partie</small><select data-bk="part" data-i="${i}">${opt(TECH.PARTS, b.part)}</select></label>
        <label><small>Jambes</small><select data-bk="jambes" data-i="${i}">${opt(TECH.JAMBES, b.jambes)}</select></label>
        <label><small>Mains</small><select data-bk="main" data-i="${i}">${opt({ '':'—', ...TECH.MAINS }, b.main)}</select></label>
        <label><small>Respiration</small><select data-bk="resp" data-i="${i}">${opt(TECH.RESP, b.resp)}</select></label>
        <label><small>Coulée ventrale (m)</small><input type="number" min="0" max="15" data-bk="coulee" data-i="${i}" value="${b.coulee}"></label>
        <label><small>Obstacles / longueur</small><input type="number" min="0" max="6" data-bk="ob" data-i="${i}" value="${b.ob || 0}"></label>
        <label><small>À saisir</small><select data-bk="mesure" data-i="${i}">${opt(TECH.MESURE, b.mesure)}</select></label></div>
      ${b.ob ? `<div class="sv-chips tk-obt"><small>Obstacles :</small>${Object.entries(TECH.OBST).map(([k, l]) => `<button class="chip ${(b.obt || []).includes(k) ? 'on' : ''}" data-action="tkObt" data-i="${i}" data-o="${k}">${(b.obt || []).includes(k) ? '☑' : '☐'} ${esc(l)}</button>`).join('')}</div>` : ''}
      <label class="sv-lbl">Consigne pour tout le bloc (facultatif)<input data-bn="1" data-i="${i}" list="tk-qs" maxlength="160" value="${esc(b.note || '')}" placeholder="ex. Battements souples, regard vers le fond" style="width:100%"></label>
      <div class="sv-eyebrow">Longueurs du bloc</div>
      <div class="tk-lines">${b.reps.map((x, j) => tkLineHTML(b, i, x, j)).join('')}</div>
      <button class="btn small primary tk-plus" data-action="tkRepAdd" data-i="${i}">＋ Ajouter une ligne</button>
      <div class="muted small">${TECH.distOf(b)} m dans ce bloc</div></div>`).join('')}
    <button class="btn" data-action="tkBlocAdd">＋ Ajouter un bloc</button>
    <div class="card tk-tot"><b>Total : ${T.d} m · ${T.reps} ligne(s) · ≈ ${TECH.allureTxt(T.t)}</b><small class="muted">estimation à ${ALLURE()} s / 25 m</small></div>
    <div class="btn-row">${auto ? '' : `<button class="btn green sv-big" data-action="tkSave">✓ Enregistrer</button>`}${stu ? '' : `<button class="btn primary sv-big" data-action="tkPdfEd">📄 Générer le PDF (une page)</button>`}</div></div>
    <datalist id="tk-qs">${TECH.QUALIFS.map(q => `<option value="${esc(q)}">`).join('')}</datalist>`;
  const tx = (id, k) => { const el = $('#' + id); if (el) { el.oninput = () => { d[k] = el.value; }; el.onchange = () => { d[k] = el.value; tkAutoSave(); }; } };
  tx('tk-name', 'name'); tx('tk-but', 'but'); tx('tk-crit', 'crit');
  $$('[data-bk]').forEach(el => el.onchange = () => { const b = d.blocs[+el.dataset.i], k = el.dataset.bk; b[k] = ['coulee', 'canard', 'cyc', 'resp', 'ob'].includes(k) ? Math.max(0, +el.value || 0) : el.value; rerender(); });
  $$('[data-rep]').forEach(el => el.onchange = () => { const x = d.blocs[+el.dataset.i].reps[+el.dataset.j], k = el.dataset.rep;
    if (k === 'q') { const v = el.value.trim(); if (v) x.q = v.slice(0, 120); else delete x.q; } else x[k] = Math.max(0, +el.value || 0); rerender(); });
  $$('[data-bn]').forEach(el => el.onchange = () => { d.blocs[+el.dataset.i].note = el.value.trim().slice(0, 160); rerender(); });
  tkAutoSave();
}

/* ---------- tablettes : liste et fiche du travail technique ---------- */
const tkMine = () => { const x = LP(curLesson()), g = ROOT.grp; return x.tk.filter(t => (!(t.grp || []).length || g == null || t.grp.includes(g))); };
function viewTkList(){
  const L = UI.tkOnly ? LP(curLesson()).tk.filter(t => t.id === UI.tkOnly) : tkMine();
  setTop('🏊 Travail technique du jour', lessonLabel(curLesson()), isProf() && UI.profUnlocked ? `<button class="btn small" data-action="tab" data-tab="svTech">← Retour</button>` : homeBtn);
  $('#main').innerHTML = L.length ? L.map(t => tkFicheHTML(t, { timer:true, big:true })).join('') : '<div class="card center muted">Pas de travail technique dans cette leçon.</div>';
}
function viewTkProj(){
  const t = TKE_P; if (!t) { UI.view = 'prof'; return render(); }
  setTop('📺 ' + t.name, lessonLabel(curLesson()), `<button class="btn small" data-action="tab" data-tab="svTech">← Retour</button>`);
  $('#main').innerHTML = `<div class="tk-proj">${tkFicheHTML(t, { big:true })}</div>`;
}
let TKE_P = null;

/* ---------- minuteur de séries (outil de séance, pour un groupe de nageurs) ---------- */
const SR = TS.serie = TS.serie || { cfg:null, sw:[], run:false, t0:0, last:null, saved:false };
function srPlan(t, bi){ const b = t.blocs[bi] || t.blocs[0]; return { id:t.id, nm:t.name + (t.blocs.length > 1 ? ' · bloc ' + (bi + 1) : ''), b:bi, reps:b.reps.map(x => ({ ...x })), cyc:b.cyc || 0, mesure:b.mesure, sai:!!t.sai, sit:t._sit || null }; }
function srQuick(n, d, r, cyc){ return { id:null, nm:`${n} × ${d} m`, b:0, reps:TECH.fract(n, d, r), cyc:cyc || 0, mesure:'temps', sai:false }; }
function srStart(){
  const C = SR.cfg; if (!C || !C.sw.length) return toast('Choisissez au moins un nageur');
  const t0 = nowS() + 5;
  SR.sw = C.sw.map((x, i) => ({ sid:x.sid || null, nm:x.nm, k:0, ph:'att', go:t0 + i * (C.dec || 0), t:[], c:[], st:[] }));
  SR.run = true; SR.t0 = t0; SR.saved = false; SR.last = null; keepAwake(true); beep(1, 0.01); rerender();
}
function srTick(){
  if (!SR.run) return;
  const t = nowS(), P = SR.cfg.plan; let next = null, ch = false;
  SR.sw.forEach(w => {
    if ((w.ph === 'att' || w.ph === 'rec') && t >= w.go) { w.ph = 'nage'; w.st[w.k] = w.go; ch = true; beepGo(); if (navigator.vibrate) navigator.vibrate(200); }
    const rep = P.reps[w.k];
    if (w.ph === 'nage' && rep && rep.sec && t >= w.go + rep.sec) srArrive(w, w.go + rep.sec);
    if ((w.ph === 'att' || w.ph === 'rec') && (next == null || w.go < next)) next = w.go;
  });
  if (next != null) { const c = Math.ceil(next - t); if (c <= 3 && c > 0 && c !== SR.last) { beepShort(); SR.last = c; } }
  if (ch && UI.view === 'tool' && UI.tool === 'serie' && !$('#modal-root').innerHTML) rerender();   // bouton « Arrivée » du nageur qui part
  if (SR.sw.every(w => w.ph === 'fin')) { SR.run = false; keepAwake(false); beepEnd(); if (UI.view === 'tool' && UI.tool === 'serie') rerender(); return; }
  if (UI.view === 'tool' && UI.tool === 'serie') SR.sw.forEach((w, i) => {
    const el = document.getElementById('sr-c' + i); if (!el) return;
    const rep = P.reps[w.k];
    el.textContent = w.ph === 'nage' ? (rep && rep.sec ? '⏳ ' + mmss(w.go + rep.sec - t) : '🏊 ' + mmssc(t - w.go)) : w.ph === 'fin' ? '✅' : '⏱ départ ' + mmss(w.go - t);
    el.parentElement.className = 'sr-sw ph-' + w.ph;
  });
  const g = document.getElementById('sr-g'); if (g) g.textContent = t < SR.t0 ? 'Départ dans ' + mmss(SR.t0 - t) : mmss(t - SR.t0);
}
setInterval(srTick, 100);
function srArrive(w, at){
  const P = SR.cfg.plan, rep = P.reps[w.k]; if (!rep || w.ph !== 'nage') return;
  at = at ?? nowS(); w.t[w.k] = Math.round((at - w.go) * 10) / 10;
  const last = w.k >= P.reps.length - 1;
  if (last) { w.ph = 'fin'; }
  else { const go = P.cyc ? Math.max(at, w.go + P.cyc) : at + (rep.r || 0); w.k++; w.go = go; w.ph = 'rec'; }
  beep(660, 0.12); rerender();
}
function serieView(){
  const C = SR.cfg;
  if (!C || (!SR.run && !SR.sw.length)) {   // réglages
    const lt = tkMine(), cfg = UI.srCfg = UI.srCfg || { src:lt[0] ? lt[0].id + ':0' : 'q', n:4, d:25, r:20, cyc:0, dec:5, sw:[], anon:0 };
    const g = ROOT.grp, mates = sortedStudents().filter(s => g == null || (s.grp || 0) === g);
    return `<div class="card"><h3>1. La série</h3><div class="sv-chips">${lt.flatMap(t => t.blocs.map((b, i) => `<button class="chip ${cfg.src === t.id + ':' + i ? 'on' : ''}" data-action="srSrc" data-v="${esc(t.id)}:${i}">🏊 ${esc(t.name)}${t.blocs.length > 1 ? ' · bloc ' + (i + 1) : ''} <small>${esc(TECH.serieTxt(b))}</small></button>`)).join('')}
        <button class="chip ${cfg.src === 'q' ? 'on' : ''}" data-action="srSrc" data-v="q">⚙️ Série rapide</button></div>
      ${cfg.src === 'q' ? `<div class="tk-gen-f">${[['n', 'Répétitions', 1, 40, 1], ['d', 'Distance (m)', 5, 1500, 5], ['r', 'Récup. (s)', 0, 600, 5], ['cyc', 'ou départ toutes les (s)', 0, 600, 5]].map(([k, l, a, b, s]) => `<label class="tk-num"><small>${l}</small><input type="number" min="${a}" max="${b}" step="${s}" value="${cfg[k]}" data-sr="${k}"></label>`).join('')}</div>` : ''}</div>
      <div class="card"><h3>2. Les nageurs du groupe <small class="muted">(départs décalés)</small></h3>
      ${mates.length ? `<div class="sv-chips">${mates.map(s => `<button class="chip ${cfg.sw.includes(s.id) ? 'on' : ''}" data-action="srSw" data-sid="${s.id}">${band(s.id).replace('class="band"', 'class="band inl"')}${esc(nameOf(s.id))}</button>`).join('')}</div>` : ''}
      <div class="form-row"><span>Nageurs sans nom en plus</span>${stepper('srAnon', cfg.anon)}</div>
      <div class="form-row"><span>Décalage entre deux départs</span><span class="btn-row">${[0, 5, 10, 15, 20].map(v => `<button class="chip ${cfg.dec === v ? 'on' : ''}" data-action="srDec" data-v="${v}">${v ? v + ' s' : 'ensemble'}</button>`).join('')}</span></div></div>
      <button class="btn green sv-big" data-action="srGo">▶ Préparer le départ (5 s)</button>`;
  }
  const P = C.plan, t = nowS(), done = !SR.run;
  return `<div class="card sr-head"><div><b>${esc(P.nm)}</b><div class="muted small">${P.reps.length} répétition(s) · ${P.cyc ? 'départ toutes les ' + TECH.allureTxt(P.cyc) : 'récupération après chaque répétition'}${P.mesure === 'coups' || P.mesure === 'tc' ? ' · comptez les coups de bras' : ''}</div></div><div class="sr-g" id="sr-g">${t < SR.t0 ? 'Départ dans ' + mmss(SR.t0 - t) : mmss(t - SR.t0)}</div></div>
    <div class="sr-list">${SR.sw.map((w, i) => { const rep = P.reps[Math.min(w.k, P.reps.length - 1)], k = w.k;
      return `<div class="sr-sw ph-${w.ph}"><div class="sr-n"><b>${esc(w.nm)}</b><small>${w.ph === 'fin' ? 'terminé' : `répétition ${k + 1}/${P.reps.length} · ${rep.sec ? TECH.allureTxt(rep.sec) : rep.d + ' m'}`}</small></div>
        <div class="sr-c" id="sr-c${i}"></div>
        ${w.ph === 'nage' && !rep.sec ? `<button class="btn green sr-arr" data-action="srArr" data-i="${i}">🏁 Arrivée</button>` : ''}
        ${(P.mesure === 'coups' || P.mesure === 'tc') && w.t.length ? `<span class="sr-cps"><small>coups de bras (rép. ${w.t.length})</small><span class="stepper"><button class="cbtn" data-action="srC" data-i="${i}" data-d="-1">−</button><b>${w.c[w.t.length - 1] ?? '—'}</b><button class="cbtn" data-action="srC" data-i="${i}" data-d="1">+</button></span></span>` : ''}
        ${w.t.length ? `<div class="sr-laps">${w.t.map((x, j) => `<span class="pill">${j + 1}. ${mmssc(x)}${w.c[j] != null ? ' · ' + w.c[j] + ' c.' : ''}${w.c[j] != null && P.reps[j].d ? ' · indice ' + fmtN(TECH.indice(P.reps[j].d, x, w.c[j]), 1) : ''}</span>`).join('')}${w.ph !== 'att' ? `<button class="lnk" data-action="srUndo" data-i="${i}">↶</button>` : ''}</div>` : ''}</div>`; }).join('')}</div>
    <div class="btn-row">${done ? `${(P.sai || P.sit) && SR.sw.some(w => w.sid) ? `<button class="btn primary" data-action="srSave" ${SR.saved ? 'disabled' : ''}>${SR.saved ? '✓ Enregistré' : '💾 Enregistrer les temps'}</button>` : ''}<button class="btn" data-action="srNew">↺ Nouvelle série</button>` : `<button class="btn ghost" data-action="srStop">⏹ Arrêter</button>`}
      ${P.sit ? `<button class="btn" data-action="srBackSit">← Ma situation</button>` : ''}</div>`;
}
TOOL_DEFS.serie = { n:'Minuteur de séries', ico:'🏊', view:serieView, bind:() => {
  $$('[data-sr]').forEach(el => el.onchange = () => { UI.srCfg[el.dataset.sr] = Math.max(0, +el.value || 0); }); }, tick:() => {} };
function srCfgPlan(){
  const c = UI.srCfg; if (c.src === 'q') return srQuick(c.n || 4, c.d || 25, c.r || 0, c.cyc || 0);
  const [id, bi] = c.src.split(':'), t = LP(curLesson()).tk.find(x => x.id === id) || tkFind(id); return t ? srPlan(t, +bi || 0) : srQuick(4, 25, 20, 0);
}
function srSave(){
  const P = SR.cfg.plan, n = curLesson(), ts = now();
  if (P.sit) { const s = sitById(P.sit); const w = SR.sw[0]; if (!s || !w) return;
    s.es = s.es || []; s.es.push({ ts, n:LP(n).au.on ? n : null, tk:1, t:Math.round(w.t.reduce((a, b) => a + (b || 0), 0) * 10), pn:0, reps:P.reps.map((x, j) => [x.d || 0, w.t[j] != null ? Math.round(w.t[j] * 10) : null, w.c[j] ?? null]) });
    s.v = ts; save(); SR.saved = true; toast('✓ Essai enregistré dans ta situation'); return rerender(); }
  S.tkr = S.tkr || {}; const L = S.tkr[n] = S.tkr[n] || {};
  SR.sw.filter(w => w.sid).forEach(w => { (L[w.sid] = L[w.sid] || []).push({ id:Store.uid('R'), ts, k:P.id, nm:P.nm, b:P.b, reps:P.reps.map((x, j) => [x.d || 0, w.t[j] != null ? Math.round(w.t[j] * 10) : null, w.c[j] ?? null]) }); });
  save(); SR.saved = true; toast('✓ Temps enregistrés : ils partent avec « 📤 Envoyer mes saisies »'); rerender();
}
/* ouverture du minuteur depuis une fiche, ou pour un essai de « Mon entraînement » */
function openTimer(plan, swimmers){ SR.cfg = { plan, sw:swimmers, dec:(UI.srCfg && UI.srCfg.dec) ?? 5 }; SR.sw = []; SR.run = false; go('tool', { tool:'serie' }); srStart(); }

/* ---------- les saisies techniques reviennent avec les saisies du socle ---------- */
const tkrToSend = all => { const out = {}; Object.entries(S.tkr || {}).forEach(([n, byS]) => Object.entries(byS).forEach(([sid, L]) => { const l = L.filter(r => all || !r.s); if (l.length) (out[n] = out[n] || {})[sid] = l; })); return out; };
const _buildMine2 = buildMine;
buildMine = function(all){ const o = _buildMine2(all), T = tkrToSend(all); if (Object.keys(T).length) o.pkt.tkr = T; return o; };
const _afterSend2 = afterSend;
afterSend = async function(){ await _afterSend2(); Object.values(S.tkr || {}).forEach(byS => Object.values(byS).forEach(L => L.forEach(r => r.s = 1))); save(); };
function mergeTkr(c, T){ let k = 0; c.tkr = c.tkr || {};
  Object.entries(T || {}).forEach(([n, byS]) => Object.entries(byS).forEach(([sid, L]) => { const M = c.tkr[n] = c.tkr[n] || {}, cur = M[sid] = M[sid] || [];
    L.forEach(r => { if (!cur.some(x => x.id === r.id)) { const { s, ...rest } = r; cur.push(rest); k++; } }); }));
  return k; }
const _applyPacket3 = applyPacket;
applyPacket = async function(p){ const r = await _applyPacket3(p); if (p && p.k === 'res' && p.tkr && ROOT.classes[p.cid]) { const k = mergeTkr(ROOT.classes[p.cid], p.tkr); save(); if (k) toast(`✓ ${k} série(s) technique(s) récupérée(s)`, 3000); } return r; };

/* ---------- actions ---------- */
Object.assign(ACT, {
  tkF: d => { UI.tkF = d.f; rerender(); },
  tkAll: d => { ROOT.tkAllure = Math.max(12, Math.min(90, ALLURE() + (+d.d))); save(); rerender(); },
  tkNew: () => openTkEditor({ name:'Nouvelle situation', blocs:[TECH.newBloc()] }, { isNew:true }),
  tkNewL: () => openTkEditor({ name:'Nouvelle situation', blocs:[TECH.newBloc()] }, { isNew:true, lesson:curLesson() }),
  tkSee: d => { const t = tkFind(d.id); if (!t) return; const m = modal(tkFicheHTML(TECH.normalize(t)) + `<div class="btn-row spread"><span></span><button class="btn primary" data-x>Fermer</button></div>`, { wide:true }); m.querySelector('[data-x]').onclick = closeModal; },
  tkEdit: d => { const t = tkLib().find(x => x.id === d.id); if (t) openTkEditor(t); },
  tkDup: d => { const t = tkFind(d.id); if (!t) return; const c = TECH.normalize(t); c.id = TECH.uid(); c.name = t.name + (tkLib().some(x => x.id === t.id) ? ' (copie)' : ''); openTkEditor(c, { isNew:true }); },
  tkDel: async d => { if (await confirmBox('Supprimer cette situation ?', 'Les leçons qui l\'utilisent gardent leur copie.', 'Supprimer', true)) { ROOT.techLib = tkLib().filter(x => x.id !== d.id); save(); rerender(); } },
  tkToLesson: d => { const x = LP(curLesson()), i = x.tk.findIndex(t => t.id === d.id || t.src === d.id);
    if (i >= 0) x.tk.splice(i, 1); else { const t = TECH.normalize(tkFind(d.id)); t.src = d.id; t.id = TECH.uid(); t.sai = t.blocs.some(b => b.mesure !== 'aucune'); x.tk.push(t); toast('✓ Ajoutée à la leçon ' + curLesson()); }
    save(); rerender(); },
  tkAdd: () => { const L = [...tkLib(), ...TECH.TEMPLATES.map(TECH.normalize)];
    const m = modal(`<h2>＋ Travail technique du jour · leçon ${curLesson()}</h2><div class="tk-grid">${L.map(t => `<button class="tk-pick" data-id="${esc(t.id)}" style="--fc:${TECH.FAM[t.fam].c}"><span class="tk-fam">${TECH.FAM[t.fam].ico} ${esc(TECH.FAM[t.fam].n)}</span><b>${esc(t.name)}</b><small>${t.blocs.map(b => esc(TECH.serieTxt(b))).join(' + ')}</small></button>`).join('')}</div>
      <div class="btn-row spread" style="margin-top:12px"><span></span><button class="btn primary" data-x>Fermer</button></div>`, { wide:true });
    m.querySelector('[data-x]').onclick = () => { closeModal(); rerender(); };
    m.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { ACT.tkToLesson({ id:b.dataset.id }); b.classList.add('on'); }); },
  tkGrp: d => { const t = LP(curLesson()).tk[+d.i]; if (!t) return; if (d.g === '') t.grp = []; else { const g = +d.g; t.grp = (t.grp || []).includes(g) ? t.grp.filter(x => x !== g) : [...(t.grp || []), g]; } save(); rerender(); },
  tkSai: d => { const t = LP(curLesson()).tk[+d.i]; if (t) { t.sai = !t.sai; save(); rerender(); } },
  tkRm: d => { LP(curLesson()).tk.splice(+d.i, 1); save(); rerender(); },
  tkUp: d => { const L = LP(curLesson()).tk, i = +d.i; [L[i - 1], L[i]] = [L[i], L[i - 1]]; save(); rerender(); },
  tkEditL: d => { const t = LP(curLesson()).tk[+d.i]; if (t) openTkEditor(t, { lesson:curLesson(), li:+d.i }); },
  tkProj: d => { TKE_P = LP(curLesson()).tk[+d.i]; if (TKE_P) go('tkProj'); },
  /* éditeur */
  svRecap: d => recapPrint(+d.n || curLesson()),
  tkPrintL: d => { const n = curLesson(), L = LP(n).tk, list = d.i === '' || d.i == null ? L : [L[+d.i]].filter(Boolean); tkPrint(list, `${className()} · ${lessonLabel(n)}`, true); },
  tkPrintId: d => { const t = tkFind(d.id); if (t) tkPrint([t], className()); },
  tkPrintSit: () => { const s = sitById(UI.sitId); if (s && s.tk) tkPrint([s.tk], nameOf(s.sid) + ' · ' + className()); },
  tkFam: d => { TKE.d.fam = d.f; rerender(); },
  tkMat: d => { const b = TKE.d.blocs[+d.i]; b.mat = b.mat.includes(d.m) ? b.mat.filter(x => x !== d.m) : [...b.mat, d.m]; rerender(); },
  tkCyc: d => { const b = TKE.d.blocs[+d.i]; b.cyc = +d.v ? (b.cyc || 45) : 0; rerender(); },
  tkGenT: d => { TKE.gen[+d.i].t = d.t; rerender(); },
  tkGen: d => { const i = +d.i, g = TKE.gen[i], b = TKE.d.blocs[i];
    b.reps = g.t === 'pyr' ? TECH.pyramide(g.start, g.step, g.top, !!g.desc, g.r, g.rp) : g.t === 'ech' ? TECH.echelle(g.start, g.step, g.n, !!g.desc, g.r) : g.t === 'dur' ? TECH.duree(g.sec) : TECH.fract(g.n, g.d, g.r);
    if (g.t === 'pyr' && !b.titre) b.titre = 'Pyramide'; rerender(); },
  tkRepRm: d => { const b = TKE.d.blocs[+d.i]; if (b.reps.length > 1) b.reps.splice(+d.j, 1); rerender(); },
  tkRepAdd: d => { const b = TKE.d.blocs[+d.i], l = b.reps[b.reps.length - 1] || { d:25, r:20 }; const c = { d:l.sec ? 25 : (l.d || 25), r:l.r ?? 20 }; if (l.m) c.m = [...l.m]; b.reps.push(c); rerender(); },
  tkBlocAdd: () => { TKE.d.blocs.push(TECH.newBloc()); rerender(); },
  tkBlocRm: d => { TKE.d.blocs.splice(+d.i, 1); rerender(); },
  tkCancel: () => { tkAutoSave(); const o = TKE; TKE = null; if (o && o.sit) return go('sit', { sitId:o.sit, sitStep:4 }); go('prof', { profTab:'svTech' }); },
  tkLM: d => { const x = TKE.d.blocs[+d.i].reps[+d.j], m = x.m || []; x.m = m.includes(d.m) ? m.filter(k => k !== d.m) : [...m, d.m]; if (!x.m.length) delete x.m; rerender(); },
  tkObt: d => { const b = TKE.d.blocs[+d.i], o = b.obt || []; b.obt = o.includes(d.o) ? o.filter(k => k !== d.o) : [...o, d.o]; rerender(); },
  tkPdfEd: () => { tkAutoSave(); tkPrint([TECH.normalize(TKE.d)], TKE.lesson ? `${className()} · ${lessonLabel(TKE.lesson)}` : className()); },
  tkSave: () => { const o = TKE, t = TECH.normalize(o.d);
    if (o.sit) { const s = sitById(o.sit); if (s) { s.tk = t; s.v = now(); save(); } TKE = null; toast('✓ Série enregistrée'); return go('sit', { sitId:o.sit, sitStep:4 }); }
    if (o.lesson) { const L = LP(o.lesson).tk; if (o.li != null && L[o.li]) L[o.li] = Object.assign(t, { grp:L[o.li].grp, sai:L[o.li].sai, src:L[o.li].src }); else { t.sai = t.blocs.some(b => b.mesure !== 'aucune'); L.push(t); } }
    else { const L = tkLib(), i = L.findIndex(x => x.id === t.id); if (i >= 0) L[i] = t; else L.unshift(t); }
    save(); TKE = null; toast('✓ Situation enregistrée'); go('prof', { profTab:'svTech' }); },
  tkTimer: d => { const t = LP(curLesson()).tk.find(x => x.id === d.id) || tkFind(d.id); if (!t) return; UI.srCfg = Object.assign(UI.srCfg || { n:4, d:25, r:20, cyc:0, dec:5, sw:[], anon:0 }, { src:t.id + ':' + (+d.b || 0) }); SR.cfg = null; SR.sw = []; SR.run = false; go('tool', { tool:'serie' }); },
  /* minuteur */
  srSrc: d => { UI.srCfg.src = d.v; rerender(); },
  srSw: d => { const c = UI.srCfg; c.sw = c.sw.includes(d.sid) ? c.sw.filter(x => x !== d.sid) : [...c.sw, d.sid]; rerender(); },
  srAnon: d => { UI.srCfg.anon = Math.max(0, Math.min(8, UI.srCfg.anon + (+d.d))); rerender(); },
  srDec: d => { UI.srCfg.dec = +d.v; rerender(); },
  srGo: () => { const c = UI.srCfg, sw = [...c.sw.map(sid => ({ sid, nm:nameOf(sid) })), ...Array.from({ length:c.anon }, (_, i) => ({ sid:null, nm:'Nageur ' + (c.sw.length + i + 1) }))];
    SR.cfg = { plan:srCfgPlan(), sw, dec:c.dec }; srStart(); },
  srArr: d => { const w = SR.sw[+d.i]; if (w) srArrive(w); },
  srUndo: d => { const w = SR.sw[+d.i], P = SR.cfg.plan; if (!w || !w.t.length) return; const k = w.t.length - 1;
    if (w.ph === 'nage' && w.k > k) { /* déjà reparti : on annule seulement le temps */ }
    w.k = k; w.go = w.st[k] ?? w.go; w.t.length = k; w.c.length = Math.min(w.c.length, k); w.ph = 'nage'; if (!SR.run) { SR.run = true; keepAwake(true); } rerender(); },
  srC: d => { const w = SR.sw[+d.i], j = w.t.length - 1; if (j < 0) return; w.c[j] = Math.max(0, (w.c[j] ?? (j > 0 && w.c[j - 1] != null ? w.c[j - 1] : 20)) + (w.c[j] == null ? 0 : +d.d)); rerender(); },
  srStop: async () => { if (await confirmBox('Arrêter la série ?', 'Les temps déjà pris restent affichés.', 'Arrêter')) { SR.run = false; SR.sw.forEach(w => { if (w.ph !== 'fin') w.ph = 'fin'; }); keepAwake(false); rerender(); } },
  srNew: () => { SR.cfg = null; SR.sw = []; SR.run = false; rerender(); },
  srSave: () => srSave(),
  srBackSit: () => { const id = SR.cfg && SR.cfg.plan.sit; go('sit', { sitId:id, sitStep:5 }); },
  /* « Mon entraînement » : atelier technique */
  svAtT: d => { const s = sitById(UI.sitId), t = tkFind(d.id); if (!s || !t) return; const c = TECH.normalize(t); c.id = t.id;
    s.tk = c; s.at = 'tk:' + t.id; s.par = null; s.parEdited = false; if (!s.mat.length) s.mat = tkAt(c).mat; if (!s.obj) s.obj = c.crit || ''; s.v = now(); save(); toast('✓ ' + c.name); rerender(); },
  svSitTkEdit: () => { const s = sitById(UI.sitId); if (s && s.tk) openTkEditor(s.tk, { sit:s.id }); },
  svSitTk: () => { const s = sitById(UI.sitId), me = meOk(); if (!s || !s.tk || !me) return; const P = srPlan(Object.assign({}, s.tk, { _sit:s.id }), 0); P.sai = true; openTimer(P, [{ sid:me.sid, nm:nameOf(me.sid) }]); },
});
/* =====================================================================
   21. Déroulement de la leçon : des temps successifs, une activité par groupe
       (ex. temps 1 : groupe rouge en travail technique, groupe bleu en parcours ; temps 2 : on inverse)
       + chronométrie des élèves directement depuis le parcours (tablette de groupe)
   ===================================================================== */
const ACTS = { echa:{ n:'Échauffement', ico:'🔥', c:'#F07000' }, tech:{ n:'Travail technique', ico:'🏊', c:'#7B4BD8' }, par:{ n:'Parcours chronométré', ico:'🗺️', c:'#0062C4' },
  auto:{ n:'Temps d\'autonomie', ico:'🧭', c:'#3A9A1E' }, test:{ n:'Test S1', ico:'⏱️', c:'#C2185B' }, obs:{ n:'Observation / rôles', ico:'👀', c:'#0E9AA7' }, calme:{ n:'Retour au calme', ico:'🧘', c:'#5B6478' } };
const planOf = n => { const x = LP(n); if (!x.plan || !Array.isArray(x.plan.t)) x.plan = { t:[] };
  x.plan.t.forEach(t => { if (!Array.isArray(t.g) || !t.g.length) t.g = ['', '']; if (t.g.length === 1) t.g.push(t.g[0]); t.g.length = 2; });   // demi-groupes A / B
  return x.plan; };
function actInfo(code, n){
  if (!code) return { ico:'—', n:'—', c:'#C9D1E0', sub:'' };
  const [k, id] = String(code).split(':'), A = ACTS[k] || { ico:'❔', n:k, c:'#8A94A6' }, x = LP(n);
  let sub = '';
  if (k === 'tech') { const t = id ? x.tk.find(q => q.id === id) : null; sub = t ? t.name : x.tk.length ? x.tk.map(q => q.name).join(' · ') : 'à choisir'; }
  if (k === 'par') { const i = id ? x.par.findIndex(q => q.id === id) : -1; sub = i >= 0 ? `P${i + 1} · ${x.par[i].name}` : x.par.length ? x.par.map((q, j) => 'P' + (j + 1)).join(' / ') : (isTest(n) ? 'test' : 'à choisir'); }
  return { ...A, sub };
}
/* demi-groupes A / B : organisation de l'enseignant uniquement (les tablettes ne voient que les exercices) */
const grpN = () => 2;
const HALF = [{ n:'Demi-groupe A', s:'A', c:'#0062C4' }, { n:'Demi-groupe B', s:'B', c:'#F07000' }];
const halfTag = g => `<span class="pl-half" style="--hc:${HALF[g].c}">${HALF[g].s}</span>`;
function demiOf(sid){
  const d = S.demi && S.demi[sid]; if (d === 0 || d === 1) return d;
  if (nbGroups() > 1) return (student(sid)?.grp || 0) % 2;           // par défaut : groupes de couleur pairs / impairs
  const L = sortedStudents(), i = L.findIndex(s => s.id === sid); return i < Math.ceil(L.length / 2) ? 0 : 1;
}
const demiList = g => sortedStudents().filter(s => demiOf(s.id) === g);
function demiCard(){
  const A = demiList(0), B = demiList(1);
  return `<div class="card pl-demi"><div class="btn-row spread"><b>👥 Composition des demi-groupes <small class="muted">(pour vous seulement : les tablettes n'affichent que les exercices)</small></b>
      <span class="btn-row"><small>Répartir :</small>${nbGroups() > 1 ? '<button class="btn small" data-action="demiAuto" data-m="coul">par couleurs</button>' : ''}<button class="btn small" data-action="demiAuto" data-m="alpha">alphabétique</button><button class="btn small" data-action="demiAuto" data-m="sx">mixte F/G</button><button class="btn small" data-action="demiAuto" data-m="hasard">au hasard</button></span></div>
    <div class="pl-demi-g">${[A, B].map((L, g) => `<div><b>${halfTag(g)} ${HALF[g].n} · ${L.length}</b><div class="sv-chips">${L.map(s => `<button class="chip" data-action="demiSw" data-sid="${s.id}" title="Passer dans l'autre demi-groupe">${band(s.id).replace('class="band"', 'class="band inl"')}${esc(nameOf(s.id))}</button>`).join('') || '<span class="muted">—</span>'}</div></div>`).join('')}</div>
    <small class="muted">Touchez un élève pour le changer de demi-groupe.</small></div>`;
}
function planGen(kind, n){
  const P = planOf(n), G = grpN(), d = +(UI.plDur || 20), x = LP(n), A = x.tk.length ? 'tech' : 'auto', B = isTest(n) ? 'test' : 'par';
  const all = v => Array.from({ length:G }, () => v);
  if (kind === 'rot') P.t = [{ min:d, g:Array.from({ length:G }, (_, g) => g % 2 ? B : A) }, { min:d, g:Array.from({ length:G }, (_, g) => g % 2 ? A : B) }];
  if (kind === 'rot3') P.t = [0, 1, 2].map(r => ({ min:d, g:Array.from({ length:G }, (_, g) => ['tech', B, 'auto'][(g + r) % 3]) }));
  if (kind === 'ens') P.t = [{ min:d, g:all(A) }, { min:d, g:all(B) }];
  if (kind === 'ens2') P.t = [{ min:d, g:all(B) }, { min:d, g:all(A) }];
  if (kind === 'echa') P.t.unshift({ min:10, g:all('echa') });
  if (kind === 'calme') P.t.push({ min:5, g:all('calme') });
  if (kind === 'add') { const l = P.t[P.t.length - 1]; P.t.push({ min:l ? l.min : d, g:l ? l.g.slice() : all('') }); }
  if (kind === 'swap') P.t.push({ min:(P.t[P.t.length - 1] || {}).min || d, g:(P.t[P.t.length - 1] || { g:all('') }).g.slice().reverse() });
  P.t.forEach(t => { while (t.g.length < G) t.g.push(t.g[t.g.length - 1] || ''); t.g.length = G; });
}
function planTable(n, opts = {}){
  const P = planOf(n), G = grpN(), my = opts.grp;
  if (!P.t.length) return '';
  let start = 0;
  return `<div class="scroll-x"><table class="tbl pl-tbl"><thead><tr><th>Exercice</th>${Array.from({ length:G }, (_, g) => my != null && my !== g ? '' : `<th>${halfTag(g)} ${HALF[g].n} <small>(${demiList(g).length})</small></th>`).join('')}${opts.edit ? '<th></th>' : ''}</tr></thead><tbody>
    ${P.t.map((t, i) => { const a = start; start += t.min; const cur = PL.run && PL.n === n && PL.i === i;
      return `<tr class="${cur ? 'pl-cur' : ''}"><td class="pl-t"><b>${i + 1}</b><small>${t.min} min${opts.times ? ` · ${a}→${start}` : ''}</small>${opts.edit ? `<span class="pl-min"><button class="lnk" data-action="plMin" data-i="${i}" data-d="-5">−</button><button class="lnk" data-action="plMin" data-i="${i}" data-d="5">＋</button></span>` : ''}</td>
        ${t.g.map((c, g) => { if (my != null && my !== g) return ''; const A = actInfo(c, n);
          return `<td><${opts.edit ? `button data-action="plCell" data-i="${i}" data-g="${g}"` : opts.go ? `button data-action="plGo" data-c="${esc(c)}"` : 'div'} class="pl-cell" style="--ac:${A.c}"><span>${A.ico}</span><b>${esc(A.n)}</b>${A.sub ? `<small>${esc(A.sub)}</small>` : ''}</${opts.edit || opts.go ? 'button' : 'div'}></td>`; }).join('')}
        ${opts.edit ? `<td><button class="btn small ghost" data-action="plRm" data-i="${i}">🗑</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>`;
}
/* minuteur du déroulement (tablette enseignant ou tablette de groupe) */
const PL = { run:false, n:0, t0:0, i:-1, last:-1 };
function plState(n){ const P = planOf(n); if (!PL.run || PL.n !== n) return null; const el = (Date.now() - PL.t0) / 1000; let a = 0;
  for (let i = 0; i < P.t.length; i++) { const b = a + P.t[i].min * 60; if (el < b) return { i, left:b - el, el, tot:P.t.reduce((s, t) => s + t.min * 60, 0) }; a = b; } return { i:P.t.length, left:0, el, done:true }; }
setInterval(() => {
  if (!PL.run || !S) return; const st = plState(PL.n); if (!st) return;
  if (st.i !== PL.i) { const first = PL.i < 0; PL.i = st.i; if (!first) { if (typeof beepEnd === 'function') beepEnd(); toast(st.done ? '🏁 Fin du déroulement' : `🔔 Temps ${st.i + 1} : on change d'activité`, 4000); }
    if (st.done) PL.run = false; if (['home', 'prof', 'plan'].includes(UI.view) && !$('#modal-root').innerHTML) rerender(); }
  const el = document.getElementById('pl-left'); if (el && !st.done) el.textContent = `Temps ${st.i + 1} · reste ${Math.floor(st.left / 60)}:${String(Math.floor(st.left % 60)).padStart(2, '0')}`;
}, 500);
function plTimerHTML(n){
  const P = planOf(n), st = plState(n);
  if (!P.t.length) return '';
  return `<div class="pl-timer ${st ? 'on' : ''}">${st ? `<b id="pl-left">Temps ${st.i + 1}</b><button class="btn small" data-action="plNext">⏭ Temps suivant</button><button class="btn small ghost" data-action="plStop">⏹ Arrêter</button>`
    : `<button class="btn small green" data-action="plStart" data-i="0">▶ Lancer le minuteur du déroulement</button><small class="muted">un signal à chaque changement de temps</small>`}</div>`;
}
PTABS.svPlan = { n:'Déroulé et minuteur', ico:'📋' };
{ const T = PSECT.jour.tabs; T.splice(T.indexOf('svAuto') + 1, 0, 'svPlan'); }
function profPlan(){
  const n = curLesson(), P = planOf(n), G = grpN(), x = LP(n);
  return `<div class="card"><div class="btn-row spread"><div><b>📋 Déroulement de la leçon ${n}</b><div class="muted small">Les exercices dans l'ordre, pour la classe entière ou par demi-groupes (A / B). C'est votre organisation : sur les tablettes, les élèves n'ont que les exercices à ouvrir.</div></div>${plTimerHTML(n)}</div>
      <div class="form-row"><span>Durée d'un temps (modèles)</span><span class="btn-row">${[10, 15, 20, 25, 30].map(v => `<button class="chip ${+(UI.plDur || 20) === v ? 'on' : ''}" data-action="plDur" data-v="${v}">${v} min</button>`).join('')}</span></div>
      <div class="btn-row"><b>Modèles :</b><button class="btn small" data-action="plGen" data-k="rot">🔁 Demi-groupes : technique ↔ parcours</button>
        <button class="btn small" data-action="plGen" data-k="ens">👥 Classe entière : technique puis parcours</button><button class="btn small" data-action="plGen" data-k="ens2">👥 Classe entière : parcours puis technique</button></div>
      ${!x.tk.length ? '<p class="muted small">Aucune situation technique dans la leçon : ajoutez-en dans 🏊 Travail technique (sinon les modèles mettent le temps d\'autonomie).</p>' : ''}</div>
    ${P.t.length ? `<div class="card">${planTable(n, { edit:true, times:true })}
      <div class="btn-row" style="margin-top:8px"><button class="btn small" data-action="plGen" data-k="add">＋ Temps</button><button class="btn small" data-action="plGen" data-k="swap">＋ Temps inversé</button><button class="btn small" data-action="plGen" data-k="echa">＋ Échauffement au début</button><button class="btn small" data-action="plGen" data-k="calme">＋ Retour au calme</button><button class="btn small ghost" data-action="plClear">🗑 Tout effacer</button>
        <span class="muted small">Total : ${P.t.reduce((a, t) => a + t.min, 0)} min · touchez une case pour changer l'activité du demi-groupe</span></div></div>`
      : '<div class="card center muted">Pas encore de déroulement : partez d\'un modèle ci-dessus.</div>'}${P.t.some(t => t.g[0] !== t.g[1]) ? demiCard() : ''}` + flowNext('appel', '✅ Suivant : faire l\'appel');
}
/* ✏️ Programmer la leçon : déroulé chronologique des exercices (tous ensemble, ou en parallèle par groupe) */
function planChronoHTML(n){
  const P = planOf(n), G = grpN(); let t0 = 0;
  const cell = (c, i, g, all) => { const A = actInfo(c, n); return `<button class="pl-cell" style="--ac:${A.c}" data-action="plCell" data-i="${i}" data-g="${g}" ${all ? 'data-all="1"' : ''}><span>${A.ico}</span><b>${esc(A.n)}</b>${A.sub ? `<small>${esc(A.sub)}</small>` : ''}</button>`; };
  return `<div class="card pl-chrono"><div class="btn-row spread"><h3 style="margin:0">📋 Déroulé de la leçon ${n}</h3><small class="muted">${P.t.length ? P.t.reduce((a, t) => a + t.min, 0) + ' min · ' : ''}dans l'ordre chronologique</small></div>
    ${P.t.length ? `<ol class="pl-steps">${P.t.map((t, i) => { const same = t.g.every(v => v === t.g[0]), a = t0; t0 += t.min;
      return `<li class="pl-step"><div class="pl-sh"><span class="pl-num">${i + 1}</span><span class="pl-when">${a} → ${t0} min</span>
          <span class="stepper sm"><button class="cbtn" data-action="plMin" data-i="${i}" data-d="-5">−</button><b>${t.min}′</b><button class="cbtn" data-action="plMin" data-i="${i}" data-d="5">+</button></span>
          <span class="btn-row">${same ? `<button class="btn small" data-action="plSplit" data-i="${i}">⇉ En demi-groupes</button>` : `<button class="btn small" data-action="plJoin" data-i="${i}">⇇ Classe entière</button><button class="btn small" data-action="plSwapAfter" data-i="${i}">⇄ Puis on inverse</button>`}
            ${i ? `<button class="btn small ghost" data-action="plMove" data-i="${i}" data-d="-1">⬆</button>` : ''}${i < P.t.length - 1 ? `<button class="btn small ghost" data-action="plMove" data-i="${i}" data-d="1">⬇</button>` : ''}<button class="btn small ghost" data-action="plRm" data-i="${i}">🗑</button></span></div>
        ${same ? `<div class="pl-row one"><small>👥 Classe entière</small>${cell(t.g[0], i, 0, true)}</div>`
          : `<div class="pl-row">${t.g.map((c, g) => `<div><small>${halfTag(g)} ${HALF[g].n} (${demiList(g).length})</small>${cell(c, i, g)}</div>`).join('')}</div>`}</li>`; }).join('')}</ol>`
      : '<p class="muted">Ajoutez les exercices dans l\'ordre : par exemple 1. échauffement en classe entière, 2. demi-groupe A en travail technique et demi-groupe B en parcours, 3. on inverse.</p>'}
    <div class="btn-row"><button class="btn small primary" data-action="plAdd" data-m="all">＋ Exercice classe entière</button><button class="btn small primary" data-action="plAdd" data-m="grp">＋ Exercices en demi-groupes (A / B)</button>
      ${P.t.length ? '<button class="btn small" data-action="tab" data-tab="svPlan">⏱ Minuteur du déroulé</button>' : ''}</div>
    ${P.t.some(t => t.g[0] !== t.g[1]) ? demiCard() : ''}</div>`;
}
/* tablettes élèves : seulement les exercices de la leçon, dans l'ordre (pas de demi-groupes ni de minuteur) */
function planHomeHTML(){
  const n = curLesson(), P = planOf(n); if (!P.t.length) return '';
  const seen = new Set(), L = [];
  P.t.forEach(t => t.g.forEach(c => { if (!c || seen.has(c) || ['echa', 'calme', 'obs'].includes(c.split(':')[0])) return; seen.add(c); L.push(c); }));
  if (!L.length) return '';
  return `<div class="card pl-home"><b>📋 Les exercices de la leçon</b><div class="pl-ex">${L.map(c => { const A = actInfo(c, n);
    return `<button class="pl-cell" data-action="plGo" data-c="${esc(c)}" style="--ac:${A.c}"><span>${A.ico}</span><b>${esc(A.n)}</b>${A.sub ? `<small>${esc(A.sub)}</small>` : ''}</button>`; }).join('')}</div></div>`;
}
/* ---------- chronométrer un élève sur un parcours (depuis la visualisation) ---------- */
function pickSwimmer(n, p){
  const g = ROOT.grp != null && ROOT.grp < grpN() ? ROOT.grp : null, all = UI.pkAll || g == null;
  const L = sortedStudents().filter(s => !isOff(attOf(n, s.id)) && (all || (s.grp || 0) === g)), f = fieldById('tps');
  const m = modal(`<h2>⏱️ Qui nage « ${esc(p.name)} » ?</h2><p class="muted">Le passage est enregistré dans la fiche de l'élève (leçon ${n}) : temps, obstacles, pénalités, observation. Il repart avec « 📤 Envoyer mes saisies ».</p>
    ${g != null ? `<div class="btn-row"><button class="chip ${!all ? 'on' : ''}" data-pk="0">Groupe ${esc(groupColor(g).n)}</button><button class="chip ${all ? 'on' : ''}" data-pk="1">Toute la classe</button></div>` : ''}
    <div class="tiles sv-pick">${L.map(s => { const done = Array.from({ length:tries(n) }, (_, j) => rawVal(n, s.id, f, j)).filter(v => v != null).length;
      return `<button class="tile ${done >= tries(n) ? 'done' : ''}" data-s="${s.id}">${band(s.id)}<span class="name">${esc(nameOf(s.id))}</span><span class="meta">${done}/${tries(n)} passage(s)</span></button>`; }).join('') || '<p class="muted">Aucun élève.</p>'}</div>
    <div class="btn-row spread" style="margin-top:12px"><span></span><button class="btn ghost" data-x>Annuler</button></div>`, { wide:true });
  m.querySelector('[data-x]').onclick = closeModal;
  m.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { UI.pkAll = b.dataset.pk === '1'; closeModal(); pickSwimmer(n, p); });
  m.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { closeModal(); const sid = b.dataset.s; let k = nextTry(n, sid);
    if (k == null) { k = await choiceBox('Tous les passages sont faits', `${esc(nameOf(sid))} a déjà ses ${tries(n)} passages : lequel refaire ?`, Array.from({ length:tries(n) }, (_, j) => ({ label:'Refaire le passage ' + (j + 1), value:j, cls:j ? '' : 'primary' }))); if (k == null) return; }
    UI.sid = sid; openChrono(sid, k, { par:p, from:'anim' }); });
}
Object.assign(ACT, {
  svChronoPar: d => { const n = curLesson(), p = parsOf(n).find(q => q.id === d.pid) || (CH && CH.s.parcours.id === d.pid ? CH.s.parcours : null); if (!p) return;
    if (CH && CH.saved) { CH = null; persistCH(); } if (UI.view !== 'anim') { UI.svAnimList = null; go('anim'); } pickSwimmer(n, p); },
  plDur: d => { UI.plDur = +d.v; rerender(); },
  demiSw: d => { S.demi = S.demi || {}; S.demi[d.sid] = 1 - demiOf(d.sid); save(); rerender(); },
  demiAuto: d => { const L = sortedStudents(); S.demi = {};
    if (d.m === 'coul') L.forEach(s => S.demi[s.id] = (s.grp || 0) % 2);
    else if (d.m === 'alpha') L.forEach((s, i) => S.demi[s.id] = i < Math.ceil(L.length / 2) ? 0 : 1);
    else if (d.m === 'sx') { let k = 0; ['F', 'G', undefined].forEach(x => L.filter(s => s.sx === x).forEach(s => S.demi[s.id] = (k++) % 2)); }
    else shuffle(L).forEach((s, i) => S.demi[s.id] = i % 2);
    save(); rerender(); },
  plAdd: d => { const n = curLesson(), P = planOf(n), G = grpN(), x = LP(n), first = x.tk.length ? 'tech' : P.t.length ? 'auto' : 'echa', second = isTest(n) ? 'test' : 'par';
    P.t.push({ min:+(UI.plDur || (P.t.length ? 20 : 10)), g:d.m === 'grp' ? Array.from({ length:G }, (_, g) => g % 2 ? second : first) : Array.from({ length:G }, () => first) }); save(); rerender(); },
  plMove: d => { const T = planOf(curLesson()).t, i = +d.i, j = i + (+d.d); if (j < 0 || j >= T.length) return; [T[i], T[j]] = [T[j], T[i]]; save(); rerender(); },
  plSplit: d => { const n = curLesson(), t = planOf(n).t[+d.i], x = LP(n), alt = t.g[0] === 'par' || t.g[0] === 'test' ? (x.tk.length ? 'tech' : 'auto') : (isTest(n) ? 'test' : 'par'); t.g = t.g.map((c, g) => g % 2 ? alt : c); save(); rerender(); },
  plJoin: d => { const t = planOf(curLesson()).t[+d.i]; t.g = t.g.map(() => t.g[0]); save(); rerender(); },
  plSwapAfter: d => { const T = planOf(curLesson()).t, i = +d.i, t = T[i]; const rev = t.g.slice(); if (rev.length === 2) rev.reverse(); else rev.push(rev.shift());
    T.splice(i + 1, 0, { min:t.min, g:rev }); save(); rerender(); },
  plGen: async d => { const P = planOf(curLesson()); if (['rot', 'rot3', 'ens', 'ens2'].includes(d.k) && P.t.length && !(await confirmBox('Remplacer le déroulement ?', 'Le déroulement actuel de cette leçon sera remplacé par le modèle.', 'Remplacer'))) return;
    planGen(d.k, curLesson()); save(); rerender(); },
  plClear: async () => { if (await confirmBox('Effacer le déroulement ?', 'Les temps de cette leçon seront supprimés.', 'Effacer', true)) { planOf(curLesson()).t = []; save(); rerender(); } },
  plRm: d => { planOf(curLesson()).t.splice(+d.i, 1); save(); rerender(); },
  plMin: d => { const t = planOf(curLesson()).t[+d.i]; t.min = Math.max(5, Math.min(90, t.min + (+d.d))); save(); rerender(); },
  plCell: d => { const n = curLesson(), x = LP(n), i = +d.i, g = +d.g, P = planOf(n);
    const opts = [['echa', ''], ['tech', 'toutes les situations'], ...x.tk.map(t => ['tech:' + t.id, t.name]), [isTest(n) ? 'test' : 'par', isTest(n) ? '' : 'parcours au choix / attribués'], ...(isTest(n) ? [] : x.par.map((p, j) => ['par:' + p.id, 'P' + (j + 1) + ' · ' + p.name])), ['auto', ''], ['obs', ''], ['calme', ''], ['', 'aucune']];
    const all = d.all === '1';
    const m = modal(`<h2>${all ? `Exercice ${i + 1} · classe entière` : `Exercice ${i + 1} · ${halfTag(g)} ${HALF[g].n}`}</h2><div class="pl-opts">${opts.map(([c, sub]) => { const A = c ? actInfo(c, n) : { ico:'∅', n:'Rien', c:'#C9D1E0' };
      return `<button class="pl-cell ${(all ? P.t[i].g.every(v => v === c) : P.t[i].g[g] === c) ? 'on' : ''}" style="--ac:${A.c}" data-c="${esc(c)}"><span>${A.ico}</span><b>${esc(A.n)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`; }).join('')}</div>
      <div class="btn-row spread" style="margin-top:12px">${all ? '<span></span>' : '<label class="chip"><input type="checkbox" id="pl-swap" checked> inverser automatiquement à l\'exercice suivant</label>'}<button class="btn ghost" data-x>Fermer</button></div>`, { wide:true });
    m.querySelector('[data-x]').onclick = closeModal;
    m.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (all) { P.t[i].g = P.t[i].g.map(() => b.dataset.c); save(); closeModal(); return rerender(); }
      const old = P.t[i].g[g]; P.t[i].g[g] = b.dataset.c;
      if (m.querySelector('#pl-swap') && m.querySelector('#pl-swap').checked && grpN() === 2 && P.t[i + 1] && P.t[i + 1].g[1 - g] === old) P.t[i + 1].g[1 - g] = b.dataset.c;
      save(); closeModal(); rerender(); }); },
  plStart: d => { const n = curLesson(), P = planOf(n), i = +d.i || 0; const before = P.t.slice(0, i).reduce((a, t) => a + t.min * 60, 0);
    Object.assign(PL, { run:true, n, t0:Date.now() - before * 1000, i:-1 }); if (typeof keepAwake === 'function') keepAwake(true); if (typeof beepGo === 'function') beepGo(); rerender(); },
  plNext: () => { const P = planOf(PL.n), st = plState(PL.n); if (!st) return; PL.t0 -= st.left * 1000; },
  plStop: () => { PL.run = false; PL.i = -1; if (typeof keepAwake === 'function') keepAwake(false); rerender(); },
  plGo: d => { const [k, id] = String(d.c || '').split(':');
    if (k === 'tech') { UI.tkOnly = id || null; return go('tkList'); }
    if (k === 'par' || k === 'test') { UI.svAnimList = null; const L = parsOf(curLesson()); UI.svAnimI = Math.max(0, id ? L.findIndex(p => p.id === id) : 0); UI.svBackView = isProf() ? null : 'home'; return go('anim'); }
    if (k === 'auto') return go('train');
    toast(actInfo(d.c, curLesson()).n); },
});
/* =====================================================================
   12. Affichage : vues ajoutées au socle
   ===================================================================== */
/* =====================================================================
   22. ☑️ Ce qu'ils ont fait : en fin de leçon, chaque élève indique où il en est
       de chaque exercice du travail technique (un exercice = un bloc de la situation) :
       Terminé · Presque terminé · À moitié fait · Commencé (rien = pas fait).
       Sur tablette élève ou tablette enseignant. Stocké dans la fiche de la leçon :
       r.v['F:code'] = 0…4 (une case par exercice : à la fusion, la plus récente gagne) ;
       repart avec « 📤 Envoyer mes saisies ».
   ===================================================================== */
const FAIT_LV = [null,
  { n:'Commencé', s:'Commencé', c:'#E8403B' },
  { n:'À moitié fait', s:'À moitié', c:'#F59A1B' },
  { n:'Presque terminé', s:'Presque', c:'#86C232' },
  { n:'Terminé', s:'Terminé', c:'#1FA24A' }];
const FAIT_ORDER = [4, 3, 2, 1];
function faitItems(n){
  const x = LP(n), out = [];
  x.tk.forEach(t => { const B = t.blocs || []; if (B.length > 1) B.forEach((_, bi) => out.push('tech:' + t.id + ':' + bi)); else out.push('tech:' + t.id); });
  if (x.au.on) out.push('auto');
  return out;
}
/* libellé d'un exercice : { sit: nom de la situation, ex: l'exercice en toutes lettres } */
function faitInfo(c, n){
  const [k, id, bi] = String(c).split(':');
  if (k === 'auto') return { sit:'🧭 Temps d\'autonomie', ex:'Ma situation de travail', n:'Temps d\'autonomie', sub:'' };
  const t = LP(n).tk.find(q => q.id === id); if (!t) return { sit:'🏊 Travail technique', ex:'(situation retirée)', n:'Travail technique', sub:'' };
  const B = (t.blocs || [])[bi != null ? +bi : 0]; let d = '';
  try { d = B ? `${TECH.serieTxt(B)} · ${TECH.actionTxt(B)}` : ''; } catch(e){}
  const ex = (bi != null ? `${+bi + 1}. ` : '') + (B && B.titre && bi != null ? B.titre + ' — ' : '') + (d || t.name);
  return { sit:'🏊 ' + t.name, ex, n:t.name, sub:ex };
}
const faitOf = (n, sid) => { const V = res(n, sid)?.v || {}, o = {}; Object.keys(V).forEach(k => { if (k.startsWith('F:') && V[k] >= 1 && V[k] <= 4) o[k.slice(2)] = V[k]; }); return o; };
const faitNb = (n, sid) => Object.keys(faitOf(n, sid)).length;
function setFait(n, sid, codes, v){ setRes(n, sid, r => codes.forEach(c => { r.v['F:' + c] = v || 0; touch(r, 'F:' + c); })); }
const faitChip = v => v ? `<span class="fa-lv" style="--fc:${FAIT_LV[v].c}">${FAIT_LV[v].s}</span>` : '<span class="fa-lv none">—</span>';
/* boutons d'un exercice pour un élève */
const faitBtns = (n, sid, c, v) => `<div class="fa-seg">${FAIT_ORDER.map(l => `<button class="${v === l ? 'on' : ''}" style="--fc:${FAIT_LV[l].c}" data-action="faSet" data-sid="${sid}" data-c="${esc(c)}" data-v="${l}">${FAIT_LV[l].n}</button>`).join('')}</div>`;
/* une carte par élève : les exercices regroupés par situation */
function faitCards(n, list){
  const I = faitItems(n);
  if (!I.length) return `<div class="card center muted">Pas de travail technique dans cette leçon.</div>`;
  if (!list.length) return `<div class="card center muted">Aucun élève.</div>`;
  return list.map(s => { const F = faitOf(n, s.id), a = attOf(n, s.id); let last = '';
    return `<div class="card fa-card"><div class="fa-card-h">${band(s.id)}<b>${esc(nameOf(s.id))}</b>${a ? ` <span class="tag ${ATT[a].cls}">${ATT[a].n}</span>` : ''}
        <span class="muted small">${Object.keys(F).length}/${I.length} exercice(s) renseigné(s)</span><button class="btn small ${I.every(c => F[c] === 4) ? 'green' : 'ghost'}" data-action="faAll" data-sid="${s.id}">✓ Tout terminé</button></div>
      ${I.map(c => { const A = faitInfo(c, n), head = A.sit !== last ? `<div class="fa-sit">${esc(A.sit)}</div>` : ''; last = A.sit;
        return `${head}<div class="fa-row ${F[c] ? 'done' : ''}"><span class="fa-ex">${esc(A.ex)}</span>${faitBtns(n, s.id, c, F[c] || 0)}</div>`; }).join('')}</div>`; }).join('');
}
/* vue d'ensemble (enseignant) : élèves × exercices */
function faitGrid(n, list){
  const I = faitItems(n); if (!I.length || !list.length) return '';
  const head = I.map(c => { const A = faitInfo(c, n); return `<th class="fa-h"><small>${esc(A.sit.replace(/^🏊 /, ''))}</small><b>${esc(A.ex)}</b></th>`; }).join('');
  const rows = list.map(s => { const F = faitOf(n, s.id); return `<tr><td class="nm"><button class="lnk" data-action="faOne" data-sid="${s.id}">${band(s.id)}${esc(nameOf(s.id))}</button></td>${I.map(c => `<td class="fa-c"><button class="fa-cell" data-action="faPick" data-sid="${s.id}" data-c="${esc(c)}">${faitChip(F[c] || 0)}</button></td>`).join('')}</tr>`; }).join('');
  const foot = `<tr class="fa-tot"><td><b>Terminé</b></td>${I.map(c => { const k = list.filter(s => faitOf(n, s.id)[c] === 4).length, p = list.filter(s => faitOf(n, s.id)[c]).length;
    return `<td class="fa-c"><b>${k}/${list.length}</b>${p > k ? `<small>+ ${p - k} en partie</small>` : ''}</td>`; }).join('')}</tr>`;
  return `<div class="card scroll-x"><table class="tbl fa-tbl"><thead><tr><th>Élève</th>${head}</tr></thead><tbody>${rows}${foot}</tbody></table></div>`;
}
function viewFait(){
  const n = curLesson(), g = ROOT.grp != null && ROOT.grp < nbGroups() ? ROOT.grp : null;
  const list = sortedStudents().filter(s => !isOff(attOf(n, s.id)) && (g == null || (s.grp || 0) === g));
  setTop('☑️ Ce que j\'ai fait', lessonLabel(n), backBtn());
  $('#main').innerHTML = `<div class="card fa-intro"><b>Fin de la ${LECON} : pour chaque exercice du travail technique, indique où tu en es.</b>
      <div class="muted">Terminé · Presque terminé · À moitié fait · Commencé (rien = pas fait). Ensuite : 📤 Envoyer mes saisies.</div></div>
    ${groupChips(g)}${faitCards(n, list)}
    <div class="btn-row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-action="go" data-view="home">✓ Terminé</button>${isProf() ? '' : '<button class="btn" data-action="go" data-view="send">📤 Envoyer mes saisies</button>'}</div>`;
}
PTABS.svFait = { n:'Ce qu\'ils ont fait', ico:'☑️' };   // placé avant « Récupérer » dans PSECT.jour.tabs (§ fin du fichier)
function profFait(){
  const n = curLesson(), I = faitItems(n), list = sortedStudents().filter(s => !isOff(attOf(n, s.id)) && (UI.faG == null || (s.grp || 0) === UI.faG));
  const none = list.filter(s => !faitNb(n, s.id));
  return `<div class="card"><b>☑️ Travail technique : ce qu'ils ont réellement fait · ${lessonLabel(n)}</b>
      <div class="muted small">En fin de leçon, les élèves renseignent chaque exercice sur leur tablette (Accueil → ☑️ Ce que j'ai fait) ; les réponses arrivent ici avec « 📥 Récupérer les saisies ». Touchez une case pour la modifier, ou un nom pour tout voir.</div>
      ${I.length && none.length ? `<div class="muted small" style="margin-top:6px">Rien renseigné : ${none.map(s => esc(nameOf(s.id))).join(', ')}</div>` : ''}</div>
    ${groupChips(UI.faG ?? null, 'faG')}${I.length ? faitGrid(n, list) : '<div class="card center muted">Pas de travail technique dans cette leçon : ajoutez des situations dans 🏊 Travail technique du jour.</div>'}` + flowNext('recup', '📥 Suivant : récupérer les saisies');
}
const _viewHomeEleveFa = viewHomeEleve;
viewHomeEleve = function(){
  const h = _viewHomeEleveFa(); if (!S.students.length || !faitItems(curLesson()).length) return h;
  const add = `<button class="btn green sv-big sv-au-b" data-action="go" data-view="fait">☑️ Fin de ${LECON} : ce que j'ai fait<small>pour chaque exercice : terminé, presque, à moitié, commencé · puis 📤 Envoyer mes saisies</small></button>`;
  const i = h.indexOf('<button class="btn ghost small" data-action="unlock">');
  return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i);
};
Object.assign(ACT, {
  faSet: d => { const n = curLesson(), cur = faitOf(n, d.sid)[d.c] || 0, v = +d.v; setFait(n, d.sid, [d.c], cur === v ? 0 : v); if ($('#modal-root').innerHTML) { closeModal(); } rerender(); },
  faAll: d => { const n = curLesson(), I = faitItems(n), F = faitOf(n, d.sid), all = I.every(c => F[c] === 4); setFait(n, d.sid, I, all ? 0 : 4); rerender(); },
  faPick: d => { const n = curLesson(), A = faitInfo(d.c, n), v = faitOf(n, d.sid)[d.c] || 0;
    const m = modal(`<h2>${esc(nameOf(d.sid))}</h2><p><b>${esc(A.sit)}</b><br>${esc(A.ex)}</p>${faitBtns(n, d.sid, d.c, v)}
      <div class="btn-row spread" style="margin-top:12px"><button class="btn ghost" data-z>Pas fait</button><button class="btn ghost" data-x>Fermer</button></div>`);
    m.querySelector('[data-x]').onclick = closeModal; m.querySelector('[data-z]').onclick = () => { setFait(n, d.sid, [d.c], 0); closeModal(); rerender(); }; },
  faOne: d => { const n = curLesson(); modal(`<h2>☑️ ${esc(nameOf(d.sid))}</h2>${faitCards(n, [student(d.sid)])}<div class="btn-row spread"><span></span><button class="btn primary" data-x>Fermer</button></div>`, { wide:true }).querySelector('[data-x]').onclick = () => { closeModal(); rerender(); }; },
  faG: d => { UI.faG = d.g === '' ? null : +d.g; rerender(); },
});

const VIEWS = { fait:viewFait, chrono:viewChrono, anim:viewAnim, pdj:viewPdj, editor:viewEditor, train:viewTrain, sit:viewSit, sitSend:viewSitSend, tkEd:viewTkEd, tkList:viewTkList, tkProj:viewTkProj };
const _render = render;
render = function(){
  THUMBS = {};
  const v = UI.view;
  if (v !== 'chrono') stopChrono();
  if (v !== 'anim') stopSim();
  const profOnly = (v === 'editor' && !(ED && ED.sit)) || (v === 'tkEd' && !(TKE && TKE.sit)) || v === 'tkProj';
  if (VIEWS[v] && ROOT.role && !(profOnly && !(isProf() && UI.profUnlocked))) { stopScan(); VIEWS[v](); paintThumbs(); return; }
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
  go: d => { if (d.view === 'anim') { UI.svAnimList = null; UI.svAnimI = 0; } UI.svBackView = null; UI.tkOnly = null; go(d.view); },
  svManual: () => { UI.svManual = !UI.svManual; rerender(); },
  svChrono: d => openChrono(d.sid, +d.k),
  svClose: async () => { if (CH && CH.s.taps.length && !CH.saved && !(await confirmBox('Quitter le chrono ?', 'Le passage en cours n\'est pas enregistré : il sera perdu.', 'Quitter', true))) return;
    const sid = CH ? CH.sid : null, sit = CH ? CH.sit : null, from = CH ? CH.from : null; CH = null; persistCH(); if (from === 'anim') return go('anim'); if (sit) return go('sit', { sitId:sit, sitStep:5 }); sid ? go('entry', { sid }) : go('saisie'); },
  svDone: () => { const f = CH && CH.from; CH = null; persistCH(); if (f === 'anim') return go('anim'); go('saisie'); },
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
  svParToggle: async d => { const n = curLesson(), x = LP(n), p = libP(d.pid); if (!p) return;
    const i = x.par.findIndex(q => q.id === p.id);
    if (i >= 0) { x.par.splice(i, 1); Object.keys(x.asg).forEach(k => { if (x.asg[k] === p.id) delete x.asg[k]; }); }
    else { if (x.kind === 'test' && !(await confirmBox('Leçon en Test S1', `La leçon ${n} est programmée en Test S1. En faire une leçon Parcours avec « ${esc(p.name)} » ?`, 'Oui, leçon Parcours'))) return;
      x.kind = 'parcours'; const c = Store.clone(p); c.builtin = false; x.par.push(c); toast(`✓ P${x.par.length} : ${p.name}`); }
    save(); rerender(); },
  svParL: async d => { const n = +d.n, x = LP(n), p = libP(d.pid); if (!p) return; const i = x.par.findIndex(q => q.id === p.id);
    if (i >= 0) { x.par.splice(i, 1); Object.keys(x.asg).forEach(k => { if (x.asg[k] === p.id) delete x.asg[k]; }); }
    else { if (x.kind === 'test' && !(await confirmBox('Leçon en Test S1', `La leçon ${n} est programmée en Test S1. En faire une leçon Parcours ?`, 'Oui, leçon Parcours'))) return;
      x.kind = 'parcours'; const c = Store.clone(p); c.builtin = false; x.par.push(c); toast(`✓ Ajouté à la leçon ${n}`); }
    save(); rerender(); },
  svParUp: d => { const L = LP(curLesson()).par, i = +d.i; [L[i - 1], L[i]] = [L[i], L[i - 1]]; save(); rerender(); },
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
   15. v1.9 — appli allégée, centrée sur le parcours
   ===================================================================== */
/* plus de leçon « Test S1 » : chaque leçon est une leçon parcours */
{ const _LP = LP; LP = function(n){ const x = _LP(n); if (x.kind !== 'parcours') x.kind = 'parcours';
    if (x.au.on) x.au.on = false;                                   // plus de temps d'autonomie
    if (x.plan && Array.isArray(x.plan.t) && x.plan.t.length) x.plan.t = [];   // plus de déroulement par groupes
    return x; }; }
/* vitesse de sauveteur (cible du fil rouge) sans test : meilleure vitesse de nage seule de la 1re leçon où l'élève a des passages */
/* v1.10 : vitesse de nage recalculée sur les passages déjà enregistrés (tout ce qui est hors obstacles ; cerceau, objet = 1 m) */
function migrateVit(){
  if (!S || !S.results || S.vitMig >= 2) return; const f = fieldById('vit'); if (!f) return;
  const first = {}; S.students.forEach(st => { for (let n = 1; n <= S.settings.nbLessons; n++) { const a = vals(Array.from({ length:tries(n) }, (_, j) => rawVal(n, st.id, f, j))); if (a.length) { first[st.id] = { n, old:r10(Math.max(...a), 2) }; break; } } });
  Object.entries(S.results).forEach(([n, R]) => Object.entries(R || {}).forEach(([sid, r]) => { if (!r || !Array.isArray(r.x)) return;
    r.x.forEach((x, k) => { if (!x || x.t || !x.l) return; const p = parOfPass(+n, x); if (!p) return;
      const D = splitData(p, x), sd = vals(D.rows.map(q => q.st != null ? q.sd : null)).reduce((a, c) => a + c, 0), st = vals(D.rows.map(q => q.st)).reduce((a, c) => a + c, 0);
      if (!st || x.nv === 'ab') return; const v = r10(sd / st, 2); x.sd = r10(sd, 1); x.st = Math.round(st * 10);
      const a = r.v.vit = Array.isArray(r.v.vit) ? r.v.vit : []; if (a[k] !== v) { a[k] = v; touch(r, 'vit', k); r.s = 0; } }); }));
  Object.entries(first).forEach(([sid, o]) => { const T = S.targets?.[sid]; if (!T || T.vit !== o.old) return;
    const a = vals(Array.from({ length:tries(o.n) }, (_, j) => rawVal(o.n, sid, f, j))); if (a.length) T.vit = r10(Math.max(...a), 2); });
  S.vitMig = 2; save();
}
function autoTargets(){
  if (!S || !S.students) return; migrateVit(); const f = fieldById('vit'); if (!f) return; S.targets = S.targets || {}; let ch = false;
  S.students.forEach(st => { const T = S.targets[st.id] = S.targets[st.id] || {}; if (T.vit != null) return;
    for (let n = 1; n <= S.settings.nbLessons; n++) { const a = vals(Array.from({ length:tries(n) }, (_, j) => rawVal(n, st.id, f, j))); if (a.length) { T.vit = r10(Math.max(...a), 2); ch = true; break; } } });
  if (ch) save();
}
/* En Amont */
PSECT.prep.t = 'En Amont';
PSECT.prep.tabs = ['classe', 'lecons', 'piliers', 'parcours'];
Object.defineProperty(PSECT.prep, 'sub', { value:'Classe et élèves · nombre de leçons · piliers · bibliothèque de parcours', writable:true });
PTABS.lecons.n = 'Nombre de leçons'; PTABS.piliers.n = 'Piliers';
/* Ma leçon : seulement ce qui sert le jour J */
PSECT.jour.tabs = ['hub', 'svPar', 'svTech', 'appel', 'qr', 'svPdj', 'saisie', 'outils', 'svFait', 'recup', 'fin'];
PTABS.saisie.n = 'Saisie par l\'enseignant'; if (PTABS.outils) PTABS.outils.n = 'Outils de leçon'; PTABS.fin.n = 'Bilan de leçon'; PTABS.qr.n = 'Envoyer la leçon'; PTABS.hub.n = 'La leçon';
const _profLecons19 = profLecons;
profLecons = function(){ return _profLecons19().replace(/<span class="muted">· le jour J, passez plutôt par Mes leçons<\/span>/, ''); };
const _profMenu19 = profMenu;
profMenu = function(){ const nb = Object.values(S.sits || {}).reduce((a, o) => a + Object.keys(o || {}).length, 0);
  return _profMenu19().replace(/ <span class="muted">· touchez la leçon sur laquelle vous allez<\/span>/, '')
    .replace(/(<button class="sect-btn"[^>]*data-tab="(?:afl1|afl2|resultats)")/, `<div class="card compact sv-menu-sit"><div class="btn-row spread"><span><b>📨 Situations de travail des élèves</b> <small class="muted">· ${nb} reçue(s)</small></span><span class="btn-row"><label class="btn small primary">📂 Importer des fichiers<input type="file" class="sit-imp" accept=".json,application/json" multiple hidden></label><button class="btn small" data-action="svOpenSits">👁 Voir</button></span></div></div>$1`); };
/* en-tête de la leçon : sans la rangée de numéros de leçons ni les boutons de retour (ils sont en bas à gauche) */
const _sectHeader19 = sectHeader;
sectHeader = function(sec){
  if (sec === 'jour') { const n = curLesson(), st = lessonStatus(n), t = UI.profTab;
    return `<div class="card strong compact lh19"><h2 class="lh-t">🧰 Leçon ${n}/${S.settings.nbLessons}</h2><span class="st st-${st.k}">${st.t}</span></div>${t !== 'hub' ? subTabs(sec) : ''}`; }
  return _sectHeader19(sec).replace(/<div class="btn-row nav-row">[\s\S]*?<\/div>/, '');
};
/* page de la leçon : les outils dans l'ordre */
profHub = function(){
  const n = curLesson(), x = LP(n), L = lesson(n), pres = presCount(n), off = S.students.length - pres, got = gotCount(n);
  const b = (tab, ico, t, sub, cls = '') => `<button class="hub-btn ${cls}" data-action="tab" data-tab="${tab}"><span class="ico">${ico}</span><b>${t}</b><small>${sub}</small></button>`;
  return `<div class="hub">
    ${b('svPar', '🗺️', 'Parcours du jour', x.par.length ? x.par.map((p, i) => 'P' + (i + 1) + ' ' + esc(p.name)).join(' · ') : 'à choisir dans la bibliothèque ou à créer', x.par.length ? '' : 'hl')}
    ${b('svTech', '🏊', 'Travail technique du jour', x.tk.length ? x.tk.map(t => esc(t.name)).join(' · ') : 'à créer ou à choisir dans la banque')}
    ${b('appel', '✅', 'Faire l\'appel', Object.keys(L.att).length || L.started ? `${pres} présent(s) · ${off} absent(s)/dispensé(s)` : 'à faire avant d\'envoyer la leçon')}
    ${b('qr', '📲', 'Envoyer la leçon', 'QR à scanner sur les tablettes élèves', 'hl')}
    ${b('svPdj', '📖', 'Piliers du jour', x.pil.length ? x.pil.map(id => esc(pilier(id)?.n || id)).join(' · ') : 'à choisir')}
    ${b('saisie', '✍️', 'Saisie par l\'enseignant', 'saisir pour un élève sur cette tablette')}
    ${tabOK('outils') ? b('outils', '⏱', 'Outils de leçon', Object.keys(TOOLS_ON).map(k => TOOL_DEFS[k] ? TOOL_DEFS[k].n.toLowerCase() : '').filter(Boolean).slice(0, 4).join(' · ')) : ''}
    ${faitItems(n).length ? b('svFait', '☑️', 'Ce qu\'ils ont fait', `travail technique · ${S.students.filter(s => !isOff(attOf(n, s.id)) && faitNb(n, s.id)).length}/${pres} élève(s) ont répondu`) : ''}
    ${b('recup', '📥', 'Récupérer les saisies', `${got}/${pres} fiche(s) reçue(s) · scanner les tablettes`, 'hl')}
    ${b('fin', '🏁', 'Bilan de leçon', L.done ? '✅ terminée le ' + new Date(L.done).toLocaleDateString('fr-FR') : 'récap élèves · fil bleu · terminer la leçon', L.done ? 'okb' : '')}</div>`;
};
/* Parcours du jour : choisir dans la bibliothèque, créer, visualiser — rien d'autre */
function parDuJour19(){
  const n = curLesson(), x = LP(n), lib = Store.library(), pool = [...lib.user, ...lib.builtins], sel = id => x.par.findIndex(p => p.id === id);
  return `<div class="card"><div class="btn-row spread"><h3 style="margin:0">🗺️ Parcours de la leçon ${n} <small class="muted">(${x.par.length})</small></h3>
      <span class="btn-row">${x.par.length ? `<button class="btn primary" data-action="svAnimDay" data-i="0">▶ Visualiser</button>` : ''}<button class="btn primary" data-action="svNewPar">＋ Créer un parcours</button></span></div>
    ${x.par.length ? `<div class="sv-grid">${x.par.map((p, i) => `<div class="sv-pcard on" style="--pc:${PCOL[i % PCOL.length]}">${thumb(p)}<b><span class="sv-pn">P${i + 1}</span> ${esc(p.name)}</b><small>${p.n * 25} m · ${esc(Store.summary(p))}</small><button class="btn small red sv-rm" data-action="svRmPar" data-pid="${esc(p.id)}">🗑 Supprimer de la leçon</button></div>`).join('')}</div>`
      : '<p class="muted"><b>Aucun parcours choisi.</b> Touchez ci-dessous un ou plusieurs parcours de la bibliothèque, ou créez-en un.</p>'}</div>
    <div class="card"><h3 style="margin-top:0">Choisir dans la bibliothèque <small class="muted">· touchez pour ajouter ou retirer</small></h3>
      <div class="sv-grid">${pool.map(p => { const i = sel(p.id); return `<button class="sv-pcard sv-pick ${i >= 0 ? 'on' : ''}" data-action="svParToggle" data-pid="${esc(p.id)}" style="--pc:${i >= 0 ? PCOL[i % PCOL.length] : '#9AA3B5'}">${thumb(p)}<b>${i >= 0 ? `<span class="sv-pn">P${i + 1}</span> ` : ''}${esc(p.name)}</b><small>${p.n * 25} m · ${esc(Store.summary(p))}</small></button>`; }).join('')}</div></div>`;
}
/* Piliers du jour (enseignant) : choisir les piliers et la consigne transmis aux tablettes */
function profPdj19(){
  const n = curLesson(), x = LP(n);
  return `<div class="card"><h3 style="margin-top:0">📖 Piliers observés dans la leçon ${n}</h3><p class="muted">L'observateur en choisit un à chaque passage. Touchez pour ajouter ou retirer.</p>
      <div class="sv-chips">${piliers().map(P => `<button class="chip ${x.pil.includes(P.id) ? 'on' : ''}" data-action="svPil" data-id="${P.id}">${esc(P.n)}</button>`).join('')}</div>
      <div class="form-row"><span>Consigne de la leçon <small class="muted">(transmise aux tablettes)</small></span><button class="btn small" data-action="svObj">${esc(x.obj || '—')} ✎</button></div></div>
    ${x.pil.map(pilier).filter(Boolean).map(P => pilCardHTML(P, true)).join('')}`;
}
/* Fil bleu : niveau de disponibilité donné par l'enseignant (remettre les obstacles, anticiper les besoins du partenaire) */
const FB_TXT = 'Remet les obstacles en place · anticipe les besoins de son partenaire (matériel, chrono, départ) · disponible pendant que son partenaire nage';
function frPartenaire(n, sid){
  const a = frObservateur(n, sid), p = frStore().FO?.[n]?.[sid] || null;
  if (!a && !p) return null;
  const la = a && a.lv ? a.lv : null;
  if (la && p) return { lv:Math.round((la + p) / 2), why:`appli ${la}/4 (${a.why}) · enseignant ${p}/4 (disponibilité) → moyenne` };
  if (p) return { lv:p, why:`enseignant ${p}/4 (disponibilité) · pas de note appli` };
  return { lv:la, why:(a.why || '') + ' · disponibilité : à noter par l\'enseignant' };
}
window.SAUV.frPartenaire = frPartenaire;
{ const fo = CFG.filsRouges.find(f => f.id === 'FO');
  if (fo) Object.assign(fo, { nom:'Fil bleu · Partenaire d\'entraînement', couleur:'#1E5FD8', regle:{ type:'fonction', calcul:(n, sid) => frPartenaire(n, sid) },
    explication:'Moitié appli : comme observateur, renseigner les 3 critères du pilier sur les passages observés (95 % → très bonne ; 80 % → satisfaisante ; 50 % → fragile). Moitié enseignant : disponibilité pour le partenaire (' + FB_TXT + '), niveau 1 à 4. Niveau de la leçon = moyenne des deux.' });
  const it = CFG.grade.items.find(i => i.field === 'fr:FO'); if (it) it.label = 'Fil bleu partenaire';
  const fn = CFG.filsRouges.find(f => f.id === 'FN'); if (fn) fn.explication = 'Ne rater aucun obstacle et garder une vitesse de nage (partie nagée, sans les obstacles, virages compris) stable et proche de sa vitesse cible (sa meilleure vitesse de nage lors de sa 1re leçon). Écart moyen ≤ 5 % → très bonne ; ≤ 10 % → satisfaisante ; ≤ 20 % → fragile ; au-delà → insuffisante. Un obstacle raté par passage en moyenne retire un niveau, plus d’un en retire deux.';
  if (typeof refreshFRS === 'function') refreshFRS(); }
function fbCard(n){
  const fo = CFG.filsRouges.find(f => f.id === 'FO'); if (!fo || !FRS.some(f => f.id === 'FO')) return '';
  const st = sortedStudents().filter(s => !isOff(attOf(n, s.id))), cur = sid => frStore().FO?.[n]?.[sid] || 0;
  return `<div class="card"><h3 style="margin-top:0">🧵 Fil bleu · Partenaire d'entraînement <small class="muted">· leçon ${n}</small></h3>
    <p class="muted small">Votre note de disponibilité (1 à 4) : ${esc(FB_TXT)}. Elle compte pour moitié avec la note de l'appli (critères d'observateur).</p>
    <div class="fb-list">${st.map(s => { const v = cur(s.id), a = frObservateur(n, s.id);
      return `<div class="fb-row"><span class="fb-n">${esc(nameOf(s.id))}</span><span class="fb-b">${[1, 2, 3, 4].map(k => `<button class="mini-lv ${v === k ? 'on' : ''}" style="--cc:${COMP_LV[k].c}" data-action="frSet" data-fr="FO" data-n="${n}" data-sid="${s.id}" data-v="${k}" title="${COMP_LV[k].n}">${k}</button>`).join('')}</span>
        <small class="muted">appli : ${a && a.lv ? a.lv + '/4' : '—'}</small></div>`; }).join('') || '<p class="muted">Faites l\'appel d\'abord.</p>'}</div></div>`;
}
{ const _pf = profFin; profFin = function(){ return _pf() .replace(/(<div class="card fin-card">)/, fbCard(curLesson()) + '$1'); }; }
/* routes des onglets */
{ const _vp = viewProf; viewProf = function(){ const t = UI.profTab;
    if (t === 'svPar') return sectHeader('jour') + parDuJour19();
    if (t === 'svPdj') return sectHeader('jour') + profPdj19();
    return _vp(); }; }
{ const _t = ACT.tab; ACT.tab = d => { if (d.tab === 'svPdj' && isProf() && UI.profUnlocked) { UI.svBack = null; UI.svBackView = null; return go('prof', { profTab:'svPdj' }); } return _t(d); }; }
/* navigation : toujours en bas à gauche */
function navRefresh(){
  let bar = document.getElementById('navbl'); if (!bar) { bar = document.createElement('nav'); bar.id = 'navbl'; document.body.appendChild(bar); }
  const tr = $('#tb-right'), btns = tr ? [...tr.children].filter(e => !e.classList.contains('role-sw')) : [];
  const out = [], has = sel => out.some(b => b.matches(sel)) || btns.some(b => b.matches(sel));
  if (UI.view === 'prof' && isProf() && UI.profUnlocked) { const t = UI.profTab, sec = sectOf(t);
    if (t !== 'menu' && sec && !has('[data-tab="menu"]')) out.push(Object.assign(document.createElement('div'), { innerHTML:'<button class="btn small" data-action="tab" data-tab="menu">☰ Menu</button>' }).firstChild);
    if (sec === 'jour' && t !== 'hub') out.push(Object.assign(document.createElement('div'), { innerHTML:`<button class="btn small" data-action="tab" data-tab="hub">🧰 Leçon ${curLesson()}</button>` }).firstChild); }
  bar.innerHTML = ''; [...btns, ...out].forEach(b => bar.appendChild(b));
  document.body.classList.toggle('has-navbl', !!bar.children.length);
}
{ const _st = setTop; setTop = function(a, b, c){ _st(a, b, c); navRefresh(); }; }   // chaque vue passe par setTop
{ const _r = render; render = function(){ autoTargets(); _r(); }; }

/* =====================================================================
   20. PDF pour Pronote (v1.13.0, générateur : sauvetage/pdf.js)
   Prof → élève : un PDF de résultats par élève (chronos pris en cours, meilleur passage,
   évolution du temps ramené à 175 m, manques) avec un lien qui ouvre l'appli en mode élève,
   ses données chargées. Le PDF s'importe aussi dans l'appli (📷 Recevoir la leçon → 📂).
   Élève → prof : « 📄 Mon PDF à rendre » (situation de travail + cadre de correction +
   données cachées). Le prof importe les PDF rendus (📥 / AFL2 → Situations reçues),
   apprécie, et peut produire un PDF corrigé à renvoyer.
   ===================================================================== */
const fullName = sid => { const s = student(sid) || {}; return [s.prenom, s.nom].filter(Boolean).join(' ') || (S.enm && S.ocid && ROOT.me && ROOT.me.sid === sid ? S.enm : '') || nameOf(sid); };
const dateFR = ts => ts ? new Date(ts).toLocaleDateString('fr-FR', { day:'numeric', month:'long', year:'numeric' }) : '';
const dateC = ts => ts ? new Date(ts).toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit' }) : '';
const lighten = (c, k) => { const h = c.replace('#', ''), v = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); return '#' + v.map(x => Math.round(x + (255 - x) * k).toString(16).padStart(2, '0')).join(''); };
const ML = 40, PW = NPDF.W - 80, BOT = 84;

/* ---------- chronos de l'élève (tablette enseignant) ---------- */
function chronoRows(sid){
  const F = fieldById('tps'), FV = fieldById('vit'), FR = fieldById('rat'), out = [];
  for (let n = 1; n <= S.settings.nbLessons; n++) { const r = res(n, sid); if (!r) continue;
    for (let k = 0; k < tries(n); k++) {
      const x = r.x && r.x[k], tps = rawVal(n, sid, F, k); if (tps == null && !x) continue;
      const I = passInfo(n, sid, k), test = isTest(n), B = I && I.B;
      out.push({ n, k, ts:r.ts || null, test, par:I ? `${I.p.name} · ${I.p.n * 25} m${B.niv ? ' · ' + CCF.NIV[B.niv].short : ''}` : test ? `Test S1 · ${LP(n).tdist} m` : (x && parOfPass(n, x) ? parOfPass(n, x).name : '—'),
        raw:B ? B.raw : tps, pen:B ? B.pen.n : 0, tR:B ? B.tR : tps, tEp:B ? B.tEp : null, nv:B ? B.nv : null, vit:rawVal(n, sid, FV, k), rat:rawVal(n, sid, FR, k) });
    } }
  return out;
}
const packRow = r => [r.n, r.k, r.par, r10(r.raw, 1), r.pen || 0, r10(r.tR, 1), r10(r.tEp, 1), r10(r.vit, 2), r.rat ?? null, r.test ? 1 : 0, r.ts || 0, r.nv || 0];
const unpackRow = a => ({ n:a[0], k:a[1], par:a[2], raw:a[3], pen:a[4], tR:a[5], tEp:a[6], vit:a[7], rat:a[8], test:!!a[9], ts:a[10] || null, nv:a[11] || null });

/* ---------- paquet « élève » : la leçon en cours réduite à un seul élève + ses chronos ---------- */
function elevePacket(sid){
  const p = buildSeance(curLesson()), one = o => o && o[sid] != null ? { [sid]:o[sid] } : {};
  Object.assign(p, { k:'eleve', sid, nm:fullName(sid), at:now(), rt:0, ro:null, pp:null, bc:null });
  delete p.pin;   // v1.14.1 : le code enseignant ne part jamais chez l'élève
  p.st = p.st.filter(a => a[0] === sid).map(a => [a[0], a[1], a[2], 0]);
  p.tg = one(p.tg); p.hist = one(p.hist); p.frs = p.frs ? one(p.frs) : null;
  const x = p.sx; if (x) { x.asg = one(x.asg); ['g', 'dep', 'dg', 'fb', 'ss'].forEach(k => { if (x[k]) x[k] = one(x[k]); }); x.plan = { t:[] }; }
  p.ch = chronoRows(sid).map(packRow);
  /* v1.14 : TOUTES les données de l'élève (chaque passage : longueurs, obstacles, pénalités, critères) + les parcours,
     pour que son appareil refasse la même analyse que la tablette (🔍) */
  p.rs = [];
  for (let n = 1; n <= S.settings.nbLessons; n++) { const r = res(n, sid); if (!r) continue; const L = LP(n), ids = new Set((r.x || []).filter(Boolean).map(x => x.p));
    p.rs.push({ n, r:JSON.parse(JSON.stringify(r)), k:L.kind, d:L.tdist, e:L.tent, t:tries(n), ti:L.title || '',
      par:[...ids].map(id => { const q = (x => parOfPass(n, x))({ p:id }); return q ? packP(q) : null; }).filter(Boolean) }); }
  p.nl = S.settings.nbLessons;
  return p;
}
const eleveLink = payload => { const u = appURL(); return u ? u.replace(/#.*$/, '') + '#eleve=' + payload : ''; };
function applyEleve(p){
  if (p.a && p.a !== CFG.id) throw new Error(`Ce fichier vient d'une autre appli (${p.an || p.a})`);
  if (isProf()) throw new Error('Ce PDF est celui d’un élève : à ouvrir sur son téléphone ou son ordinateur (pour essayer : fenêtre de navigation privée)');
  if (!ROOT.role) ROOT.role = 'eleve';
  applySeance(Object.assign({}, p, { k:'seance', cid:p.cid + '~' + p.sid, pin:null }));   // PDF d'avant la v1.14.1 : code ignoré
  S.ocid = p.cid; S.chr = p.ch || []; S.chrAt = p.at || now(); S.enm = p.nm || '';
  if (p.nl) S.settings.nbLessons = Math.max(S.settings.nbLessons, p.nl);
  (p.rs || []).forEach(o => { S.results[o.n] = S.results[o.n] || {}; S.results[o.n][p.sid] = o.r;
    const L = lesson(o.n); if (o.n !== p.cur || !L.kind) Object.assign(L, { kind:o.k, tdist:o.d, tent:o.e }); L.tries = o.t; if (o.ti && !L.title) L.title = o.ti;
    LP(o.n); const have = new Set(L.par.map(q => q.id)); o.par.map(unpackP).forEach(q => { if (!have.has(q.id)) L.par.push(q); }); });
  const sx = p.sx && p.sx.g && p.sx.g[p.sid];
  ROOT.me = { cid:S.id, sid:p.sid, sx:sx || (ROOT.me && ROOT.me.sid === p.sid ? ROOT.me.sx : undefined) };
  save(); go('train'); toast(`👋 ${p.nm || nameOf(p.sid)} : tes résultats sont chargés`, 4000);
  return 'done';
}
{ const _ap = applyPacket; applyPacket = async function(p){
    if (p && p.k === 'eleve') return applyEleve(p);
    if (p && p.k === 'sit' && p.cid && !ROOT.classes[p.cid] && String(p.cid).includes('~')) p = Object.assign({}, p, { cid:String(p.cid).split('~')[0] });
    return _ap(p); }; }
/* PDF reçu : l'élève importe ses résultats, l'enseignant une situation */
async function packetOfFile(f){
  if (await NPDF.isPDF(f)) { const d = await NPDF.extract(f); if (!d) throw new Error('Ce PDF ne vient pas de l’appli (pas de données)'); return NPDF.unpack(d); }
  return JSON.parse(await f.text());
}
{ const _isf = importSyncFile; importSyncFile = async function(file){
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return _isf(file);
    try { await applyPacket(await packetOfFile(file)); render(); } catch(e){ toast('⚠️ ' + e.message, 4500); } }; }
{ const _vr = viewReceive; viewReceive = function(){ return _vr().replace('accept=".json,application/json"', 'accept=".json,.pdf,application/json,application/pdf"').replace('📂 Importer un fichier (.json)', '📂 Importer un fichier (.json, ou le PDF de mes résultats)'); }; }
/* lien du PDF : …/#eleve=… */
window.addEventListener('DOMContentLoaded', () => { const m = location.hash.match(/^#eleve=(.+)$/); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch(e){}
  setTimeout(async () => { try { await applyPacket(await NPDF.unpack(decodeURIComponent(m[1]))); } catch(e){ toast('⚠️ ' + e.message, 6000); } }, 80); });

/* ---------- « Mon entraînement » : les chronos reçus avec le PDF ---------- */
function passagesCardHTML(sid){
  const ls = Array.from({ length:S.settings.nbLessons }, (_, i) => i + 1).filter(n => !isTest(n) && res(n, sid));
  const rows = ls.flatMap(n => Array.from({ length:tries(n) }, (_, k) => passInfo(n, sid, k)).filter(Boolean)); if (!rows.length) return '';
  return `<div class="card"><h3 style="margin-top:0">🔎 Le détail de mes passages</h3><p class="muted small">Touche un passage : temps de chaque longueur et de chaque obstacle, vitesses, où tu perds du temps, ateliers conseillés.</p>
    <div class="sv-pass-l">${rows.reverse().map(I => `<button class="btn sv-pass-b" data-action="svPassDet" data-n="${I.n}" data-k="${I.k}"><b>L${I.n} · passage ${I.k + 1}</b><small>${esc(I.p.name)} · ${I.p.n * 25} m</small><span>${CCF.fmtT(I.E.tR)}${I.E.tEp != null ? ` · 175 m : ${CCF.fmtT(I.E.tEp)}` : ''}</span></button>`).join('')}</div></div>`;
}
function chronosCardHTML(){
  const L = (S.chr || []).map(unpackRow); if (!L.length) return '';
  return `<div class="card"><h3 style="margin-top:0">⏱️ Mes chronos <small class="muted">· reçus le ${esc(fmtD(S.chrAt))}</small></h3><table class="tbl sv-chr"><thead><tr><th>Leçon · parcours</th><th>Temps retenu</th><th>Ramené à 175 m</th></tr></thead><tbody>
    ${L.map(r => `<tr><td><b>L${r.n} · ${r.k + 1}</b><br><small class="muted">${esc(r.par)}${r.vit != null ? ' · nage ' + fmtN(r.vit, 2) + ' m/s' : ''}</small></td><td><b>${CCF.fmtT(r.tR)}</b>${r.pen ? `<br><small>${CCF.fmtT(r.raw)} + ${r.pen} × 5 s</small>` : ''}${r.nv ? '<br><small class="sv-ko">NV</small>' : ''}</td><td>${r.tEp != null ? CCF.fmtT(r.tEp) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}
{ const _vt = VIEWS.train; VIEWS.train = function(){ _vt(); const me = meOk(), h = me ? chronosCardHTML() + passagesCardHTML(me.sid) : ''; if (!h) return;
    const ref = [...document.querySelectorAll('#main .card')].find(c => c.textContent.includes('Où j’en suis')); if (ref) ref.insertAdjacentHTML('beforebegin', h); }; }
{ const _vs = VIEWS.sit; VIEWS.sit = function(){ _vs(); const b = document.querySelector('#main [data-action="svSitFile"]'); if (!b) return;
    b.insertAdjacentHTML('beforebegin', '<button class="btn green" data-action="svSitPdf">📄 Mon PDF à rendre (Pronote)</button>');
    b.textContent = '📤 Fichier .json'; b.classList.remove('primary');
    const p = b.closest('.card').querySelector('p.muted'); if (p) p.innerHTML = 'Pour <b>Pronote</b> : touche <b>📄 Mon PDF à rendre</b>, enregistre le PDF, puis dépose-le dans le travail à rendre. En classe : montre le QR, ton enseignant le scanne. Tu peux renvoyer ta situation après de nouveaux essais.'; }; }

/* ---------- mise en page commune ---------- */
function Flow(doc, head){ this.doc = doc; this.head = head; this.page(); }
Flow.prototype.page = function(){ this.pg = this.doc.page(); this.y = this.head(this.pg, this.doc.pages.length); return this.pg; };
Flow.prototype.need = function(h){ if (this.y + h > NPDF.H - BOT) this.page(); return this.pg; };
function pdfBand(pg, title, sub, right){
  pg.rect(0, 0, NPDF.W, 66, { fill:CFG.color, lw:0 });
  pg.rect(0, 66, NPDF.W, 4, { fill:CFG.accent, lw:0 });
  pg.text(ML, 31, title, { size:19, bold:true, color:'#ffffff' });
  pg.text(ML, 51, sub, { size:10, color:'#dbe8fb' });
  if (right) pg.text(NPDF.W - ML, 31, right, { size:10, color:'#ffffff', align:'right' });
  return 90;
}
function pdfSmallHead(pg, txt){ pg.rect(0, 0, NPDF.W, 28, { fill:CFG.color, lw:0 }); pg.text(ML, 18, txt, { size:9.5, bold:true, color:'#ffffff' }); return 46; }
function pdfFoot(doc, lines){
  const N = doc.pages.length, L = lines.flatMap(l => NPDF.lines(l, 7.2, false, PW));
  doc.pages.forEach((pg, i) => { let y = NPDF.H - 30 - (L.length - 1) * 9;
    pg.line(ML, y - 11, NPDF.W - ML, y - 11, { color:'#c9d3e0', lw:0.5 });
    L.forEach(l => { pg.text(ML, y, l, { size:7.2, color:'#5b6478' }); y += 9; });
    pg.text(NPDF.W - ML, NPDF.H - 16, `${CFG.author ? CFG.author + " · N'EPS · " : ''}${CFG.name} v${APP_VERSION} · page ${i + 1}/${N}`, { size:7.2, color:'#5b6478', align:'right' }); });
}
function secTitle(f, t, h){
  const pg = f.need(h || 60); pg.text(ML, f.y + 13, t, { size:13, bold:true, color:CFG.color });
  pg.line(ML, f.y + 19, NPDF.W - ML, f.y + 19, { color:lighten(CFG.color, 0.6), lw:0.8 }); f.y += 30; return pg;
}
const fit = (s, w, size, bold) => { s = String(s ?? ''); if (NPDF.width(s, size, bold) <= w) return s; while (s.length > 1 && NPDF.width(s + '…', size, bold) > w) s = s.slice(0, -1); return s + '…'; };
function table(f, cols, rows, o = {}){
  const size = o.size || 8.6, rh = o.rh || 17, hh = 20;
  const head = pg => { let x = ML; pg.rect(ML, f.y, PW, hh, { fill:lighten(CFG.color, 0.86), lw:0 });
    cols.forEach(c => { pg.text(c.al === 'r' ? x + c.w - 5 : x + 5, f.y + 13, fit(c.t, c.w - 8, size, true), { size, bold:true, color:'#1d2430', align:c.al === 'r' ? 'right' : 'left' }); x += c.w; }); f.y += hh; };
  let pg = f.need(hh + rh); head(pg);
  rows.forEach((r, i) => {
    if (f.y + rh > NPDF.H - BOT) { pg = f.page(); head(pg); }
    if (i % 2) pg.rect(ML, f.y, PW, rh, { fill:'#f5f7fb', lw:0 });
    let x = ML; cols.forEach((c, j) => { const v = r[j], st = typeof v === 'object' && v ? v : { t:v };
      pg.text(c.al === 'r' ? x + c.w - 5 : x + 5, f.y + rh - 5.5, fit(st.t ?? '—', c.w - 8, size, st.b), { size, bold:st.b, color:st.c || '#1d2430', align:c.al === 'r' ? 'right' : 'left' }); x += c.w; });
    f.y += rh; });
  pg.line(ML, f.y, NPDF.W - ML, f.y, { color:'#c9d3e0', lw:0.5 }); f.y += 10;
}
function box(f, h, o = {}){ const pg = f.need(h + 6); pg.rect(ML, f.y, PW, h, { fill:o.fill || '#f3f7fd', stroke:o.stroke || lighten(CFG.color, 0.6), lw:0.8, r:6 }); return pg; }
const afl = k => `AFL${k} · « ${CCF.AFL[k]} »`;

/* ---------- PDF de résultats d'un élève ---------- */
function chartTimes(f, rows, sx){
  const P = rows.filter(r => !r.test && r.tEp != null); if (!P.length) return;
  secTitle(f, 'Mon temps ramené à 175 m, leçon après leçon', 230);
  const pg = f.pg, x0 = ML + 44, x1 = NPDF.W - ML - 58, y0 = f.y + 6, y1 = f.y + 170, thr = CCF.T_THR[sx];
  const ns = [...new Set(P.map(r => r.n))].sort((a, b) => a - b), nMin = Math.min(...ns), nMax = Math.max(...ns);
  let lo = Math.min(...P.map(r => r.tEp)), hi = Math.max(...P.map(r => r.tEp));
  if (thr) { lo = Math.min(lo, thr[2] - 12); hi = Math.max(hi, thr[0] + 12); }
  lo = Math.floor((lo - 8) / 10) * 10; hi = Math.ceil((hi + 8) / 10) * 10;
  const X = n => nMax === nMin ? (x0 + x1) / 2 : x0 + (n - nMin) / (nMax - nMin) * (x1 - x0), Y = t => y0 + (t - lo) / (hi - lo) * (y1 - y0);   // plus rapide en haut
  if (thr) { const cut = [lo, thr[2], thr[1], thr[0], hi], deg = [4, 3, 2, 1];
    deg.forEach((d, i) => { const a = Math.max(lo, cut[i]), b = Math.min(hi, cut[i + 1]); if (b <= a) return;
      pg.rect(x0, Y(a), x1 - x0, Y(b) - Y(a), { fill:lighten(DCOL[d - 1], 0.86), lw:0 });
      pg.text(x1 + 6, (Y(a) + Y(b)) / 2 + 3, 'Degré ' + d, { size:8, bold:true, color:DCOL[d - 1] }); }); }
  const step = (hi - lo) > 180 ? 60 : (hi - lo) > 90 ? 30 : 15;
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) { pg.line(x0, Y(t), x1, Y(t), { color:'#d5dbe5', lw:0.4 }); pg.text(x0 - 6, Y(t) + 3, CCF.fmtT(t), { size:7.5, color:'#5b6478', align:'right' }); }
  pg.rect(x0, y0, x1 - x0, y1 - y0, { stroke:'#9aa6b8', lw:0.6 });
  for (let n = nMin; n <= nMax; n++) pg.text(X(n), y1 + 12, 'L' + n, { size:8, color:'#5b6478', align:'center' });
  const best = ns.map(n => [X(n), Y(Math.min(...P.filter(r => r.n === n).map(r => r.tEp)))]);
  pg.poly(best, { color:CFG.color, lw:1.6 });
  P.forEach(r => pg.circle(X(r.n), Y(r.tEp), 3.2, { fill:r.tEp === Math.min(...P.filter(q => q.n === r.n).map(q => q.tEp)) ? CFG.color : '#ffffff', stroke:CFG.color, lw:1 }));
  const lg = (`Plus haut = plus rapide. Un point par passage, la ligne relie ton meilleur passage de chaque leçon.${thr ? ` Bandes : degrés du temps (${sx === 'F' ? 'filles' : 'garçons'}).` : ''} Parcours plus courts : temps estimé à 175 m.`);
  f.y = pg.para(ML, y1 + 18, PW, lg, { size:7.6, color:'#5b6478' }) + 8;
}
function passDetailPDF(f, I){
  const D = splitData(I.p, I.x), Lo = lossList(I.p, I.x, I.issues), FL = CCF.flat(I.p), x = I.x;
  sec_(f, `Leçon ${I.n} · passage ${I.k + 1} : ${I.p.name} (${I.p.n * 25} m)`, 120);
  const pg0 = f.pg; pg0.text(ML, f.y + 2, `Temps retenu ${CCF.fmtT(I.E.tR)}${I.E.pen.n ? ` (chrono ${CCF.fmtT(I.E.raw)} + ${I.E.pen.n} × 5 s)` : ''}${I.E.tEp != null ? ` · ramené à 175 m : ${CCF.fmtT(I.E.tEp)}` : ''}${I.E.tDeg ? ` · degré du temps ${I.E.tDeg}` : ''}`, { size:9.6, bold:true }); f.y += 12;
  const rows = [];
  D.rows.forEach(r => { rows.push([{ t:Store.lenLabel(r.li), b:true }, { t:r.t != null ? fmtS(r.t) : '—', b:true }, r.v ? fmtN(r.v, 2) + ' m/s' : '—', r.sw ? fmtN(r.sw, 2) + ' m/s' : '—', '']);
    FL.forEach((q, i) => { if (q.li !== r.li) return; const pe = x.pe && x.pe[i], pn = pe ? PEN_K.map((t, j) => pe[j] ? (pe[j] > 1 ? pe[j] + ' × ' : '') + t[1].toLowerCase() : '').filter(Boolean).join(', ') : '', pl = CCF.plannedOf(q.o);
      rows.push(['   ' + Store.TYPES[q.o.type].short + ' à ' + q.o.dist + ' m', x.o && x.o[i] != null ? fmtS(x.o[i] / 10) : '—', '', '', { t:[pn, x.dd && x.dd[i] != null && x.dd[i] < pl ? `${x.dd[i]} / ${pl} m` : ''].filter(Boolean).join(' · '), c:'#b3261e' }]); }); });
  table(f, [{ t:'Partie', w:150 }, { t:'Temps', w:60, al:'r' }, { t:'Vitesse de sauveteur', w:100, al:'r' }, { t:'Vitesse de nage', w:90, al:'r' }, { t:'Remarque', w:115 }], rows);
  if (Lo.length) { const pg = f.need(30); pg.text(ML, f.y + 6, 'Où je perds du temps', { size:10.5, bold:true, color:CFG.color }); f.y += 14;
    Lo.slice(0, 6).forEach(l => { const pg = f.need(26); pg.circle(ML + 5, f.y + 6, 2.4, { fill:CFG.accent });
      f.y = pg.para(ML + 14, f.y - 1, PW - 80, `${l.where} : ${l.what}`, { size:9 }) ; pg.text(NPDF.W - ML, f.y - 3, `≈ ${fmtN(l.s, 1)} s`, { size:9, bold:true, color:'#b3261e', align:'right' }); f.y += 4; }); }
  f.y += 6;
}
const sec_ = (f, t, h) => secTitle(f, t, h);
async function resultsPDF(sid){
  const pk = elevePacket(sid), payload = await NPDF.pack(pk), url = eleveLink(payload), nm = fullName(sid), sx = sexOf(sid);
  const doc = NPDF.doc({ title:`${CFG.name} - Mes résultats - ${nm}`, author:CFG.author || '', creator:`${CFG.name} v${APP_VERSION} (N'EPS)` });
  doc.data(payload);
  const f = new Flow(doc, (pg, i) => i === 1 ? pdfBand(pg, 'Mes résultats en sauvetage', `${CFG.name} · ${className()} · ${nm}`, dateFR(now())) : pdfSmallHead(pg, `Mes résultats · ${nm} · ${className()}`));
  const rows = chronoRows(sid), B = bestPass(sid), E = B ? CCF.score(B.B, { sx, dep:depOf(sid) }) : null;
  /* meilleur passage */
  let pg = secTitle(f, 'Mon meilleur passage', 120);
  if (E) {
    const L = [[`Leçon ${B.n} · passage ${B.k + 1} · ${B.p.name} (${B.p.n * 25} m${E.niv ? ' · ' + CCF.NIV[E.niv].short : ''})`, true],
      [`Temps retenu : ${CCF.fmtT(E.tR)}${E.pen.n ? ` (chrono ${CCF.fmtT(E.raw)} + ${E.pen.n} pénalité${E.pen.n > 1 ? 's' : ''} de 5 s)` : ' (sans pénalité)'}${E.nv ? ' · non validé : ' + CCF.NV[E.nv] : ''}`],
      [E.tEp != null ? `Temps ramené à 175 m (épreuve) : ${CCF.fmtT(E.tEp)}${E.est ? ' (estimé)' : ''}${E.tDeg ? ` · degré du temps : ${E.tDeg}` : sx ? '' : ' · degré : indique F ou G à ton enseignant'}` : 'Parcours trop court pour estimer le temps sur 175 m.'],
      [E.gap != null ? `Pour passer au degré ${E.tDeg + 1} : gagner environ ${fmtN(E.gap, 0)} s sur ce parcours.` : E.tDeg === 4 ? 'Degré 4 du temps : garde ce niveau !' : ''],
      [E.sub8 != null ? `Barème estimé : ${CCF.fmtP(E.sub8)} / 8 (temps + choix et conduite de l’itinéraire)${E.note != null ? ` · avec le déplacement : ${CCF.fmtP(E.note)} / 12` : ' · le déplacement (0 à 4) est noté par ton enseignant'}` : '']].filter(l => l[0]);
    const W = L.flatMap(l => NPDF.lines(l[0], l[1] ? 10.5 : 9.6, l[1], PW - 24).map(t => [t, l[1]]));
    pg = box(f, 12 + W.length * 14.5);
    W.forEach((l, i) => pg.text(ML + 12, f.y + 20 + i * 14.5, l[0], { size:l[1] ? 10.5 : 9.6, bold:l[1] }));
    f.y += 22 + W.length * 14.5;
  } else { pg.text(ML, f.y + 10, 'Pas encore de passage chronométré sur un parcours : ton barème apparaîtra ensuite.', { size:9.6, color:'#5b6478' }); f.y += 24; }
  /* et maintenant */
  secTitle(f, 'Et maintenant : ma situation de travail', 210);
  const steps = ['Ouvre l’appli avec le lien ci-dessous (ou le QR code) : tes résultats se chargent tout seuls.',
    `Si le lien ne s’ouvre pas : dans l’appli ${CFG.name}, « Recevoir la leçon » puis « Importer un fichier », et choisis ce PDF.`,
    '« Mon entraînement » : identifie ton besoin, choisis un atelier, ton matériel, ton parcours et ton objectif.',
    'Fais tes essais chronométrés, écris ton analyse, puis « Mon PDF à rendre » : dépose ce PDF sur Pronote.'];
  const qrS = 104, hasQR = url && url.length <= 1600, tw = PW - 24 - (hasQR ? qrS + 14 : 0);
  const SL = steps.map(t => NPDF.lines(t, 9.5, false, tw - 26)), bh = Math.max(SL.reduce((h, l) => h + l.length * 12.5 + 9, 0) + 34, hasQR ? qrS + 22 : 0);
  pg = box(f, bh, { fill:'#fff8ec', stroke:lighten(CFG.accent, 0.4) }); let yy = f.y + 8;
  SL.forEach((L, i) => { pg.circle(ML + 21, yy + 8, 8, { fill:CFG.accent }); pg.text(ML + 21, yy + 11.5, String(i + 1), { size:9.5, bold:true, color:'#ffffff', align:'center' });
    L.forEach((t, j) => pg.text(ML + 36, yy + 11 + j * 12.5, t, { size:9.5 })); yy += L.length * 12.5 + 9; });
  const LT = '> Ouvrir mon appli avec mes résultats', lw = NPDF.width(LT, 10.5, true);
  if (url) { pg.text(ML + 14, yy + 12, LT, { size:10.5, bold:true, color:'#0b57d0' }); pg.line(ML + 14, yy + 14, ML + 14 + lw, yy + 14, { color:'#0b57d0', lw:0.7 }); pg.link(ML + 8, yy, lw + 14, 20, url); }
  else pg.text(ML + 14, yy + 12, 'Lien indisponible : l’adresse de l’appli n’est pas réglée. Utilise l’étape 2.', { size:9, color:'#b3261e' });
  if (hasQR) pg.qr(NPDF.W - ML - qrS - 10, f.y + 10, qrS, url, 'L');
  f.y += bh + 12;
  /* chronos */
  secTitle(f, 'Mes chronos pris en cours', 90);
  if (rows.length) table(f, [{ t:'Leçon', w:44 }, { t:'Date', w:38 }, { t:'Pass.', w:32, al:'r' }, { t:'Parcours', w:137 }, { t:'Chrono', w:44, al:'r' }, { t:'Pén.', w:30, al:'r' }, { t:'Retenu', w:48, al:'r' }, { t:'Ramené 175 m', w:76, al:'r' }, { t:'Nage seule', w:66, al:'r' }],
    rows.map(r => ['L' + r.n, dateC(r.ts), r.k + 1, r.par, CCF.fmtT(r.raw), r.pen ? r.pen + ' × 5 s' : '—', { t:CCF.fmtT(r.tR) + (r.nv ? ' NV' : ''), b:true }, r.tEp != null ? CCF.fmtT(r.tEp) : '—', r.vit != null ? fmtN(r.vit, 2) + ' m/s' : '—']));
  else { f.pg.text(ML, f.y + 10, 'Aucun chrono enregistré pour l’instant.', { size:9.6, color:'#5b6478' }); f.y += 24; }
  chartTimes(f, rows, sx);
  /* détail des passages de la dernière leçon : longueurs, obstacles, où le temps se perd */
  const lastN = [...nonTest()].reverse().find(n => Array.from({ length:tries(n) }, (_, k) => passInfo(n, sid, k)).some(Boolean));
  if (lastN) Array.from({ length:tries(lastN) }, (_, k) => passInfo(lastN, sid, k)).filter(Boolean).forEach(I => passDetailPDF(f, I));
  /* manques */
  const LI = latestIssues(sid);
  if (LI && LI.list.length) {
    secTitle(f, `Où je perds du temps (leçon ${LI.n})`, 110);
    LI.list.slice(0, 4).forEach(i => { const t = issueTxt(i, null), at = pbAteliers(pbCode(i)).map(id => atelier(id)?.n).filter(Boolean);
      const pg = f.need(30); pg.circle(ML + 5, f.y + 6, 2.6, { fill:CFG.accent });
      pg.text(ML + 14, f.y + 9.5, fit(t.t + (t.where ? ' · ' + t.where : '') + (i.s >= 1 ? ` (≈ ${fmtN(i.s, 0)} s)` : '') + (i.nb > 1 ? ` · ${i.nb} passages` : ''), PW - 14, 9.6, true), { size:9.6, bold:true });
      f.y += 13; if (at.length) { pg.text(ML + 14, f.y + 8, fit('Atelier conseillé : ' + at.join(', '), PW - 14, 8.8), { size:8.8, color:'#5b6478' }); f.y += 12; } f.y += 4; });
  }
  pdfFoot(doc, [afl(1), afl(2)]);
  return { blob:doc.blob(), name:NPDF.fileName(`${CFG.short} - Mes résultats - ${nm}.pdf`) };
}

/* ---------- PDF de la situation de travail (élève, ou corrigé par l'enseignant) ---------- */
function parcoursJPEG(p){
  try { const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 430; const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); Schema.draw(ctx, p, cv.width, cv.height, {}); return NPDF.canvasJPEG(cv, 0.9); }
  catch(e){ return null; }
}
function sitPDF(s, ev){
  const sid = s.sid, nm = fullName(sid), a = sitAt(s), cid = S.ocid || s.cid;
  const doc = NPDF.doc({ title:`${CFG.name} - Situation de travail - ${nm}`, author:nm, creator:`${CFG.name} v${APP_VERSION} (N'EPS)` });
  const pkt = { k:'sit', a:CFG.id, an:CFG.name, cid, sid, nm:nameOf(sid), at:now(), s:packSit(s) };
  const f = new Flow(doc, (pg, i) => i === 1 ? pdfBand(pg, ev ? 'Ma situation de travail · corrigé' : 'Ma situation de travail', `${CFG.name} · ${className()} · ${nm}`, dateFR(s.v || s.ts)) : pdfSmallHead(pg, `Situation de travail · ${nm}`));
  const block = (t, txt, h) => { secTitle(f, t, h || 50); f.y = f.pg.para(ML, f.y - 4, PW, txt || '—', { size:10, color:txt ? '#1d2430' : '#8a93a3' }) + 8; };
  /* rappel du barème */
  const E = myAfl1Any(sid);
  if (E) { const pg = box(f, 30); pg.text(ML + 12, f.y + 19, fit(`Où j’en suis : temps retenu ${CCF.fmtT(E.tR)}${E.tEp != null ? ` · ramené à 175 m ${CCF.fmtT(E.tEp)}` : ''}${E.tDeg ? ` · degré du temps ${E.tDeg}` : ''}${E.sub8 != null ? ` · barème estimé ${CCF.fmtP(E.sub8)} / 8` : ''}`, PW - 24, 9.6), { size:9.6 }); f.y += 40; }
  block('1. Mon besoin (le problème que j’ai identifié)', [s.pb.map(pbLabel).join(' ; '), s.pbt ? `Avec mes mots : « ${s.pbt} »` : ''].filter(Boolean).join('\n'));
  block('2. L’atelier que je choisis', a ? `${a.n} : ${a.but}` : '');
  block('3. Mon matériel', s.mat.join(', '));
  if (s.tk) block('4. Ma série (atelier technique)', s.tk.blocs.map(b => TECH.serieTxt(b) + (TECH.varsTxt(b).length ? ' · ' + TECH.varsTxt(b).join(', ') : '')).join('\n'), 70);
  else if (s.par) { secTitle(f, `4. Mon parcours : ${s.par.name} · ${s.par.n * 25} m`, 230);
    const img = parcoursJPEG(s.par); if (img) { const w = PW, h = w * img.h / img.w; f.need(h + 10).image(img, ML, f.y, w, h); f.pg.rect(ML, f.y, w, h, { stroke:'#c9d3e0', lw:0.6 }); f.y += h + 6; }
    f.y = f.pg.para(ML, f.y, PW, Store.summary(s.par), { size:9, color:'#5b6478' }) + 6; }
  if (a && a.cons) block('Consignes de l’atelier', a.cons, 60);
  block('Mon objectif (avec un chiffre)', s.obj ? `${s.obj}   ·   ${s.ne || 4} essais prévus` : '');
  const es = (s.es || []).filter(Boolean);
  secTitle(f, '5. Mes essais chronométrés', 70);
  if (es.length) table(f, [{ t:'Essai', w:46 }, { t:'Date', w:70 }, { t:'Temps', w:70, al:'r' }, { t:'Pénalités', w:70, al:'r' }, { t:'Détail', w:259 }],
    es.map((e, i) => [i + 1, dateC(e.ts), { t:CCF.fmtT(e.t / 10 + 5 * (e.pn || 0)), b:true }, e.pn ? e.pn + ' × 5 s' : 'aucune',
      [e.reps ? e.reps.map((q, j) => `${j + 1}. ${q[1] != null ? fmtS(q[1] / 10) : '—'}${q[2] != null ? ' (' + q[2] + ' c.)' : ''}`).join('  ') : '', e.nv ? CCF.NV[e.nv] : '', e.oi && student(e.oi) ? 'observé par ' + nameOf(e.oi) : ''].filter(Boolean).join(' · ')]));
  else { f.pg.text(ML, f.y + 6, 'Pas encore d’essai.', { size:10, color:'#8a93a3' }); f.y += 20; }
  if (es.length > 1) { const T = es.map(e => e.t / 10 + 5 * (e.pn || 0)), d = T[T.length - 1] - T[0]; f.pg.text(ML, f.y + 4, `Du premier au dernier essai : ${d <= 0 ? '−' : '+'}${fmtN(Math.abs(d), 1)} s`, { size:9.6, bold:true, color:d <= 0 ? '#1E8E3E' : '#b3261e' }); f.y += 16; }
  block('6. Mon analyse : ce que j’ai réussi, ce que je change', s.an, 60);
  /* cadre de correction */
  const hC = ev && ev.c ? 66 + NPDF.lines(ev.c, 10, false, PW - 24).length * 13 : 120;
  secTitle(f, 'Appréciation de l’enseignant (AFL2)', hC + 40);
  const pg = box(f, hC, { fill:'#ffffff', stroke:'#9aa6b8' }), bw = (PW - 24 - 18) / 4;
  CCF.AFL2_DEG.forEach((d, i) => { const x = ML + 12 + i * (bw + 6), on = ev && ev.lv === i + 1;
    pg.rect(x, f.y + 10, bw, 30, { fill:on ? lighten(DCOL[i], 0.75) : '#ffffff', stroke:DCOL[i], lw:on ? 1.6 : 0.8, r:4 });
    pg.rect(x + 6, f.y + 19, 10, 10, { stroke:'#1d2430', lw:0.8, fill:on ? DCOL[i] : '#ffffff' });
    pg.text(x + 20, f.y + 22, 'Degré ' + (i + 1), { size:8.4, bold:true, color:DCOL[i] });
    pg.text(x + 20, f.y + 33, fit(d.replace('Entraînement ', ''), bw - 24, 7.6), { size:7.6 }); });
  if (ev && ev.c) pg.para(ML + 12, f.y + 48, PW - 24, ev.c, { size:10 });
  else for (let k = 0; k < 4; k++) pg.line(ML + 12, f.y + 64 + k * 15, NPDF.W - ML - 12, f.y + 64 + k * 15, { color:'#d5dbe5', lw:0.5 });
  f.y += hC + 8;
  pdfFoot(doc, [afl(2), 'Données de la situation incluses dans ce PDF : l’enseignant l’importe dans l’appli (📥 Récupérer les saisies ou AFL2 → Situations reçues).'.replace('📥 ', '')]);
  return NPDF.pack(pkt).then(pl => { doc.data(pl); return { blob:doc.blob(), name:NPDF.fileName(`${CFG.short} - Situation - ${nm} - ${new Date(s.v || s.ts || now()).toISOString().slice(0, 10)}${ev ? ' - corrigé' : ''}.pdf`) }; });
}
function myAfl1Any(sid){ try { const b = bestPass(sid); if (b) return b.E; } catch(e){} const d = dgOf(sid); return d ? d.E : null; }

/* ---------- espace enseignant : Suivi et bilans → 📄 PDF élèves (Pronote) ---------- */
PTABS.pdfe = { n:'PDF élèves (Pronote)', ico:'📄' };
{ const t = PSECT.bilans.tabs, i = t.indexOf('afl2'); t.splice(i >= 0 ? i + 1 : t.length, 0, 'pdfe'); }
function profPdfe(){
  const st = sortedStudents(), data = st.map(s => ({ s, rows:chronoRows(s.id), b:bestPass(s.id) })), nSit = st.reduce((k, s) => k + Object.keys(S.sits?.[s.id] || {}).length, 0);
  return `<div class="card"><h3 style="margin-top:0">📄 Résultats et situations de travail par Pronote</h3>
      <ol class="sv-pdfe-steps"><li><b>Vous</b> : un PDF par élève avec ses chronos pris en cours, son meilleur passage, l’évolution de son temps ramené à 175 m et ses manques. À déposer à chaque élève sur Pronote.</li>
      <li><b>L’élève</b> ouvre le lien du PDF (ou importe le PDF dans l’appli) : « 🎯 Mon entraînement » s’ouvre avec ses résultats. Il identifie son besoin, construit sa situation, fait ses essais puis « 📄 Mon PDF à rendre » et vous le renvoie sur Pronote.</li>
      <li><b>Vous</b> importez les PDF rendus (ci-dessous) : appréciation AFL2 dans « 🎯 Entraînement AFL2 → Situations reçues », puis « 📄 PDF corrigé » à renvoyer si vous le souhaitez. Vous pouvez aussi annoter le PDF directement dans Pronote.</li></ol>
      ${appURL() ? `<p class="muted small">Lien des PDF : ${esc(appURL())}</p>` : `<p class="sv-ko"><b>⚠️ Adresse en ligne de l’appli non réglée</b> : sans elle, le PDF n’a pas de lien et l’élève devra importer le PDF dans l’appli. À régler dans <button class="btn small" data-action="tab" data-tab="export">💾 Export & sauvegarde → Réglages</button></p>`}
      <div class="btn-row"><button class="btn primary sv-big" data-action="pdfeZip">📦 Tous les PDF (un fichier par élève, en ZIP)</button></div></div>
    <div class="card"><div class="btn-row spread"><div><b>📨 PDF rendus par les élèves</b><div class="muted small">Enregistrez les PDF (ou fichiers .json) rendus sur Pronote, puis importez-les ici, même tous d’un coup. ${nSit} situation(s) reçue(s) pour l’instant.</div></div>
      <span class="btn-row"><label class="btn primary">📂 Importer les PDF rendus<input type="file" class="sit-imp2" accept=".pdf,.json,application/pdf,application/json" multiple hidden></label><button class="btn" data-action="tab" data-tab="afl2">🎯 Les apprécier</button></span></div></div>
    <div class="card scroll-x"><table class="tbl"><thead><tr><th>Élève</th><th>Chronos</th><th>Meilleur passage (175 m)</th><th>Situations</th><th></th></tr></thead><tbody>
    ${data.map(({ s, rows, b }) => `<tr><td class="nm">${band(s.id)}${esc(nameOf(s.id))}</td><td>${rows.length || '—'}</td><td>${b && b.E.tEp != null ? `<b>${CCF.fmtT(b.E.tEp)}</b> <small>L${b.n}</small>` : '—'}</td><td>${Object.keys(S.sits?.[s.id] || {}).length || '—'}</td>
      <td><button class="btn small" data-action="pdfeOne" data-sid="${s.id}">📄 PDF</button></td></tr>`).join('')}</tbody></table></div>`;
}
{ const _vp = viewProf; viewProf = function(){ if (UI.profTab === 'pdfe') return sectHeader('bilans') + profPdfe(); return _vp(); }; }
/* AFL2 → Situations reçues : import des PDF et PDF corrigé */
{ const _a2 = profAfl2; profAfl2 = function(){
    return _a2().replace('class="sit-imp" accept=".json,application/json"', 'class="sit-imp2" accept=".pdf,.json,application/pdf,application/json"')
      .replace('📨 Situations envoyées par fichier', '📨 Situations rendues (PDF Pronote ou fichier)').replace('leur fichier « …situation….json »', 'leur PDF (📄 Mon PDF à rendre) ou leur fichier .json')
      .replace(/(<button class="btn small[^"]*" data-action="svSitEvC" data-id="([^"]+)">)/g, '<button class="btn small ghost" data-action="svSitPdfP" data-id="$2">📄 PDF corrigé</button>$1'); }; }
document.addEventListener('change', async e => { if (!e.target.classList || !e.target.classList.contains('sit-imp2')) return;
  const files = [...e.target.files]; e.target.value = ''; let ok = 0; const ko = [];
  for (const f of files) { try { const o = await packetOfFile(f); if (!o || o.k !== 'sit') throw new Error('pas une situation'); await applyPacket(o); ok++; } catch(err){ ko.push(f.name); } }
  toast(`✓ ${ok} situation(s) importée(s)${ko.length ? ` · ⚠️ non reconnu(s) : ${ko.slice(0, 3).join(', ')}${ko.length > 3 ? '…' : ''}` : ''}`, 5000); rerender(); });
const findSit = id => { for (const [sid, m] of Object.entries(S.sits || {})) if (m && m[id]) return Object.assign({}, m[id], { sid, cid:S.id }); return null; };
async function busy(txt, fn){ toast('⏳ ' + txt, 20000); try { await fn(); } catch(e){ console.error(e); toast('⚠️ ' + (e.message || 'Erreur'), 5000); return; } }
Object.assign(ACT, {
  pdfeOne: d => busy('Préparation du PDF…', async () => { const r = await resultsPDF(d.sid); toast('✓ PDF prêt'); await NPDF.saveFile(r.blob, r.name); }),
  pdfeZip: () => busy('Préparation des PDF…', async () => {
    const st = sortedStudents().filter(s => chronoRows(s.id).length), files = [];
    if (!st.length) throw new Error('Aucun élève n’a encore de chrono');
    for (const s of st) { const r = await resultsPDF(s.id); files.push({ name:r.name, bytes:new Uint8Array(await r.blob.arrayBuffer()) }); }
    toast(`✓ ${files.length} PDF prêts`); await NPDF.saveFile(NPDF.zip(files), NPDF.fileName(`${CFG.short} - PDF élèves - ${className()} - ${new Date().toISOString().slice(0, 10)}.zip`)); }),
  svPassDet: d => { const me = meOk(), sid = me ? me.sid : UI.sid, I = sid && passInfo(+d.n, sid, +d.k); if (I) showAnalysis(I, sid); },
  svSitPdf: () => { const s = sitById(UI.sitId); if (!s) return;
    busy('Préparation de ton PDF…', async () => { const r = await sitPDF(s, null); s.sent = now(); save(); toast('✓ PDF prêt : dépose-le sur Pronote', 4000); await NPDF.saveFile(r.blob, r.name); rerender(); }); },
  svSitPdfP: d => { const s = findSit(d.id); if (!s) return; const ev = afl2().ev[d.id] || null;
    busy('Préparation du PDF corrigé…', async () => { const r = await sitPDF(s, ev || { lv:null, c:'' }); toast('✓ PDF corrigé prêt'); await NPDF.saveFile(r.blob, r.name); }); },
});

/* =====================================================================
   14. Démarrage (après celui du socle)
   ===================================================================== */
window.addEventListener('DOMContentLoaded', () => { applyPiliers(); rerender(); });

})();
