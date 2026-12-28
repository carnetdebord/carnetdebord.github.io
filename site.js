// Accueil : globe, régions, onglets et brèves.
{
  const $ = (i) => document.getElementById(i);
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const racine = document.body.dataset.racine;
  const D = JSON.parse($('donnees').textContent);
  const P = '#f3efe4';
  let world, V = null;

  const globe = (id, disc) => {
    const el = $(id), p = d3.geoOrthographic().scale(184).translate([0, 0]).clipAngle(90).precision(.6), g = d3.geoPath(p).digits(1);
    let at = [0, 20], zoom = 1, raf, hi = null, point = null;
    const deg = Array.from({ length: 36 }, (_, i) => `<g transform="rotate(${i * 10})"><path d="M0-188V-199" stroke-width=".8"/></g>`).join('');
    el.innerHTML = `<defs><pattern id="${id}h" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V3.4" stroke="${P}" stroke-width=".8"/></pattern><clipPath id="${id}c"><circle r="184"/></clipPath></defs>
<circle r="${disc ? 200 : 199.4}" style="fill:${disc ? 'var(--c)' : 'none'}" stroke="${P}" stroke-width="${disc ? 0 : .8}"/><g stroke="${P}" opacity=".7">${deg}</g><circle r="188" fill="none" stroke="${P}" stroke-width=".7"/><circle r="184.6" fill="none" stroke="${P}" stroke-width="1.8"/>
<g clip-path="url(#${id}c)" stroke-linejoin="round">${[[5, .4], [3.9]].map(([w, o]) => `<path class="la" fill="none" stroke-width="${w}" ${o ? `stroke="${P}" stroke-opacity="${o}"` : 'style="stroke:var(--c)"'}/>`).join('')}<path class="la" style="fill:var(--c)"/><path class="la" fill="url(#${id}h)" fill-opacity=".38" stroke="${P}" stroke-width=".7"/><path class="gr" fill="none" stroke="${P}" stroke-width=".35" opacity=".28"/><path class="hi" stroke="${P}" stroke-width="1" style="fill:var(--deep)"/><g class="repere" transform="translate(999)" stroke="${P}"><circle r="7" fill="none"/><circle r="3" style="fill:var(--deep)"/></g></g><g class="noms"></g>`;
    const q = (s) => el.querySelector(s), grid = d3.geoGraticule10();
    const draw = () => {
      p.rotate([-at[0], -at[1]]).scale(184 * zoom);
      q('.gr').setAttribute('d', g(grid) || '');
      if (!world) return;
      const d = g(world.land) || '';
      el.querySelectorAll('.la').forEach((x) => x.setAttribute('d', d));
      q('.hi').setAttribute('d', hi ? g(hi) || '' : '');
      const xy = point && p(point);
      q('.repere').setAttribute('transform', xy ? `translate(${xy})` : 'translate(999)');
    };
    // Noms posés une fois le globe arrêté : capitale et grandes villes pour un pays, capitales seules pour plusieurs.
    let choisis = [], bouge = false;
    const nommer = () => {
      const w = el.getBoundingClientRect().width;
      if (!V || !w || bouge) return;
      const u = 400 / w, E = [];
      const mettre = (k, t, ll) => { const xy = p(ll); if (xy && d3.geoDistance(ll, at) < 1.35 && Math.hypot(...xy) < 178) E.push({ x: xy[0], y: xy[1], t, k, s: 1 }); };
      const C = choisis.map((c) => V[c]).filter(Boolean).sort((a, b) => b.a - a.a);
      for (const c of C) mettre('cap', c.cap[0], c.cap.slice(1));
      if (lieu && !D.lieux[lieu].d && D.lieux[lieu].p && C.length === 1) for (const v of C[0].v) mettre('ville', v[0], v.slice(1));
      etiqueter(q('.noms'), E, u, (b) => [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].every((c) => Math.hypot(...c) < 181));
    };
    new ResizeObserver(nommer).observe(el);
    document.fonts.ready.then(nommer);
    return (to, ids, but = 1) => {
      choisis = ids || [];
      bouge = true;
      q('.noms').replaceChildren();
      hi = ids && world ? { type: 'FeatureCollection', features: world.c.filter((f) => ids.includes(f.id)) } : null;
      // Trop petit pour la carte du monde (Singapour, Maldives) : un repère à la place.
      point = world && ids && ids.length && !hi.features.length ? to : null;
      cancelAnimationFrame(raf);
      const from = at, z0 = zoom, dl = ((to[0] - from[0] + 540) % 360) - 180, t0 = performance.now(), T = still.matches ? 0 : 1500;
      // Léger recul en chemin, d'autant plus net que le trajet est long, sans jamais décoller du cadre.
      const recul = Math.min(z0, but) * Math.min(.3, d3.geoDistance(from, to) * .45);
      const step = (n) => {
        const k = T ? Math.min(1, Math.max(0, (n - t0) / T)) : 1, e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
        at = [from[0] + dl * e, from[1] + (to[1] - from[1]) * e];
        zoom = Math.max(1, z0 + (but - z0) * e - recul * Math.sin(Math.PI * k));
        if (k === 1) zoom = but;
        draw();
        if (k < 1) raf = requestAnimationFrame(step); else { bouge = false; nommer(); }
      };
      step(t0);
    };
  };
  const g1 = globe('g1', true);
  const mk = (tag, txt, cls) => { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; };

  // L'adresse décide de ce qui s'affiche : #iran, #asie, ou les onglets du téléphone.
  const corps = document.body, L = D.lieux;
  const chemin = (id) => (id ? [...chemin(L[id].p), id] : []);
  let lieu = '';
  const tourner = () => {
    if (!lieu) return g1(D.globe, D.codes);
    const l = L[lieu];
    g1(l.c, l.codes, l.k);
  };
  const afficher = () => {
    const h = location.hash.slice(1), avant = lieu;
    lieu = Object.hasOwn(L, h) ? h : '';
    const vue = lieu || h === 'regions' ? 'regions' : h === 'breves' ? 'breves' : 'une';
    corps.dataset.vue = vue;
    corps.classList.toggle('lieu', !!lieu);
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('ici', t.dataset.v === vue));
    const region = lieu ? chemin(lieu)[0] : 'une';
    document.querySelectorAll('.r1').forEach((x) => x.classList.toggle('ici', x.dataset.r === region));
    document.querySelectorAll('.eco a').forEach((x) => x.classList.toggle('ici', x.dataset.l === lieu));
    $('bloc-une').hidden = !!lieu;
    if ($('aussi')) $('aussi').hidden = !!lieu;
    $('pan').hidden = !lieu;
    if (lieu !== avant) tourner();
    if (lieu) {
      const fil = mk('p', '', 'fil'), liste = mk('ul');
      for (const id of ['regions', ...chemin(lieu).slice(0, -1)]) {
        const a = mk('a', id === 'regions' ? 'Rubriques' : L[id].n, id === 'regions' ? 'tel' : '');
        a.href = '#' + id;
        fil.append(a);
      }
      const trouves = D.articles.filter((a) => a.l.includes(lieu));
      liste.append(...(trouves.length ? trouves.map((a) => { const li = mk('li'), l = mk('a'); l.href = a.u; l.append(mk('i', `${a.k}, ${a.d}`), mk('b', a.t)); li.append(l); return li; }) : [mk('li', 'Aucun article pour l’instant.', 'vide')]));
      $('pan').replaceChildren(fil, mk('h2', L[lieu].n), ...(L[lieu].d ? [mk('p', L[lieu].d, 'desc')] : []), liste);
    }
    scrollTo(0, 0);
  };
  addEventListener('hashchange', afficher);
  afficher();
  tourner();

  Promise.all(['monde', 'villes'].map((f) => fetch(`${racine}vendor/${f}.json`).then((r) => r.json()))).then(([w, villes]) => {
    V = villes;
    world = { land: topojson.feature(w, w.objects.land), c: topojson.feature(w, w.objects.countries).features };
    tourner();
  }).catch((e) => console.error('Carte du monde indisponible :', e));

  // Brèves
  fetch(racine + 'news.json?t=' + Date.now()).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((items) => {
    const L = [];
    for (const n of Array.isArray(items) ? items : []) {
      if (!n || !n.title || !/^https?:\/\//.test(n.url)) continue;
      const li = mk('li'), d = new Date(n.date || NaN), a = mk('a', n.title);
      const jour = Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });
      a.href = n.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      li.append(mk('time', [n.source, jour, n.time].filter(Boolean).join(', ')), a);
      L.push(li);
    }
    if (!L.length) throw new Error('liste vide');
    $('br').replaceChildren(...L);
    // S'il reste des brèves plus bas, la dernière visible s'estompe pour le signaler.
    const br = $('br'), suite = () => br.classList.toggle('suite', br.scrollHeight - br.scrollTop - br.clientHeight > 6);
    br.addEventListener('scroll', suite, { passive: true });
    new ResizeObserver(suite).observe(br);
  }).catch((e) => { console.error('Erreur chargement actus :', e); $('br').replaceChildren(mk('li', 'Actualités momentanément indisponibles.')); });
}
