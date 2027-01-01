// Fabrique le site à partir de articles/*.md et numeros.json : node build.js
// Produit index.html, articles/ (liste, pages et cartes), numeros/ et sitemap.xml.
const fs = require('fs');
const path = require('path');

const SITE = 'https://revuecarnetdebord.fr/';
const NOM = 'Carnet de bord';
const CITATION = ['La guerre n’est pas seulement l’effondrement du système international, elle en est aussi l’une des institutions.', 'Hedley Bull', 'The Anarchical Society', '1977'];
const MESURE = 'https://revuecarnetdebord.goatcounter.com/count'; // statistiques sans cookies
const DESC = 'Revue de géopolitique et de finance.';
const PAPIER = '#ffffff';
const RUBRIQUES = ['Géopolitique', 'Économie', 'Conflits', 'Crises'];
// Thèmes, en plus de la région : champ « theme » de l'article. Nom : description affichée dans le menu.
const THEMES = {
  'Marchés': 'Bourses, obligations, devises, cryptoactifs',
  'Banques centrales': 'Fed, BCE, Banque du Japon, taux, inflation',
  'Énergie et matières premières': 'Pétrole, gaz, or, métaux critiques, céréales',
  'Commerce et sanctions': 'Droits de douane, routes maritimes, embargos',
  'Dettes et États': 'Dette publique, budgets, FMI, BRICS'
};
// Région : centre du globe [longitude, latitude] et sous-régions.
// Une sous-région peut contenir des pays : ['Asie de l’Est', ['Chine', …]].
const REGIONS = {
  'Europe': [[15, 45], ['Union européenne', 'OTAN', 'Russie', 'Ukraine', 'Pays baltes', 'Pologne', 'Roumanie']],
  'Amérique': [[-85, 15], ['États-Unis', 'Amérique latine']],
  'Asie': [[80, 32], [['Proche-Orient', ['Levant', 'Iran', 'Irak', 'Arabie saoudite', 'Koweït', 'Émirats arabes unis', 'Oman', 'Yémen']], ['Asie centrale', ['Kazakhstan', 'Ouzbékistan', 'Turkménistan', 'Kirghizistan', 'Tadjikistan']], ['Asie de l’Est', ['Chine', 'Japon', 'Corée du Nord', 'Corée du Sud', 'Mongolie', 'Taïwan']], ['Asie du Sud-Est', ['Vietnam', 'Philippines', 'Thaïlande', 'Malaisie', 'Singapour', 'Myanmar']], ['Asie du Sud', ['Inde', 'Pakistan', 'Bangladesh', 'Sri Lanka', 'Népal', 'Bhoutan', 'Maldives']]]],
  'Afrique': [[18, 4], [['Maghreb', ['Maroc', 'Algérie', 'Tunisie', 'Libye']], ['Afrique de l’Ouest', ['CEDEAO', 'Nigéria']], 'Afrique centrale', 'Afrique de l’Est', 'Afrique australe']],
  'Océanie': [[145, -25], []]
};

// Pays que le globe met en évidence pour les rubriques qui ne sont pas un pays.
const ZONES = {
  'Union européenne': 'Allemagne, Autriche, Belgique, Bulgarie, Chypre, Croatie, Danemark, Espagne, Estonie, Finlande, France, Grèce, Hongrie, Irlande, Italie, Lettonie, Lituanie, Luxembourg, Malte, Pays-Bas, Pologne, Portugal, Roumanie, Slovaquie, Slovénie, Suède, Tchéquie',
  'OTAN': 'Albanie, Allemagne, Belgique, Bulgarie, Canada, Croatie, Danemark, Espagne, Estonie, États-Unis, Finlande, France, Grèce, Hongrie, Islande, Italie, Lettonie, Lituanie, Luxembourg, Macédoine du Nord, Monténégro, Norvège, Pays-Bas, Pologne, Portugal, Roumanie, Royaume-Uni, Slovaquie, Slovénie, Suède, Tchéquie, Turquie',
  'Pays baltes': 'Estonie, Lettonie, Lituanie',
  'Amérique latine': 'Argentine, Bolivie, Brésil, Chili, Colombie, Costa Rica, Cuba, Équateur, Guatemala, Haïti, Honduras, Mexique, Nicaragua, Panama, Paraguay, Pérou, République dominicaine, Salvador, Uruguay, Venezuela',
  'Levant': 'Syrie, Liban, Israël, Palestine, Jordanie',
  'CEDEAO': 'Bénin, Cap-Vert, Côte d’Ivoire, Gambie, Ghana, Guinée, Guinée-Bissau, Libéria, Nigéria, Sénégal, Sierra Leone, Togo',
  'Afrique de l’Ouest': 'Bénin, Burkina Faso, Cap-Vert, Côte d’Ivoire, Gambie, Ghana, Guinée, Guinée-Bissau, Libéria, Mali, Mauritanie, Niger, Nigéria, Sénégal, Sierra Leone, Togo',
  'Afrique centrale': 'Angola, Cameroun, République centrafricaine, Tchad, Congo, République démocratique du Congo, Guinée équatoriale, Gabon, Sao Tomé-et-Principe',
  'Afrique de l’Est': 'Burundi, Comores, Djibouti, Érythrée, Éthiopie, Kenya, Madagascar, Malawi, Maurice, Mozambique, Ouganda, Rwanda, Somalie, Soudan du Sud, Tanzanie, Zambie, Zimbabwe',
  'Afrique australe': 'Afrique du Sud, Botswana, Eswatini, Lesotho, Namibie'
};

const cle = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const adresse = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');

// Toutes les rubriques géographiques à plat : { adresse: { n: nom, p: adresse du parent } }
const stop = (f, m) => { throw new Error(`${f} : ${m}`); };
const LIEUX = {};
const ajouter = (n, p) => {
  const id = adresse(n);
  if (LIEUX[id] || ['une', 'regions', 'breves'].includes(id)) stop('REGIONS', `rubrique en double « ${n} »`);
  LIEUX[id] = { n, p };
  return id;
};

// Empreinte du contenu, ajoutée aux adresses des styles et scripts : les navigateurs rechargent dès qu'un fichier change.
const v = (f) => `${f}?v=${require('crypto').createHash('md5').update(fs.readFileSync(f)).digest('hex').slice(0, 8)}`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
for (const [region, [, zones]] of Object.entries(REGIONS)) {
  const p = ajouter(region, '');
  for (const z of zones) {
    const [nom, sous] = Array.isArray(z) ? z : [z, []], g = ajouter(nom, p);
    for (const x of sous) ajouter(x, g);
  }
}
const ECO = ajouter('Économie', '');
for (const [t, d] of Object.entries(THEMES)) LIEUX[ajouter(t, ECO)].d = d;
const chemin = (id) => (id ? [...chemin(LIEUX[id].p), id] : []);

// ---------- Lecture des articles ----------
// Espaces insécables : « 91 % », « 3 000 », « 8 juillet » et ponctuation française.
const insecable = (s) => s.replace(/ (?=[:;!?»%])/g, '\u00a0').replace(/« /g, '«\u00a0').replace(/(\d) (?=\d{3}\b|(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b)/g, '$1\u00a0');

function inline(s) {
  return esc(insecable(s))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

// Markdown réduit : paragraphes, ## intertitre, > citation, « ! » note, - liste.
// Les citations et les sources vont dans la marge. Chaque intertitre ouvre un nouveau
// bloc de colonnes, pour ne pas avoir à remonter tout l'article en bas de colonne.
function corps(md) {
  const blocs = [[]], citations = [];
  let premier = true, taille = 0;
  const liste = (l) => l.trim().split(/\n(?=- )/).map((x) => `<li>${inline(x.replace(/^- /, ''))}</li>`).join('');
  const [texte, sources] = md.split(/^## Sources\s*$/m);
  for (const b of texte.trim().split(/\n\s*\n/).filter(Boolean)) {
    const l = b.trim();
    if (l.startsWith('> ')) { citations.push(`<blockquote>${inline(l.replace(/^> ?/gm, '').replace(/\n/g, ' '))}</blockquote>`); continue; }
    if ((l.startsWith('## ') && taille) || taille > 3500) { blocs.push([]); taille = 0; }
    const fin = blocs[blocs.length - 1];
    taille += l.length;
    if (l.startsWith('## ')) fin.push(`<h2>${inline(l.slice(3))}</h2>`);
    else if (l.startsWith('! ')) fin.push(`<aside>${inline(l.slice(2))}</aside>`);
    else if (l.startsWith('- ')) fin.push(`<ul>${liste(l)}</ul>`);
    else { fin.push(`<p${premier ? ' class="lead"' : ''}>${inline(l.replace(/\n/g, ' '))}</p>`); premier = false; }
  }
  return {
    texte: blocs.map((b) => `<div class="body">${b.join('')}</div>`).join(''),
    marge: citations.join('') + (sources ? `<section class="sources"><h2>Sources</h2><ul>${liste(sources)}</ul></section>` : '')
  };
}

// Titre de couverture : lignes choisies avec « / », sinon coupées automatiquement.
function couper(titre) {
  const out = [''];
  for (const m of titre.split(' ')) {
    const l = out[out.length - 1];
    if (l && (l + ' ' + m).length > 13 && !/^[:;!?»]/.test(m)) out.push(m); else out[out.length - 1] = l ? l + ' ' + m : m;
  }
  return out;
}

function lire(f) {
  const m = fs.readFileSync(path.join('articles', f), 'utf8').replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) stop(f, 'en-tête --- manquant');
  const a = { id: f.replace(/\.md$/, ''), corps: m[2] };
  for (const l of m[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) a[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  for (const k of ['titre', 'chapo', 'date', 'numero', 'rubrique', 'region', 'pays']) if (!a[k]) stop(f, `champ « ${k} » manquant`);
  if (!/^[a-z0-9-]+$/.test(a.id)) stop(f, 'nom de fichier : minuscules, chiffres et tirets seulement');
  if (!/^\d{4}-\d\d-\d\d$/.test(a.date)) stop(f, 'date attendue : AAAA-MM-JJ');
  if (!RUBRIQUES.includes(a.rubrique)) stop(f, `rubrique inconnue « ${a.rubrique} »`);
  if (!REGIONS[a.region]) stop(f, `région inconnue « ${a.region} »`);
  if (a.zone) a.zone = a.zone.replace(/'/g, '’');
  if (a.zone && !REGIONS[a.region][1].flat(2).includes(a.zone)) stop(f, `sous-région inconnue « ${a.zone} »`);
  a.titre = insecable(a.titre);
  a.chapo = insecable(a.chapo);
  if (a.theme && !THEMES[a.theme]) stop(f, `thème inconnu « ${a.theme} »`);
  a.lieux = chemin(adresse(a.zone || a.region));
  a.theme = a.theme ? adresse(a.theme) : '';
  a.classe = [...a.lieux, ...(a.theme ? chemin(a.theme) : a.rubrique === 'Économie' ? [ECO] : [])];
  if (a.image && !fs.existsSync(path.join('images', a.image))) stop(f, `image « ${a.image} » absente du dossier images`);
  if (a.image && !a.alt) stop(f, 'champ « alt » manquant : décris l’image en une phrase');
  a.numero = Number(a.numero);
  a.lignes = a.couverture ? a.couverture.split(' / ') : couper(a.titre);
  a.dateTexte = new Date(a.date + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return a;
}

// ---------- Cartes gravées ----------
function cartographe(geo, topo) {
  const monde = require('./outils/monde.js')(require('world-atlas/countries-50m.json'));
  const pays = monde.objects.countries.geometries;
  const noms = new Map(pays.map((p) => [cle(p.properties.name), p]));
  const en = new Intl.DisplayNames('en', { type: 'region' }), fr = new Intl.DisplayNames('fr', { type: 'region' });
  const autres = { macedoinedunord: 'macedonia', republiquedominicaine: 'dominicanrep', capvert: 'caboverde', guineeequatoriale: 'eqguinea', saotomeetprincipe: 'saotomeandprincipe', palestine: 'palestine', republiquetcheque: 'czechia', kirghizistan: 'kyrgyzstan', coreedunord: 'northkorea', coreedusud: 'southkorea', etatsunis: 'unitedstatesofamerica', republiquedemocratiqueducongo: 'demrepcongo', coteivoire: 'cotedivoire', birmanie: 'myanmar', turquie: 'turkey', bosnieherzegovine: 'bosniaandherz', soudandusud: 'ssudan', republiquecentrafricaine: 'centralafricanrep', };
  for (let i = 0; i < 676; i++) {
    const c = String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26));
    const p = noms.get(cle(en.of(c) || ''));
    if (p && !noms.has(cle(fr.of(c)))) noms.set(cle(fr.of(c)), p);
  }
  for (const [k, v] of Object.entries(autres)) if (noms.has(v) && !noms.has(k)) noms.set(k, noms.get(v));

  const trouver = (liste, ou) => liste.split(',').map((n) => noms.get(cle(n)) || stop(ou, `pays inconnu « ${n.trim()} »`));

  // Centre et zoom du globe pour une rubrique, d'après la plus grande terre de chaque pays.
  function situer(id) {
    const l = LIEUX[id], enfants = Object.keys(LIEUX).filter((x) => LIEUX[x].p === id);
    if (id === 'otan') return { c: [-25, 52], k: 1, codes: trouver(ZONES.OTAN, l.n).map((p) => p.id) }; // des deux côtés de l'Atlantique
    if (!l.p) return { c: REGIONS[l.n][0], k: 1.18, codes: [] };
    const liste = ZONES[l.n] || (enfants.length ? enfants.map((x) => LIEUX[x].n).filter((n) => !ZONES[n]).join(',') : l.n);
    const plus = enfants.length && !ZONES[l.n] ? enfants.map((x) => ZONES[LIEUX[x].n]).filter(Boolean).join(',') : '';
    const choix = trouver([liste, plus].filter(Boolean).join(','), l.n);
    const terres = choix.map((p) => {
      const g = topo.feature(monde, p).geometry;
      const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((coordinates) => ({ type: 'Polygon', coordinates }));
      return polys.sort((a, b) => geo.geoArea(b) - geo.geoArea(a))[0];
    });
    const c = geo.geoCentroid({ type: 'GeometryCollection', geometries: terres });
    const rayon = Math.max(...terres.flatMap((t) => t.coordinates[0].map((p) => geo.geoDistance(c, p))));
    const k = Math.max(1, Math.min(choix.length > 1 ? 5 : 3.4, (choix.length > 9 ? 0.66 : 0.52) / Math.sin(Math.min(rayon, Math.PI / 2))));
    return { c: c.map((v) => Math.round(v * 10) / 10), k: Math.round(k * 100) / 100, codes: choix.map((p) => p.id) };
  }
  for (const id of Object.keys(LIEUX)) if (chemin(id)[0] !== ECO) Object.assign(LIEUX[id], situer(id));

  const VILLES = JSON.parse(fs.readFileSync('vendor/villes.json', 'utf8'));

  return function carte(a, encre, fond, detail) {
    // Champs facultatifs « carte » (pays à montrer) et « points » (Ville longitude latitude; …) : carte de situation.
    const situation = detail && a.points, choix = trouver((situation && a.carte) || a.pays, a.id);
    if (!situation) a.codes = choix.map((p) => p.id);
    const hi = { type: 'FeatureCollection', features: choix.map((p) => topo.feature(monde, p)) };
    const c = geo.geoCentroid(hi);
    if (!situation) a.centre = a.globe ? a.globe.split(',').map(Number) : [Math.round(c[0]), Math.round(c[1] * 0.6)];
    const proj = geo.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).precision(0.5).fitExtent(situation ? [[75, 115], [725, 485]] : [[190, 158], [610, 442]], hi);
    if (proj.scale() > 5000) proj.scale(5000);
    proj.clipExtent([[-5, -5], [805, 605]]);
    const g = geo.geoPath(proj).digits(1);
    const pas = proj.scale() > 1500 ? 5 : 10;
    const terre = g(topo.merge(monde, pays.filter((p) => !choix.includes(p)))) || '';
    const grille = g(geo.geoGraticule().step([pas, pas]).extentMinor([[c[0] - 60, Math.max(-85, c[1] - 45)], [c[0] + 60, Math.min(85, c[1] + 45)]])()) || '';
    const eau = (detail ? [[20, .35], [18.4], [10, .55], [8.4]] : [[33, .42], [31], [21, .55], [19], [11, .7], [9]])
      .map(([w, o]) => ['l', 'i'].map((x) => `<use href="#${x}" stroke-width="${w}" stroke="${o ? encre : fond}"${o ? ` stroke-opacity="${o}"` : ''}/>`).join('')).join('');
    if (detail) {
      // Carte de l'article : capitale et grandes villes d'un pays, capitales seules s'il y en a plusieurs.
      const noms = [], mettre = (k, t, ll) => { const p = proj(ll); if (p) noms.push({ x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10, t, k, s: 1 }); };
      const V = a.codes.map((id) => VILLES[id]).filter(Boolean);
      if (situation) {
        for (const x of a.points.split(';')) {
          const m = x.trim().match(/^(.+?) (-?[\d.]+) (-?[\d.]+)$/) || stop(a.id, `point illisible « ${x.trim()} » (attendu : Ville longitude latitude)`);
          mettre('frappe', m[1], [Number(m[2]), Number(m[3])]);
        }
        for (const p of choix) {
          const f = topo.feature(monde, p);
          mettre('pays', VILLES[p.id].n, geo.geoCentroid(f));
          if (geo.geoArea(f) < 0.002) noms[noms.length - 1].petit = 1; // nom à côté, pour ne pas cacher le pays
        }
      } else for (const v of V) mettre('cap', v.cap[0], v.cap.slice(1));
      if (!situation && V.length === 1) V[0].v.forEach((v) => mettre('ville', v[0], v.slice(1)));
      return `<svg class="carte" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Carte : ${esc(situation ? a.legende_carte || a.carte || a.pays : a.pays)}"><metadata>${JSON.stringify(noms).replace(/</g, '\\u003c')}</metadata><defs><pattern id="h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="${encre}" stroke-width=".8" stroke-opacity=".55"/></pattern><path id="l" d="${terre}"/><path id="i" d="${g(hi)}"/></defs><rect width="800" height="600" fill="${fond}"/><path d="${grille}" fill="none" stroke="${encre}" stroke-width=".8" opacity=".4"/><g fill="none" stroke-linejoin="round">${eau}</g><use href="#l" fill="${fond}"/><use href="#l" fill="url(#h)" stroke="${encre}" stroke-width="1.4"/><use href="#i" fill="${encre}" stroke="${fond}" stroke-width="1.4"/><g class="noms"></g></svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><defs><pattern id="h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V5" stroke="${encre}"/></pattern><path id="l" d="${terre}"/><path id="i" d="${g(hi)}"/></defs><rect width="800" height="600" fill="${fond}"/><path d="${grille}" fill="none" stroke="${encre}" stroke-width=".8" opacity=".5"/><g fill="none" stroke-linejoin="round">${eau}</g><use href="#l" fill="${fond}"/><use href="#l" fill="url(#h)" stroke="${encre}" stroke-width="1.4"/><use href="#i" fill="${encre}" stroke="${fond}" stroke-width="1.4"/></svg>`;
  };
}

// ---------- Pages ----------
const LOGO = '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M32 40C26 36 14 35 6 37V12C14 10 26 11 32 15M32 40C38 36 50 35 58 37V12C50 10 38 11 32 15"/><path d="M3 14V40C11 38 24 39 32 44C40 39 53 38 61 40V14"/><path d="M52 3 22 27l11 3zM52 3 33 30l3 11z" style="fill:var(--p)"/></svg>';

// Le « o » de « bord » est un petit globe. Il est dessiné une fois par page, puis réutilisé dans le pied.
let GLOBE = '';
function dessinerGlobe(geo, topo) {
  const w = require('./outils/monde.js')(require('world-atlas/countries-110m.json'));
  const terres = topo.merge(w, w.objects.countries.geometries).coordinates.map((coordinates) => ({ type: 'Polygon', coordinates })).filter((p) => geo.geoArea(p) > 0.012);
  const g = geo.geoPath(geo.geoOrthographic().rotate([-18, -18]).scale(46).translate([50, 50])).digits(1);
  GLOBE = `<circle class="gm" cx="50" cy="50" r="46"/><path class="gt" d="${g({ type: 'GeometryCollection', geometries: terres })}"/><path class="gg" d="${g(geo.geoGraticule().step([30, 30])())}"/><circle class="gb" cx="50" cy="50" r="46"/>`;
}
const nomGlobe = (copie) => `<span aria-hidden="true">Carnet de b<svg class="o" viewBox="0 0 100 100">${copie ? '<use href="#globe-o"/>' : `<g id="globe-o">${GLOBE}</g>`}</svg>rd</span>`;

function page({ titre, desc, url, racine, num, nav, contenu, scripts = '', article, classe = '' }) {
  const ld = article ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: article.titre, description: article.chapo, datePublished: article.date, inLanguage: 'fr', url, author: { '@type': 'Organization', name: NOM }, publisher: { '@type': 'Organization', name: NOM } }).replace(/</g, '\\u003c')}</script>` : '';
  return `<!doctype html>
<html lang="fr" style="--c:${esc(num.couleur)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titre)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}"><meta property="og:type" content="${article ? 'article' : 'website'}"><meta property="og:site_name" content="${NOM}"><meta property="og:title" content="${esc(titre)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">${article && article.image ? `<meta property="og:image" content="${SITE}images/${article.image}"><meta name="twitter:card" content="summary_large_image">` : ''}<meta property="og:locale" content="fr_FR"><meta name="theme-color" content="${PAPIER}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital@1&family=Libre+Caslon+Condensed:wght@700&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&display=swap">
<link rel="icon" href="${racine}favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="${racine}${v('style.css')}">${ld}</head>
<body data-racine="${racine}"${classe ? ` class="${classe}"` : ''}>
<header class="mast"><div class="tete"><a class="logo" href="${racine}" aria-label="${NOM}, accueil">${LOGO}${nomGlobe()}</a>
<p class="exergue"><q>${CITATION[0]}</q> <cite>${CITATION[1]}, <i>${CITATION[2]}</i>, ${CITATION[3]}</cite></p></div>
<div class="line"><nav aria-label="Principale">${nav}</nav></div></header>
${bandeau(racine)}
<main id="contenu">${contenu}</main>
<footer><span class="logo" role="img" aria-label="${NOM}">${nomGlobe(true)}</span></footer>
<script src="${racine}${v('menu.js')}" defer></script>
${scripts}<script data-goatcounter="${MESURE}" async src="https://gc.zgo.at/count.js"></script>${article ? `<script src="${racine}${v('lecture.js')}" defer></script>` : ''}
</body></html>
`;
}

// Bandeau des régions, sur toutes les pages. Chaque rubrique a son adresse : accueil#iran.
let TOUS = [], PLUSIEURS = false;
function bandeau(racine) {
  const nb = (id) => TOUS.filter((a) => a.classe.includes(id)).length;
  const lien = (id, nom, cl = '') => `<a href="${racine}#${id}" class="${[cl, nb(id) ? '' : 'vide'].filter(Boolean).join(' ')}">${esc(nom || LIEUX[id].n)}${nb(id) ? ` <small>(${nb(id)})</small>` : ''}</a>`;
  const de = (id) => Object.keys(LIEUX).filter((x) => LIEUX[x].p === id);
  // L'économie n'est pas un lieu : sur ordinateur elle a son encadré sur l'accueil, sur téléphone elle ferme la liste.
  return `<nav class="rg" id="rg" aria-label="Rubriques"><a class="r1" href="${racine}#une" data-r="une">À la une</a>${de('').map((r) => {
    const groupes = de(r);
    if (!groupes.length) return lien(r, '', 'r1').replace('<a ', `<a data-r="${r}" `);
    const simple = groupes.every((g) => !de(g).length);
    return `<details name="rg"${r === ECO ? ' class="theme"' : ''}><summary class="r1" data-r="${r}">${esc(LIEUX[r].n)}</summary><div class="menu${simple ? ' simple' : ''}">${lien(r, `Tout voir : ${LIEUX[r].n}`, 'tout')}${groupes.map((g) => `<div class="gr">${lien(g, '', 'gt')}${LIEUX[g].d ? `<p>${esc(LIEUX[g].d)}</p>` : ''}${de(g).length ? `<ul><li class="tel">${lien(g, `Tout : ${LIEUX[g].n}`)}</li>${de(g).map((x) => `<li>${lien(x)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div></details>`;
  }).join('')}<a class="r1 pg" href="${racine}articles/">Articles</a>${PLUSIEURS ? `<a class="r1 pg" href="${racine}numeros/">Numéros</a>` : ''}</nav>`;
}

// Menu : sur téléphone, les onglets de l'accueil remplacent les colonnes.
const menu = (racine, nums, onglets) => `${onglets
  ? '<a class="tab" data-v="une" href="#une">À la une</a><a class="tab" data-v="regions" href="#regions">Rubriques</a><a class="tab" data-v="breves" href="#breves">Brèves</a>'
  : `<a href="${racine}">À la une</a><a class="tab" href="${racine}#regions">Rubriques</a>`}<a href="${racine}articles/">Articles</a>${nums.length > 1 ? `<a href="${racine}numeros/">Numéros</a>` : ''}`;

// Champ facultatif « cadrage » : part de l'image à garder quand elle est rognée, de 0 (gauche) à 100 (droite).
const cadrer = (a) => (/^\d{1,3}$/.test(a.cadrage || '') ? ` style="object-position:${a.cadrage}% 35%"` : '');

// Photo de l'article, ou sa carte s'il n'en a pas.
const vignette = (a, racine, lazy) => (a.image ? `<img src="${racine}images/${a.image}" alt="${esc(a.alt)}"${cadrer(a)}${lazy ? ' loading="lazy"' : ''}>` : `<img src="${racine}articles/${a.id}/carte.svg" alt="Carte : ${esc(a.pays)}"${lazy ? ' loading="lazy"' : ''}>`);

function accueil(num, tous, nums, racine) {
  const du = tous.filter((a) => a.numero === num.numero);
  const une = du.find((a) => a.une === 'oui') || du[0];
  const reste = du.filter((a) => a !== une).slice(0, 3);
  const lien = (a) => `${racine}articles/${a.id}/`;
  const lignes = une ? une.lignes : ['Premier', 'numéro en', 'préparation'];
  const titre = lignes.join(' ');
  const k = Math.min(1, 34 / titre.length).toFixed(2); // un titre long est réduit
  const donnees = { globe: une ? une.centre : [20, 20], codes: une ? une.codes : [], lieux: LIEUX, articles: tous.map((a) => ({ t: a.titre, u: lien(a), l: a.classe, k: a.rubrique, d: a.dateTexte, c: a.codes })) };
  const contenu = `
<section class="une" id="bloc-une" style="--k:${k}"><h1 class="t">${une ? `<a href="${lien(une)}">${esc(titre)}</a>` : esc(titre)}</h1>${une ? `<figure class="photo"><a href="${lien(une)}" tabindex="-1">${vignette(une, racine)}</a></figure><div class="deck"><p class="chapo">${esc(une.chapo)}</p><a class="btn" href="${lien(une)}">Lire l’article</a></div>` : '<p class="chapo">Les brèves sont déjà là.</p>'}</section>
${reste.length ? `<section class="aussi" id="aussi"><h2>À lire aussi</h2>${reste.map((a) => `<a href="${lien(a)}">${vignette(a, racine)}<i>${esc(a.zone || a.region)}</i><b>${esc(a.titre)}</b></a>`).join('')}</section>` : ''}
<section class="pan" id="pan" aria-live="polite" hidden></section>
<svg class="globe" id="g1" viewBox="-200 -200 400 400" aria-hidden="true"></svg>
<section class="brv"><h2>Brèves</h2><ol id="br"><li>Chargement des actualités…</li></ol><small>Sélection automatique de la presse</small>
<nav class="eco" aria-label="Économie"><h2><a href="#${ECO}" data-l="${ECO}">Économie</a></h2>${Object.keys(THEMES).map((t) => { const id = adresse(t), n = tous.filter((a) => a.theme === id).length; return `<a href="#${id}" data-l="${id}"${n ? '' : ' class="vide"'}>${esc(t)}${n ? ` <small>(${n})</small>` : ''}</a>`; }).join('')}</nav></section>`;
  const scripts = `<script type="application/json" id="donnees">${JSON.stringify(donnees).replace(/</g, '\\u003c')}</script>
${['d3-array', 'd3-geo', 'topojson-client'].map((x) => `<script src="${racine}${v(`vendor/${x}.min.js`)}" defer></script>`).join('')}<script src="${racine}${v('cartes.js')}" defer></script><script src="${racine}${v('site.js')}" defer></script>
`;
  return { nav: menu(racine, nums, true), contenu, scripts, classe: 'front' };
}

function listeArticles(tous, nums, num) {
  const rub = RUBRIQUES.filter((x) => tous.some((a) => a.rubrique === x));
  const filtre = rub.length > 1 ? `<div class="chips" id="chips" role="group" aria-label="Filtrer par rubrique">${['Tout', ...rub].map((x, i) => `<button aria-pressed="${!i}">${x}</button>`).join('')}</div>` : '';
  return page({
    titre: `Articles | ${NOM}`, desc: `Tous les articles. ${DESC}`, url: `${SITE}articles/`, racine: '../', num, nav: menu('../', nums),
    contenu: `<div class="top"><h1>Articles</h1>${filtre}</div><ul class="som" id="som">${tous.map((a) => `<li data-r="${a.rubrique}"><a href="${a.id}/"><span class="map">${vignette(a, '../', true)}</span><span><i class="k">${esc(a.rubrique)}, ${esc(a.zone || a.region)}</i><h2>${esc(a.titre)}</h2><p>${esc(a.chapo)}</p></span></a></li>`).join('')}</ul>`,
    scripts: filtre ? `<script>{const c=document.getElementById('chips');c.onclick=e=>{if(e.target.tagName!=='BUTTON')return;const r=e.target.textContent;c.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===e.target));document.querySelectorAll('#som li').forEach(l=>{l.hidden=r!=='Tout'&&l.dataset.r!==r})}}</script>\n` : ''
  });
}

function listeNumeros(tous, nums, num) {
  return page({
    titre: `Numéros | ${NOM}`, desc: `Tous les numéros. ${DESC}`, url: `${SITE}numeros/`, racine: '../', num, nav: menu('../', nums),
    contenu: `<div class="top"><h1>Numéros</h1></div><ul class="iss">${nums.map((n) => { const u = tous.find((a) => a.numero === n.numero && a.une === 'oui') || tous.find((a) => a.numero === n.numero); return u ? `<li><a style="--k:${esc(n.couleur)}" href="${n.numero}/"><span class="fr"><i>${NOM}</i><span class="rd"><img src="../articles/${u.id}/carte.svg" alt="" loading="lazy"></span><b>${esc(u.lignes.join(' '))}</b></span></a><p>Numéro ${n.numero}, ${esc(n.mois)}</p></li>` : ''; }).join('')}</ul>`
  });
}

async function main() {
  const geo = await import('d3-geo'), topo = require('topojson-client');
  const nums = JSON.parse(fs.readFileSync('numeros.json', 'utf8')).sort((a, b) => b.numero - a.numero);
  const tous = fs.readdirSync('articles').filter((f) => f.endsWith('.md')).map(lire).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  for (const n of nums) if (!/^#[0-9a-f]{6}$/i.test(n.couleur)) stop('numeros.json', `couleur invalide « ${n.couleur} »`);
  for (const a of tous) if (!nums.some((n) => n.numero === a.numero)) stop(a.id, `numéro ${a.numero} absent de numeros.json`);

  // Un article ou un numéro supprimé ne laisse pas de page derrière lui.
  for (const d of fs.readdirSync('articles', { withFileTypes: true })) if (d.isDirectory()) fs.rmSync(path.join('articles', d.name), { recursive: true });
  fs.rmSync('numeros', { recursive: true, force: true });

  TOUS = tous;
  PLUSIEURS = nums.length > 1;
  dessinerGlobe(geo, topo);
  const carte = cartographe(geo, topo);
  tous.forEach((a, i) => {
    const num = nums.find((n) => n.numero === a.numero), dir = path.join('articles', a.id), r = '../../';
    fs.mkdirSync(dir, { recursive: true });
    const pale = a.une !== 'oui' && i % 2;
    fs.writeFileSync(path.join(dir, 'carte.svg'), carte(a, pale ? num.couleur : PAPIER, pale ? PAPIER : num.couleur));
    const c = corps(a.corps), carteArticle = carte(a, PAPIER, num.couleur, true);
    if (a.points) c.texte += `<figure class="situation"><div class="map">${carteArticle}</div>${a.legende_carte ? `<figcaption><i></i>${esc(a.legende_carte)}</figcaption>` : ''}</figure>`;
    else if (a.image) c.marge = `<figure class="map">${carteArticle}</figure>${c.marge}`; // la photo prend la place de la carte, qui passe dans la marge
    const contenu = `<article><header class="open"><div><p class="k">${esc(a.rubrique)}. ${a.lieux.map((id) => `<a href="${r}#${id}">${esc(LIEUX[id].n)}</a>`).join(', ')}.${a.theme ? ` <a href="${r}#${a.theme}">${esc(LIEUX[a.theme].n)}</a>.` : ''} <time datetime="${a.date}">${a.dateTexte}</time></p><h1>${esc(a.titre)}</h1><p class="chapo">${esc(a.chapo)}</p></div>${a.image ? `<figure class="photo"><img src="${r}images/${a.image}" alt="${esc(a.alt)}"${cadrer(a)}>${a.legende || a.credit ? `<figcaption>${esc(a.legende || '')}${a.credit ? ` <span class="credit">${/^(Pixabay|Pexels|Unsplash)/.test(a.credit) ? 'Photo : ' : '© '}${esc(a.credit)}</span>` : ''}</figcaption>` : ''}</figure>` : `<figure class="map">${carteArticle}</figure>`}</header><div class="txt"><div>${c.texte}</div>${c.marge ? `<div class="marge">${c.marge}</div>` : ''}</div></article>`;
    fs.writeFileSync(path.join(dir, 'index.html'), page({ titre: `${a.titre} | ${NOM}`, desc: a.chapo, url: `${SITE}articles/${a.id}/`, racine: r, num, nav: menu(r, nums), contenu, article: a, scripts: `<script src="${r}${v('cartes.js')}" defer></script>\n` }));
  });

  // Thèmes : le globe montre les pays des articles du thème, ou le monde s'il n'y en a pas.
  for (const id of Object.keys(LIEUX)) if (chemin(id)[0] === ECO) {
    const la = tous.filter((a) => a.classe.includes(id));
    Object.assign(LIEUX[id], { c: la.length ? la[0].centre : [20, 20], k: 1, codes: [...new Set(la.flatMap((a) => a.codes))] });
  }

  // L'accueil montre le numéro le plus récent qui a au moins un article.
  const actuel = nums.find((n) => tous.some((a) => a.numero === n.numero)) || nums[0];
  fs.writeFileSync('index.html', page({ titre: NOM, desc: DESC, url: SITE, racine: './', num: actuel, ...accueil(actuel, tous, nums, './') }));
  fs.writeFileSync('articles/index.html', listeArticles(tous, nums, actuel));
  const pages = [SITE, `${SITE}articles/`, ...tous.map((a) => `${SITE}articles/${a.id}/`)];
  if (nums.length > 1) { fs.mkdirSync('numeros'); fs.writeFileSync('numeros/index.html', listeNumeros(tous, nums, actuel)); pages.push(`${SITE}numeros/`); }
  if (nums.length > 1) for (const n of nums) if (tous.some((a) => a.numero === n.numero)) {
    fs.mkdirSync(`numeros/${n.numero}`, { recursive: true });
    const url = `${SITE}numeros/${n.numero}/`;
    fs.writeFileSync(`numeros/${n.numero}/index.html`, page({ titre: `Numéro ${n.numero} | ${NOM}`, desc: DESC, url, racine: '../../', num: n, ...accueil(n, tous, nums, '../../') }));
    pages.push(url);
  }
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  console.log(`${tous.length} article(s), ${nums.length} numéro(s).`);
}

main().catch((e) => { console.error('Fabrication arrêtée :', e.message); process.exitCode = 1; });
