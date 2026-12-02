// Kündigungsbutton (§ 312k BGB): Formular → Bestätigungsseite mit „Jetzt kündigen“ → sofortige Eingangsbestätigung
import { loadData, now, esc, applyLaunch, pad } from './data.js';
import { mountChrome, initChrome } from './chrome.js';

mountChrome('kuendigen');
const $ = s => document.querySelector(s);
const st = { step: 1, v: { type: 'ordentlich', when: 'naechst' } };
const dDE = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };

(async () => {
  const D = await loadData();
  if (D) { applyLaunch(D); initChrome(D); } else document.documentElement.classList.remove('js-wait');
  render();
})();

const form = $('#kdForm');
const f = (n, l, o = {}) => `<label class="mw-f ${o.w2 ? 'w2' : ''}" data-f="${n}"><span>${l}${o.req ? ' <i>*</i>' : ''}</span>${o.area ? `<textarea name="${n}" maxlength="1000">${esc(st.v[n] || '')}</textarea>` : `<input name="${n}" type="${o.type || 'text'}" value="${esc(st.v[n] || '')}" ${o.ac ? `autocomplete="${o.ac}"` : ''} maxlength="120">`}</label>`;
function summary() {
  const v = st.v;
  return `<div class="mw-review">
    <div><h4>Wer</h4>${esc(v.name)}${v.birth ? ` · geb. ${dDE(v.birth)}` : ''}<br>${esc(v.email)}${v.no ? ` · Vertrag ${esc(v.no)}` : ''}</div>
    <div><h4>Art</h4>${v.type === 'ordentlich' ? 'Ordentliche Kündigung' : 'Außerordentliche Kündigung'}${v.type !== 'ordentlich' && v.reason ? `<br>Grund: ${esc(v.reason)}` : ''}</div>
    <div><h4>Zum</h4>${v.when === 'naechst' ? 'nächstmöglichen Zeitpunkt' : dDE(v.date)}</div></div>`;
}
function render() {
  const v = st.v;
  if (st.step === 1) form.innerHTML = `
    <div class="mw-grid">${f('name', 'Vor- und Nachname', { req: true, w2: true, ac: 'name' })}${f('email', 'E-Mail für die Bestätigung', { req: true, w2: true, type: 'email', ac: 'email' })}
    ${f('birth', 'Geburtsdatum', { type: 'date' })}${f('no', 'Vertragsnummer (falls zur Hand)')}</div>
    <div class="mw-f"><span>Art der Kündigung</span><div class="ct-seg" data-seg="type"><button type="button" data-v="ordentlich" class="${v.type === 'ordentlich' ? 'on' : ''}">Ordentlich</button><button type="button" data-v="ausserordentlich" class="${v.type !== 'ordentlich' ? 'on' : ''}">Außerordentlich</button></div></div>
    ${v.type !== 'ordentlich' ? f('reason', 'Grund', { area: true, req: true }) : ''}
    <div class="mw-f"><span>Zeitpunkt</span><div class="ct-seg" data-seg="when"><button type="button" data-v="naechst" class="${v.when === 'naechst' ? 'on' : ''}">Nächstmöglich</button><button type="button" data-v="datum" class="${v.when === 'datum' ? 'on' : ''}">Zum Datum</button></div></div>
    ${v.when === 'datum' ? f('date', 'Kündigen zum', { type: 'date', req: true }) : ''}
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="mw-err" id="kdErr" role="alert"></div>
    <button type="submit" class="btn btn-kill">Weiter zur Bestätigung</button>`;
  if (st.step === 2) form.innerHTML = `<h2 class="mw-ph"><small>BITTE PRÜFEN</small>Kündigung bestätigen</h2>${summary()}
    <div class="mw-err" id="kdErr" role="alert"></div>
    <div class="mw-nav"><button type="button" class="btn btn-line mw-prev" data-back aria-label="zurück">←</button><button type="submit" class="btn btn-kill" id="kdGo">Jetzt kündigen</button></div>`;
}
form.addEventListener('input', e => { if (e.target.name) { st.v[e.target.name] = e.target.value; e.target.closest('.mw-f')?.classList.remove('bad'); } });
form.addEventListener('click', e => {
  const b = e.target.closest('[data-seg] button'); if (b) { st.v[b.parentNode.dataset.seg] = b.dataset.v; render(); return; }
  if (e.target.closest('[data-back]')) { st.step = 1; render(); }
});
form.addEventListener('submit', async e => {
  e.preventDefault();
  const v = st.v, err = $('#kdErr');
  const bad = (n, m) => { n.forEach(k => form.querySelector(`[data-f="${k}"]`)?.classList.add('bad')); err.textContent = m; };
  if (st.step === 1) {
    const miss = ['name', 'email'].filter(k => !(v[k] || '').trim());
    if (v.type !== 'ordentlich' && !(v.reason || '').trim()) miss.push('reason');
    if (v.when === 'datum' && !v.date) miss.push('date');
    if (miss.length) return bad(miss, 'Bitte die markierten Felder ausfüllen.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return bad(['email'], 'Die E-Mail sieht nicht richtig aus.');
    st.step = 2; render(); scrollTo({ top: 0, behavior: 'smooth' }); return;
  }
  const go = $('#kdGo'); go.disabled = true; go.textContent = 'Wird gesendet …';
  let ok = false, demo = false, j = {};
  try { const r = await fetch('api.php?a=cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v, website: '' }) }); j = await r.json().catch(() => ({})); ok = r.ok && j.ok; demo = r.status === 404 || r.status === 405; } catch {}
  const t = now();
  if (demo) { ok = true; j = { id: 'VORSCHAU', at: `${pad(t.getDate())}.${pad(t.getMonth() + 1)}.${t.getFullYear()} ${pad(t.getHours())}:${pad(t.getMinutes())}` }; }
  if (!ok) { go.disabled = false; go.textContent = 'Jetzt kündigen'; err.textContent = j.error || 'Senden hat nicht geklappt. Bitte kündige per E-Mail.'; return; }
  form.outerHTML = `<div class="kd-done"><b>Kündigung eingegangen.</b>
    <p>${demo ? '<b style="color:var(--y)">Vorschau-Version: NICHT gesendet.</b><br>' : ''}Eingang: <b>${esc(j.at)}</b> · Nummer <b>${esc(j.id)}</b><br>Die Bestätigung ist unterwegs an ${esc(v.email)}. Das Gym meldet sich mit dem genauen Vertragsende.</p>${summary()}
    <p><button type="button" class="btn btn-line" onclick="print()">Bestätigung speichern</button></p></div>`;
});
