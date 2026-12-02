// Combat District – Startseite
import { loadData, now, DAYS, hm, key, minsOf, openState, liveInfo, matches, cancellation, addDays, esc, launchInfo, applyLaunch, fmtDate, refNow } from './data.js';
import { initPlan } from './plan.js';
import { initBooking } from './booking.js';
import { mountChrome, initChrome } from './chrome.js';
import { initAnim } from './anim.js';
import { initWarp } from './warp.js';
import { observeReveal, countUp, initPrices, hoursHTML, faqHTML } from './components.js';

mountChrome('home');

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const bootBar = $('#bootBar'), bootPct = $('#bootPct');
let shownPct = 0;
const progress = p => { shownPct = Math.max(shownPct, p); bootBar.style.width = shownPct + '%'; bootPct.textContent = String(Math.round(shownPct)).padStart(3, '0') + '%'; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tStart = performance.now();
const mob = () => matchMedia('(max-width: 900px)').matches;

// ---------- Ton (erst nach dem ersten Klick) ----------
const snd = { on: true, ac: null };
function ac() { if (!snd.ac) snd.ac = new (window.AudioContext || window.webkitAudioContext)(); if (snd.ac.state === 'suspended') snd.ac.resume(); return snd.ac; }
function thud(s) {
  if (!snd.on) return;
  try {
    const a = ac(), t = a.currentTime, len = Math.floor(.22 * a.sampleRate), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
    const src = a.createBufferSource(); src.buffer = buf;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 + s * 600;
    const g = a.createGain(); g.gain.value = .5 * s; src.connect(lp).connect(g).connect(a.destination); src.start(t);
    const o = a.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .2);
    const og = a.createGain(); og.gain.setValueAtTime(.8 * Math.min(1, s), t); og.gain.exponentialRampToValueAtTime(.001, t + .3);
    o.connect(og).connect(a.destination); o.start(t); o.stop(t + .32);
  } catch {}
}
function bell() {
  if (!snd.on) return;
  try {
    const a = ac();
    [0, .32].forEach(off => {
      const t = a.currentTime + off;
      [1, 2.76, 5.4].forEach((m, i) => {
        const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 1180 * m;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime([.18, .07, .03][i], t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4 - i * .3);
        o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1.5);
      });
    });
  } catch {}
}

let DATA = null, PRE = false;

(async function boot() {
  progress(8);
  const fonts = Promise.all(['400 80px "League Gothic"', '600 16px Archivo', '500 12px "Martian Mono"'].map(f => document.fonts.load(f))).catch(() => {});
  const data = await loadData();
  progress(45);
  await Promise.race([fonts, sleep(1200)]);   // Schriften sind vorgeladen; länger als 1,2 s wartet niemand
  progress(70);
  if (!data) { $('#boot').classList.add('out'); document.body.classList.remove('is-loading'); document.documentElement.classList.remove('js-wait'); return; }
  DATA = data; window.__CD = data;
  PRE = applyLaunch(data).pre;

  initHero(data);
  initChrome(data, { home: true });
  initWarp();
  const booking = initBooking(data, { bell });
  initPlan(data, { onBook: o => booking.prefill(o) });
  initTapes(data);
  initOctaCard(data, booking);
  initFounders(data);
  initCrew(data);
  initPrices(data, $('#preise'), { pre: PRE });
  initContact(data);
  initLive(data);
  observeReveal(); countUp();
  initAnim();
  progress(100);
  // Seite sofort freigeben, der 3D-Boxsack lädt danach im Hintergrund und blendet weich ein
  const wait = 350 - (performance.now() - tStart);
  if (wait > 0) await sleep(wait);
  $('#boot').classList.add('out');
  document.body.classList.remove('is-loading');
  document.body.classList.add('ready');
  $('#top').classList.add('ready');
  setTimeout(() => $('#boot').remove(), 800);

  const logo = new Image(); logo.decoding = 'async'; logo.src = 'assets/img/logo.webp';
  try {
    const [{ initBag }] = await Promise.all([import('./bag.js'), logo.decode().catch(() => {})]);
    const hint = $('#bagHint'); let hx = -1, hy = -1, hr = -1;
    initBag({ canvas: $('#bagCanvas'), hero: $('#top'), anchor: $('#heroStage'), logo, est: String((data.launch || {}).date || '').slice(0, 4),
      fit: mob() ? { cx: .52, cy: .52, h: .78 } : { cx: .55, cy: .6, h: .5 },
      onHit: hitFx, onHover: h => $('#cursor').classList.toggle('hit', h),
      onPos: ({ x, y, r }) => {
        if (hint.classList.contains('gone')) return;
        x = Math.round(x); y = Math.round(y); r = Math.round(r);
        if (x !== hx || y !== hy) { hx = x; hy = y; hint.style.transform = `translate3d(${x}px, ${y}px, 0)`; }
        if (r !== hr) { hr = r; hint.style.setProperty('--br', r + 'px'); }
      } });
    setTimeout(() => hint.classList.add('on'), 1200);
  } catch (e) { console.warn('3D aus', e); }

  lazy($('#disziplinen'), async () => {
    const { initOctagon } = await import('./octagon.js');
    const o = initOctagon({ canvas: $('#octaCanvas'), section: $('#disziplinen'), discs: data.disciplines.slice(0, 8), label: $('#octaLabel'), onActive: i => octaCard(i), logo });
    octaGo = o.goTo;
  });
  const q = new URLSearchParams(location.search).get('d');
  if (q) setTimeout(() => booking.prefill({ disc: q }), 300);
})();

function lazy(el, fn) {
  const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); fn().catch(e => console.warn(e)); } }, { rootMargin: '120% 0px' });
  io.observe(el);
}

// ---------- Hero: Medien-Platz (Video/Bild aus dem Admin), Texte, Countdown ----------
function initHero(d) {
  const H = d.hero || {}, m = H.media;
  if (m) {
    const box = $('#heroMedia');
    box.innerHTML = /\.(mp4|webm|mov)$/i.test(m)
      ? `<video src="${esc(m)}" ${H.poster ? `poster="${esc(H.poster)}"` : ''} muted loop playsinline autoplay preload="auto"></video>`
      : `<img src="${esc(m)}" alt="">`;
    box.classList.add('has');
  }
  if (H.pre) { $('.js-hk-pre').textContent = H.pre.kicker || ''; $('#heroPreTitle').textContent = H.pre.title || ''; $('#heroPreText').textContent = H.pre.text || ''; }
  if (H.post) { $('.js-hk-post').textContent = H.post.kicker || ''; $('#heroPostTitle').textContent = H.post.title || ''; $('#heroPostText').textContent = H.post.text || ''; }
  const L = launchInfo(d);
  $('#hcDate').textContent = `${fmtDate(L.at)}${d.launch.time ? ' · ' + d.launch.time : ''}`;
  $('#hcSpots').textContent = L.spotsLeft; $('#hcSpotsT').textContent = L.spotsTotal;
  $('#hcBar').style.width = (L.spotsTotal ? (1 - L.spotsLeft / L.spotsTotal) * 100 : 0) + '%';
  const units = { d: $('[data-u=d]'), h: $('[data-u=h]'), m: $('[data-u=m]'), s: $('[data-u=s]') };
  const p2 = n => String(n).padStart(2, '0');
  function tick() {
    const li = launchInfo(d);
    if (PRE && li.open) { location.reload(); return; }       // Eröffnung erreicht → Seite schaltet um
    if (!li.pre) return;
    const ms = li.ms, v = { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 };
    for (const k in v) { const t = p2(v[k]); if (units[k].textContent !== t) { units[k].textContent = t; units[k].animate([{ transform: 'translateY(-30%)', opacity: .2, color: '#5de3e6' }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' }); } }
  }
  tick(); setInterval(tick, 1000);
}

// ---------- Treffer-Effekte ----------
let hits = 0, maxN = 0, combo = 0, comboT = 0, hot = false;
const RANKS = [[0, 'LOW RISK'], [600, 'RISKY'], [850, 'HIGH RISK'], [1000, 'NO RISK, NO STORY']];
function hitFx({ x, y, newton, s }) {
  thud(s);
  hits++; maxN = Math.max(maxN, newton);
  const t = performance.now();
  combo = t - comboT < 700 ? combo + 1 : 1; comboT = t;
  $('#hudN').textContent = String(newton).padStart(3, '0');
  $('#hudHits').textContent = String(hits).padStart(2, '0');
  $('#hudMax').textContent = String(maxN).padStart(3, '0');
  $('#hudMeter').style.width = Math.min(100, newton / 11) + '%';
  const box = $('#bagDmg');
  const ring = document.createElement('span'); ring.className = 'impact'; ring.style.left = x + 'px'; ring.style.top = y + 'px'; box.appendChild(ring);
  const n = document.createElement('span'); n.className = 'dmg'; n.style.left = x + 'px'; n.style.top = y + 'px';
  n.innerHTML = `${newton}<small>N</small>`; box.appendChild(n);
  setTimeout(() => { ring.remove(); n.remove(); }, 1100);
  if (s > 1.15) { const h = $('#top'); h.classList.remove('hit-shake'); void h.offsetWidth; h.classList.add('hit-shake'); }
  if (navigator.vibrate) try { navigator.vibrate(s > 1.1 ? 28 : 14); } catch {}
  const cEl = $('#bagCombo');
  if (combo >= 2) { cEl.textContent = `COMBO ×${combo}`; cEl.classList.add('on'); clearTimeout(cEl._t); cEl._t = setTimeout(() => cEl.classList.remove('on'), 900); }
  $('#bagHint').classList.add('gone');
  const rank = RANKS.filter(r => maxN >= r[0]).pop()[1], rk = $('#hudRank');
  if (rk.dataset.r !== rank) { rk.dataset.r = rank; rk.textContent = rank; rk.classList.remove('up'); void rk.offsetWidth; rk.classList.add('up'); }
  if (hits >= 6 && !hot) { hot = true; $('.hero-cta .btn-cy').classList.add('hot'); }
}
$('#sndBtn').addEventListener('click', e => {
  snd.on = !snd.on; e.currentTarget.setAttribute('aria-pressed', snd.on); e.currentTarget.textContent = snd.on ? '♪' : '♪̸';
});

// ---------- Laufbänder ----------
function initTapes(d) {
  const a = $('#tapeA'), b = $('#tapeB'), L = launchInfo(d);
  const A = L.pre ? [...(d.launch.ticker || []), `Opening ${fmtDate(L.at)}`] : [...d.disciplines.map(x => x.name), 'Probetraining gratis'];
  const fill = (el, items) => {
    const one = items.map(t => `<span class="${t.alert ? 'alert' : ''}">${esc(t.text || t)}</span>`).join('');
    el.innerHTML = one; let n = 1;
    while (el.scrollWidth < innerWidth * 2.2 && n < 12) { el.insertAdjacentHTML('beforeend', one); n++; }
    el.insertAdjacentHTML('beforeend', el.innerHTML);
  };
  const bItems = () => {
    if (launchInfo(d).pre) return [...d.disciplines.map(x => x.name), `${L.spotsLeft} Gründer-Plätze frei`];
    const t = now(), li = liveInfo(d, t), tk = key(t), out = [];
    (d.cancellations || []).filter(c => c.date >= tk).slice(0, 4).forEach(c => {
      const cl = d.schedule.find(s => s.id === c.classId); if (!cl) return;
      const dt = new Date(c.date + 'T12:00:00');
      out.push({ text: `Fällt aus: ${cl.title} ${c.date === tk ? 'heute' : DAYS[dt.getDay()] + ' ' + dt.getDate() + '.' + (dt.getMonth() + 1) + '.'} ${cl.start}${c.reason ? ' (' + c.reason + ')' : ''}`, alert: true });
    });
    if (li.running.length) out.push(`Live: ${li.running.map(o => o.cls.title).join(' + ')}`);
    if (li.next) out.push(`Nächstes Training: ${li.next.cls.title} ${DAYS[li.next.date.getDay()]} ${li.next.cls.start}`);
    (d.ticker || []).forEach(x => out.push(x));
    out.push(openState(d, t).label);
    return out;
  };
  fill(a, A); fill(b, bItems());
  setInterval(() => fill(b, bItems()), 60000);
  let xa = 0, xb = 0, last = performance.now(), lastY = scrollY, boost = 0, vis = true, raf = 0;
  // Laufbänder nur bewegen, solange sie zu sehen sind
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } }).observe($('.tapes'));
  function loop(n) {
    if (!vis) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.05, ((n || performance.now()) - last) / 1000); last = n || performance.now();
    const v = scrollY - lastY; lastY = scrollY; boost = boost * .9 + Math.abs(v) * .6;
    const sp = 70 + Math.min(900, boost * 20);
    xa -= sp * dt; xb += sp * .8 * dt;
    const wa = a.scrollWidth / 2, wb = b.scrollWidth / 2;
    if (-xa > wa) xa += wa; if (xb > 0) xb -= wb;
    a.style.transform = `translate3d(${xa}px,0,0)`; b.style.transform = `translate3d(${xb}px,0,0)`;
  }
  raf = requestAnimationFrame(loop);
}

// ---------- Käfig-Karte ----------
let octaGo = null, octaData = null, octaCur = -1;
function initOctaCard(d, booking) {
  octaData = d;
  // Käfig hat 8 Seiten: weniger Disziplinen = kürzere Scroll-Strecke und passende Überschrift
  const K = Math.min(8, d.disciplines.length), sec = $('#disziplinen'), em = $('.octa-h em');
  if (K && K < 8 && sec) { const vh = sec.offsetHeight / innerHeight * 100; sec.style.height = `${100 + (vh - 100) * (K - 1) / 7}vh`; }
  if (em && K !== 8) em.textContent = K === 1 ? '1 Disziplin.' : `${K} Disziplinen.`;
  const nav = $('#octaNav');
  nav.innerHTML = d.disciplines.slice(0, 8).map((x, i) => `<li><button data-i="${i}" style="--c:${x.color}"><i></i>${String(i + 1).padStart(2, '0')}<span> ${esc(x.name)}</span></button></li>`).join('');
  nav.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (octaGo) octaGo(+b.dataset.i); else octaCard(+b.dataset.i); });
  $('#ocCta').addEventListener('click', e => { e.preventDefault(); booking.prefill({ disc: d.disciplines[octaCur].id }); });
  octaCard(0);
}
function octaCard(i) {
  const d = octaData, x = d.disciplines[i]; if (!x || i === octaCur) return;
  octaCur = i;
  const card = $('#octaCard');
  card.style.setProperty('--dc', x.color);
  $('#ocIdx').textContent = `${String(i + 1).padStart(2, '0')}/${String(Math.min(8, d.disciplines.length)).padStart(2, '0')}`;
  $('#ocSub').textContent = x.sub || '';
  $('#ocName').textContent = x.name;
  $('#ocTag').textContent = x.tagline || '';
  $('#ocText').textContent = x.text || '';
  $('#ocMore').href = `training.html#d-${x.id}`;
  const lab = $('#octaLabel'); if (lab) { lab.style.setProperty('--c', x.color); $('#olN').textContent = String(i + 1).padStart(2, '0'); $('#olName').textContent = x.name; lab.classList.remove('pop'); void lab.offsetWidth; lab.classList.add('pop'); }
  const t = refNow(d), today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const cls = d.schedule.filter(c => matches(x, c)).sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || hm(a.start) - hm(b.start));
  $('#ocTimes').innerHTML = cls.map(c => {
    let k = 0; while ((today.getDay() + k) % 7 !== c.day) k++;
    const dt = addDays(today, k);
    if (k === 0 && hm(c.end) <= minsOf(t)) dt.setDate(dt.getDate() + 7);
    const xx = cancellation(d, c.id, key(dt));
    return `<span class="${xx ? 'x' : ''}">${DAYS[c.day]} ${c.start}${c.level && c.level !== 'Alle Level' ? ' · ' + esc(c.level) : ''}</span>`;
  }).join('') || '<span>Termine auf Anfrage</span>';
  $('#ocCtaName').textContent = x.name;
  $$('#octaNav button').forEach(b => b.classList.toggle('on', +b.dataset.i === i));
  card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap');
}

// ---------- Gründer: zwei Karten, Details darunter ----------
const SIL = '<svg class="fd-sil" viewBox="0 0 200 260" aria-hidden="true"><path d="M100 30c26 0 44 20 44 48 0 30-18 56-44 56s-44-26-44-56c0-28 18-48 44-48zM20 260c4-62 38-100 80-100s76 38 80 100z"/></svg>';
function initFounders(d) {
  const C = d.coaches || [], box = $('#fdCards'), det = $('#fdDetail');
  box.innerHTML = C.map((c, i) => `<button class="fd ${i ? '' : 'on'}" data-i="${i}" aria-pressed="${!i}">
    <span class="fd-ph">${c.photo ? `<img src="${esc(c.photo)}" alt="${esc(c.name)}" loading="lazy">` : `${SIL}<span class="fd-ph-l mono">FOTO FOLGT</span>`}<span class="fd-scan"></span></span>
    <span class="fd-n mono">${String(i + 1).padStart(2, '0')}</span>
    <span class="fd-b"><small class="mono">${esc(c.role || '')}</small><b>${esc(c.name)}</b></span></button>`).join('');
  const show = i => {
    const c = C[i]; if (!c) return;
    box.querySelectorAll('.fd').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    det.innerHTML = `<p>${esc(c.text || '')}</p>${(c.stats || []).length ? `<dl>${c.stats.map(s => `<div><dt class="mono">${esc(s.k)}</dt><dd>${esc(s.v)}</dd></div>`).join('')}</dl>` : ''}<a class="btn btn-line" href="team.html#team">Mehr über uns</a>`;
    det.classList.remove('swap'); void det.offsetWidth; det.classList.add('swap');
  };
  box.addEventListener('click', e => { const b = e.target.closest('.fd'); if (b) show(+b.dataset.i); });
  show(0);
  if (matchMedia('(hover: hover)').matches) box.querySelectorAll('.fd').forEach(c => {
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.setProperty('--tx', (x * 10).toFixed(2) + 'deg'); c.style.setProperty('--ty', (-y * 10).toFixed(2) + 'deg'); });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--tx', '0deg'); c.style.setProperty('--ty', '0deg'); });
  });
}

// ---------- Gründer-Plätze ----------
function initCrew(d) {
  const L = launchInfo(d);
  $('#crewLeft').textContent = L.spotsLeft; $('#crewTotal').textContent = L.spotsTotal;
  $('#crewPerks').innerHTML = (d.launch.perks || []).map(p => `<li>${esc(p)}</li>`).join('');
}

// ---------- Kontakt + FAQ ----------
function initContact(d) {
  $('#hours').innerHTML = hoursHTML(d);
  $('#faqList').innerHTML = faqHTML(d.faq, PRE);
  const s = d.studio;
  $('#routeBtn').href = s.mapsUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${s.street} ${s.zip} ${s.city}`)}`;
  // Häuserblöcke der Karte
  const g = $('.mp-blocks'); let h = '';
  if (g.childElementCount) return;
  for (let x = 0; x < 400; x += 44) for (let y = 0; y < 400; y += 44) { if (Math.random() < .28) continue; const w = 30 + Math.random() * 8, hh = 26 + Math.random() * 10; h += `<rect x="${x + 4}" y="${y + 4}" width="${w}" height="${hh}" rx="2"/>`; }
  g.innerHTML = h;
}

// ---------- Live-Status ----------
function initLive(d) {
  function tick() {
    const t = now(), L = launchInfo(d, t), cs = $('#ctcStatus'), hs = $('#heroStatus');
    if (L.pre) { cs.classList.remove('open'); cs.innerHTML = `<i></i>Grand Opening am ${fmtDate(L.at)}${d.launch.time ? ' · ' + d.launch.time + ' Uhr' : ''}`; return; }
    const o = openState(d, t), li = liveInfo(d, t);
    cs.classList.toggle('open', o.open); cs.innerHTML = `<i></i>${esc(o.label)}`;
    hs.classList.toggle('open', o.open);
    hs.innerHTML = `<i></i>${esc(o.label)}${li.running.length ? ` · LIVE: ${esc(li.running[0].cls.title)}` : li.next ? ` · Nächstes: ${esc(li.next.cls.title)} ${DAYS[li.next.date.getDay()]} ${li.next.cls.start}` : ''}`;
  }
  tick(); setInterval(tick, 30000);
}
