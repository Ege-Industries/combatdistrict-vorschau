// Gemeinsamer Rahmen aller Seiten: Kopf, Menü, Fuß mit Kündigungs-Button, Social-Dock, Handy-Leiste
import { now, openState, liveInfo, DAYS, esc, launchInfo, fmtDate } from './data.js';

export const WA = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35m-5.42 7.4h-.01a9.870 9.870 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.890-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.140 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.41z"/></svg>';
export const IG = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="2.6" y="2.6" width="18.8" height="18.8" rx="5.4"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>';
export const PHONE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>';
export const ARR = '<svg class="arr" viewBox="0 0 24 12" aria-hidden="true"><path d="M0 6h21M16 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

const NAV = [
  { l: 'Training', h: 'training.html', k: 'training', sub: [['training.html', 'Alle Disziplinen'], ['kurszeiten.html', 'Kurszeiten'], ['preise.html', 'Preise']] },
  { l: 'Kurszeiten', h: 'kurszeiten.html', k: 'kurszeiten' },
  { l: 'Preise', h: 'preise.html', k: 'preise' },
  { l: 'Über uns', h: 'team.html', k: 'team', sub: [['team.html#mission', 'Mission'], ['team.html#team', 'Die Gründer'], ['team.html#gym', 'Das Gym']] },
  { l: 'Mitglied werden', h: 'mitglied-werden.html', k: 'mitglied' },
  { l: 'Kontakt', h: 'kontakt.html', k: 'kontakt' },
];

export function mountChrome(page) {
  const home = page === 'home';
  const book = home ? '#probetraining' : './#probetraining';
  const nav = NAV.map(n => `<div class="nv ${n.sub ? 'has-sub' : ''}"><a href="${n.h}" class="${n.k === page ? 'on' : ''}">${n.l}${n.sub ? '<i class="nv-c"></i>' : ''}</a>${n.sub ? `<div class="nv-sub">${n.sub.map(([h, l]) => `<a href="${h}">${l}</a>`).join('')}</div>` : ''}</div>`).join('');
  const top = `
<header class="hdr" id="hdr">
  <a class="hdr-logo" href="./" aria-label="Combat District Startseite"><img src="assets/img/logo-sm.webp" alt="Combat District" width="206" height="132" fetchpriority="high"></a>
  <nav class="hdr-nav" aria-label="Hauptnavigation">${nav}</nav>
  <span class="hdr-status mono" id="hdrStatus"><i></i><span>…</span></span>
  <a class="hdr-soc wa js-wa" href="#" target="_blank" rel="noopener" aria-label="WhatsApp" title="WhatsApp schreiben">${WA}</a>
  <a class="hdr-soc ig js-ig" href="#" target="_blank" rel="noopener" aria-label="Instagram" title="Instagram">${IG}</a>
  <a class="btn btn-cy hdr-cta" href="${book}"><span data-when="pre">Probetraining reservieren</span><span data-when="post">Probetraining gratis</span></a>
  <button class="hdr-burger" id="burger" aria-label="Menü öffnen" aria-expanded="false"><i></i><i></i><i></i></button>
</header>
<div class="menu" id="menu" aria-hidden="true">
  <div class="menu-map" aria-hidden="true"></div>
  <nav class="menu-nav">
    <a class="mn-l" href="./"><small>00</small><span>Start</span></a>
    ${NAV.map((n, i) => `<a class="mn-l ${n.k === page ? 'on' : ''}" href="${n.h}"><small>${String(i + 1).padStart(2, '0')}</small><span>${n.l}</span></a>`).join('')}
  </nav>
  <div class="menu-foot">
    <a class="btn btn-cy mn-cta" href="${book}"><span data-when="pre">Probetraining reservieren</span><span data-when="post">Probetraining gratis</span> ${ARR}</a>
    <a class="btn btn-line mn-cta" href="mitglied-werden.html"><span data-when="pre">Gründer-Platz sichern</span><span data-when="post">Mitglied werden</span> ${ARR}</a>
    <div class="menu-soc">
      <a class="soc soc-wa js-wa" href="#" target="_blank" rel="noopener">${WA}<span>WhatsApp</span></a>
      <a class="soc soc-ig js-ig" href="#" target="_blank" rel="noopener">${IG}<span>Instagram</span></a>
      <a class="soc soc-tel js-tel" href="#">${PHONE}<span>Anrufen</span></a>
    </div>
    <span class="menu-live mono" id="menuLive">…</span>
  </div>
</div>`;
  const bottom = `
<footer class="ftr">
  <div class="ftr-fence" aria-hidden="true"></div>
  <a class="ftr-word" href="./" aria-label="Combat District"><span class="wt" data-warp=".5">COMBAT DISTRICT</span><small class="mono">NO RISK, NO STORY.</small></a>
  <div class="ftr-social">
    <a class="ftr-big soc-wa js-wa" href="#" target="_blank" rel="noopener">${WA}<span><small class="mono">WHATSAPP</small>Schreib uns</span></a>
    <a class="ftr-big soc-ig js-ig" href="#" target="_blank" rel="noopener">${IG}<span><small class="mono">INSTAGRAM</small><b class="js-igh">@combatdistrict</b></span></a>
  </div>
  <div class="ftr-cols">
    <div><span class="mono">GYM</span><p>Combat District<br><span class="js-street">Adresse folgt</span><br><span class="js-city"></span><br><a class="js-tel js-telt" href="#">Nummer folgt</a><br><a class="js-mail js-mailt" href="#">info@combat-district.de</a></p></div>
    <div><span class="mono">TRAINING</span><p><a href="training.html">Disziplinen</a><br><a href="kurszeiten.html">Kurszeiten</a><br><a href="preise.html">Preise</a><br><a href="${book}">Probetraining</a></p></div>
    <div><span class="mono">ÜBER UNS</span><p><a href="team.html#mission">Mission</a><br><a href="team.html#team">Die Gründer</a><br><a href="team.html#gym">Das Gym</a><br><a href="kontakt.html">Kontakt</a></p></div>
    <div><span class="mono">MITGLIEDSCHAFT</span><p><a href="mitglied-werden.html">Mitglied werden</a><br><a href="agb.html">Vertragsbedingungen</a><br><a href="agb.html#widerruf">Widerruf</a><br><a href="impressum.html">Impressum</a> · <a href="datenschutz.html">Datenschutz</a></p></div>
  </div>
  <div class="ftr-bot mono"><span>© <span class="js-year">2027</span> COMBAT DISTRICT</span><a class="btn btn-kill" href="kuendigen.html">Verträge hier kündigen</a><a href="admin/" class="ftr-admin">GYM-LOGIN</a></div>
</footer>
<div class="sdock" id="sdock">
  <a class="sd-b soc-wa js-wa" href="#" target="_blank" rel="noopener" aria-label="WhatsApp schreiben">${WA}<span class="sd-l">WhatsApp schreiben</span></a>
  <a class="sd-b soc-ig js-ig" href="#" target="_blank" rel="noopener" aria-label="Instagram">${IG}<span class="sd-l js-igh">@combatdistrict</span></a>
</div>
<div class="mbar" id="mbar"><a class="btn btn-cy" href="${book}"><span data-when="pre">Probetraining</span><span data-when="post">Probetraining gratis</span> ${ARR}</a><a class="btn btn-line mbar-m" href="mitglied-werden.html"><span data-when="pre">Gründer</span><span data-when="post">Mitglied</span></a><a class="mbar-i soc-wa js-wa" href="#" target="_blank" rel="noopener" aria-label="WhatsApp">${WA}</a></div>
<div class="cursor" id="cursor" aria-hidden="true"><i></i><span>HIT</span></div>`;
  document.body.insertAdjacentHTML('afterbegin', top);
  const main = document.querySelector('main');
  main.insertAdjacentHTML('afterend', bottom);
  const ICO = { wa: WA, ig: IG, tel: PHONE, arr: ARR };
  document.querySelectorAll('i[data-ico]').forEach(e => { e.outerHTML = ICO[e.dataset.ico] || ''; });
}

// Links, Live-Status, Menü, Handy-Leiste, Cursor
export function initChrome(d, { home = false } = {}) {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const s = d.studio;
  const waText = encodeURIComponent('Hi Combat District! Ich hätte eine Frage zum Training.');
  $$('.js-tel').forEach(a => { if (s.phone) a.href = 'tel:' + s.phone; else a.removeAttribute('href'); });
  $$('.js-telt').forEach(a => a.textContent = s.phoneDisplay || '');
  $$('.js-wa').forEach(a => { if (!a.id || a.id === 'waConfirm') a.href = s.whatsapp ? `https://wa.me/${s.whatsapp}?text=${waText}` : 'kontakt.html'; if (!s.whatsapp) a.removeAttribute('target'); });
  $$('.js-mail').forEach(a => a.href = 'mailto:' + s.email);
  $$('.js-mailt').forEach(a => a.textContent = s.email);
  $$('.js-ig').forEach(a => a.href = s.instagram || '#');
  $$('.js-igh').forEach(a => a.textContent = s.instagramHandle || 'Instagram');
  $$('.js-street').forEach(e => e.textContent = s.street);
  $$('.js-city').forEach(e => e.textContent = [s.zip, s.city].filter(Boolean).join(' '));
  $$('.js-year').forEach(e => e.textContent = now().getFullYear());

  function live() {
    const t = now(), L = launchInfo(d, t), hs = $('#hdrStatus');
    if (L.pre) {
      hs.classList.remove('open'); hs.classList.add('soon');
      hs.querySelector('span').textContent = `OPENING ${fmtDate(L.at).slice(0, 6)}`;
      $('#menuLive').textContent = `Grand Opening am ${fmtDate(L.at)}${d.launch.time ? ' um ' + d.launch.time + ' Uhr' : ''}`;
      return;
    }
    hs.classList.remove('soon');
    const o = openState(d, t), li = liveInfo(d, t);
    hs.classList.toggle('open', o.open); hs.querySelector('span').textContent = o.short;
    $('#menuLive').textContent = o.label + (li.next ? ` · nächstes Training ${li.next.cls.title} ${DAYS[li.next.date.getDay()]} ${li.next.cls.start}` : '');
  }
  live(); setInterval(live, 30000);

  const burger = $('#burger'), menu = $('#menu');
  burger.addEventListener('click', () => {
    const open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open); burger.setAttribute('aria-expanded', open); menu.setAttribute('aria-hidden', !open);
  });
  menu.addEventListener('click', e => { if (e.target.closest('a')) { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', false); } });

  const hdr = $('#hdr'), mbar = $('#mbar'), first = document.querySelector('main > section');
  const lights = $$('.light'), noBar = $$('.no-mbar');
  let ticking = false;
  function onScroll() {
    ticking = false;
    hdr.classList.toggle('scrolled', scrollY > 30);
    hdr.classList.toggle('on-light', lights.some(x => { const r = x.getBoundingClientRect(); return r.top <= 34 && r.bottom > 34; }));
    const fr = first ? first.getBoundingClientRect() : { bottom: 0 };
    const hide = noBar.some(x => { const r = x.getBoundingClientRect(); return r.top < innerHeight * .8 && r.bottom > innerHeight * .2; });
    mbar.classList.toggle('on', fr.bottom < innerHeight * .5 && !hide);
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  const cur = $('#cursor');
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function loop() { cx += (tx - cx) * .3; cy += (ty - cy) * .3; cur.style.transform = `translate3d(${cx}px,${cy}px,0)`; requestAnimationFrame(loop); })();
  }
}
