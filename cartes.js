// Étiquettes des cartes : capitales et grandes villes, placées sans se chevaucher.
// Chaque élément : { x, y, t: texte, k: 'cap' | 'ville' | 'frappe' | 'pays', s: 1 }
// Les premiers de la liste ont la priorité. « u » est la taille d'un pixel d'écran dans le dessin.
const mesure = document.createElement('canvas').getContext('2d');
const STYLE = { cap: ['600', 15], ville: ['400', 13.5], frappe: ['600', 15], pays: ['italic 400', 19] };

function etiqueter(calque, elements, u, visible) {
  const NS = 'http://www.w3.org/2000/svg', pris = [], police = getComputedStyle(document.documentElement).getPropertyValue('--f');
  const libre = (b) => visible(b) && !pris.some((p) => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1]);
  const point = (e, r) => [e.x - r, e.y - r, e.x + r, e.y + r];
  calque.replaceChildren();
  const ajouter = (nom, attrs, texte) => { const n = document.createElementNS(NS, nom); for (const k in attrs) n.setAttribute(k, attrs[k]); if (texte) n.textContent = texte; calque.append(n); };
  // Jusqu'à 12 capitales, toutes sont dessinées. Au-delà, seules celles dont le nom tient à l'aise.
  const caps = elements.filter((e) => e.k === 'cap'), toutes = caps.length <= 12;
  let villes = 0;
  if (toutes) for (const e of caps) pris.push(point(e, 3.5 * u));
  for (const e of elements) if (e.k === 'frappe') pris.push(point(e, 7 * u));
  const marquer = (e) => {
    const c = e.s ? 'pt s' : 'pt';
    if (e.k === 'pays') return;
    if (e.k === 'frappe') { ajouter('circle', { cx: e.x, cy: e.y, r: 9 * u, class: 'halo' }); ajouter('circle', { cx: e.x, cy: e.y, r: 4.4 * u, class: 'impact', 'stroke-width': 1.4 * u }); }
    else if (e.k === 'cap') { ajouter('circle', { cx: e.x, cy: e.y, r: 4.6 * u, class: c + ' tour', 'stroke-width': 1.4 * u }); ajouter('circle', { cx: e.x, cy: e.y, r: 2 * u, class: c }); }
    else ajouter('circle', { cx: e.x, cy: e.y, r: 2.4 * u, class: c });
  };
  for (const e of elements) {
    const [graisse, taille] = STYLE[e.k], h = taille * u;
    mesure.font = `${graisse} ${taille}px ${police}`;
    const l = mesure.measureText(e.t).width * u * 1.03, d = (e.k === 'frappe' ? 12 : 8) * u;
    const due = (toutes && e.k === 'cap') || e.k === 'frappe';
    if (due) marquer(e);
    else if ((e.k !== 'pays' && !libre(point(e, 4 * u))) || (e.k === 'ville' && villes === 3)) continue;
    const places = e.petit ? [[-l - 2 * d, 0], [2 * d, 0], [-l - d, h], [d, -h], [d, h], [-l / 2, h * 1.4], [-l / 2, -h * 1.4], [-l / 2, 0]] : e.k === 'pays' ? [[-l / 2, 0], [-l - d, 0], [-l / 2, h * 1.2], [-l / 2, -h * 1.2], [-l - 2 * d, -h], [d, h * 1.5]] : [[d, 0], [-l - d, 0], [-l / 2, -h * .95], [-l / 2, h * .95], [d * .7, -h * .7], [d * .7, h * .7], [-l - d * .7, -h * .7], [-l - d * .7, h * .7], [d * .4, -h * 1.1], [d * .4, h * 1.1], [-l - d * .4, -h * 1.1], [-l - d * .4, h * 1.1]];
    const ok = places.map(([dx, dy]) => [e.x + dx, e.y + dy]).find(([x, y]) => libre([x, y - h * .5, x + l, y + h * .5]));
    if (!ok) continue;
    if (!due && e.k !== 'pays') { marquer(e); pris.push(point(e, 6 * u)); }
    if (e.k === 'ville') villes++;
    const m = due ? 1 : 5, n = due ? .46 : .7;
    pris.push([ok[0] - m * u, ok[1] - h * n, ok[0] + l + m * u, ok[1] + h * n]);
    ajouter('text', { x: ok[0], y: ok[1] + h * .33, 'font-size': h, 'stroke-width': 3.4 * u, class: `nom ${e.k}${e.s ? ' s' : ''}` }, e.t);
  }
}

// Cartes des articles : les points sont calculés par build.js, les noms sont placés selon la taille affichée.
for (const svg of document.querySelectorAll('svg.carte')) {
  const elements = JSON.parse(svg.querySelector('metadata').textContent), calque = svg.querySelector('.noms');
  const placer = () => {
    const { width: w, height: h } = svg.getBoundingClientRect();
    if (!w || !h) return;
    const u = 1 / Math.max(w / 800, h / 600), mx = (800 - w * u) / 2 + 6 * u, my = (600 - h * u) / 2 + 6 * u;
    etiqueter(calque, elements, u, (b) => b[0] > mx && b[1] > my && b[2] < 800 - mx && b[3] < 600 - my);
  };
  new ResizeObserver(placer).observe(svg);
  document.fonts.ready.then(placer);
}
