// Daten laden + Zeit-/Plan-Helfer (alles in Berliner Ortszeit)
export const DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const DAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export async function loadData() {
  try {
    if (window.__siteData) { const d = await window.__siteData; if (d) return offer(d); }
    const r = await fetch('data/site.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return offer(await r.json());
  } catch (e) {
    console.warn('site.json nicht geladen', e);
    return null;
  }
}

// "Jetzt" als Date, dessen lokale Felder der Berliner Uhrzeit entsprechen
export function now() {
  const d = new Date();
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(d).map(x => [x.type, x.value]));
    return new Date(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  } catch { return d; }
}
export const hm = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
export const fmtHM = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const pad = n => String(n).padStart(2, '0');
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const ddmm = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
export const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; };
export const startOfWeek = d => addDays(d, -((d.getDay() + 6) % 7));
export const minsOf = d => d.getHours() * 60 + d.getMinutes();

// Angebot: Disziplinen mit „Bieten wir an“ = aus (Admin) verschwinden überall, ihre Kurse mit.
// Steht ihr Name in Titel/Beschreibung der Seite (Liste „MMA, Boxen, …“), fliegt er dort auch raus.
export function offer(d) {
  if (!d || d._offer) return d;
  d._offer = true;
  const all = d.disciplines || [], on = all.filter(x => x.active !== false), off = all.filter(x => x.active === false);
  d.disciplines = on;
  if (off.length) {
    d.schedule = (d.schedule || []).filter(c => on.some(x => matches(x, c)));
    const isOff = part => off.some(x => [x.name, x.id].some(n => n && part.trim().toLowerCase() === n.toLowerCase()));
    const dots = s => typeof s === 'string' && s.includes(' · ') ? s.split(' · ').filter(p => !isOff(p)).join(' · ') : s;
    if (Array.isArray(d.ticker)) d.ticker = d.ticker.map(dots);
    if (d.launch && Array.isArray(d.launch.ticker)) d.launch.ticker = d.launch.ticker.map(dots);
    try { stripNames(off); } catch {}
  }
  return d;
}
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function dropFromList(s, term) {
  const t = reEsc(term);
  let r = s.replace(new RegExp(`(?:,\\s*|\\s+(?:und|&)\\s+)${t}(?![\\p{L}])`, 'iu'), '');
  if (r === s) r = s.replace(new RegExp(`(^|[^\\p{L}])${t},\\s*`, 'iu'), '$1');
  return r;
}
function stripNames(off) {
  const drop = s => off.reduce((acc, x) => {
    let r = dropFromList(acc, x.name);
    if (r === acc && /^[a-z]{4,}$/.test(x.id || '')) r = dropFromList(acc, x.id);
    return r;
  }, s);
  document.title = drop(document.title);
  document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[property="og:title"]').forEach(m => m.content = drop(m.content));
}
export function discById(data, id) { return data.disciplines.find(d => d.id === id); }
export function matches(disc, cls) {
  if (disc.match && disc.match.length) return (cls.tags || []).some(t => disc.match.includes(t));
  return cls.disc === disc.id;
}
export function cancellation(data, clsId, dateKey) {
  return (data.cancellations || []).find(c => c.classId === clsId && c.date === dateKey);
}

// alle Termine ab Datum für n Tage
export function occurrences(data, from, days, filter) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i), k = key(d), dow = d.getDay();
    for (const c of data.schedule) {
      if (c.day !== dow) continue;
      if (filter && !filter(c)) continue;
      const x = cancellation(data, c.id, k);
      out.push({ cls: c, date: d, key: k, start: hm(c.start), end: hm(c.end), cancelled: !!x, reason: x ? x.reason : '' });
    }
  }
  return out.sort((a, b) => a.date - b.date || a.start - b.start);
}

export function openState(data, t = now()) {
  const dow = t.getDay(), m = minsOf(t);
  const today = data.studio.hours.find(h => h.days.includes(dow));
  if (today && m >= hm(today.from) && m < hm(today.to)) return { open: true, label: `Geöffnet bis ${today.to}`, short: `Offen bis ${today.to}` };
  for (let i = 0; i < 8; i++) {
    const d = addDays(t, i), h = data.studio.hours.find(x => x.days.includes(d.getDay()));
    if (!h) continue;
    if (i === 0 && m >= hm(h.from)) continue;
    const when = i === 0 ? 'heute' : i === 1 ? 'morgen' : DAYS[d.getDay()];
    return { open: false, label: `Geschlossen · öffnet ${when} ${h.from}`, short: `Zu · ${when} ${h.from}` };
  }
  return { open: false, label: 'Geschlossen', short: 'Geschlossen' };
}

// läuft gerade / als nächstes (Ausfälle übersprungen)
export function liveInfo(data, t = now()) {
  const m = minsOf(t), today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const occ = occurrences(data, today, 8).filter(o => !o.cancelled);
  const running = occ.filter(o => o.key === key(t) && o.start <= m && o.end > m);
  const next = occ.find(o => (o.date > today) || (o.key === key(t) && o.start > m));
  let inMin = null;
  if (next) inMin = Math.round(((next.date - today) / 60000) + next.start - m);
  return { running, next, inMin };
}

export function dur(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), r = min % 60;
  if (h < 24) return r ? `${h} h ${r} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 Tag' : `${d} Tagen`;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Eröffnung ----------
// Vor der Eröffnung: Countdown, Gründer-Preise, Plan/Buchung ab Eröffnungstag. Danach verschwindet jede Andeutung.
export function launchInfo(data, t = now()) {
  const L = (data && data.launch) || {};
  let at = null;
  if (L.date) { const [y, m, d] = L.date.split('-').map(Number), [hh, mm] = String(L.time || '00:00').split(':').map(Number); at = new Date(y, m - 1, d, hh || 0, mm || 0); }
  const open = !!L.open || !at || (L.auto !== false && t >= at);
  const left = Math.max(0, (data && data.launch && data.launch.spotsTotal || 0) - (data && data.launch && data.launch.spotsTaken || 0));
  return { open, pre: !open, at, ms: at ? Math.max(0, at - t) : 0, spotsLeft: left, spotsTotal: L.spotsTotal || 0 };
}
// Bezugszeitpunkt für Plan und Buchung: vor der Eröffnung der Eröffnungstag
export function refNow(data) {
  const t = now(), li = launchInfo(data, t);
  if (li.pre && li.at && li.at > t) return new Date(li.at.getFullYear(), li.at.getMonth(), li.at.getDate(), 0, 0, 0);
  return t;
}
export const fmtDate = d => d ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : '';
export function applyLaunch(data) {
  const li = launchInfo(data), h = document.documentElement;
  h.classList.toggle('is-pre', li.pre); h.classList.toggle('is-open', li.open); h.classList.remove('js-wait');
  return li;
}
