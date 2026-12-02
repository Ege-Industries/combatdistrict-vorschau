// Scroll-Animationen für alle Seiten: Wort-Einflug, Cyber-Labels, gestaffelte Karten, Parallax, Tempo-Verzerrung
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const HEADS = '.sh-h, .pg-h, .book-h, .octa-h, .plan-h, .faq-h, .ctc-h, .dz-name, .mw-h';
// Container → Kinder gestaffelt
const GROUPS = [
  ['.chapters', 'up'], ['.fd-cards', 'flip'], ['.tickets', 'print'], ['.crew-perks', 'left'], ['.crew-steps', 'up'], ['.extras', 'up'],
  ['.hours tbody', 'left'], ['#faqList', 'left'], ['.ctc-btns', 'pop'], ['.ftr-cols', 'up'], ['.ftr-social', 'up'], ['.plan-days', 'right'],
  ['.dur-sw', 'pop'], ['.book-alt', 'up'], ['.pg-list', 'left'], ['.dz-points', 'left'], ['.dz-when', 'left'], ['.values', 'up'],
  ['.tm-grid', 'flip'], ['.gal-grid', 'pop'], ['.kp-list', 'up'], ['.pg-chips', 'up'], ['.cb-btns', 'up'], ['.ct-chips', 'pop'], ['.lg-list', 'up']
];
const SINGLES = [
  ['.story-lede', 'up'], ['.fd-detail', 'up'], ['.contract', 'contract'], ['.plan-live', 'right'], ['.plan-foot', 'up'], ['.plan-ctrl', 'up'],
  ['.book-sub', 'up'], ['.ctc-status', 'left'], ['.ctc-map', 'pop'], ['.crew-count', 'pop'], ['.crew-small', 'up'], ['.faq details', 'left'],
  ['.pg-lede', 'up'], ['.dz-photo', 'pop'], ['.dz-card', 'up'], ['.dz-tag', 'left'], ['.dz-text', 'up'], ['.dz-n', 'pop'], ['.mission-q', 'up'],
  ['.cb-h', 'up'], ['.prices-head .dur', 'right']
];
const PAR = [['.ctc-map', 26]];
const PARX = [['.story-bg', -70], ['.ftr-word', 90], ['.cb-h', 50], ['.pg-h', -36]];

function splitWords(el) {
  if (el.dataset.split) return; el.dataset.split = '1';
  let i = 0;
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        if (!n.textContent.trim()) return;
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          const w = document.createElement('span'), inner = document.createElement('span');
          w.className = 'sw-w'; inner.className = 'sw-i'; inner.textContent = p; inner.style.setProperty('--wi', i++);
          w.appendChild(inner); frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.matches('svg, br, .sw-w, .wt')) walk(n);
    });
  };
  walk(el);
}

function scramble(el) {
  const tn = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).pop(); if (!tn) return;
  const final = tn.textContent, chars = '!<>-_/[]{}=+*^?#01ABCDEFXZ';
  let f = 0; const total = 20;
  (function tick() {
    f++;
    tn.textContent = [...final].map((c, i) => (c === ' ' || i < final.length * f / total) ? c : chars[Math.random() * chars.length | 0]).join('');
    if (f < total) requestAnimationFrame(tick); else tn.textContent = final;
  })();
}

function countUp(b) {
  const m = b.textContent.trim().match(/^(\d+)(.*)$/); if (!m) return;
  const to = +m[1], suf = m[2], t0 = performance.now();
  (function tick(n) { const p = Math.min(1, (n - t0) / 1300); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 4))) + suf; if (p < 1) requestAnimationFrame(tick); })(t0);
}

let started = false;
export function initAnim(root = document) {
  if (reduce) return;
  const html = document.documentElement;
  html.classList.add('anim-on');

  const io = new IntersectionObserver(entries => {
    let k = 0;
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target; io.unobserve(el);
      el.style.setProperty('--i', Math.min(k++, 9));
      el.classList.add('in');
      if (el._onIn) el._onIn();
    });
  }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
  const tag = (el, type) => { if (el._a || el.closest('.octa-card, .hero, .menu, .lb, .mw-form')) return; el._a = 1; el.classList.add('a', 'a-' + type); io.observe(el); };

  root.querySelectorAll(HEADS).forEach(h => { if (h.closest('.hero')) return; splitWords(h); h.classList.add('a-words'); io.observe(h); });
  root.querySelectorAll('.sh-k').forEach(k => { if (k._a) return; tag(k, 'left'); k._onIn = () => scramble(k); });
  GROUPS.forEach(([sel, type]) => root.querySelectorAll(sel).forEach(g => [...g.children].forEach(c => { if (!c.matches('.sw-dots, .sw-btn, .dur-ind, i.dur-ind')) tag(c, type); })));
  SINGLES.forEach(([sel, type]) => root.querySelectorAll(sel).forEach(el => tag(el, type)));
  root.querySelectorAll('.rv').forEach(el => { el.classList.remove('rv'); tag(el, 'up'); });
  root.querySelectorAll('.kp-list b').forEach(b => { b._onIn = () => countUp(b); io.observe(b); });

  // Scan-Strich pro Abschnitt
  const sio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); sio.unobserve(e.target); } }), { threshold: .35 });
  root.querySelectorAll('.scr').forEach(s => sio.observe(s));

  // Fortschrittsbalken im Kopf; Parallax + Tempo-Neigung nur mit Maus (am Handy ruckelt alles, was am Scrollen hängt)
  const hdr = document.getElementById('hdr');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const par = [], heads = fine ? [...root.querySelectorAll('.a-words')] : [];
  if (fine) {
    PAR.forEach(([sel, f]) => root.querySelectorAll(sel).forEach(el => par.push([el, f, '--py'])));
    PARX.forEach(([sel, f]) => root.querySelectorAll(sel).forEach(el => { if (f) par.push([el, f, '--px']); }));
  }
  if (started) return; started = true;
  let lastY = scrollY, vel = 0, ticking = false, lastProg = '', lastSkew = '';
  function frame() {
    ticking = false;
    const y = scrollY, vh = innerHeight; vel = vel * .82 + (y - lastY) * .18; lastY = y;
    const prog = (y / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(3);
    if (hdr && prog !== lastProg) { lastProg = prog; hdr.style.setProperty('--prog', prog); }
    if (fine) {
      const skew = Math.max(-3, Math.min(3, -vel * .07)).toFixed(1) + 'deg';
      if (skew !== lastSkew) { lastSkew = skew; heads.forEach(h => h.style.setProperty('--skew', skew)); }
      const rects = par.map(([el]) => el.getBoundingClientRect());          // erst alles lesen …
      par.forEach(([el, f, prop], i) => {                                     // … dann schreiben
        const r = rects[i]; if (r.bottom < -200 || r.top > vh + 200) return;
        el.style.setProperty(prop, (((r.top + r.height / 2 - vh / 2) / vh) * f).toFixed(1) + 'px');
      });
    }
    if (Math.abs(vel) > .05) { ticking = true; requestAnimationFrame(frame); }
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  frame();
}
