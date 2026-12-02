// Combat District Admin – Eröffnung, Ausfälle, Plan, Fotos, Anfragen, Verträge, Texte
import { DAYS, DAYS_LONG, now, hm, key, ddmm, addDays, occurrences, esc, launchInfo, fmtDate } from '../assets/js/data.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let D = null, ORIG = '', csrf = '', bookings = [], DEMO = false, SPOTS0 = 0, contracts = [], cancels = [];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const REASONS = ['Trainer krank', 'Feiertag', 'Event im Studio', 'Urlaub', 'Technik'];

// ---------- API ----------
async function api(a, body, isForm) {
  if (DEMO) { if (a === 'booking' || a === 'contractUpd') return { ok: true }; throw new Error('Vorschau: geht erst auf der fertigen Website.'); }
  const opt = { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'X-CSRF': csrf } };
  if (body && !isForm) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  if (isForm) opt.body = body;
  const r = await fetch('../api.php?a=' + a, opt);
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && a !== 'login') { showLogin(); throw new Error('Bitte neu anmelden'); }
  if (!r.ok || j.ok === false) throw new Error(j.error || `Fehler ${r.status}`);
  return j;
}
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast on' + (bad ? ' bad' : '');
  clearTimeout(t._t); t._t = setTimeout(() => t.className = 'toast', bad ? 5000 : 2200);
}

// ---------- Start / Login ----------
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; setTimeout(() => $('#pw').focus(), 50); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginErr').textContent = '';
  try { const j = await api('login', { password: $('#pw').value }); csrf = j.csrf; $('#pw').value = ''; await start(); }
  catch (x) { $('#loginErr').textContent = x.message; }
});
$('#logout').addEventListener('click', async () => { try { await api('logout', {}); } catch {} location.reload(); });

async function start() {
  const r = await fetch('../data/site.json?v=' + Date.now(), { cache: 'no-store' });
  D = await r.json(); ORIG = JSON.stringify(D); SPOTS0 = +((D.launch || {}).spotsTaken || 0);
  $('#login').hidden = true; $('#app').hidden = false;
  if (DEMO) document.querySelector('.main').insertAdjacentHTML('afterbegin', '<div class="demo-note">VORSCHAU-MODUS · Hier kann man sich alles ansehen und ausprobieren. Gespeichert wird erst auf der fertigen Website.</div>');
  renderAll(); loadBookings(); loadContracts();
}
(async () => {
  try {
    const r = await fetch('../api.php?a=me', { credentials: 'same-origin' });
    if (r.status === 404 || r.status === 405) { DEMO = true; await start(); return; }   // Vorschau ohne PHP
    const j = await r.json(); if (j.auth) { csrf = j.csrf; await start(); } else showLogin();
  } catch { showLogin(); }
})();

// ---------- Tabs ----------
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  $$('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.t));
  if (b.dataset.t === 'plan') renderPlan();      // neue/umbenannte Disziplinen sofort in der Auswahl
  if (b.dataset.t === 'heute') renderHeute();
  if (b.dataset.t === 'fotos') renderFotos();
  if (b.dataset.t === 'anfragen') loadBookings();
  if (b.dataset.t === 'vertraege') loadContracts();
  scrollTo(0, 0);
});

// ---------- Speichern ----------
function dirty() { $('#savebar').classList.toggle('on', JSON.stringify(D) !== ORIG); }
async function save(msg = 'Live ✓') {
  if (DEMO) { toast('Vorschau: Speichern geht erst auf der fertigen Website.'); return; }
  const t = key(now());
  D.cancellations = (D.cancellations || []).filter(c => c.date >= t);   // alte Ausfälle aufräumen
  try {
    const j = await api('save', { rev: D.rev || 0, data: D, spotsBase: SPOTS0 });
    D.rev = j.rev; ORIG = JSON.stringify(D); SPOTS0 = +((D.launch || {}).spotsTaken || 0); dirty(); toast(msg); renderStart();
  } catch (x) { toast(x.message, true); }
}
$('#save').addEventListener('click', () => save());
$('#undo').addEventListener('click', () => { D = JSON.parse(ORIG); renderAll(); dirty(); toast('Verworfen'); });
addEventListener('beforeunload', e => { if (D && JSON.stringify(D) !== ORIG) { e.preventDefault(); e.returnValue = ''; } });

function renderAll() { renderStart(); renderHeute(); renderPlan(); renderFotos(); renderMehr(); }
const disc = id => D.disciplines.find(d => d.id === id) || { name: id, color: '#888' };
const ph = v => !v || /folgt|trägt .* ein|^https:\/\/www\.instagram\.com\/$|^DE00ZZZ0+$/i.test(String(v));

// ======================================================================
// AUSFÄLLE
// ======================================================================
function renderHeute() {
  const t = now(), today = new Date(t.getFullYear(), t.getMonth(), t.getDate()), tk = key(t);
  const occ = occurrences(D, today, 14).filter(o => disc(o.cls.disc).active !== false);
  const byDay = {};
  occ.forEach(o => (byDay[o.key] = byDay[o.key] || []).push(o));
  let html = `<h2>Ausfälle</h2><p class="hint">Fällt ein Kurs aus? Schalter umlegen. Das steht sofort auf der Website: im Plan durchgestrichen, im Laufband und bei der Buchung gesperrt.</p>`;
  for (const k of Object.keys(byDay)) {
    const d = byDay[k][0].date;
    html += `<div class="day"><div class="day-h ${k === tk ? 'today' : ''}">${k === tk ? 'Heute' : k === key(addDays(today, 1)) ? 'Morgen' : DAYS_LONG[d.getDay()]}<span>${ddmm(d)}</span></div>`;
    for (const o of byDay[k]) {
      const x = (D.cancellations || []).find(c => c.classId === o.cls.id && c.date === k);
      html += `<div class="cls ${x ? 'x' : ''}"><span class="c" style="background:${disc(o.cls.disc).color}"></span>
        <div><b>${esc(o.cls.title)}</b><small>${o.cls.start}–${o.cls.end} · ${esc(o.cls.level || '')}</small>${x ? `<span class="why">FÄLLT AUS${x.reason ? ': ' + esc(x.reason) : ''}</span>` : ''}</div>
        <div><button class="sw ${x ? 'on' : ''}" data-c="${o.cls.id}" data-k="${k}" aria-label="Fällt aus"></button><div class="sw-l">${x ? 'fällt aus' : 'findet statt'}</div></div>
        ${x ? `<div class="reason"><div class="chips">${REASONS.map(r => `<button class="chip ${x.reason === r ? 'on' : ''}" data-r="${esc(r)}" data-c="${o.cls.id}" data-k="${k}">${esc(r)}</button>`).join('')}</div>
          <input placeholder="Eigener Grund (optional)" value="${esc(x.reason || '')}" data-reason data-c="${o.cls.id}" data-k="${k}"></div>` : ''}
      </div>`;
    }
    html += '</div>';
  }
  html += `<h3>Info-Laufband</h3><p class="hint">Kurze Meldungen, die oben auf der Website durchlaufen (z. B. „Neu: Ladies Fight am Mittwoch“). Erscheinen nach der Eröffnung..</p><div id="tick"></div>
    <button class="b b-ghost" id="addTick">+ Meldung</button>`;
  const p = $('#p-heute'); p.innerHTML = html;
  const tick = $('#tick');
  tick.innerHTML = (D.ticker || []).map((m, i) => `<div class="row" style="margin-bottom:6px"><input value="${esc(m)}" data-ti="${i}" maxlength="90"><button class="b b-red b-sm" data-tdel="${i}">✕</button></div>`).join('');
  p.onclick = async e => {
    const sw = e.target.closest('.sw');
    if (sw) {
      const c = sw.dataset.c, k = sw.dataset.k;
      D.cancellations = D.cancellations || [];
      const i = D.cancellations.findIndex(x => x.classId === c && x.date === k);
      if (i >= 0) D.cancellations.splice(i, 1); else D.cancellations.push({ classId: c, date: k, reason: '' });
      renderHeute(); await save(i >= 0 ? 'Findet wieder statt ✓' : 'Als Ausfall eingetragen ✓'); return;
    }
    const ch = e.target.closest('.chip[data-r]');
    if (ch) { const x = D.cancellations.find(x => x.classId === ch.dataset.c && x.date === ch.dataset.k); if (x) { x.reason = ch.dataset.r; renderHeute(); await save('Grund gespeichert ✓'); } return; }
    if (e.target.id === 'addTick') { (D.ticker = D.ticker || []).push(''); renderHeute(); dirty(); $$('[data-ti]').pop().focus(); return; }
    const del = e.target.closest('[data-tdel]');
    if (del) { D.ticker.splice(+del.dataset.tdel, 1); renderHeute(); dirty(); }
  };
  p.oninput = e => {
    if (e.target.dataset.ti !== undefined) { D.ticker[+e.target.dataset.ti] = e.target.value; dirty(); }
    if (e.target.hasAttribute('data-reason')) { const x = D.cancellations.find(x => x.classId === e.target.dataset.c && x.date === e.target.dataset.k); if (x) { x.reason = e.target.value; dirty(); } }
  };
}

// ======================================================================
// PLAN
// ======================================================================
function renderPlan() {
  const opts = id => D.disciplines.map(d => `<option value="${d.id}" ${d.id === id ? 'selected' : ''}>${esc(d.name)}${d.active === false ? ' (nicht im Angebot)' : ''}</option>`).join('');
  let html = `<h2>Trainingsplan</h2><p class="hint">Der feste Wochenplan. Für einzelne Ausfälle bitte den Reiter „Ausfälle“ nehmen. Änderungen hier erst mit „Live schalten“ übernehmen.</p>`;
  for (const dow of ORDER) {
    const list = D.schedule.map((c, i) => ({ c, i })).filter(x => x.c.day === dow).sort((a, b) => hm(a.c.start) - hm(b.c.start));
    html += `<div class="pl-day"><h3>${DAYS_LONG[dow]}</h3>${list.map(({ c, i }) => `
      <div class="pl-row ${disc(c.disc).active === false ? 'off' : ''}" data-i="${i}">
        <input type="time" value="${c.start}" data-f="start" aria-label="Start">
        <input type="time" value="${c.end}" data-f="end" aria-label="Ende">
        <select data-f="disc" aria-label="Disziplin">${opts(c.disc)}</select>
        <input class="pl-title" value="${esc(c.title)}" data-f="title" placeholder="Kursname" aria-label="Kursname">
        <input value="${esc(c.level || '')}" data-f="level" placeholder="Level / Alter" aria-label="Level">
        <button class="pl-del" data-del="${i}" aria-label="Kurs löschen">✕</button>
      </div>`).join('') || '<p class="hint">Kein Kurs.</p>'}
      <button class="b b-ghost b-sm" data-add="${dow}">+ Kurs am ${DAYS_LONG[dow]}</button></div>`;
  }
  const p = $('#p-plan'); p.innerHTML = html;
  p.oninput = p.onchange = e => {
    const row = e.target.closest('.pl-row'), f = e.target.dataset.f; if (!row || !f) return;
    const c = D.schedule[+row.dataset.i]; c[f] = e.target.value;
    if (f === 'disc' && !c.title) c.title = disc(c.disc).name;
    dirty();
  };
  p.onclick = e => {
    const del = e.target.closest('[data-del]');
    if (del) { const c = D.schedule[+del.dataset.del]; if (!confirm(`„${c.title}“ am ${DAYS_LONG[c.day]} ${c.start} löschen?`)) return; D.schedule.splice(+del.dataset.del, 1); renderPlan(); dirty(); return; }
    const add = e.target.closest('[data-add]');
    if (add) { D.schedule.push({ id: 's' + Math.random().toString(36).slice(2, 8), day: +add.dataset.add, start: '18:00', end: '19:00', disc: (D.disciplines.find(d => d.active !== false) || D.disciplines[0]).id, title: (D.disciplines.find(d => d.active !== false) || D.disciplines[0]).name, level: 'Alle Level' }); renderPlan(); dirty(); }
  };
}

// ======================================================================
// FOTOS
// ======================================================================
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp|heic|heif)/.test(file.type) || file.type === 'image/png' && file.size < 1.5e6) return file;
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .86));
    return blob ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
async function upload(file) {
  if (DEMO) return URL.createObjectURL(file);
  const f = await shrink(file);
  const fd = new FormData(); fd.append('file', f, f.name || 'foto.jpg');
  const j = await api('upload', fd, true);
  return j.url;
}
const abs = u => u ? (/^(https?:|\/)/.test(u) ? u : '../' + u) : '';
function slot(title, sub, val, path, opts = {}) {
  const isVid = /\.(mp4|webm|mov)$/i.test(val || '');
  return `<div class="slot" data-path="${path}">
    <div class="im ${val ? '' : 'empty'}" style="${val && !isVid ? `background-image:url('${esc(abs(val))}')` : ''}">${isVid ? `<video src="${esc(abs(val))}" muted playsinline></video>` : ''}</div>
    <div class="bd"><div class="t">${esc(title)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}
      ${opts.caption !== undefined ? `<input value="${esc(opts.caption)}" placeholder="Bildunterschrift" data-cap="${path}">` : ''}
      <div class="row"><label class="b b-orange b-sm up">${val ? 'Ersetzen' : 'Hochladen'}<input type="file" accept="${opts.video ? 'image/*,video/mp4,video/webm,video/quicktime' : 'image/*'}" data-up="${path}"></label>
      ${val && opts.removable !== false ? `<button class="b b-ghost b-sm" data-rm="${path}">Entfernen</button>` : ''}
      ${opts.move ? `<button class="b b-ghost b-sm" data-mv="${path}" data-d="-1" aria-label="nach vorne">↑</button><button class="b b-ghost b-sm" data-mv="${path}" data-d="1" aria-label="nach hinten">↓</button>` : ''}</div>
    </div></div>`;
}
const getP = p => p.split('.').reduce((o, k) => o == null ? o : o[k], D);
function setP(p, v) { const ks = p.split('.'), last = ks.pop(); const o = ks.reduce((o, k) => (o[k] = o[k] ?? {}), D); o[last] = v; }

function renderFotos() {
  D.photos = D.photos || {}; D.gallery = D.gallery || []; D.hero = D.hero || {};
  let html = `<h2>Fotos & Video</h2><p class="hint">Foto antippen → „Ersetzen“ → Bild oder Video aus der Galerie wählen. Große Handyfotos werden automatisch verkleinert. Danach „Live schalten“.</p>
    <h3>Startseite</h3><div class="slots">
      ${slot('Hero: Video oder Bild', 'Großer Hintergrund ganz oben (z. B. das Higgsfield-Video). Leer = animierter Platzhalter.', D.hero.media, 'hero.media', { video: true })}
      ${slot('Hero: Standbild', 'Wird gezeigt, bis das Video lädt (optional)', D.hero.poster, 'hero.poster')}
    </div>
    <h3>Gründer & Coaches</h3><div class="slots">
      ${(D.coaches || []).map((c, i) => slot(c.name || `Coach ${i + 1}`, c.role || '', c.photo, `coaches.${i}.photo`)).join('')}
    </div>
    <h3>Galerie „Das Gym“</h3><p class="hint">Erscheint auf „Über uns“. Solange leer, stehen dort Platzhalter.</p><div class="slots">
      ${D.gallery.map((g, i) => slot(`Foto ${i + 1}`, '', g.src, `gallery.${i}.src`, { caption: g.caption || '', move: true })).join('')}
      <div class="slot"><div class="im empty"></div><div class="bd"><div class="t">Neues Foto</div><label class="b b-orange b-sm up">+ Hinzufügen<input type="file" accept="image/*" data-newgal></label></div></div>
    </div>
    <h3>Disziplinen</h3><p class="hint">Optional, für die Trainingsseite.</p><div class="slots">
      ${D.disciplines.map((d, i) => slot(d.name, d.active === false ? 'nicht im Angebot' : '', d.photo, `disciplines.${i}.photo`)).join('')}
    </div>`;
  const p = $('#p-fotos'); p.innerHTML = html;
  p.onchange = async e => {
    const inp = e.target; if (inp.type !== 'file' || !inp.files[0]) return;
    const box = inp.closest('.slot'); box.classList.add('busy');
    try {
      const url = await upload(inp.files[0]);
      if (inp.hasAttribute('data-newgal')) D.gallery.push({ src: url, caption: '' });
      else setP(inp.dataset.up, url);
      renderFotos(); dirty(); toast('Hochgeladen. Jetzt „Live schalten“.');
    } catch (x) { box.classList.remove('busy'); toast(x.message, true); }
  };
  p.oninput = e => { const c = e.target.dataset.cap; if (c) { const i = +c.split('.')[1]; D.gallery[i].caption = e.target.value; dirty(); } };
  p.onclick = e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const path = rm.dataset.rm;
      if (path.startsWith('gallery.')) D.gallery.splice(+path.split('.')[1], 1); else setP(path, '');
      renderFotos(); dirty(); return;
    }
    const mv = e.target.closest('[data-mv]');
    if (mv) { const i = +mv.dataset.mv.split('.')[1], j = i + +mv.dataset.d; if (j < 0 || j >= D.gallery.length) return; [D.gallery[i], D.gallery[j]] = [D.gallery[j], D.gallery[i]]; renderFotos(); dirty(); }
  };
}

// ======================================================================
// ANFRAGEN
// ======================================================================
const STATI = [['neu', 'Neu'], ['bestaetigt', 'Bestätigt'], ['da', 'War da'], ['mitglied', 'Mitglied'], ['abgesagt', 'Abgesagt']];
async function loadBookings() {
  if (DEMO) { bookings = [{ id: 'demo', created: new Date().toISOString(), status: 'neu', name: 'Max Beispiel', phone: '0151 0000000', email: '', discName: 'MMA', slot: 'Mo · 20:00 · MMA · Alle Level', level: 'keine', msg: 'Beispiel-Anfrage (Vorschau)' }]; renderAnfragen(); return; }
  try { const j = await api('bookings'); bookings = j.items || []; } catch (x) { bookings = []; }
  renderAnfragen();
}
function renderAnfragen() {
  const n = bookings.filter(b => b.status === 'neu').length;
  $('#newCount').textContent = n || '';
  const p = $('#p-anfragen');
  p.innerHTML = `<h2>Anfragen</h2><p class="hint">Probetrainings und Nachrichten aus dem Kontaktformular. Eine Mail geht zusätzlich an ${esc((D && D.studio.email) || 'das Gym')}. Anfragen werden nach 180 Tagen automatisch gelöscht.</p>` +
    (bookings.length ? bookings.map(b => {
      const tel = (b.phone || '').replace(/[^\d+]/g, ''), wa = tel.replace(/^\+/, '').replace(/^0/, '49');
      const waTxt = encodeURIComponent(`Hi ${b.name.split(' ')[0]}, hier ist Combat District. Dein Probetraining (${b.discName}${b.slot ? ', ' + b.slot.split(' · ').slice(0, 2).join(' · ') : ''}) ist bestätigt. Bring Sportkleidung, Wasser und ein Handtuch mit. Bis dann!`);
      const created = new Date(b.created);
      return `<div class="bk ${b.status === 'neu' ? 'neu' : ''}" data-id="${b.id}">
        <div class="bk-h"><b>${esc(b.name)}</b><span class="bk-meta">${isNaN(created) ? '' : created.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></div>
        <div class="bk-what"><strong>${esc(b.discName || b.disc)}</strong> · ${esc(b.slot || 'Termin nach Absprache')}</div>
        <div class="bk-meta">${b.type === 'nachricht' ? '' : `Erfahrung: ${esc(b.level || '–')}${b.age ? ' · Kind ' + esc(b.age) + ' J.' : ''} · `}${[b.phone, b.email].filter(Boolean).map(esc).join(' · ')}</div>
        ${b.msg ? `<div class="bk-meta" style="color:var(--tx)">„${esc(b.msg)}“</div>` : ''}
        <div class="st">${STATI.map(([v, l]) => `<button class="${b.status === v ? 'on' : ''}" data-st="${v}">${l}</button>`).join('')}</div>
        <div class="row">${tel ? `<a class="b b-sm" href="tel:${esc(tel)}">Anrufen</a><a class="b b-sm" target="_blank" rel="noopener" href="https://wa.me/${esc(wa)}?text=${waTxt}">WhatsApp</a>` : ''}
          ${b.email ? `<a class="b b-sm" href="mailto:${esc(b.email)}?subject=${encodeURIComponent('Dein Probetraining im Combat District')}">E-Mail</a>` : ''}<span class="sp"></span>
          <button class="b b-red b-sm" data-delb>Löschen</button></div>
      </div>`;
    }).join('') : '<div class="empty">Noch keine Anfragen.</div>');
  p.onclick = async e => {
    const card = e.target.closest('.bk'); if (!card) return;
    const id = card.dataset.id, b = bookings.find(x => x.id === id);
    const st = e.target.closest('[data-st]');
    if (st) { try { await api('booking', { id, status: st.dataset.st }); b.status = st.dataset.st; renderAnfragen(); toast('Gespeichert ✓'); } catch (x) { toast(x.message, true); } return; }
    if (e.target.closest('[data-delb]')) {
      if (!confirm(`Anfrage von ${b.name} endgültig löschen?`)) return;
      try { await api('booking', { id, delete: true }); bookings = bookings.filter(x => x.id !== id); renderAnfragen(); toast('Gelöscht'); } catch (x) { toast(x.message, true); }
    }
  };
}
setInterval(() => { if (!$('#app').hidden) loadBookings(); }, 120000);

// ======================================================================
// MEHR: Event, Preise, Disziplinen, Coaches, Zeiten, Kontakt, FAQ, Zugang
// ======================================================================
const fld = (label, path, val, type = 'text', extra = '') => `<label class="fld"><span>${label}</span>${type === 'area'
  ? `<textarea data-p="${path}" ${extra}>${esc(val ?? '')}</textarea>` : `<input type="${type}" data-p="${path}" value="${esc(val ?? '')}" ${extra}>`}</label>`;
// Wo steht der Name einer ausgeblendeten Disziplin noch in den Texten?
let OPEN_DISC = false;
function nameUsed(d) {
  const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const terms = [d.name, /^[a-z]{4,}$/.test(d.id || '') ? d.id : null].filter(Boolean).map(x => new RegExp(`(^|[^\\p{L}])${reEsc(x)}($|[^\\p{L}])`, 'iu'));
  const label = p => p[0] === 'hero' ? 'Startseite oben' : p[0] === 'prices' ? (p[1] === 'plans' ? `Tarif „${D.prices.plans[p[2]].name}“` : 'Preise') : p[0] === 'faq' ? 'Fragen & Antworten'
    : p[0] === 'about' ? 'Über uns' : p[0] === 'coaches' ? `Coach ${D.coaches[p[1]].name || ''}`.trim() : p[0] === 'launch' ? 'Start (Gründer-Vorteile/Laufband)' : p[0] === 'ticker' ? 'Ausfälle (Laufband)'
    : p[0] === 'contract' || p[0] === 'legal' ? 'Vertrag & Rechtliches' : p[0] === 'studio' ? 'Öffnungszeiten & Kontakt' : 'Inhalte';
  // Listen wie „MMA · BOXEN · GRAPPLING“ räumt die Website selbst auf
  const isMe = x => [d.name, d.id].some(n => n && x.trim().toLowerCase() === n.toLowerCase());
  const clean = v => v.includes(' · ') ? v.split(' · ').filter(x => !isMe(x)).join(' · ') : v;
  const out = new Set();
  const walk = (v, path) => { if (typeof v === 'string') { if (terms.some(r => r.test(clean(v)))) out.add(label(path)); } else if (v && typeof v === 'object') for (const k in v) walk(v[k], [...path, k]); };
  for (const k of Object.keys(D)) if (!['disciplines', 'schedule', 'cancellations', 'gallery', 'rev'].includes(k)) walk(D[k], [k]);
  return [...out];
}
function renderMehr() {
  const P = D.prices, H = D.hero = D.hero || { pre: {}, post: {} }, C = D.contract = D.contract || {}, LG = D.legal = D.legal || {}, A = D.about = D.about || {};
  const durL = m => +m === 1 ? 'Flex' : `${m} Mon.`;
  let html = `<h2>Inhalte</h2><p class="hint">Alle Texte, Preise und Einstellungen der Website. Nach dem Ändern unten „Live schalten“.</p>
  <details class="sec" open><summary>Startseite oben (Hero)</summary><div class="sec-b">
    <h3>Vor der Eröffnung</h3>
    <div class="grid2">${fld('Zeile oben', 'hero.pre.kicker', (H.pre || {}).kicker)}${fld('Überschrift', 'hero.pre.title', (H.pre || {}).title)}</div>
    ${fld('Text', 'hero.pre.text', (H.pre || {}).text, 'area')}
    <h3>Nach der Eröffnung</h3>
    <div class="grid2">${fld('Zeile oben', 'hero.post.kicker', (H.post || {}).kicker)}${fld('Überschrift', 'hero.post.title', (H.post || {}).title)}</div>
    ${fld('Text', 'hero.post.text', (H.post || {}).text, 'area')}
    <p class="hint">Video/Bild für den Hintergrund: Reiter „Fotos“.</p>
  </div></details>
  <details class="sec"><summary>Preise & Tarife</summary><div class="sec-b">
    <p class="hint">Normalpreise gelten nach der Eröffnung, Gründer-Preise nur bis zur Eröffnung (und für Verträge, die vorher abgeschlossen werden). Preise pro Monat in €.</p>
    ${P.plans.map((pl, i) => `<div class="list-it">
      <div class="grid2">${fld('Tarif', `prices.plans.${i}.name`, pl.name)}${fld('Kurzbeschreibung', `prices.plans.${i}.desc`, pl.desc)}</div>
      <div class="grid3">${P.durations.map(m => fld(`${durL(m)} normal`, `prices.plans.${i}.prices.${m}`, pl.prices[m], 'number', 'inputmode="decimal" data-num')).join('')}</div>
      <div class="grid3">${P.durations.map(m => fld(`${durL(m)} Gründer`, `prices.plans.${i}.founding.${m}`, (pl.founding || {})[m], 'number', 'inputmode="decimal" data-num')).join('')}</div>
      ${fld('Leistungen (eine Zeile = ein Punkt)', `prices.plans.${i}.features`, (pl.features || []).join('\n'), 'area', 'data-lines')}
      <div class="row"><label class="chip ${pl.featured ? 'on' : ''}" data-flag="featured" data-i="${i}">Hervorheben</label><label class="chip ${pl.kids ? 'on' : ''}" data-flag="kids" data-i="${i}">Kinder-Tarif (6–15)</label><span class="sp"></span><button class="b b-red b-sm" data-delplan="${i}">Tarif löschen</button></div></div>`).join('')}
    <button class="b b-ghost" id="addPlan">+ Tarif</button>
    <div class="grid2">${fld('Aufnahmegebühr normal (€)', 'prices.joinFee', P.joinFee, 'number', 'data-num')}${fld('Aufnahmegebühr Gründer (€)', 'prices.joinFeeFounding', P.joinFeeFounding, 'number', 'data-num')}</div>
    <h3>Zusatzkosten (Kacheln unter den Preisen)</h3>
    ${(P.extras || []).map((x, i) => `<div class="grid2">${fld('Bezeichnung', `prices.extras.${i}.label`, x.label)}${fld('Preis', `prices.extras.${i}.value`, x.value)}</div>`).join('')}
    <button class="b b-ghost b-sm" id="addExtra">+ Zeile</button>
  </div></details>
  <details class="sec"${OPEN_DISC ? ' open' : ''}><summary>Angebot & Disziplinen</summary><div class="sec-b">
    <p class="hint">Was bietet ihr an? Schalter aus = verschwindet auf der ganzen Website (3D-Käfig, Training, Kurszeiten, Probetraining), samt Kursen im Plan. Die Reihenfolge hier ist die Reihenfolge auf der Website. Im 3D-Käfig ist Platz für 8. In Laufband-Listen („MMA · BOXEN · …“) verschwindet der Name automatisch.</p>
    <p class="hint"><b>${D.disciplines.filter(d => d.active !== false).length}</b> im Angebot${D.disciplines.filter(d => d.active !== false).length > 8 ? ' · im Käfig stehen die ersten 8, auf der Trainingsseite alle' : ''}</p>
    ${D.disciplines.map((d, i) => { const on = d.active !== false, n = D.schedule.filter(c => c.disc === d.id).length, w = on ? [] : nameUsed(d);
      return `<div class="list-it disc-it ${on ? '' : 'off'}"><div class="row"><input type="color" value="${esc(d.color)}" data-p="disciplines.${i}.color" style="width:46px;padding:2px"><b style="font:400 26px var(--disp);text-transform:uppercase">${esc(d.name)}</b><span class="sp"></span>
        <label class="big-sw mini"><input type="checkbox" data-dact="${i}" ${on ? 'checked' : ''}><span class="k"></span><span><b>${on ? 'Bieten wir an' : 'Nicht im Angebot'}</b></span></label></div>
      ${on ? '' : `<p class="warn">Auf der Website ausgeblendet${n ? `, ebenso ${n} ${n === 1 ? 'Kurs' : 'Kurse'} im Plan` : ''}.${w.length ? ` Der Name steht noch in: <b>${w.map(esc).join(', ')}</b>. Bitte dort anpassen.` : ''}</p>`}
      <div class="grid2">${fld('Name', `disciplines.${i}.name`, d.name)}${fld('Unterzeile', `disciplines.${i}.sub`, d.sub)}</div>
      ${fld('Leitsatz', `disciplines.${i}.tagline`, d.tagline)}
      ${fld('Text', `disciplines.${i}.text`, d.text, 'area')}
      ${fld('Punkte (eine Zeile = ein Punkt)', `disciplines.${i}.points`, (d.points || []).join('\n'), 'area', 'data-lines')}
      <div class="grid2">${fld('Für (mit Komma getrennt)', `disciplines.${i}.for`, (d.for || []).join(', '), 'text', 'data-csv')}${fld('Intensität 1–5', `disciplines.${i}.intensity`, d.intensity, 'number', 'min="1" max="5" data-num')}</div>
      <div class="row"><button class="b b-ghost b-sm" data-dmv="${i}" data-dir="-1" ${i ? '' : 'disabled'}>↑ Nach oben</button><button class="b b-ghost b-sm" data-dmv="${i}" data-dir="1" ${i < D.disciplines.length - 1 ? '' : 'disabled'}>↓ Nach unten</button><span class="sp"></span><button class="b b-red b-sm" data-ddel="${i}">Löschen</button></div></div>`; }).join('')}
    <button class="b b-ghost" id="addDisc">+ Disziplin</button>
  </div></details>
  <details class="sec"><summary>Gründer & Coaches</summary><div class="sec-b">
    <p class="hint">Fotos im Reiter „Fotos“. Qualifikationen als Zeilen „Titel: Wert“, z. B. „Lizenz: B-Trainer Kickboxen“.</p>
    ${(D.coaches || []).map((c, i) => `<div class="list-it">
      <div class="grid2">${fld('Name', `coaches.${i}.name`, c.name)}${fld('Rolle', `coaches.${i}.role`, c.role)}</div>
      ${fld('Kurztext', `coaches.${i}.text`, c.text, 'area')}
      ${fld('Qualifikationen (eine Zeile: Titel: Wert)', `coaches.${i}.stats`, (c.stats || []).map(s => `${s.k}: ${s.v}`).join('\n'), 'area', 'data-stats')}
      <div class="row"><span class="sp"></span><button class="b b-red b-sm" data-delcoach="${i}">Entfernen</button></div></div>`).join('')}
    <button class="b b-ghost" id="addCoach">+ Coach</button>
  </div></details>
  <details class="sec"><summary>Über uns</summary><div class="sec-b">
    ${fld('Überschrift', 'about.title', A.title)}
    ${fld('Einleitung', 'about.intro', A.intro, 'area')}
    ${fld('Mission', 'about.mission', A.mission, 'area')}
    ${fld('Werte (eine Zeile: Titel: Text)', 'about.values', (A.values || []).map(x => `${x.t}: ${x.d}`).join('\n'), 'area', 'data-td')}
  </div></details>
  <details class="sec"><summary>Fragen & Antworten</summary><div class="sec-b">
    ${(D.faq || []).map((f, i) => `<div class="list-it">${fld('Frage', `faq.${i}.q`, f.q)}${fld('Antwort', `faq.${i}.a`, f.a, 'area')}
      <div class="row"><label class="fld" style="flex:1"><span>Zeigen</span><select data-p="faq.${i}.when">${[['all', 'immer'], ['pre', 'nur vor der Eröffnung'], ['post', 'nur nach der Eröffnung']].map(([v, l]) => `<option value="${v}" ${(f.when || 'all') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button class="b b-red b-sm" data-delfaq="${i}">Entfernen</button></div></div>`).join('')}
    <button class="b b-ghost" id="addFaq">+ Frage</button>
  </div></details>
  <details class="sec"><summary>Öffnungszeiten & Kontakt</summary><div class="sec-b">
    ${D.studio.hours.map((h, i) => `<div class="list-it"><div class="chips">${ORDER.map(dw => `<button class="chip ${h.days.includes(dw) ? 'on' : ''}" data-hd="${i}" data-dw="${dw}">${DAYS[dw]}</button>`).join('')}</div>
      <div class="grid2">${fld('Von', `studio.hours.${i}.from`, h.from, 'time')}${fld('Bis', `studio.hours.${i}.to`, h.to, 'time')}</div><div class="row"><span class="sp"></span><button class="b b-red b-sm" data-delhour="${i}">Zeile löschen</button></div></div>`).join('')}
    <button class="b b-ghost b-sm" id="addHour">+ Öffnungszeit</button>
    <div class="grid2">${fld('Straße', 'studio.street', D.studio.street)}${fld('PLZ', 'studio.zip', D.studio.zip)}</div>
    <div class="grid2">${fld('Ort', 'studio.city', D.studio.city)}${fld('Google-Maps-Link (optional)', 'studio.mapsUrl', D.studio.mapsUrl, 'url')}</div>
    <div class="grid2">${fld('Telefon (Anzeige)', 'studio.phoneDisplay', D.studio.phoneDisplay)}${fld('Telefon (Wählnummer, +49…)', 'studio.phone', D.studio.phone)}</div>
    <div class="grid2">${fld('WhatsApp (49…)', 'studio.whatsapp', D.studio.whatsapp)}${fld('E-Mail', 'studio.email', D.studio.email, 'email')}</div>
    <div class="grid2">${fld('Instagram-Link', 'studio.instagram', D.studio.instagram, 'url')}${fld('Instagram-Name (@…)', 'studio.instagramHandle', D.studio.instagramHandle)}</div>
  </div></details>
  <details class="sec"><summary>Vertrag & Rechtliches</summary><div class="sec-b">
    <p class="hint">Diese Angaben erscheinen im Online-Vertrag, im SEPA-Mandat, im Impressum und in den Vertragsbedingungen. Vor dem Start bitte rechtlich prüfen lassen.</p>
    <div class="grid2">${fld('Firmenname', 'legal.company', LG.company)}${fld('Inhaber/in', 'legal.owner', LG.owner)}</div>
    <div class="grid2">${fld('Straße Nr.', 'legal.street', LG.street)}${fld('PLZ Ort', 'legal.zipCity', LG.zipCity)}</div>
    <div class="grid3">${fld('Telefon', 'legal.phone', LG.phone)}${fld('E-Mail', 'legal.email', LG.email, 'email')}${fld('USt-IdNr.', 'legal.vat', LG.vat)}</div>
    <div class="grid3">${fld('Gläubiger-ID (SEPA)', 'contract.creditorId', C.creditorId)}${fld('Firmenname im Mandat', 'contract.company', C.company)}${fld('Mindestalter Erwachsene', 'contract.minAge', C.minAge, 'number', 'data-num')}</div>
    ${fld('Laufzeit & Kündigung (Text)', 'contract.noticeText', C.noticeText, 'area')}
    ${fld('Vertragsbedingungen', 'contract.terms', C.terms, 'area', 'rows="8"')}
  </div></details>
  <details class="sec"><summary>Zugang</summary><div class="sec-b">
    <form id="pwForm" class="grid2">${'<label class="fld"><span>Altes Passwort</span><input type="password" id="pwOld" autocomplete="current-password"></label><label class="fld"><span>Neues Passwort (mind. 10 Zeichen)</span><input type="password" id="pwNew" autocomplete="new-password" minlength="10"></label>'}
      <button class="b b-orange" type="submit">Passwort ändern</button></form>
    <a class="b b-ghost" id="backup" download="combat-district-sicherung.json" href="#">Sicherung herunterladen</a>
  </div></details>`;
  const p = $('#p-mehr');
  const open = $$('#p-mehr details').map(d => d.open);
  p.innerHTML = html;
  if (open.length) $$('#p-mehr details').forEach((d, i) => d.open = !!open[i]);
  p.oninput = e => {
    const el = e.target, path = el.dataset.p; if (!path) return;
    let v = el.value;
    if (el.hasAttribute('data-num')) v = v === '' ? '' : Number(v);
    if (el.hasAttribute('data-lines')) v = v.split('\n').map(s => s.trim()).filter(Boolean);
    if (el.hasAttribute('data-csv')) v = v.split(',').map(s => s.trim()).filter(Boolean);
    if (el.hasAttribute('data-td')) v = v.split('\n').map(l => { const [t, ...r] = l.split(':'); return { t: t.trim(), d: r.join(':').trim() }; }).filter(x => x.t);
    if (el.hasAttribute('data-stats')) v = v.split('\n').map(l => { const [k, ...r] = l.split(':'); return { k: k.trim(), v: r.join(':').trim() }; }).filter(s => s.k);
    setP(path, v); dirty();
  };
  p.onchange = e => {
    const inp = e.target;
    if (inp.dataset.dact !== undefined) {
      const d = D.disciplines[+inp.dataset.dact];
      if (!inp.checked && D.disciplines.filter(x => x.active !== false).length < 2) { inp.checked = true; toast('Mindestens eine Disziplin muss im Angebot bleiben.', true); return; }
      d.active = inp.checked; OPEN_DISC = true; renderMehr(); renderPlan(); renderHeute(); renderFotos(); dirty(); return;
    }
    if (inp.tagName === 'SELECT' && inp.dataset.p) { setP(inp.dataset.p, inp.value); dirty(); }
  };
  p.onclick = async e => {
    const t = e.target;
    const hd = t.closest('[data-hd]');
    if (hd) { const h = D.studio.hours[+hd.dataset.hd], dw = +hd.dataset.dw; h.days = h.days.includes(dw) ? h.days.filter(x => x !== dw) : [...h.days, dw].sort(); renderMehr(); dirty(); return; }
    const fl = t.closest('[data-flag]');
    if (fl) { const pl = D.prices.plans[+fl.dataset.i], k = fl.dataset.flag; if (k === 'featured') D.prices.plans.forEach(x => x.featured = false); pl[k] = !pl[k]; renderMehr(); dirty(); return; }
    const dmv = t.closest('[data-dmv]');
    if (dmv) { const i = +dmv.dataset.dmv, j = i + +dmv.dataset.dir, L = D.disciplines; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; OPEN_DISC = true; renderMehr(); renderFotos(); dirty(); return; }
    const ddel = t.closest('[data-ddel]');
    if (ddel) {
      const i = +ddel.dataset.ddel, d = D.disciplines[i], cls = D.schedule.filter(c => c.disc === d.id);
      if (D.disciplines.filter(x => x.active !== false && x !== d).length < 1) { toast('Mindestens eine Disziplin muss im Angebot bleiben.', true); return; }
      if (!confirm(`„${d.name}“ löschen?${cls.length ? ` Die ${cls.length} ${cls.length === 1 ? 'Kurs' : 'Kurse'} im Plan werden mit gelöscht.` : ''}\n\nNur ausblenden geht mit dem Schalter „Bieten wir an“.`)) return;
      const ids = new Set(cls.map(c => c.id));
      D.disciplines.splice(i, 1); D.schedule = D.schedule.filter(c => !ids.has(c.id)); D.cancellations = (D.cancellations || []).filter(c => !ids.has(c.classId));
      OPEN_DISC = true; renderAll(); dirty(); return;
    }
    if (t.id === 'addDisc') {
      const used = new Set(D.disciplines.map(d => d.color)), pal = ['#5de3e6', '#ff4d3d', '#ffe36b', '#3fe08f', '#ff9ad5', '#9b8cff', '#ff9f43', '#7fe7ff'];
      D.disciplines.push({ id: 'd' + Date.now().toString(36), name: 'Neue Disziplin', sub: '', color: pal.find(c => !used.has(c)) || '#5de3e6', tagline: '', text: '', points: [], for: ['Anfänger'], intensity: 3, photo: '', active: true });
      OPEN_DISC = true; renderMehr(); renderFotos(); dirty();
      const its = $$('#p-mehr .disc-it'); its[its.length - 1]?.scrollIntoView({ block: 'center' }); return;
    }
    if (t.id === 'addPlan') { D.prices.plans.push({ id: 'p' + Date.now().toString(36), name: 'Neuer Tarif', desc: '', features: [], prices: {}, founding: {}, featured: false, kids: false }); renderMehr(); dirty(); return; }
    if (t.dataset.delplan !== undefined) { if (confirm('Tarif löschen?')) { D.prices.plans.splice(+t.dataset.delplan, 1); renderMehr(); dirty(); } return; }
    if (t.id === 'addExtra') { (D.prices.extras = D.prices.extras || []).push({ label: '', value: '' }); renderMehr(); dirty(); return; }
    if (t.id === 'addCoach') { (D.coaches = D.coaches || []).push({ name: '', role: '', text: '', photo: '', stats: [] }); renderMehr(); renderFotos(); dirty(); return; }
    if (t.dataset.delcoach !== undefined) { if (confirm('Coach entfernen?')) { D.coaches.splice(+t.dataset.delcoach, 1); renderMehr(); renderFotos(); dirty(); } return; }
    if (t.id === 'addFaq') { (D.faq = D.faq || []).push({ q: '', a: '', when: 'all' }); renderMehr(); dirty(); return; }
    if (t.dataset.delfaq !== undefined) { D.faq.splice(+t.dataset.delfaq, 1); renderMehr(); dirty(); return; }
    if (t.id === 'addHour') { D.studio.hours.push({ days: [0], from: '10:00', to: '14:00' }); renderMehr(); dirty(); return; }
    if (t.dataset.delhour !== undefined) { D.studio.hours.splice(+t.dataset.delhour, 1); renderMehr(); dirty(); return; }
    if (t.id === 'backup') { t.href = URL.createObjectURL(new Blob([JSON.stringify(D, null, 2)], { type: 'application/json' })); }
  };
  $('#pwForm').addEventListener('submit', async e => {
    e.preventDefault();
    try { await api('password', { old: $('#pwOld').value, new: $('#pwNew').value }); $('#pwOld').value = $('#pwNew').value = ''; toast('Passwort geändert ✓'); }
    catch (x) { toast(x.message, true); }
  });
}

// ======================================================================
// START: Eröffnung + Checkliste
// ======================================================================
function renderStart() {
  const L = D.launch = D.launch || {}, li = launchInfo(D);
  const todo = [
    ['Adresse des Gyms', !ph(D.studio.street)], ['Telefonnummer', !!D.studio.phone], ['WhatsApp-Nummer', !!D.studio.whatsapp], ['Instagram-Link', !ph(D.studio.instagram)],
    ['Eröffnungstermin', !!L.date], ['Hero-Video oder -Bild', !!(D.hero || {}).media], ['Foto von ' + ((D.coaches || [])[0] || {}).name, !!((D.coaches || [])[0] || {}).photo],
    ['Qualifikationen der Coaches', !(D.coaches || []).some(c => (c.stats || []).some(s => ph(s.v)))], ['Preise geprüft', !!L.pricesOk, 'pricesOk'], ['Kurszeiten geprüft', !!L.planOk, 'planOk'],
    ['Impressum (Inhaber, Adresse, Telefon)', !ph(D.legal.street) && !!D.legal.phone], ['SEPA-Gläubiger-ID', !ph(D.contract.creditorId)], ['Vertragsbedingungen anwaltlich geprüft', !!L.legalOk, 'legalOk'],
  ];
  const left = todo.filter(x => !x[1]).length;
  const p = $('#p-start');
  p.innerHTML = `<h2>Start</h2>
    <div class="launch-box">
      <div class="launch-state ${li.open ? 'open' : ''}"><i></i>${li.open ? 'Website zeigt: Gym ist offen' : `Website zeigt: Eröffnung am ${fmtDate(li.at)}`}</div>
      <label class="big-sw"><input type="checkbox" id="swOpen" ${L.open ? 'checked' : ''}><span class="k"></span><span><b>Gym ist eröffnet</b><small>Einschalten, sobald das Gym offen ist. Dann verschwinden Countdown, Gründer-Preise und jeder Hinweis auf die Eröffnung.</small></span></label>
      <label class="big-sw"><input type="checkbox" id="swAuto" ${L.auto !== false ? 'checked' : ''}><span class="k"></span><span><b>Am Eröffnungstag automatisch umschalten</b><small>Die Website schaltet zur eingestellten Uhrzeit von selbst um, auch ohne dass jemand eingreift.</small></span></label>
      <div class="grid2">${fld('Eröffnungstag', 'launch.date', L.date, 'date')}${fld('Uhrzeit', 'launch.time', L.time, 'time')}</div>
      <div class="grid2">${fld('Gründer-Plätze gesamt', 'launch.spotsTotal', L.spotsTotal, 'number', 'data-num')}${fld('Davon vergeben (zählt bei Online-Verträgen automatisch hoch)', 'launch.spotsTaken', L.spotsTaken, 'number', 'data-num')}</div>
      ${fld('Gründer-Vorteile (eine Zeile = ein Punkt)', 'launch.perks', (L.perks || []).join('\n'), 'area', 'data-lines')}
      ${fld('Laufband vor der Eröffnung (eine Zeile = eine Meldung)', 'launch.ticker', (L.ticker || []).join('\n'), 'area', 'data-lines')}
    </div>
    <h3>Vor dem Start erledigen (${left ? `${left} offen` : 'alles erledigt'})</h3>
    <div class="todo">${todo.map(([t, ok, k]) => `<div class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${esc(t)}${k ? ` <button class="b b-ghost b-sm" data-ok="${k}">${ok ? 'zurücknehmen' : 'abhaken'}</button>` : ''}<b>${ok ? 'OK' : 'OFFEN'}</b></div>`).join('')}</div>
    <p class="hint">Diese Liste sieht nur ihr im Admin. Auf der Website stehen bis dahin neutrale Platzhalter.</p>`;
  p.oninput = e => {
    const el = e.target, path = el.dataset.p; if (!path) return;
    let v = el.value;
    if (el.hasAttribute('data-num')) v = v === '' ? '' : Number(v);
    if (el.hasAttribute('data-lines')) v = v.split('\n').map(s => s.trim()).filter(Boolean);
    setP(path, v); dirty();
  };
  p.onchange = async e => {
    if (e.target.id === 'swOpen') { L.open = e.target.checked; if (!confirm(L.open ? 'Website jetzt auf „Gym ist offen“ umschalten?' : 'Website zurück auf „Eröffnung kommt“ stellen?')) { L.open = !L.open; renderStart(); return; } await save(L.open ? 'Eröffnet! Website umgeschaltet ✓' : 'Zurück auf Eröffnung ✓'); }
    if (e.target.id === 'swAuto') { L.auto = e.target.checked; await save('Gespeichert ✓'); }
    if (e.target.dataset.p === 'launch.date' || e.target.dataset.p === 'launch.time') renderStartState();
  };
  p.onclick = e => { const b = e.target.closest('[data-ok]'); if (b) { L[b.dataset.ok] = !L[b.dataset.ok]; renderStart(); dirty(); } };
}
function renderStartState() { const li = launchInfo(D), el = $('.launch-state'); if (el) { el.classList.toggle('open', li.open); el.lastChild.textContent = li.open ? 'Website zeigt: Gym ist offen' : `Website zeigt: Eröffnung am ${fmtDate(li.at)}`; } }

// ======================================================================
// VERTRÄGE + KÜNDIGUNGEN
// ======================================================================
const CSTATI = [['neu', 'Neu'], ['geprueft', 'Geprüft'], ['aktiv', 'Aktiv'], ['widerrufen', 'Widerrufen'], ['gekuendigt', 'Gekündigt']];
const KSTATI = [['neu', 'Neu'], ['bestaetigt', 'Bestätigt'], ['erledigt', 'Erledigt']];
async function loadContracts() {
  if (DEMO) {
    contracts = [{ id: 'demo', no: 'CD-2027-0001', mandate: 'CD-2027-0001', created: new Date().toISOString(), status: 'neu', planName: 'Full District', months: 12, start: (D.launch || {}).date || '', founding: true, price: 45, joinFee: 0,
      person: { first: 'Max', last: 'Beispiel', birth: '1998-04-12', email: 'max@example.com', phone: '0151 0000000' }, address: { street: 'Musterstraße 1', zip: '68159', city: 'Mannheim' }, guardian: null, sepa: { holder: 'Max Beispiel', iban: 'DE89370400440532013000', bic: '' }, consents: { agb: true, widerruf: true, privacy: true, mandate: true } }];
    cancels = [{ id: 'K-DEMO', created: new Date().toISOString(), status: 'neu', name: 'Erika Beispiel', email: 'erika@example.com', no: 'CD-2027-0002', type: 'ordentlich', when: 'naechst' }];
    renderVertraege(); return;
  }
  try { const j = await api('contracts'); contracts = j.contracts || []; cancels = j.cancellations || []; } catch { contracts = []; cancels = []; }
  renderVertraege();
}
function renderVertraege() {
  const n = contracts.filter(c => c.status === 'neu').length + cancels.filter(c => c.status === 'neu').length;
  $('#newContracts').textContent = n || '';
  const dt = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const dd = s => s ? s.split('-').reverse().join('.') : '–';
  const eur = v => (+v || 0).toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €';
  const p = $('#p-vertraege');
  p.innerHTML = `<h2>Verträge</h2><p class="hint">Online abgeschlossene Mitgliedschaften. Die Bankdaten stehen nur hier (nicht in der Mail). Bitte in eure Mitgliederverwaltung übernehmen und Status setzen.</p>` +
    (contracts.length ? contracts.map(c => `<div class="ct ${c.status === 'neu' ? 'neu' : ''}" data-id="${esc(c.id)}" data-kind="contract">
      <div class="ct-h2"><b>${esc(c.person.first)} ${esc(c.person.last)}</b><span class="bk-meta">${esc(c.no)} · ${dt(c.created)}</span></div>
      <div class="bk-what"><strong>${esc(c.planName)}</strong> · ${c.months === 1 ? 'Flex' : c.months + ' Monate'} · ${eur(c.price)} / Monat${c.founding ? ' · GRÜNDER' : ''} · Start ${dd(c.start)}</div>
      <details><summary class="mono" style="cursor:pointer;margin-top:8px">Alle Daten</summary>
        <dl class="ct-d"><dt>Geburtsdatum</dt><dd>${dd(c.person.birth)}</dd><dt>Adresse</dt><dd>${esc(c.address.street)}, ${esc(c.address.zip)} ${esc(c.address.city)}</dd>
        <dt>Kontakt</dt><dd>${esc(c.person.email)} ${esc(c.person.phone || '')}</dd>${c.guardian ? `<dt>Vertreten durch</dt><dd>${esc(c.guardian.name)} ${esc(c.guardian.phone || '')}</dd>` : ''}
        <dt>Aufnahmegebühr</dt><dd>${eur(c.joinFee)}</dd><dt>Kontoinhaber</dt><dd>${esc(c.sepa.holder)}</dd>
        <dt>IBAN</dt><dd><span class="iban-r" data-iban="${esc(c.sepa.iban)}">${esc(c.sepa.iban.slice(0, 4))} •••• •••• ${esc(c.sepa.iban.slice(-4))}</span> <button class="b b-ghost b-sm" data-show>zeigen</button></dd>
        <dt>Mandatsreferenz</dt><dd>${esc(c.mandate)}</dd><dt>Häkchen</dt><dd>${Object.entries(c.consents || {}).filter(([, v]) => v).map(([k]) => k).join(', ')}</dd>
        <dt>Unterschrift</dt><dd class="ct-sig"><button class="b b-ghost b-sm" data-sig>Anzeigen</button></dd></dl></details>
      <div class="st">${CSTATI.map(([v, l]) => `<button class="${c.status === v ? 'on' : ''}" data-st="${v}">${l}</button>`).join('')}</div>
      <div class="row"><a class="b b-sm" href="mailto:${esc(c.person.email)}?subject=${encodeURIComponent('Deine Mitgliedschaft ' + c.no)}">E-Mail</a><button class="b b-sm" data-print>Drucken</button><span class="sp"></span><button class="b b-red b-sm" data-del>Löschen</button></div>
    </div>`).join('') : '<div class="empty">Noch keine Verträge.</div>') +
    `<h2 style="margin-top:30px">Kündigungen</h2><p class="hint">Über den Kündigungsbutton eingegangen. Die Person hat automatisch eine Eingangsbestätigung bekommen. Bitte das genaue Vertragsende zurückmelden.</p>` +
    (cancels.length ? cancels.map(k => `<div class="ct ${k.status === 'neu' ? 'neu' : ''}" data-id="${esc(k.id)}" data-kind="cancel">
      <div class="ct-h2"><b>${esc(k.name)}</b><span class="bk-meta">${esc(k.id)} · ${dt(k.created)}</span></div>
      <div class="bk-what"><strong>${k.type === 'ordentlich' ? 'Ordentlich' : 'Außerordentlich'}</strong> · zum ${k.when === 'naechst' ? 'nächstmöglichen Zeitpunkt' : dd(k.date)}${k.no ? ' · Vertrag ' + esc(k.no) : ''}</div>
      <div class="bk-meta">${esc(k.email)}${k.birth ? ' · geb. ' + dd(k.birth) : ''}${k.reason ? ` · Grund: „${esc(k.reason)}“` : ''}</div>
      <div class="st">${KSTATI.map(([v, l]) => `<button class="${k.status === v ? 'on' : ''}" data-st="${v}">${l}</button>`).join('')}</div>
      <div class="row"><a class="b b-sm" href="mailto:${esc(k.email)}?subject=${encodeURIComponent('Deine Kündigung ' + k.id)}">Antworten</a><span class="sp"></span><button class="b b-red b-sm" data-del>Löschen</button></div>
    </div>`).join('') : '<div class="empty">Keine Kündigungen.</div>');
  p.onclick = async e => {
    const card = e.target.closest('.ct'); if (!card) return;
    const id = card.dataset.id, kind = card.dataset.kind, list = kind === 'cancel' ? cancels : contracts, x = list.find(y => y.id === id);
    if (e.target.closest('[data-show]')) { const s = card.querySelector('[data-iban]'); s.textContent = s.dataset.iban.replace(/(.{4})/g, '$1 ').trim(); e.target.remove(); return; }
    if (e.target.closest('[data-sig]')) { try { const j = DEMO ? { img: '' } : await api('signature', { id }); e.target.closest('dd').innerHTML = j.img ? `<img src="${j.img}" alt="Unterschrift">` : 'nicht vorhanden'; } catch (z) { toast(z.message, true); } return; }
    if (e.target.closest('[data-print]')) { card.querySelector('details').open = true; const w = card.cloneNode(true); document.body.classList.add('printing'); const box = document.createElement('div'); box.className = 'print-one'; box.appendChild(w); document.body.appendChild(box); print(); box.remove(); document.body.classList.remove('printing'); return; }
    const st = e.target.closest('[data-st]');
    if (st) { try { await api('contractUpd', { kind, id, status: st.dataset.st }); x.status = st.dataset.st; renderVertraege(); toast('Gespeichert ✓'); } catch (z) { toast(z.message, true); } return; }
    if (e.target.closest('[data-del]')) {
      if (!confirm(`${kind === 'cancel' ? 'Kündigung' : 'Vertrag'} von ${x.name || x.person.first + ' ' + x.person.last} endgültig löschen? Das kann nicht rückgängig gemacht werden.`)) return;
      try { await api('contractUpd', { kind, id, delete: true }); list.splice(list.indexOf(x), 1); renderVertraege(); toast('Gelöscht'); } catch (z) { toast(z.message, true); }
    }
  };
}
setInterval(() => { if (!$('#app').hidden) loadContracts(); }, 180000);
