// Gemeinsame Bausteine für Start- und Unterseiten
import { now, DAYS, openState, esc } from './data.js';

export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const nn = i => String(i + 1).padStart(2, '0');

export function observeReveal(root = document) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  root.querySelectorAll('.rv').forEach(x => io.observe(x));
}

export function countUp(root = document) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const b = e.target, to = +b.dataset.count, pre = b.dataset.prefix || '', suf = b.dataset.suffix || '', t0 = performance.now();
    (function tick(n) { const p = Math.min(1, (n - t0) / 1400), v = Math.round(to * (1 - Math.pow(1 - p, 4))); b.textContent = pre + v.toLocaleString('de-DE') + suf; if (p < 1) requestAnimationFrame(tick); })(t0);
  }), { threshold: .6 });
  root.querySelectorAll('[data-count]').forEach(b => io.observe(b));
}

// Wisch-Leisten: Punkte unter der Leiste + Pfeile am Desktop
export function swiper(track) {
  if (!track || track._sw) return; track._sw = true;
  const wrap = track.parentElement;
  const dots = document.createElement('div'); dots.className = 'sw-dots';
  const items = [...track.children];
  dots.innerHTML = items.map((_, i) => `<i data-i="${i}"></i>`).join('');
  wrap.appendChild(dots);
  const prev = document.createElement('button'), next = document.createElement('button');
  prev.className = 'sw-btn prev'; next.className = 'sw-btn next'; prev.innerHTML = '←'; next.innerHTML = '→';
  prev.setAttribute('aria-label', 'zurück'); next.setAttribute('aria-label', 'weiter');
  wrap.append(prev, next);
  const step = () => (items[0] ? items[0].getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 16) : 300);
  prev.onclick = () => track.scrollBy({ left: -step(), behavior: 'smooth' });
  next.onclick = () => track.scrollBy({ left: step(), behavior: 'smooth' });
  dots.onclick = e => { const i = e.target.dataset.i; if (i != null) track.scrollTo({ left: items[+i].offsetLeft - track.offsetLeft, behavior: 'smooth' }); };
  const upd = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0, bd = 1e9;
    items.forEach((it, i) => { const c = it.offsetLeft - track.offsetLeft + it.offsetWidth / 2, dd = Math.abs(c - mid); if (dd < bd) { bd = dd; best = i; } });
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === best));
    prev.disabled = track.scrollLeft < 8; next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 8;
    wrap.classList.toggle('sw-off', track.scrollWidth <= track.clientWidth + 4);
  };
  track.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true });
  addEventListener('resize', upd); setTimeout(upd, 60);
  new IntersectionObserver(es => { if (es[0].isIntersecting) upd(); }).observe(track);
}

// ---------- Galerie mit Vollbild ----------
export function galleryHTML(items, cls = 'gs') {
  return items.map((p, i) => `<figure class="${cls}-i rv" data-i="${i}" style="--r:${((i * 37) % 7 - 3) * .5}deg"><img src="${esc(p.src)}" alt="${esc(p.caption || 'Combat District')}" loading="lazy"><figcaption>${esc(p.caption || '')}</figcaption></figure>`).join('');
}
export function lightbox(items, root) {
  let lb = $('#lb');
  if (!lb) {
    document.body.insertAdjacentHTML('beforeend', `<div class="lb" id="lb" hidden><button class="lb-x" aria-label="Schließen">✕</button><button class="lb-p" aria-label="zurück">←</button><figure><img alt=""><figcaption></figcaption></figure><button class="lb-n" aria-label="weiter">→</button><span class="lb-c mono"></span></div>`);
    lb = $('#lb');
  }
  let cur = 0, list = items;
  const show = i => { cur = (i + list.length) % list.length; lb.querySelector('img').src = list[cur].src; lb.querySelector('figcaption').textContent = list[cur].caption || ''; lb.querySelector('.lb-c').textContent = `${cur + 1} / ${list.length}`; };
  const open = i => { list = items; show(i); lb.hidden = false; document.body.style.overflow = 'hidden'; };
  const close = () => { lb.hidden = true; document.body.style.overflow = ''; };
  lb.querySelector('.lb-x').onclick = close; lb.querySelector('.lb-p').onclick = () => show(cur - 1); lb.querySelector('.lb-n').onclick = () => show(cur + 1);
  lb.onclick = e => { if (e.target === lb) close(); };
  let sx = 0; lb.ontouchstart = e => { sx = e.touches[0].clientX; }; lb.ontouchend = e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); };
  addEventListener('keydown', e => { if (lb.hidden) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'ArrowLeft') show(cur - 1); });
  root.addEventListener('click', e => { const f = e.target.closest('[data-i]'); if (f) open(+f.dataset.i); });
}

// ---------- Preise: Mitgliedskarten mit Laufzeit-Schalter (vor der Eröffnung Gründer-Preise) ----------
export const durLabel = m => +m === 1 ? 'Flex' : `${m} Monate`;
export const durLong = m => +m === 1 ? 'Flex · monatlich kündbar' : `${m} Monate Laufzeit`;
export function planPrice(p, m, pre) { const f = pre && p.founding && p.founding[m]; return { now: +(f || p.prices[m] || 0), was: f ? +p.prices[m] : 0 }; }
export function initPrices(d, root, { pre = false } = {}) {
  const P = d.prices; if (!P || !root) return;
  const sw = root.querySelector('.dur-sw'), ind = root.querySelector('.dur-ind'), tk = root.querySelector('.tickets'), ex = root.querySelector('.extras');
  let cur = P.durations.includes(12) ? 12 : P.durations[P.durations.length - 1];
  sw.insertAdjacentHTML('beforeend', P.durations.map(m => `<button data-m="${m}" role="tab">${durLabel(m)}</button>`).join(''));
  tk.innerHTML = P.plans.map((p, i) => `<article class="mcard ${p.featured ? 'featured' : ''}" data-id="${esc(p.id)}">
    <span class="mc-holo" aria-hidden="true"></span>
    <div class="mc-top mono"><span>CD · ${nn(i)}</span>${p.featured ? '<span class="mc-badge">Beliebt</span>' : ''}${pre ? '<span class="mc-badge f">Gründer</span>' : ''}</div>
    <h3 class="mc-name">${esc(p.name)}</h3><p class="mc-desc">${esc(p.desc || '')}</p>
    ${p.features && p.features.length ? `<ul class="mc-feat">${p.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    <div class="mc-price"><b data-plan="${i}">0</b><span>€<br>/ Monat</span><s data-was="${i}"></s></div>
    <div class="mc-dur mono" data-dur="${i}"></div>
    <a class="btn ${p.featured ? 'btn-cy' : 'btn-line'} mc-cta" data-go="${esc(p.id)}" href="mitglied-werden.html">Diesen Tarif wählen</a>
    <a class="mc-try mono" href="./#probetraining">oder erst gratis testen</a>
    <div class="mc-chip" aria-hidden="true"><i></i><i></i><i></i></div></article>`).join('');
  const fee = pre ? P.joinFeeFounding : P.joinFee;
  if (ex) ex.innerHTML = (P.extras || []).map(x => {
    let v = x.value;
    if (/aufnahme/i.test(x.label) && pre) v = (+P.joinFeeFounding ? P.joinFeeFounding + ' €' : '0 € für Gründer');
    return `<li class="${/kostenlos|gratis|0 €/i.test(v) ? 'free' : ''}"><span>${esc(x.label)}</span><b>${esc(v)}</b></li>`;
  }).join('');
  const vals = P.plans.map(() => 0);
  function set(m, anim = true) {
    cur = m;
    sw.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.m === m));
    const b = sw.querySelector(`[data-m="${m}"]`);
    ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`;
    P.plans.forEach((p, i) => {
      const el = tk.querySelector(`[data-plan="${i}"]`), pr = planPrice(p, m, pre), from = vals[i], to = pr.now, t0 = performance.now();
      vals[i] = to;
      tk.querySelector(`[data-was="${i}"]`).textContent = pr.was ? `statt ${pr.was} €` : '';
      tk.querySelector(`[data-dur="${i}"]`).textContent = durLong(m) + (+fee ? ` · ${fee} € Aufnahme` : ' · 0 € Aufnahme');
      tk.querySelector(`[data-go="${p.id}"]`).href = `mitglied-werden.html?plan=${encodeURIComponent(p.id)}&m=${m}`;
      if (!anim) { el.textContent = to; return; }
      (function tick(n) { const q = Math.min(1, (n - t0) / 700), v = Math.round(from + (to - from) * (1 - Math.pow(1 - q, 3))); el.textContent = v; if (q < 1) requestAnimationFrame(tick); })(t0);
    });
  }
  sw.addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(+b.dataset.m); });
  const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); set(cur); } }, { threshold: .1 });
  io.observe(tk); set(cur, false);
  addEventListener('resize', () => { const b = sw.querySelector('.on'); if (b) { ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; } });
  if (matchMedia('(hover: hover)').matches) tk.querySelectorAll('.mcard').forEach(c => {
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.setProperty('--tx', (x * 10).toFixed(2) + 'deg'); c.style.setProperty('--ty', (-y * 10).toFixed(2) + 'deg'); c.style.setProperty('--hx', `${50 + x * 140}%`); });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--tx', '0deg'); c.style.setProperty('--ty', '0deg'); });
  });
  swiper(tk);
}

// ---------- Öffnungszeiten (kompakt) ----------
export function hoursHTML(d) {
  const t = now();
  return d.studio.hours.map(h => {
    const label = h.days.length > 1 ? `${DAYS[h.days[0]]}–${DAYS[h.days[h.days.length - 1]]}` : DAYS[h.days[0]];
    return `<tr class="${h.days.includes(t.getDay()) ? 'today' : ''}"><td>${label}</td><td>${h.from} – ${h.to}</td></tr>`;
  }).join('');
}
export function statusHTML(d) { const o = openState(d); return { open: o.open, html: `<i></i>${esc(o.label)}` }; }

export function faqHTML(list, pre) { return (list || []).filter(f => !f.when || f.when === 'all' || (f.when === 'pre') === !!pre).map(f => `<details><summary>${esc(f.q)}<i></i></summary><p>${esc(f.a)}</p></details>`).join(''); }

