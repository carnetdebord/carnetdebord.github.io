// Fond de carte commun au site : le Maroc comprend le Sahara, sans frontière intérieure.
//   node outils/monde.js   refait vendor/monde.json, le fond du globe
const fs = require('fs'), topo = require('topojson-client');

function unir(monde) {
  const G = monde.objects.countries.geometries, nom = (n) => G.find((g) => g.properties.name === n);
  const maroc = nom('Morocco'), sahara = nom('W. Sahara');
  if (sahara) {
    Object.assign(maroc, topo.mergeArcs(monde, [maroc, sahara]));
    G.splice(G.indexOf(sahara), 1);
  }
  return monde;
}
module.exports = unir;

if (require.main === module) fs.writeFileSync('vendor/monde.json', JSON.stringify(unir(require('world-atlas/countries-110m.json'))));
