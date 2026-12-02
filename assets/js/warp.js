// Logo-Schrift: Buchstaben in der Mitte gestaucht, außen hoch (wie das COMBAT-DISTRICT-Logo).
// <span class="wt" data-warp=".45">TEXT</span> → jede Zeile wird einzeln verformt; Stärke über --w (0…1) animierbar.
export function warpText(el, amp) {
  if (el._warp) return; el._warp = true;
  const a = amp ?? (parseFloat(el.dataset.warp) || .45);
  const text = el.textContent.replace(/\s+/g, ' ').trim();
  el.setAttribute('aria-label', text);
  const lines = text.split(' | ');
  el.innerHTML = lines.map(line => {
    const chars = [...line], n = chars.length, c = (n - 1) / 2 || 1;
    return `<span class="wt-l" aria-hidden="true">${chars.map((ch, i) => {
      const u = Math.abs(i - c) / c;            // 0 = Mitte, 1 = Rand
      const s = (a * (1 - u * u)).toFixed(3);    // wie stark gestaucht
      return ch === ' ' ? '<span class="wt-sp"> </span>' : `<span class="wt-c" style="--a:${s};--u:${u.toFixed(3)}">${ch}</span>`;
    }).join('')}</span>`;
  }).join('');
}

// Schriftgröße so setzen, dass die längste Zeile genau die Breite des Elternelements füllt
export function fitWarp(el) {
  const box = el.parentElement, w = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) - parseFloat(getComputedStyle(box).paddingRight);
  if (!w) return;
  el.style.fontSize = '100px';
  const nat = Math.max(...[...el.querySelectorAll('.wt-l')].map(l => l.scrollWidth));
  let max = parseFloat(el.dataset.max) || 1e9;
  const sy = parseFloat(getComputedStyle(el).getPropertyValue('--sy')) || 3;
  if (el.dataset.maxvh && innerWidth > 900) max = Math.min(max, innerHeight * parseFloat(el.dataset.maxvh) / (.72 * sy));
  el.style.fontSize = Math.min(max, Math.floor(100 * w / nat * 10) / 10) + 'px';
}
export function initWarp(root = document) {
  const els = [...root.querySelectorAll('.wt')];
  els.forEach(el => warpText(el));
  const fits = els.filter(e => e.hasAttribute('data-fit'));
  const refit = () => fits.forEach(fitWarp);
  refit(); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(refit, 120); });
  document.fonts && document.fonts.ready.then(refit);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach(e => e.classList.add('wt-in')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('wt-in'); io.unobserve(e.target); } }), { threshold: .2 });
  els.forEach(e => io.observe(e));
  // Scroll-Tempo lässt die Buchstaben atmen (nur mit Maus; Variable sitzt auf den Schriften, nicht auf <html>)
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let last = scrollY, v = 0, raf = 0, lastS = '';
  const vis = new Set();
  const vio = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)));
  els.forEach(e => vio.observe(e));
  function tick() {
    raf = 0;
    const y = scrollY; v = v * .8 + (y - last) * .2; last = y;
    const w = Math.abs(v) > .05 ? Math.max(-1, Math.min(1, v / 40)).toFixed(2) : '0';
    if (w !== lastS) { lastS = w; vis.forEach(e => e.style.setProperty('--wv', w)); }
    if (w !== '0') raf = requestAnimationFrame(tick);
  }
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
}
