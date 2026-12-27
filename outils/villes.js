// Prépare vendor/villes.json (capitales et grandes villes).
// Source : Natural Earth, domaine public, ne_10m_populated_places.geojson
//   node outils/villes.js chemin/vers/ne_10m_populated_places.geojson
// À relancer seulement pour changer une capitale ou une ville : le site lit le fichier produit.
const fs = require('fs');

(async () => {
  const geo = await import('d3-geo'), topo = require('topojson-client');
  const monde = require('./monde.js')(require('world-atlas/countries-50m.json'));
  const pays = topo.feature(monde, monde.objects.countries).features;
  const cle = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const en = new Intl.DisplayNames('en', { type: 'region' }), fr = new Intl.DisplayNames('fr', { type: 'region' });
  const atlas = { CD: 'demrepcongo', CF: 'centralafricanrep', SS: 'ssudan', GQ: 'eqguinea', DO: 'dominicanrep', BA: 'bosniaandherz', CI: 'cotedivoire', US: 'unitedstatesofamerica', MK: 'macedonia', CV: 'caboverde', PS: 'palestine', MM: 'myanmar', TR: 'turkey', SZ: 'eswatini', ST: 'saotomeandprincipe', SB: 'solomonis', CG: 'congo', CZ: 'czechia', TL: 'timorleste' };
  const noms = { CD: 'RD Congo', CG: 'Congo', US: 'États-Unis', AE: 'Émirats arabes unis', PS: 'Palestine', MM: 'Myanmar', CF: 'Centrafrique', ST: 'Sao Tomé', BA: 'Bosnie-Herzégovine', DO: 'Rép. dominicaine', NG: 'Nigéria', KG: 'Kirghizistan', VN: 'Vietnam' };
  // Capitales à corriger ou à préciser : [nom, longitude, latitude]
  const capitales = {
    KZ: ['Astana', 71.43, 51.17], BI: ['Gitega', 29.92, -3.43], BJ: ['Porto-Novo', 2.62, 6.5], CI: ['Yamoussoukro', -5.28, 6.82], MM: ['Naypyidaw', 96.12, 19.77], TZ: ['Dodoma', 35.74, -6.17],
    LK: ['Sri Jayawardenapura Kotte', 79.89, 6.89], BO: ['Sucre', -65.26, -19.04], ZA: ['Pretoria', 28.19, -25.75],
    GQ: ['Ciudad de la Paz', 10.82, 1.59], PS: ['Ramallah', 35.2, 31.9], IL: ['Jérusalem', 35.21, 31.78],
    NL: ['Amsterdam', 4.9, 52.37], PL: ['Varsovie', 21.01, 52.23], SA: ['Riyad', 46.71, 24.65], IN: ['New Delhi', 77.21, 28.61]
  };
  // Listes choisies à la main : [nom, longitude, latitude]
  const imposer = { MA: [['Casablanca', -7.62, 33.6], ['Marrakech', -8, 31.63], ['Laâyoune', -13.2, 27.15], ['Dakhla', -15.93, 23.71], ['Tanger', -5.8, 35.75], ['Agadir', -9.61, 30.44], ['Fès', -5, 34.05]] };
  const corrige = { Pusan: 'Busan', 'Hamhŭng': 'Hamhung', "Ch'ŏngjin": 'Chongjin', 'Kaesŏng': 'Kaesong', 'Khulnâ': 'Khulna', 'Râjshâhî': 'Rajshahi', 'Anurâdhapura': 'Anuradhapura', "Ta'izz": 'Taëz', 'Al Hudaydah': 'Hodeïda', 'Al Mukalla': 'Moukalla', 'Taëf': 'Taïf', 'Öskemen': 'Oskemen', 'Choybalsan': 'Choibalsan', 'Cần Thơ': 'Can Tho', 'Đà Nẵng': 'Da Nang', 'Hô Chi Minh-Ville': 'Hô Chi Minh-Ville', 'Cagayán de Oro': 'Cagayan de Oro' };
  const ecarter = new Set(['Nouveau Taipei', 'Saidu Sharif', 'Howrah', 'Amaravati', 'Dahuk', 'Arak', 'Ikare-Akoko', 'Karchi', 'Chakhrisabz', 'Kelang', 'Butterworth', 'Hyderâbâd', 'Hetauda', 'Delhi', 'Al Hilla', 'Karadj', 'Altay', 'Nonthaburi', 'Samut Prakan', 'Mannheim', 'Hechi', 'Mandera', 'Bytom', 'Gliwice', 'Dongguan']);

  const lieux = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).features.map((f) => f.properties);
  const sortie = {}, manque = [], ar = (v) => Math.round(v * 100) / 100;
  for (let i = 0; i < 676; i++) {
    const c = String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26));
    const f = pays.find((p) => cle(p.properties.name) === (atlas[c] || cle(en.of(c) || '')));
    if (!f || !f.id || sortie[f.id]) continue;
    const terres = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((coordinates) => ({ type: 'Polygon', coordinates })).sort((a, b) => geo.geoArea(b) - geo.geoArea(a));
    const centre = geo.geoCentroid(terres[0]);
    const rayon = Math.max(...terres[0].coordinates[0].map((p) => geo.geoDistance(centre, p)));
    const ici = lieux.filter((v) => v.ISO_A2 === c || (c === 'PS' && v.ADM0_A3 === 'PSX')).sort((a, b) => b.POP_MAX - a.POP_MAX);
    const nom = (v) => { const n = v.NAME_FR || v.NAME; return corrige[n] || n; };
    const nc = ici.find((v) => v.FEATURECLA === 'Admin-0 capital');
    const cap = capitales[c] || (nc && [nom(nc), ar(nc.LONGITUDE), ar(nc.LATITUDE)]);
    if (!cap) { manque.push(fr.of(c)); continue; }
    const choix = [], loin = Math.min(0.03, Math.max(0.004, rayon * 0.13));
    for (const v of ici) {
      const n = nom(v), xy = [v.LONGITUDE, v.LATITUDE];
      if (choix.length === 7 || ecarter.has(v.NAME_FR) || n === cap[0] || (c === 'MR' && n === 'Saint-Louis') || v.POP_MAX < 40000) continue;
      if ([cap.slice(1, 3), ...choix.map((x) => x.slice(1))].some((p) => geo.geoDistance(p, xy) < loin)) continue;
      choix.push([n, ar(xy[0]), ar(xy[1])]);
    }
    sortie[f.id] = { n: noms[c] || fr.of(c), a: Math.round(geo.geoArea(terres[0]) * 1e5) / 1e5, cap, v: imposer[c] || choix };
  }
  fs.writeFileSync('vendor/villes.json', '{\n' + Object.entries(sortie).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(',\n') + '\n}\n');
  console.log(Object.keys(sortie).length, 'pays. Sans capitale :', manque.join(', '));
})();
