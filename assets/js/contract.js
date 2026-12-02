// Online-Mitgliedsvertrag in 5 Schritten: Tarif → Du → Adresse → Zahlung (SEPA) → Prüfen & Unterschreiben
import { loadData, now, esc, applyLaunch, launchInfo, fmtDate, key, pad } from './data.js';
import { mountChrome, initChrome, ARR } from './chrome.js';
import { durLabel, durLong, planPrice } from './components.js';
import { initWarp } from './warp.js';

mountChrome('mitglied');
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let D = null, PRE = false, L = null;
const st = { step: 1, plan: null, m: 12, start: '', p: {}, a: {}, g: {}, sepa: {}, c: {}, sig: '' };
const eur = n => (+n || 0).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';
const dDE = s => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
const addMonths = (s, n) => { const [y, m, d] = s.split('-').map(Number); const x = new Date(y, m - 1 + n, d - 1); return key(x); };
function ageAt(birth, at) { if (!birth) return null; const [y, m, d] = birth.split('-').map(Number), [Y, M, DD] = at.split('-').map(Number); let a = Y - y; if (M < m || (M === m && DD < d)) a--; return a; }
export function ibanOk(raw) {
  const s = String(raw || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  if (s.startsWith('DE') && s.length !== 22) return false;
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
  let mod = 0; for (const ch of r) mod = (mod * 10 + +ch) % 97;
  return mod === 1;
}
const ibanFmt = s => String(s || '').replace(/\s+/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();
const ibanMask = s => { const x = String(s || '').replace(/\s+/g, '').toUpperCase(); return x ? `${x.slice(0, 4)} •••• •••• ${x.slice(-4)}` : ''; };
const minor = () => { const a = ageAt(st.p.birth, st.start || key(now())); return a != null && a < 18; };

(async () => {
  D = await loadData();
  if (!D) { document.documentElement.classList.remove('js-wait'); return; }
  L = applyLaunch(D); PRE = L.pre;
  initChrome(D);
  const q = new URLSearchParams(location.search);
  st.plan = D.prices.plans.find(p => p.id === q.get('plan')) || D.prices.plans.find(p => p.featured) || D.prices.plans[0];
  const qm = +q.get('m'); st.m = D.prices.durations.includes(qm) ? qm : (D.prices.durations.includes(12) ? 12 : D.prices.durations[0]);
  st.start = PRE ? key(L.at) : key(now());
  render(); initWarp();
  $('#mwSteps').addEventListener('click', e => { const li = e.target.closest('li'); if (li && +li.dataset.s < st.step) go(+li.dataset.s); });
})();

function price() { const pr = planPrice(st.plan, st.m, PRE); return { ...pr, fee: +(PRE ? D.prices.joinFeeFounding : D.prices.joinFee) || 0 }; }

function side() {
  const pr = price(), end = addMonths(st.start, st.m);
  const html = `<div class="mw-sum">
    <div class="mc-top mono"><span>DEIN VERTRAG</span>${PRE ? '<span class="mc-badge f">Gründer</span>' : ''}</div>
    <h3>${esc(st.plan.name)}</h3>
    <dl><div><dt>Laufzeit</dt><dd>${esc(durLong(st.m))}</dd></div>
      <div><dt>Start</dt><dd>${dDE(st.start)}${PRE ? ' · Eröffnung' : ''}</dd></div>
      ${st.m > 1 ? `<div><dt>Mindestlaufzeit bis</dt><dd>${dDE(end)}</dd></div>` : ''}
      <div><dt>Aufnahmegebühr</dt><dd>${pr.fee ? eur(pr.fee) : '0 €'}</dd></div>
      <div><dt>Zahlung</dt><dd>SEPA-Lastschrift, monatlich</dd></div></dl>
    <div class="tot"><span>Monatsbeitrag${pr.was ? `<br><s>statt ${eur(pr.was)}</s>` : ''}</span><b>${eur(pr.now)}</b></div>
  </div>
  <p class="mw-note">Erst testen? <a href="./#probetraining" style="color:var(--cy)">Probetraining ist kostenlos.</a> Fragen? <a class="js-wa" href="#" style="color:var(--cy)">WhatsApp</a></p>`;
  $('#mwSide').innerHTML = html;
  return html;
}
const mini = () => { const pr = price(); return `<div class="mw-mini mono"><b>${esc(st.plan.name)}</b><span>${esc(durLabel(st.m))}</span><span>${eur(pr.now)} / Monat</span></div>`; };

function fld(name, label, val, opt = {}) {
  const req = opt.req !== false;
  return `<label class="mw-f ${opt.w2 ? 'w2' : ''}" data-f="${name}"><span>${label}${req ? ' <i>*</i>' : ''}</span>${opt.select
    ? `<select name="${name}">${opt.select.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
    : `<input name="${name}" type="${opt.type || 'text'}" value="${esc(val || '')}" ${opt.ac ? `autocomplete="${opt.ac}"` : ''} ${opt.im ? `inputmode="${opt.im}"` : ''} ${opt.min ? `min="${opt.min}"` : ''} ${opt.max ? `max="${opt.max}"` : ''} ${opt.ph ? `placeholder="${esc(opt.ph)}"` : ''} maxlength="${opt.ml || 120}">`}${opt.after || ''}</label>`;
}

function render() {
  const f = $('#mwForm'), s = st.step;
  $$('#mwSteps li').forEach(li => { li.classList.toggle('on', +li.dataset.s === s); li.classList.toggle('done', +li.dataset.s < s); });
  let h = mini();
  if (s === 1) {
    h += `<div class="mw-panel on"><h2 class="mw-ph"><small>SCHRITT 01 / 05</small>Tarif wählen</h2>
      <div class="mw-plans">${D.prices.plans.map(p => { const pr = planPrice(p, st.m, PRE); return `<button type="button" class="mw-plan ${p.id === st.plan.id ? 'on' : ''}" data-plan="${esc(p.id)}"><b>${esc(p.name)}</b><small>${esc(p.desc || '')}</small><span class="pr">${pr.now} €<span>/ Monat</span>${pr.was ? `<s>statt ${pr.was} €</s>` : ''}</span></button>`; }).join('')}</div>
      <div class="mw-durs">${D.prices.durations.map(m => `<button type="button" class="mw-dur ${m === st.m ? 'on' : ''}" data-m="${m}"><b>${esc(durLabel(m))}</b><small>${m === 1 ? 'monatlich' : 'Laufzeit'}</small></button>`).join('')}</div>
      ${PRE ? `<p class="mw-note"><b>Start zur Eröffnung am ${fmtDate(L.at)}.</b> Vorher wird nichts abgebucht.</p>`
        : `<div class="mw-grid">${fld('start', 'Startdatum', st.start, { type: 'date', min: key(now()), w2: true })}</div>`}
      <div class="mw-err" id="mwErr"></div>
      <div class="mw-nav"><button type="button" class="btn btn-cy" data-next>Weiter ${ARR}</button></div></div>`;
  }
  if (s === 2) {
    const P = st.p;
    h += `<div class="mw-panel on"><h2 class="mw-ph"><small>SCHRITT 02 / 05</small>Wer trainiert?</h2>
      <div class="mw-grid">${fld('first', 'Vorname', P.first, { ac: 'given-name' })}${fld('last', 'Nachname', P.last, { ac: 'family-name' })}
      ${fld('birth', 'Geburtsdatum', P.birth, { type: 'date', ac: 'bday', w2: true, max: key(now()) })}
      ${fld('email', 'E-Mail', P.email, { type: 'email', ac: 'email', w2: true, im: 'email' })}
      ${fld('phone', 'Telefon', P.phone, { type: 'tel', ac: 'tel', w2: true, req: false })}</div>
      <div class="mw-err" id="mwErr"></div>
      <div class="mw-nav"><button type="button" class="btn btn-line mw-prev" data-prev aria-label="zurück">←</button><button type="button" class="btn btn-cy" data-next>Weiter ${ARR}</button></div></div>`;
  }
  if (s === 3) {
    const A = st.a, G = st.g, mn = minor();
    h += `<div class="mw-panel on"><h2 class="mw-ph"><small>SCHRITT 03 / 05</small>Adresse</h2>
      <div class="mw-grid">${fld('street', 'Straße und Hausnummer', A.street, { ac: 'street-address', w2: true })}
      ${fld('zip', 'PLZ', A.zip, { ac: 'postal-code', im: 'numeric', ml: 10 })}${fld('city', 'Ort', A.city, { ac: 'address-level2' })}</div>
      ${mn ? `<p class="mw-note"><b>Unter 18:</b> Ein Elternteil oder eine erziehungsberechtigte Person schließt den Vertrag ab und unterschreibt.</p>
        <div class="mw-grid">${fld('gname', 'Name Erziehungsberechtigte/r', G.name, { w2: true })}${fld('gphone', 'Telefon Erziehungsberechtigte/r', G.phone, { type: 'tel', w2: true, req: false })}</div>` : ''}
      <div class="mw-err" id="mwErr"></div>
      <div class="mw-nav"><button type="button" class="btn btn-line mw-prev" data-prev aria-label="zurück">←</button><button type="button" class="btn btn-cy" data-next>Weiter ${ARR}</button></div></div>`;
  }
  if (s === 4) {
    const S = st.sepa, holder = S.holder ?? (minor() ? st.g.name : `${st.p.first || ''} ${st.p.last || ''}`.trim());
    const C = D.contract || {};
    h += `<div class="mw-panel on"><h2 class="mw-ph"><small>SCHRITT 04 / 05</small>Lastschrift</h2>
      <div class="mw-grid">${fld('holder', 'Kontoinhaber/in', holder, { w2: true, ac: 'cc-name' })}
      ${fld('iban', 'IBAN', ibanFmt(S.iban), { w2: true, ph: 'DE00 0000 0000 0000 0000 00', ml: 42, after: '<em class="ok" id="ibanSt"></em>' })}
      ${fld('bic', 'BIC (optional)', S.bic, { req: false, ml: 11 })}</div>
      <p class="mw-note"><b>SEPA-Lastschriftmandat.</b> Ich ermächtige ${esc(C.company || 'Combat District')} (Gläubiger-ID ${esc(C.creditorId || '')}), Zahlungen von meinem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein Kreditinstitut an, die gezogenen Lastschriften einzulösen. Ich kann innerhalb von acht Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Betrages verlangen. Es gelten dabei die mit meinem Kreditinstitut vereinbarten Bedingungen. Die Mandatsreferenz bekommst du mit der Bestätigung.</p>
      <label class="mw-check"><input type="checkbox" name="mandate" ${st.c.mandate ? 'checked' : ''}> <span>Ich erteile das SEPA-Lastschriftmandat.</span></label>
      <div class="mw-err" id="mwErr"></div>
      <div class="mw-nav"><button type="button" class="btn btn-line mw-prev" data-prev aria-label="zurück">←</button><button type="button" class="btn btn-cy" data-next>Weiter ${ARR}</button></div></div>`;
  }
  if (s === 5) {
    const P = st.p, A = st.a, pr = price(), mn = minor(), early = daysTo(st.start) < 14;
    h += `<div class="mw-panel on"><h2 class="mw-ph"><small>SCHRITT 05 / 05</small>Prüfen & unterschreiben</h2>
      <div class="mw-review">
        <div><h4>Tarif <button type="button" data-goto="1">ändern</button></h4>${esc(st.plan.name)} · ${esc(durLong(st.m))} · <b>${eur(pr.now)} / Monat</b>${pr.fee ? ` · Aufnahme ${eur(pr.fee)}` : ''} · Start ${dDE(st.start)}</div>
        <div><h4>Mitglied <button type="button" data-goto="2">ändern</button></h4>${esc(P.first)} ${esc(P.last)} · geb. ${dDE(P.birth)}<br>${esc(P.email)}${P.phone ? ' · ' + esc(P.phone) : ''}</div>
        <div><h4>Adresse <button type="button" data-goto="3">ändern</button></h4>${esc(A.street)}, ${esc(A.zip)} ${esc(A.city)}${mn ? `<br>Vertreten durch: ${esc(st.g.name)}` : ''}</div>
        <div><h4>Lastschrift <button type="button" data-goto="4">ändern</button></h4>${esc(st.sepa.holder)} · ${esc(ibanMask(st.sepa.iban))}</div>
      </div>
      <label class="mw-check"><input type="checkbox" name="agb" ${st.c.agb ? 'checked' : ''}> <span>Ich akzeptiere die <a href="agb.html" target="_blank">Vertragsbedingungen</a>.</span></label>
      <label class="mw-check"><input type="checkbox" name="widerruf" ${st.c.widerruf ? 'checked' : ''}> <span>Ich habe die <a href="agb.html#widerruf" target="_blank">Widerrufsbelehrung</a> zur Kenntnis genommen.</span></label>
      <label class="mw-check"><input type="checkbox" name="privacy" ${st.c.privacy ? 'checked' : ''}> <span>Ich habe die <a href="datenschutz.html" target="_blank">Datenschutzhinweise</a> gelesen.</span></label>
      ${early ? `<label class="mw-check"><input type="checkbox" name="early" ${st.c.early ? 'checked' : ''}> <span>Ich möchte vor Ablauf der Widerrufsfrist trainieren. Mir ist bekannt, dass ich bei einem Widerruf den Anteil für die bis dahin genutzte Zeit zahle. (optional)</span></label>` : ''}
      <div class="mw-f"><span>Unterschrift ${mn ? 'Erziehungsberechtigte/r' : ''} <i>*</i></span><div class="mw-sig" id="sigBox"><canvas id="sigPad"></canvas><span>Hier mit dem Finger unterschreiben</span><button type="button" id="sigClear">Löschen</button></div></div>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="mw-err" id="mwErr" role="alert"></div>
      <div class="mw-nav"><button type="button" class="btn btn-line mw-prev" data-prev aria-label="zurück">←</button><button type="submit" class="btn btn-cy btn-xl" id="mwGo">Zahlungspflichtig Mitglied werden</button></div>
      <p class="mw-note" style="font-size:11.5px">Mit dem Klick schließt du einen kostenpflichtigen Vertrag über ${eur(pr.now)} pro Monat${st.m > 1 ? ` mit ${st.m} Monaten Mindestlaufzeit` : ''}. Du bekommst sofort eine Bestätigung per E-Mail.</p></div>`;
  }
  f.innerHTML = h; f.dataset.step = s; side();
  if (s === 5) sigPad();
  if (s === 4) ibanLive();
  initChromeLinks();
}
function initChromeLinks() { const s = D.studio; $$('#mwSide .js-wa').forEach(a => { a.href = s.whatsapp ? `https://wa.me/${s.whatsapp}` : 'kontakt.html'; }); }
function daysTo(s) { const [y, m, d] = s.split('-').map(Number), t = now(); return (new Date(y, m - 1, d) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5; }

// ---------- Eingaben ----------
const form = $('#mwForm');
form.addEventListener('click', e => {
  const pl = e.target.closest('[data-plan]'); if (pl) { st.plan = D.prices.plans.find(p => p.id === pl.dataset.plan); render(); return; }
  const du = e.target.closest('[data-m]'); if (du) { st.m = +du.dataset.m; render(); return; }
  if (e.target.closest('[data-next]')) { next(); return; }
  if (e.target.closest('[data-prev]')) { go(st.step - 1); return; }
  const gt = e.target.closest('[data-goto]'); if (gt) { go(+gt.dataset.goto); return; }
});
form.addEventListener('input', e => {
  const n = e.target.name; if (!n) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (['first', 'last', 'birth', 'email', 'phone'].includes(n)) st.p[n] = v;
  else if (['street', 'zip', 'city'].includes(n)) st.a[n] = v;
  else if (n === 'gname') st.g.name = v; else if (n === 'gphone') st.g.phone = v;
  else if (['holder', 'iban', 'bic'].includes(n)) st.sepa[n] = n === 'iban' ? v.replace(/\s+/g, '').toUpperCase() : v;
  else if (['mandate', 'agb', 'widerruf', 'privacy', 'early'].includes(n)) st.c[n] = v;
  else if (n === 'start') { st.start = v; side(); }
  e.target.closest('.mw-f')?.classList.remove('bad');
});
form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && st.step < 5) { e.preventDefault(); next(); } });
function go(n) { st.step = Math.max(1, Math.min(5, n)); render(); scrollTo({ top: 0, behavior: 'smooth' }); }
function bad(names, msg) { names.forEach(n => form.querySelector(`[data-f="${n}"]`)?.classList.add('bad')); $('#mwErr').textContent = msg; return false; }
function check(s) {
  if (s === 1) {
    if (!PRE && (!st.start || st.start < key(now()))) return bad(['start'], 'Bitte ein Startdatum ab heute wählen.');
    return true;
  }
  if (s === 2) {
    const P = st.p, miss = ['first', 'last', 'birth', 'email'].filter(k => !(P[k] || '').trim());
    if (miss.length) return bad(miss, 'Bitte alle Pflichtfelder ausfüllen.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(P.email)) return bad(['email'], 'Die E-Mail sieht nicht richtig aus.');
    const a = ageAt(P.birth, st.start);
    if (a == null || a < 3 || a > 100) return bad(['birth'], 'Bitte das Geburtsdatum prüfen.');
    if (st.plan.kids && (a < 6 || a > 15)) return bad(['birth'], 'Der Tarif Kids & Teens ist für 6 bis 15 Jahre. Bitte einen anderen Tarif wählen.');
    const min = +(D.contract && D.contract.minAge) || 16;
    if (!st.plan.kids && a < min) return bad(['birth'], `Erwachsenen-Tarife ab ${min} Jahren. Für Jüngere gibt es Kids & Teens.`);
    return true;
  }
  if (s === 3) {
    const A = st.a, miss = ['street', 'zip', 'city'].filter(k => !(A[k] || '').trim());
    if (minor() && !(st.g.name || '').trim()) miss.push('gname');
    if (miss.length) return bad(miss, 'Bitte alle Pflichtfelder ausfüllen.');
    if (!/^\d{5}$/.test(A.zip.trim())) return bad(['zip'], 'Die PLZ hat fünf Ziffern.');
    return true;
  }
  if (s === 4) {
    const S = st.sepa;
    if (S.holder == null) S.holder = form.querySelector('[name=holder]').value;
    if (!(S.holder || '').trim()) return bad(['holder'], 'Wer ist Kontoinhaber/in?');
    if (!ibanOk(S.iban)) return bad(['iban'], 'Die IBAN stimmt nicht. Bitte prüfen.');
    if (!st.c.mandate) return bad([], 'Bitte das Lastschriftmandat bestätigen.');
    return true;
  }
  return true;
}
function next() { if (check(st.step)) go(st.step + 1); }
function ibanLive() {
  const i = form.querySelector('[name=iban]'), o = $('#ibanSt');
  const upd = () => { const v = i.value.replace(/\s+/g, ''); o.className = v.length < 15 ? '' : ibanOk(v) ? 'ok' : 'no'; o.textContent = v.length < 15 ? '' : ibanOk(v) ? '✓ IBAN gültig' : '✕ IBAN prüfen'; };
  i.addEventListener('input', () => { const p = i.selectionStart, before = i.value.length; i.value = ibanFmt(i.value); const d = i.value.length - before; i.setSelectionRange(p + Math.max(0, d), p + Math.max(0, d)); upd(); });
  upd();
}

// ---------- Unterschrift ----------
let sigDirty = false;
function sigPad() {
  const c = $('#sigPad'), box = $('#sigBox'), g = c.getContext('2d');
  const fit = () => { const r = box.getBoundingClientRect(), k = devicePixelRatio || 1; c.width = r.width * k; c.height = r.height * k; g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#f3f7f7'; g.lineWidth = 2.4; sigDirty = false; st.sig = ''; };
  fit();
  let drawing = false, lx = 0, ly = 0;
  const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', e => { drawing = true; c.setPointerCapture(e.pointerId); [lx, ly] = pos(e); g.beginPath(); g.arc(lx, ly, 1.2, 0, 7); g.fillStyle = '#f3f7f7'; g.fill(); });
  c.addEventListener('pointermove', e => { if (!drawing) return; const [x, y] = pos(e); g.beginPath(); g.moveTo(lx, ly); g.quadraticCurveTo(lx, ly, (lx + x) / 2, (ly + y) / 2); g.lineTo(x, y); g.stroke(); lx = x; ly = y; sigDirty = true; box.classList.add('on'); });
  const end = () => { if (!drawing) return; drawing = false; if (sigDirty) st.sig = c.toDataURL('image/png'); };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  $('#sigClear').addEventListener('click', () => { fit(); box.classList.remove('on'); });
}

// ---------- Abschicken ----------
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (st.step !== 5) return;
  const err = $('#mwErr');
  if (!st.c.agb || !st.c.widerruf || !st.c.privacy) { err.textContent = 'Bitte die drei Häkchen setzen.'; return; }
  if (!st.sig) { err.textContent = 'Bitte unterschreiben.'; return; }
  err.textContent = '';
  const go = $('#mwGo'); go.disabled = true; go.textContent = 'Wird abgeschlossen …';
  const pr = price();
  const payload = { plan: st.plan.id, months: st.m, start: st.start, pre: PRE, shownPrice: pr.now, person: st.p, address: st.a, guardian: minor() ? st.g : null,
    sepa: { holder: st.sepa.holder, iban: st.sepa.iban, bic: st.sepa.bic || '' }, consents: { ...st.c }, signature: st.sig, website: form.querySelector('[name=website]').value };
  let ok = false, demo = false, j = {};
  try { const r = await fetch('api.php?a=contract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); j = await r.json().catch(() => ({})); ok = r.ok && j.ok; demo = r.status === 404 || r.status === 405; } catch {}
  if (demo) { ok = true; j = { no: 'CD-VORSCHAU', mandate: 'CD-VORSCHAU' }; }
  if (!ok) { go.disabled = false; go.textContent = 'Zahlungspflichtig Mitglied werden'; err.textContent = j.error || 'Das hat nicht geklappt. Bitte nochmal versuchen oder uns per WhatsApp schreiben.'; return; }
  done(j, demo);
});
function done(j, demo) {
  $$('#mwSteps li').forEach(li => { li.classList.remove('on'); li.classList.add('done'); });
  const P = st.p, pr = price();
  $('#mwForm').innerHTML = `<div class="mw-panel on mw-done">
    <span class="wt" data-warp=".4">WELCOME</span>
    <h2 class="mw-ph">Willkommen im District, ${esc(P.first)}.</h2>
    <p>${demo ? '<b style="color:var(--y)">Vorschau-Version: Dieser Vertrag wurde NICHT abgeschlossen und nichts gespeichert.</b><br>' : ''}Vertragsnummer <b>${esc(j.no)}</b> · Mandatsreferenz <b>${esc(j.mandate)}</b><br>Die Bestätigung mit allen Daten ist unterwegs an ${esc(P.email)}.</p>
    <p>${PRE ? `Deine Mitgliedschaft startet zur Eröffnung am <b>${fmtDate(L.at)}</b>.` : `Start: <b>${dDE(st.start)}</b>. Bring Sportkleidung, Wasser und Handtuch mit.`}</p>
    <div><button type="button" class="btn btn-cy" id="mwPrint">Vertrag als PDF speichern</button><a class="btn btn-line" href="./">Zur Startseite</a></div></div>`;
  initWarp($('#mwForm'));
  $('#mwPrint').addEventListener('click', () => printDoc(j, pr));
}
function printDoc(j, pr) {
  const P = st.p, A = st.a, C = D.contract || {}, t = now();
  let el = $('#printDoc'); if (!el) { el = document.createElement('div'); el.id = 'printDoc'; el.className = 'print-doc'; document.body.appendChild(el); }
  el.innerHTML = `<img src="assets/img/logo.webp" alt="" style="width:180px;filter:invert(1) hue-rotate(180deg)"><h1>Mitgliedsvertrag ${esc(j.no)}</h1>
    <p>Abgeschlossen online am ${pad(t.getDate())}.${pad(t.getMonth() + 1)}.${t.getFullYear()} um ${pad(t.getHours())}:${pad(t.getMinutes())} Uhr</p>
    <table><tr><th>Mitglied</th><td>${esc(P.first)} ${esc(P.last)}, geb. ${dDE(P.birth)}</td></tr><tr><th>Anschrift</th><td>${esc(A.street)}, ${esc(A.zip)} ${esc(A.city)}</td></tr>
    <tr><th>Kontakt</th><td>${esc(P.email)} ${esc(P.phone || '')}</td></tr>${minor() ? `<tr><th>Vertreten durch</th><td>${esc(st.g.name)}</td></tr>` : ''}
    <tr><th>Tarif</th><td>${esc(st.plan.name)}${PRE ? ' (Gründer-Preis)' : ''}</td></tr><tr><th>Laufzeit</th><td>${esc(durLong(st.m))}, Start ${dDE(st.start)}</td></tr>
    <tr><th>Monatsbeitrag</th><td>${eur(pr.now)}</td></tr><tr><th>Aufnahmegebühr</th><td>${pr.fee ? eur(pr.fee) : '0 €'}</td></tr>
    <tr><th>SEPA-Mandat</th><td>${esc(st.sepa.holder)}, ${esc(ibanMask(st.sepa.iban))}, Mandatsreferenz ${esc(j.mandate)}, Gläubiger-ID ${esc(C.creditorId || '')}</td></tr></table>
    <p>${esc(C.noticeText || '')}</p><p>Widerrufsbelehrung: siehe ${location.origin}${location.pathname.replace(/[^/]*$/, '')}agb.html#widerruf</p>
    ${st.sig ? `<p>Unterschrift:</p><img src="${st.sig}" alt="Unterschrift" style="height:80px;background:#111;padding:6px">` : ''}`;
  window.print();
}
