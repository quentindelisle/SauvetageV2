/* =====================================================================
   SAUVEGARDE AUTOMATIQUE — appli N'EPS (chargé après socle.js, avant specifique.js)
   Écrit pour pouvoir entrer tel quel dans le socle (aucune dépendance à l'activité).
   1. Copies de sécurité sur l'appareil (IndexedDB, à côté du localStorage) :
      une copie quelques secondes après chaque modification ; on garde les 20 dernières
      et la dernière de chaque jour (30 jours). Restauration en un geste.
   2. Fichier dans un dossier choisi une fois (Chrome / Edge sur ordinateur) :
      <appli>-sauvegarde-auto.neps réécrit à chaque modification + une copie par jour.
   3. Demande au navigateur de ne pas effacer les données de l'appli (stockage persistant).
   Une appli peut ajouter ses propres données : window.NEPS_AUTOSAVE_EXTRA = { get(){…}, set(obj){…} }.
   ===================================================================== */
'use strict';
const AUTOSAVE = (function(){
  const DB = 'neps-autosave', ST = 'copies', KV = 'kv', APP = CFG.id, KEEP = 20, DAYS = 30;
  const S8 = { last:null, lastAt:0, timer:null, ftimer:null, dir:null, perm:null, dirAt:0, dirErr:'', persisted:null, ok:!!window.indexedDB };
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains(ST)) d.createObjectStore(ST, { keyPath:'id' }); if (!d.objectStoreNames.contains(KV)) d.createObjectStore(KV); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode), o = fn(t.objectStore(store)); t.oncomplete = () => res(o && o.result); t.onerror = () => rej(t.error); }); };
  const kvGet = k => tx(KV, 'readonly', s => s.get(APP + ':' + k));
  const kvSet = (k, v) => tx(KV, 'readwrite', s => s.put(v, APP + ':' + k));
  const day = t => new Date(t).toISOString().slice(0, 10);
  function snapshot(){ const o = { ...ROOT, app:APP }; try { const x = window.NEPS_AUTOSAVE_EXTRA; if (x && x.get) o.extra = x.get(); } catch(e){} return o; }
  function stats(o){ const cl = Object.values(o.classes || {}); return { cl:cl.length, el:cl.reduce((k, c) => k + (c.students || []).length, 0),
    fi:cl.reduce((k, c) => k + Object.values(c.results || {}).reduce((j, L) => j + Object.keys(L || {}).length, 0), 0), noms:cl.map(c => (c.settings || {}).className || 'Classe').slice(0, 4).join(', ') }; }

  /* ---------- 1. copies sur l'appareil ---------- */
  async function copyNow(why){
    if (!S8.ok || !ROOT) return;
    const o = snapshot(), data = JSON.stringify(o); if (data === S8.last) return;
    const t = Date.now();
    try {
      await tx(ST, 'readwrite', s => s.put({ id:APP + ':' + t, app:APP, t, day:day(t), why:why || 'auto', size:data.length, st:stats(o), data }));
      S8.last = data; S8.lastAt = t; await prune();
    } catch(e){ S8.ok = false; console.warn('autosave', e); }
  }
  async function list(){
    if (!S8.ok) return [];
    try { const all = await tx(ST, 'readonly', s => s.getAll()); return (all || []).filter(c => c.app === APP).sort((a, b) => b.t - a.t); } catch(e){ return []; }
  }
  async function prune(){
    const L = await list(), keep = new Set(L.slice(0, KEEP).map(c => c.id)), seen = new Set(), lim = Date.now() - DAYS * 864e5;
    L.forEach(c => { if (c.t >= lim && !seen.has(c.day)) { seen.add(c.day); keep.add(c.id); } });   // la plus récente de chaque jour
    const del = L.filter(c => !keep.has(c.id)); if (del.length) await tx(ST, 'readwrite', s => { del.forEach(c => s.delete(c.id)); return null; });
  }
  async function restore(id){
    const c = await tx(ST, 'readonly', s => s.get(id)); if (!c) throw new Error('Copie introuvable');
    const o = JSON.parse(c.data); if (o.app && o.app !== APP) throw new Error('Copie d\'une autre appli');
    await copyNow('avant restauration');                         // la situation actuelle reste récupérable
    const dev = ROOT.deviceId; if (o.extra && window.NEPS_AUTOSAVE_EXTRA && window.NEPS_AUTOSAVE_EXTRA.set) { try { window.NEPS_AUTOSAVE_EXTRA.set(o.extra); } catch(e){} }
    delete o.extra; delete o.app; ROOT = o; ROOT.deviceId = dev; Object.values(ROOT.classes).forEach(normClass);
    useClass(ROOT.classes[ROOT.active] ? ROOT.active : Object.keys(ROOT.classes)[0]); if (typeof refreshFRS === 'function') refreshFRS();
    _save(); S8.last = null; return c;
  }

  /* ---------- 2. fichier dans un dossier (File System Access : Chrome, Edge sur ordinateur) ---------- */
  const dirOK = () => typeof window.showDirectoryPicker === 'function';
  const fname = sfx => `${CFG.short}-sauvegarde-${sfx}.neps`.replace(/[\\/:*?"<>|]/g, '-');
  async function pickDir(){
    if (!dirOK()) throw new Error('Cet appareil ne permet pas de choisir un dossier (Chrome ou Edge sur ordinateur).');
    const h = await window.showDirectoryPicker({ id:'neps-' + APP, mode:'readwrite' });
    S8.dir = h; S8.perm = 'granted'; await kvSet('dir', h); await writeFile('choix du dossier'); return h;
  }
  async function forgetDir(){ S8.dir = null; S8.perm = null; await kvSet('dir', null); }
  async function resumeDir(){ if (!S8.dir) return false; S8.perm = await S8.dir.requestPermission({ mode:'readwrite' }); if (S8.perm === 'granted') await writeFile('reprise'); return S8.perm === 'granted'; }
  async function writeFile(){
    if (!S8.dir || S8.perm !== 'granted' || typeof encodeBackup !== 'function') return;
    try {
      const enc = JSON.stringify(await encodeBackup(snapshot()));
      for (const n of [fname('auto'), fname(day(Date.now()))]) { const fh = await S8.dir.getFileHandle(n, { create:true }), w = await fh.createWritable(); await w.write(enc); await w.close(); }
      S8.dirAt = Date.now(); S8.dirErr = ''; await kvSet('dirAt', S8.dirAt);
    } catch(e){ S8.dirErr = e.message || String(e); if (e.name === 'NotAllowedError') S8.perm = 'prompt'; }
  }

  /* ---------- déclenchement : après chaque enregistrement du socle ---------- */
  function schedule(){
    clearTimeout(S8.timer); S8.timer = setTimeout(() => copyNow(), 3000);
    if (S8.dir && S8.perm === 'granted') { clearTimeout(S8.ftimer); S8.ftimer = setTimeout(writeFile, 8000); }
  }
  function flush(){ clearTimeout(S8.timer); copyNow('fermeture'); if (S8.dir && S8.perm === 'granted') { clearTimeout(S8.ftimer); writeFile(); } }
  const _save = save;
  save = function(){ const r = _save.apply(this, arguments); try { schedule(); } catch(e){} return r; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);

  async function init(){
    try { if (navigator.storage && navigator.storage.persisted) { S8.persisted = await navigator.storage.persisted(); if (!S8.persisted && navigator.storage.persist) S8.persisted = await navigator.storage.persist(); } } catch(e){}
    if (!S8.ok) return;
    try { const L = await list(); if (L[0]) { S8.lastAt = L[0].t; S8.last = L[0].data; } } catch(e){}
    try { const h = await kvGet('dir'); if (h && h.queryPermission) { S8.dir = h; S8.perm = await h.queryPermission({ mode:'readwrite' }); S8.dirAt = (await kvGet('dirAt')) || 0; } } catch(e){}
    copyNow('ouverture');
    if (typeof rerender === 'function' && UI.view === 'prof') rerender();
  }
  window.addEventListener('DOMContentLoaded', () => setTimeout(init, 300));

  /* ---------- interface ---------- */
  const when = t => t ? new Date(t).toLocaleString('fr-FR', { weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) : 'jamais';
  function statusLine(){
    if (!S8.ok) return '⚠️ Copies automatiques indisponibles sur ce navigateur';
    return `🛟 Copie auto : ${when(S8.lastAt)}${S8.dir ? (S8.perm === 'granted' ? ` · 📁 dossier : ${when(S8.dirAt)}` : ' · 📁 dossier en pause') : ''}`;
  }
  function card(){
    return `<div class="card as-card"><h3>🛟 Sauvegarde automatique</h3>
      <div class="form-row"><span><b>Copies sur cette tablette</b><br><small class="muted">Une copie à chaque modification (les 20 dernières + une par jour sur 30 jours), dans un second espace de l'appareil.${S8.persisted ? ' Stockage protégé : le navigateur ne l\'efface pas.' : S8.persisted === false ? ' Installez l\'appli sur l\'écran d\'accueil pour que le navigateur ne l\'efface jamais.' : ''}</small></span>
        <span class="btn-row"><b>${S8.ok ? when(S8.lastAt) : 'indisponible'}</b><button class="btn small" data-action="asList" ${S8.ok ? '' : 'disabled'}>↺ Restaurer une copie</button></span></div>
      <div class="form-row"><span><b>Fichier dans un dossier</b><br><small class="muted">${dirOK() ? `Choisissez une fois un dossier (Documents, clé USB, OneDrive…) : le fichier <b>${esc(fname('auto'))}</b> y est réécrit automatiquement, plus une copie par jour.` : 'Disponible avec Chrome ou Edge sur ordinateur (pas sur iPad ni Safari) : sur tablette, utilisez 💾 Sauvegarde complète et partagez le fichier.'}</small>${S8.dirErr ? `<br><small class="sv-ko">⚠️ ${esc(S8.dirErr)}</small>` : ''}</span>
        <span class="btn-row">${!dirOK() ? '' : !S8.dir ? '<button class="btn small primary" data-action="asDir">📁 Choisir le dossier</button>'
          : S8.perm === 'granted' ? `<b>✓ ${esc(S8.dir.name)} · ${when(S8.dirAt)}</b><button class="btn small" data-action="asNow">Écrire maintenant</button><button class="btn small ghost" data-action="asForget">Arrêter</button>`
          : `<button class="btn small orange" data-action="asResume">▶ Réactiver (${esc(S8.dir.name)})</button><button class="btn small ghost" data-action="asForget">Arrêter</button>`}</span></div></div>`;
  }
  function banner(){   // menu enseignant : dossier en pause après un redémarrage du navigateur
    if (!S8.dir || S8.perm === 'granted') return '';
    return `<div class="card warn-card"><b>📁 Sauvegarde automatique dans « ${esc(S8.dir.name)} » en pause</b><span class="muted">Le navigateur redemande l'autorisation après un redémarrage.</span><button class="btn small orange" data-action="asResume">▶ Réactiver</button></div>`;
  }
  async function showList(){
    const L = await list();
    const m = modal(`<h2>↺ Restaurer une copie automatique</h2><p class="muted">Toutes les classes de cette tablette reprennent l'état de la copie choisie. L'état actuel est d'abord copié : rien n'est perdu.</p>
      ${L.length ? `<div class="scroll-x"><table class="tbl"><thead><tr><th>Date</th><th>Classes</th><th>Élèves</th><th>Fiches</th><th></th></tr></thead><tbody>
      ${L.map(c => `<tr><td>${when(c.t)}<br><small class="muted">${esc(c.why || '')}</small></td><td>${c.st ? c.st.cl + ' · ' + esc(c.st.noms) : ''}</td><td>${c.st ? c.st.el : ''}</td><td>${c.st ? c.st.fi : ''}</td><td><button class="btn small" data-r="${esc(c.id)}">Restaurer</button></td></tr>`).join('')}</tbody></table></div>` : '<p>Aucune copie pour l\'instant.</p>'}
      <div class="btn-row spread" style="margin-top:12px"><span></span><button class="btn primary" data-x>Fermer</button></div>`, { wide:true });
    m.querySelector('[data-x]').onclick = closeModal;
    m.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => { closeModal();
      if (!(await confirmBox('Restaurer cette copie ?', 'Les classes de cette tablette reprennent l\'état de la copie. L\'état actuel est copié avant (il restera dans la liste).', 'Restaurer', true))) return;
      try { const c = await restore(b.dataset.r); toast('✓ Copie du ' + when(c.t) + ' restaurée', 3500); go(isProf() && UI.profUnlocked ? 'prof' : 'home', { profTab:'menu' }); } catch(e){ toast('⚠️ ' + e.message, 3500); } });
  }
  Object.assign(ACT, {
    asList: () => showList(),
    asDir: async () => { try { await pickDir(); toast('✓ Sauvegarde automatique dans « ' + S8.dir.name + ' »', 3500); } catch(e){ if (e.name !== 'AbortError') toast('⚠️ ' + e.message, 4000); } rerender(); },
    asResume: async () => { try { toast(await resumeDir() ? '✓ Sauvegarde dans le dossier réactivée' : 'Autorisation refusée'); } catch(e){ toast('⚠️ ' + e.message, 3500); } rerender(); },
    asNow: async () => { await writeFile(); toast(S8.dirErr ? '⚠️ ' + S8.dirErr : '✓ Fichier écrit'); rerender(); },
    asForget: async () => { if (await confirmBox('Arrêter la sauvegarde dans le dossier ?', 'Les fichiers déjà écrits restent dans le dossier. Les copies sur la tablette continuent.', 'Arrêter')) { await forgetDir(); rerender(); } },
  });
  /* dans le socle : carte dans Export & sauvegarde, état dans le menu, rappel adouci si le dossier est à jour */
  const _profExport = profExport; profExport = function(){ return card() + _profExport(); };
  const _profMenu = profMenu; profMenu = function(){ return banner() + _profMenu().replace('<div class="card strong compact center menu-head">', `<div class="as-line">${statusLine()}</div><div class="card strong compact center menu-head">`); };
  const _backupReminder = backupReminder; backupReminder = function(){ return S8.dir && S8.perm === 'granted' && Date.now() - S8.dirAt < 7 * 864e5 ? '' : _backupReminder(); };
  return { copyNow, list, restore, state:S8, statusLine };
})();
