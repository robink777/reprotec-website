// Startseite: Rundgang wie bei einer 360-Grad-Tour. Punkte antippen, durch Ziehen umsehen, kein Scrollen nötig.
const ASSET = new URL('.', import.meta.url).href;
const link = s => (document.documentElement.dataset.flat ? s + '.html' : (document.documentElement.dataset.mail ? '' : '/') + s + '/');
const $ = s => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = v => v * v * (3 - 2 * v);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const STATIONS = [
  { page: 'kopien', title: 'Laden und Kopien', text: 'Vorn an der Kasse geben Sie Ihren Auftrag ab. Kopieren können Sie gleich nebenan selbst, bei Bedarf helfen wir.' },
  { page: 'digitalisierung', title: 'KI beginnt mit einer guten Datenbank', text: 'Eine KI kann nur nutzen, was sie lesen kann. Wir digitalisieren Ihre Unterlagen aus Papier und machen daraus Daten, mit denen sie arbeiten kann.' },
  { page: 'textildruck', title: 'Textildruck', text: 'Arbeitskleidung mit Firmenlogo, Trikots mit Name und Nummer, Abi- und Vereinsshirts. In jeder Menge.' },
  { page: 'printprodukte', title: 'Druck und Plot', text: 'Hinter dem Laden laufen die großen Maschinen: Drucke in A3, Broschüren, Plakate und Baupläne in Originalgröße.' },
  { page: 'werbetechnik', title: 'Werbetechnik', text: 'Im Hof und in den Garagen folieren wir Autos, Anhänger und Busse. Dazu kommen Schilder, Banner, Fahnen und Beschriftung für Schaufenster.' },
  { page: 'gestaltung', title: 'Gestaltung', text: 'Oben sitzt unser Grafikteam. Drei ausgebildete Fachkräfte machen aus Ihrer Idee eine Druckdatei oder eine ganze Geschäftsausstattung.' },
];
$('#tiles').innerHTML = STATIONS.map((s, i) => `<a href="${link(s.page)}"><img src="${ASSET}bild-${i + 1}.webp" alt="" loading="lazy" width="1200" height="900"><div><h3>${s.title}</h3><p>${s.text}</p></div></a>`).join('');

// ---------- Räume ----------
// auge, blick: Standort und Blickpunkt in Metern. pos: Station der 3D-Welt. film: Ablauf der Digitalisierung von, bis.
// dreh: wie weit man nach links und rechts schauen kann (Bogenmaß). weiter: [nächster Halt, Name für Vorlesehilfen, Ort des Punkts]. Es gibt bewusst nur einen Weg.
const TUER = [2.4, 1.7, -8.4];
const RAEUME = {
  aussen: { pos: 0, auge: [9.5, 7.4, 17.5], blick: [-2, 3.9, -1], film: [0, 0], dreh: [-0.5, 0.45], weiter: ['laden', 'Laden betreten', [0.9, 1.6, 0.3]] },
  laden: { pos: 1, auge: [1.3, 2.05, -0.5], blick: [-1.3, 1.25, -5.4], film: [0, 0], dreh: [-1, 1.4], weiter: ['digital', 'Akten digitalisieren', [-4.9, 1.9, -2.6]] },
  digital: { pos: 2, auge: [-3.2, 2.3, -4.35], blick: [-4.95, 1.75, -6.6], film: [0, 0], dreh: [-0.9, 1.4], weiter: ['textil', 'Textildruck', [5, 1.7, -4.6]] },
  textil: { pos: 3, auge: [1, 2.15, -1.7], blick: [5.3, 1.15, -4.7], film: [5, 5], dreh: [-1.7, 0.7], weiter: ['druck', 'Druck und Plot', TUER] },
  druck: { pos: 4, auge: [2.9, 2.5, -8.7], blick: [-2.2, 1, -13], film: [5, 5], dreh: [-0.7, 1.1], weiter: ['werbung', 'Zum Hof', [2.9, 2.2, -17]] },
  werbung: { pos: 5, auge: [5.6, 3.1, -18.4], blick: [-0.4, 0.9, -26.5], film: [5, 5], dreh: [-1.4, 1], weiter: ['grafik', 'Hoch zur Gestaltung', [-2, 5, -11]] },
  grafik: { pos: 6, auge: [3.6, 6.1, -9.6], blick: [-1.6, 4.35, -3.6], film: [5, 5], dreh: [-0.9, 0.7], weiter: ['aussen', 'Nach draußen', [2, 4.6, 0]] },
};
// Wege zwischen benachbarten Räumen mit Zwischenpunkten [Station, Standort, Blickpunkt]. Alles andere wird überblendet.
const DURCH = [2.3, [2.3, 1.9, -6.2], [1, 1.5, -12]];
const WEGE = {
  'aussen laden': [[0.4, [5.2, 4.2, 11.5], [0, 2.6, -2]], [0.72, [0.9, 1.9, 3.6], [-0.4, 1.6, -5]]],
  'laden digital': [], 'digital textil': [], 'laden textil': [], 'laden druck': [DURCH], 'textil druck': [DURCH],
  'druck werbung': [[4.35, [2.9, 2, -13], [2.4, 1.5, -20]], [4.65, [3, 2, -17], [1.5, 1.3, -25]]],
  'werbung grafik': [[5.35, [9.2, 6.6, -20.5], [-3, 2.5, -19]], [5.7, [7.5, 8.2, -14.5], [-1.5, 4.2, -7]]],
};

// Hochkant steht das Haus sonst zu weit oben
if (innerWidth < innerHeight) RAEUME.aussen.blick = [-2, 4.9, -1];

// Digitalisierung: Ein Tipp spielt alles in einem Zug ab. Je Schritt (Übergabe, Scan, Texterkennung, Datenbank, KI) Dauer in Sekunden und Kameraplatz
const DAUER = [2.3, 2.3, 2.3, 2.3, 3.3], DREH = [
  [[-1.7, 2.1, -1.5], [-5.2, 1.15, -2.1]], [[-2.7, 2.1, -3], [-5.8, 1.15, -3.8]], [[-2.5, 2.1, -3.5], [-5.6, 2.05, -4.2]], [[-2.1, 2.3, -3.5], [-5.5, 1.6, -5.2]], [[-3.2, 2.3, -4.35], [-4.95, 1.75, -6.6]]];
let teil = 1; // welcher der drei Texte gerade zum Film passt

const buehne = $('.buehne'), punkte = $('#punkte'), blende = $('.blende'), tafeln = [...document.querySelectorAll('.tafel article')];
const punkt = { el: $('.punkt'), ort: null, winkel: 0 }, dreher = [...document.querySelectorAll('.dreher')];
let schwenk = null;
let raum = 'aussen', dreh = [0, 0], fahrt = null, film = null, story = 0;
let jetzt = { pos: 0, auge: RAEUME.aussen.auge, blick: RAEUME.aussen.blick };

function tafel(fokus) {
  for (const t of tafeln) t.classList.toggle('an', t.dataset.raum === (raum === 'digital' ? 'digital-' + teil : raum));
  if (fokus) { const h = $('.tafel .an h2, .tafel .an h1'); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  punkt.el.dataset.ziel = RAEUME[raum].weiter[0]; punkt.el.setAttribute('aria-label', 'Weiter: ' + RAEUME[raum].weiter[1]); punkt.ort = RAEUME[raum].weiter[2];
}
// Der Ort steht in der Adresse, damit „Zurück“ im Browser einen Raum zurückgeht
const gehe = ziel => { const h = ziel === 'aussen' ? '#start' : '#raum-' + ziel; if (location.hash !== h) { history.pushState(null, '', h); wechsel(ziel); } };
const ausAdresse = () => { const h = location.hash.slice(1); if (h.startsWith('raum-digital')) return 'digital'; return h.startsWith('raum-') && RAEUME[h.slice(5)] ? h.slice(5) : h === '' || h === 'start' ? 'aussen' : null; };
addEventListener('popstate', () => { const z = ausAdresse(); if (z) wechsel(z); });

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Weiche Kurve durch alle Punkte
const kurve = (p, t) => { const n = p.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };

function wechsel(ziel) {
  if (ziel === raum) return;
  const von = raum, z = RAEUME[ziel], vor = WEGE[`${von} ${ziel}`], rueck = WEGE[`${ziel} ${von}`], weg = vor || (rueck && [...rueck].reverse());
  raum = ziel; teil = 1; schwenk = null; tafel(true);
  const digital = ziel === 'digital', ende = digital && !calm.matches ? [2, ...DREH[0]] : [z.pos, z.auge, z.blick], ab = [...dreh];
  if (weg && !fahrt && !calm.matches) {
    const p = [[jetzt.pos, jetzt.auge, jetzt.blick], ...weg, ende];
    fahrt = { p, ab, t: 0, dauer: 1.3 + weg.length * 0.55 };
    film = { von: story, bis: z.film[0], t: 0, dauer: 0.6, dann: z.film };
  } else {
    fahrt = { p: null, ab, t: 0, dauer: 0.5, ende }; blende.classList.add('an');
  }
  punkte.classList.add('punkte-aus');
}
// Film der Digitalisierung: story läuft gleichmäßig durch, die Kamera gleitet jeweils zum Ende eines Schritts weiter
let lauf = null;
function abspielen(dt) {
  let t = calm.matches ? 99 : (lauf += dt), i = 0; while (i < 5 && t > DAUER[i]) t -= DAUER[i++];
  const f = i < 5 ? t / DAUER[i] : 0, cam = Math.min(4, i + smooth(clamp((f - 0.45) / 0.55)));
  story = i + f; jetzt = { pos: 2, auge: kurve(DREH.map(d => d[0]), cam / 4), blick: kurve(DREH.map(d => d[1]), cam / 4) };
  const n = story < 1 ? 1 : story < 3 ? 2 : 3; if (n !== teil) { teil = n; for (const a of tafeln) a.classList.toggle('an', a.dataset.raum === 'digital-' + n); }
  if (i >= 5) { lauf = null; punkte.classList.remove('punkte-aus'); }
}
function schritt(dt) {
  if (lauf !== null) { if (raum === 'digital' && !fahrt) return abspielen(dt); lauf = null; }
  if (schwenk !== null) { const d = schwenk - dreh[0]; dreh = [calm.matches || Math.abs(d) < 0.004 ? schwenk : dreh[0] + d * (1 - Math.exp(-dt * 4.5)), dreh[1]]; if (dreh[0] === schwenk) schwenk = null; }
  if (fahrt) {
    const f = fahrt; f.t += dt; const k = clamp(f.t / f.dauer);
    if (f.p) {
      const g = smooth(k), n = 1 - smooth(clamp(k * 2));
      jetzt = { pos: kurve(f.p.map(x => [x[0]]), g)[0], auge: kurve(f.p.map(x => x[1]), g), blick: kurve(f.p.map(x => x[2]), g) }; dreh = [f.ab[0] * n, f.ab[1] * n];
    } else if (f.t >= 0.25 && f.ende) { [jetzt.pos, jetzt.auge, jetzt.blick] = f.ende; f.ende = null; dreh = [0, 0]; const [a, b] = RAEUME[raum].film; story = a; film = { von: a, bis: b, t: 0, dauer: (b - a) * 2.4 }; blende.classList.remove('an'); }
    if (k >= 1 && !f.ende) { if (f.p) [jetzt.pos, jetzt.auge, jetzt.blick] = f.p.at(-1); fahrt = null; if (raum === 'digital') { lauf = 0; film = null; story = 0; } else punkte.classList.remove('punkte-aus'); }
  }
  if (film) {
    film.t += dt; const k = film.dauer > 0 && !calm.matches ? clamp(film.t / film.dauer) : 1; story = film.von + (film.bis - film.von) * k;
    if (k >= 1) { const d = film.dann; film = d && d[1] > d[0] ? { von: d[0], bis: d[1], t: 0, dauer: (d[1] - d[0]) * 2.4 } : null; }
  }
}

// ---------- Umsehen ----------
let griff = null, gezogen = false;
buehne.addEventListener('pointerdown', e => { if (e.button) return; griff = { id: e.pointerId, x: e.clientX, y: e.clientY, d: [...dreh] }; gezogen = false; });
addEventListener('pointermove', e => {
  if (!griff || e.pointerId !== griff.id || fahrt) return;
  const dx = e.clientX - griff.x, dy = e.clientY - griff.y;
  if (!gezogen && Math.hypot(dx, dy) < 8) return;
  if (!gezogen) { gezogen = true; buehne.classList.add('greift'); schwenk = null; }
  const r = grenzen(), s = 1.25 / Math.min(buehne.clientWidth, 900);
  dreh = [clamp(griff.d[0] - dx * s, ...r), e.pointerType === 'mouse' ? clamp(griff.d[1] + dy * s, -0.25, 0.25) : griff.d[1]];
});
const los = () => { griff = null; buehne.classList.remove('greift'); };
addEventListener('pointerup', los); addEventListener('pointercancel', los);
punkte.addEventListener('click', e => {
  if (gezogen && e.detail) return;
  if (e.target.closest('.punkt')) gehe(punkt.el.dataset.ziel);
  const d = e.target.closest('.dreher'); if (d) schwenk = clamp((schwenk ?? dreh[0]) + d.dataset.richtung * 0.6, ...grenzen());
});
$('.tafel').addEventListener('click', e => { const a = e.target.closest('a[data-ziel]'); if (a && document.documentElement.classList.contains('js3d')) { e.preventDefault(); e.stopPropagation(); gehe(a.dataset.ziel); } });

// Winkel eines Ortes gegenüber der Grundblickrichtung, nach rechts positiv
const norm = d => Math.atan2(Math.sin(d), Math.cos(d));
const winkel = ort => { const [ax, , az] = jetzt.auge, [bx, , bz] = jetzt.blick; return norm(Math.atan2(ort[0] - ax, -(ort[2] - az)) - Math.atan2(bx - ax, -(bz - az))); };
// So weit darf man sich drehen: Vorgabe des Raums, mindestens aber bis zum Punkt
const grenzen = () => { const [a, b] = RAEUME[raum].dreh; return [Math.min(a, punkt.winkel), Math.max(b, punkt.winkel)]; };
// Punkt im Bild ansetzen. Liegt der nächste Halt außerhalb, sitzt der Punkt auf der passenden Seite, sodass immer ein Tipp genügt.
function setzen(world) {
  if (fahrt) return;
  const w = buehne.clientWidth, h = buehne.clientHeight, t = $('.tafel .an').getBoundingClientRect(), o = buehne.getBoundingClientRect(), karte = t.top - o.top;
  const [x, y, da] = world.project(punkt.ort); punkt.winkel = winkel(punkt.ort); const d = punkt.winkel - dreh[0], drin = da && Math.abs(d) < 1.3;
  const px = drin ? clamp(x, 74, w - 74) : d < 0 ? 74 : w - 74; let py = drin && px === x ? clamp(y, 110, h - 40) : Math.min(h * 0.57, karte - 36);
  if (px < t.right + 30 && px > t.left - 30) py = Math.min(py, karte - 36);
  punkt.el.style.transform = `translate(${(px - 30).toFixed(1)}px,${(py - 30).toFixed(1)}px)`;
  const [a, b] = grenzen(); for (const p of dreher) { p.hidden = raum === 'aussen' || (p.dataset.richtung < 0 ? dreh[0] <= a + 0.02 : dreh[0] >= b - 0.02); p.style.top = `${Math.min(h * 0.46, karte - 40) - 24}px`; }
}

async function start3d() {
  const { createWorld } = await import('./scene.js');
  await document.fonts.load('800 40px Archivo').catch(() => {});
  const world = createWorld($('#world')); document.documentElement.classList.add('js3d'); tafel(false); punkte.classList.remove('punkte-aus');
  let last = 0, visible = true;
  // Läuft es auf einem Gerät nicht flüssig, wird die Darstellung schrittweise einfacher: erst feiner Bildpunkt, dann Spiegelung
  let stufe = 0, zaehl = 0, mittel = 16;
  const fit = () => { const w = buehne.clientWidth, h = buehne.clientHeight; if (w) world.resize(w, h, Math.min(devicePixelRatio || 1, [2, 1.5, 1.5, 1][stufe]), w > h ? [-0.06, 0] : [0, 0.05]); world.glanz(stufe < 2); };
  const tempo = ms => { if (ms > 250) return; mittel += (ms - mittel) * 0.05; if (++zaehl > 70 && mittel > 27 && stufe < 3) { stufe++; zaehl = 0; mittel = 16; fit(); } };
  new ResizeObserver(fit).observe(buehne); fit();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(buehne);
  const z = ausAdresse(); if (z) wechsel(z);
  const frame = now => {
    requestAnimationFrame(frame);
    if (!visible || !buehne.clientWidth) return;
    tempo(now - last); schritt(Math.min(0.2, (now - last) / 1000)); // auf langsamen Geräten weniger Bilder, aber gleiches Tempo
    last = now;
    world.render(jetzt.pos, calm.matches ? 1.1 : now / 1000, story, 0, [jetzt.auge, jetzt.blick], dreh);
    setzen(world);
  };
  requestAnimationFrame(frame);
}
start3d().catch(() => { document.documentElement.classList.remove('js3d'); document.documentElement.classList.add('no3d'); });

// ---------- Formate ----------
const SIZES = [['A4', '21 × 29,7 cm', 'Briefbogen, Einladungen und Kopien', 21, 29.7, '#ffd52e'], ['A3', '29,7 × 42 cm', 'Kopien in Farbe und Schwarz-Weiß', 29.7, 42, '#ffffff'], ['A1', '59,4 × 84,1 cm', 'Plakate für innen und außen', 59.4, 84.1, '#6f8ff0'], ['A0', '84,1 × 118,9 cm', 'Baupläne und technische Zeichnungen', 84.1, 118.9, '#b9cbf7'], ['160 cm', 'breit, in beliebiger Länge', 'Großformat von der Rolle', 160, 420, '#1c3fb4']];
const paper = $('#paper'), sizes = $('.sizes');
paper.innerHTML = SIZES.map(s => `<div style="background:${s[5]};color:${s[5] === '#1c3fb4' ? '#fff' : '#0b1540'}">${s[0]}</div>`).join('');
const sheets = [...paper.children];
let shown = -1;
function drawSizes() {
  const k = Math.min(paper.clientWidth / 160, paper.clientHeight / 150);
  const p = clamp((scrollY - sizes.offsetTop) / (sizes.offsetHeight - innerHeight)) * (SIZES.length - 0.5);
  sheets.forEach((d, i) => {
    const g = i ? smooth(clamp((p - i + 0.5) / 0.6)) : 1, from = i ? SIZES[i - 1] : SIZES[0];
    const cw = from[3] + (SIZES[i][3] - from[3]) * g, ch = from[4] + (SIZES[i][4] - from[4]) * g;
    d.style.cssText += `;width:${cw * k}px;height:${Math.min(ch * k, paper.clientHeight)}px;z-index:${9 - i};visibility:${g ? 'visible' : 'hidden'}`;
  });
  const n = Math.min(SIZES.length - 1, Math.floor(p + 0.2));
  if (n !== shown) { shown = n; $('#sizeName').textContent = SIZES[n][0]; $('#sizeDim').textContent = SIZES[n][1]; $('#sizeUse').textContent = SIZES[n][2]; }
}
addEventListener('scroll', drawSizes, { passive: true }); addEventListener('resize', drawSizes); drawSizes();

