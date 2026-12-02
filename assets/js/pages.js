// Unterseiten: Training, Kurszeiten, Preise, Über uns, Kontakt, Vertragsbedingungen, Impressum, Datenschutz
import { loadData, now, DAYS, DAYS_LONG, hm, key, addDays, minsOf, matches, cancellation, esc, applyLaunch, launchInfo, refNow, fmtDate, openState } from './data.js';
import { mountChrome, initChrome, WA, IG, ARR } from './chrome.js';
import { $, $$, nn, observeReveal, galleryHTML, lightbox, initPrices, hoursHTML, faqHTML } from './components.js';
import { initPlan } from './plan.js';
import { initAnim } from './anim.js';
import { initWarp } from './warp.js';

const page = document.body.dataset.page;
mountChrome(page);
let PRE = false;
const bookLink = id => `./?d=${encodeURIComponent(id)}#probetraining`;
const SIL = '<svg class="fd-sil" viewBox="0 0 200 260" aria-hidden="true"><path d="M100 30c26 0 44 20 44 48 0 30-18 56-44 56s-44-26-44-56c0-28 18-48 44-48zM20 260c4-62 38-100 80-100s76 38 80 100z"/></svg>';

(async () => {
  const d = await loadData();
  if (!d) { document.documentElement.classList.remove('js-wait'); return; }
  PRE = applyLaunch(d).pre;
  initChrome(d);
  ({ training, kurszeiten, preise, team, kontakt, agb, impressum, datenschutz })[page]?.(d);
  ctaBand(d);
  initWarp();
  observeReveal();
  initAnim();
  if (location.hash) setTimeout(() => { const t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }, 150);
})();

function ctaBand(d) {
  const el = $('#ctaBand'); if (!el) return;
  el.innerHTML = `<div class="sh"><span class="sign">KAPITEL 01</span><span class="sh-k mono">Erstes Probetraining kostenlos</span></div>
    <h2 class="cb-h">Genug gelesen.<br>Komm rein.</h2>
    <div class="cb-btns">
      <a class="btn btn-ink btn-xl" href="./#probetraining">${PRE ? 'Probetraining reservieren' : 'Probetraining buchen'} ${ARR}</a>
      <a class="btn btn-line btn-xl" href="mitglied-werden.html">${PRE ? 'Gründer-Platz sichern' : 'Mitglied werden'}</a>
    </div>`;
}
function timesOf(d, disc) {
  const t = refNow(d), today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return d.schedule.filter(c => matches(disc, c)).sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || hm(a.start) - hm(b.start)).map(c => {
    let k = 0; while ((today.getDay() + k) % 7 !== c.day) k++;
    const dt = addDays(today, k); if (k === 0 && hm(c.end) <= minsOf(t)) dt.setDate(dt.getDate() + 7);
    const x = cancellation(d, c.id, key(dt));
    return `<span class="${x ? 'x' : ''}">${DAYS[c.day]} ${c.start}–${c.end}${c.level && c.level !== 'Alle Level' ? ' · ' + esc(c.level) : ''}</span>`;
  }).join('') || '<span>Termine folgen</span>';
}

// ---------------- Training ----------------
function training(d) {
  $('#dzCount').textContent = d.disciplines.length;
  $('#dzChips').innerHTML = d.disciplines.map(x => `<a href="#d-${x.id}" style="--c:${x.color}">${esc(x.name)}</a>`).join('');
  $('#dzList').innerHTML = d.disciplines.map((x, i) => `<section class="dz scr" id="d-${x.id}" style="--c:${x.color}">
    <span class="dz-n" aria-hidden="true">${nn(i)}</span>
    <div class="dz-l">
      <div class="dz-tag mono"><span class="sign" style="color:var(--c);border-color:var(--c)">${nn(i)} / ${String(d.disciplines.length).padStart(2, '0')}</span>${esc(x.sub || '')}</div>
      <h2 class="dz-name">${esc(x.name)}</h2>
      <p class="dz-sub">${esc(x.tagline || '')}</p>
      <p class="dz-text">${esc(x.text || '')}</p>
    </div>
    <div class="dz-r">
      ${(x.points || []).length ? `<ul class="dz-points">${x.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      <div class="dz-meter mono">Intensität <i>${[1, 2, 3, 4, 5].map(n => `<b class="${n <= (x.intensity || 3) ? 'on' : ''}"></b>`).join('')}</i> ${(x.for || []).map(esc).join(' · ')}</div>
      <div class="dz-when">${timesOf(d, x)}</div>
      <div class="dz-btns"><a class="btn btn-cy" style="background:var(--c);border-color:var(--c)" href="${bookLink(x.id)}">Probetraining ${esc(x.name)} ${ARR}</a></div>
    </div>
  </section>`).join('');
}

// ---------------- Kurszeiten ----------------
function kurszeiten(d) { initPlan(d, { onBook: o => { location.href = `./?d=${encodeURIComponent(o.disc)}#probetraining`; } }); }

// ---------------- Preise ----------------
function preise(d) {
  initPrices(d, $('#preise'), { pre: PRE });
  const C = d.contract || {};
  const faq = [
    { q: 'Wie lange läuft mein Vertrag?', a: C.noticeText || '' },
    { q: 'Wie wird bezahlt?', a: 'Per SEPA-Lastschrift, monatlich im Voraus. Die Kontodaten trägst du direkt im Online-Vertrag ein.' },
    { q: 'Kann ich widerrufen?', a: 'Ja. Du hast 14 Tage Widerrufsrecht ab Vertragsschluss. Die Widerrufsbelehrung steht in den Vertragsbedingungen.' },
    { q: 'Wie kündige ich?', a: 'Über den Button „Verträge hier kündigen“ unten auf jeder Seite, per E-Mail oder schriftlich.' },
    ...(PRE ? [{ q: 'Was ist der Gründer-Preis?', a: 'Wer vor der Eröffnung abschließt, zahlt den Gründer-Preis für die gesamte Laufzeit und keine Aufnahmegebühr. Die Mitgliedschaft startet am Eröffnungstag.' }] : [])
  ];
  $('#faqList').innerHTML = faqHTML(faq, PRE);
}

// ---------------- Über uns ----------------
function team(d) {
  const A = d.about || {};
  if (A.title) $('#abTitle').innerHTML = esc(A.title).replace(/(\S+\.?)$/, '<em>$1</em>');
  $('#abIntro').textContent = A.intro || '';
  $('#msQ').innerHTML = esc(A.mission || '').replace(/(stärker[^.]*)/i, '<em>$1</em>');
  $('#values').innerHTML = (A.values || []).map(v => `<li><b>${esc(v.t)}</b><span>${esc(v.d)}</span></li>`).join('');
  $('#tmGrid').innerHTML = (d.coaches || []).map((c, i) => `<article class="tm">
    <div class="fd-ph">${c.photo ? `<img src="${esc(c.photo)}" alt="${esc(c.name)}" loading="lazy">` : `${SIL}<span class="fd-ph-l mono">FOTO FOLGT</span>`}</div>
    <div><small>${nn(i)} · ${esc(c.role || '')}</small><h3>${esc(c.name)}</h3><p>${esc(c.text || '')}</p>
      ${(c.stats || []).length ? `<dl>${c.stats.map(s => `<dt>${esc(s.k)}</dt><dd>${esc(s.v)}</dd>`).join('')}</dl>` : ''}</div></article>`).join('');
  const G = d.gallery || [], gg = $('#galGrid');
  if (G.length) { gg.innerHTML = galleryHTML(G, 'gal'); lightbox(G, gg); }
  else gg.innerHTML = Array.from({ length: 8 }, (_, i) => `<div class="gal-ph">${i === 0 ? (PRE ? 'Fotos vom Aufbau folgen' : 'Fotos folgen') : `Foto ${nn(i)}`}</div>`).join('');
}

// ---------------- Kontakt ----------------
function kontakt(d) {
  $('#hours').innerHTML = hoursHTML(d);
  const s = d.studio, L = launchInfo(d), cs = $('#ctcStatus');
  if (L.pre) cs.innerHTML = `<i></i>Grand Opening am ${fmtDate(L.at)}${d.launch.time ? ' · ' + d.launch.time + ' Uhr' : ''}`;
  else { const o = openState(d); cs.classList.toggle('open', o.open); cs.innerHTML = `<i></i>${esc(o.label)}`; }
  $('#routeBtn').href = s.mapsUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${s.street} ${s.zip} ${s.city}`)}`;
  const f = $('#msgForm'), err = $('#msgErr');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(f)); fd.consent = !!fd.consent;
    if ((fd.name || '').trim().length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fd.email || '') || (fd.msg || '').trim().length < 5) { err.textContent = 'Bitte Name, E-Mail und Nachricht ausfüllen.'; return; }
    if (!fd.consent) { err.textContent = 'Bitte die Einwilligung ankreuzen.'; return; }
    err.textContent = '';
    let ok = false, demo = false, msg = '';
    try { const r = await fetch('api.php?a=msg', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fd) }); const j = await r.json().catch(() => ({})); ok = r.ok && j.ok; msg = j.error || ''; demo = r.status === 404 || r.status === 405; } catch {}
    if (demo) ok = true;
    if (!ok) { err.textContent = msg || 'Senden hat nicht geklappt. Schreib uns gern per WhatsApp.'; return; }
    if (demo) $('#msgDoneTxt').textContent = 'Vorschau-Version: Die Nachricht wurde NICHT gesendet. Auf der fertigen Website landet sie beim Gym.';
    f.querySelectorAll('.ct-fields, .ct-consent, .ct-go-row').forEach(x => x.hidden = true);
    $('#msgDone').hidden = false;
  });
}

// ---------------- Rechtliches (Platzhalter, vor dem Start prüfen lassen) ----------------
const ph = t => `<span class="ph">${esc(t)}</span>`;
const v = (x, t) => x && !/folgt/i.test(x) ? esc(x) : ph(t);
function addr(d) { const L = d.legal || {}; return `${v(L.company, 'Firmenname')}<br>Inhaber: ${v(L.owner, 'Name')}<br>${v(L.street, 'Straße Nr.')}<br>${v(L.zipCity, 'PLZ Ort')}`; }
function impressum(d) {
  const L = d.legal || {};
  $('#impPage').innerHTML = `<div class="sh"><span class="sign">RECHTLICHES</span></div><h1>Impressum</h1>
    <h2>Angaben gemäß § 5 DDG</h2><p>${addr(d)}</p>
    <h2>Kontakt</h2><p>Telefon: ${v(L.phone, 'Telefonnummer')}<br>E-Mail: ${v(L.email, 'E-Mail')}</p>
    <h2>Umsatzsteuer</h2><p>USt-IdNr.: ${v(L.vat, 'USt-IdNr. (falls vorhanden)')}</p>
    <h2>Verbraucherstreitbeilegung</h2><p>Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
    <p>${ph('Platzhalter. Vor dem Start vollständig ausfüllen und prüfen lassen.')}</p>`;
}
function datenschutz(d) {
  $('#dsPage').innerHTML = `<div class="sh"><span class="sign">RECHTLICHES</span></div><h1>Datenschutz</h1>
    <p>${ph('Platzhalter-Gliederung. Vor dem Start von einer Fachperson vervollständigen lassen.')}</p>
    <h2>Verantwortlich</h2><p>${addr(d)}</p>
    <h2>Hosting</h2><p>Die Website liegt bei ${ph('Hoster, z. B. IONOS SE, Montabaur')}. Beim Aufruf werden technisch nötige Server-Logdaten verarbeitet (Art. 6 Abs. 1 lit. f DSGVO).</p>
    <h2>Schriften und Inhalte</h2><p>Alle Schriften und Programmteile liegen auf unserem eigenen Server. Es werden keine Google-Fonts, kein Tracking und keine Cookies zu Werbezwecken verwendet.</p>
    <h2>Probetraining und Kontaktformular</h2><p>Deine Angaben (Name, Telefon/E-Mail, Wunschtermin, Nachricht) nutzen wir nur, um dein Probetraining oder deine Anfrage zu bearbeiten (Art. 6 Abs. 1 lit. b DSGVO). Anfragen löschen wir nach spätestens 180 Tagen.</p>
    <h2>Mitgliedsvertrag</h2><p>Für den Online-Vertrag verarbeiten wir Name, Geburtsdatum, Anschrift, Kontaktdaten, Bankverbindung (SEPA-Lastschrift) und deine Unterschrift zur Durchführung des Vertrags (Art. 6 Abs. 1 lit. b DSGVO) und bewahren sie nach den gesetzlichen Fristen auf (Art. 6 Abs. 1 lit. c DSGVO, § 147 AO, § 257 HGB).</p>
    <h2>Instagram und WhatsApp</h2><p>Links zu Instagram und WhatsApp öffnen die Dienste der Meta Platforms Ireland Ltd. erst nach deinem Klick.</p>
    <h2>Deine Rechte</h2><p>Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch und Beschwerde bei einer Aufsichtsbehörde.</p>`;
}
function agb(d) {
  const C = d.contract || {}, L = d.legal || {};
  $('#agbPage').innerHTML = `<div class="sh"><span class="sign">VERTRAG</span></div><h1>Vertrags&shy;bedingungen</h1>
    <p>${ph('Platzhalter. Vertragsbedingungen und Widerrufsbelehrung vor dem Start von einer Anwältin oder einem Anwalt prüfen lassen.')}</p>
    <h2>Mitgliedschaft</h2><p>${esc(C.terms || '')}</p>
    <h2>Laufzeit und Kündigung</h2><p>${esc(C.noticeText || '')} Gekündigt werden kann online über <a href="kuendigen.html">„Verträge hier kündigen“</a>, per E-Mail an ${v(L.email, 'E-Mail')} oder schriftlich.</p>
    <h2>Zahlung</h2><p>Der Monatsbeitrag wird per SEPA-Lastschrift monatlich im Voraus eingezogen. Gläubiger-ID: ${v(C.creditorId && !/^DE00ZZZ0+$/.test(C.creditorId) ? C.creditorId : '', 'Gläubiger-Identifikationsnummer')}.</p>
    <h2 id="widerruf">Widerrufsbelehrung</h2>
    <p><b>Widerrufsrecht.</b> Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.</p>
    <p>Um Ihr Widerrufsrecht auszuüben, müssen Sie uns (${addr(d).replace(/<br>/g, ', ')}, E-Mail: ${v(L.email, 'E-Mail')}) mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder eine E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist. Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.</p>
    <p><b>Folgen des Widerrufs.</b> Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet. Haben Sie verlangt, dass die Dienstleistungen während der Widerrufsfrist beginnen sollen, so haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.</p>
    <h2>Muster-Widerrufsformular</h2>
    <p>(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)</p>
    <p>An ${addr(d).replace(/<br>/g, ', ')}, E-Mail: ${v(L.email, 'E-Mail')}:<br>Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über die Erbringung der folgenden Dienstleistung: Mitgliedschaft Combat District<br>Bestellt am (*) / erhalten am (*)<br>Name des/der Verbraucher(s)<br>Anschrift des/der Verbraucher(s)<br>Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)<br>Datum<br>(*) Unzutreffendes streichen.</p>`;
}
