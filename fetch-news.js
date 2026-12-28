// Brèves : mélange plusieurs flux d'actualité internationale dans news.json.
const fs = require('fs');

const FLUX = [
  ['France 24', 'https://www.france24.com/fr/rss'],
  ['franceinfo', 'https://www.franceinfo.fr/monde.rss'],
  ['RFI', 'https://www.rfi.fr/fr/rss'],
  ['RFI', 'https://www.rfi.fr/fr/afrique/rss'],
  ['ONU Info', 'https://news.un.org/feed/subscribe/fr/news/all/rss.xml']
];
const NOMBRE = 6;        // brèves affichées
const PAR_SOURCE = 2;    // au plus, pour garder un mélange
const PAR_SUJET = 2;     // au plus, quand une même actualité occupe toute la presse
const AGE_MAX = 48;      // heures
// Hors sujet : émissions, podcasts, sport, culture, faits divers…
const ECARTER = /\/(podcasts?|emissions?|émissions?|%C3%A9missions?|sports?|foot(ball)?|jeux-olympiques|culture|cinema|people|vid[eé]os?|info-en-continu|journal|faits-divers|meteo|tv-programmes)(\/|-|$)|replay-/i;
const ECARTER_TITRE = /^(le journal|journal de|revue de presse|vidéo|en images|podcast)\b|programmes? télé|coupe du monde|ligue des champions|\bJO\b/i;

const entites = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç' };
const texte = (s) => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&(\w+);/g, (m, n) => entites[n] ?? m).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/'/g, '’').trim();
// Titres : guillemets français, sans les étiquettes du type « TEMOIGNAGES. »
const propre = (t) => t.replace(/^(?:[A-ZÀ-Ü][A-ZÀ-Ü -]{4,}[.:]|(?:direct|en direct|reportage|vrai ou faux)\s*[.:])\s*/i, (m) => (m === m.toUpperCase() || /^(en direct|direct|reportage|vrai)/i.test(m) ? '' : m)).replace(/"([^"]+)"/g, '«\u00a0$1\u00a0»').replace(/ ([:;!?»])/g, '\u00a0$1');
const balise = (bloc, nom) => bloc.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`))?.[1];

async function lire([source, adresse]) {
  try {
    const res = await fetch(adresse, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (lecteur RSS)' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const xml = await res.text();
    const tous = [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].map((m) => {
      const d = new Date(texte(balise(m[1], 'pubDate')) || NaN);
      return { date: Number.isNaN(d.getTime()) ? '' : d.toISOString(), title: propre(texte(balise(m[1], 'title'))), url: texte(balise(m[1], 'link')).replace(/’/g, "'"), source };
    });
    const bons = tous.filter((n) => n.title && n.date && /^https?:\/\//.test(n.url) && !ECARTER.test(n.url) && !ECARTER_TITRE.test(n.title)
      && Date.now() - new Date(n.date) < AGE_MAX * 36e5 && new Date(n.date) <= Date.now() + 6e5);
    console.log(`${source} : ${tous.length} lues, ${bons.length} gardées`);
    return bons;
  } catch (e) {
    console.log(`${source} : indisponible (${e.message})`);
    return [];
  }
}

// Deux titres qui partagent la moitié de leurs mots importants parlent de la même nouvelle.
const mots = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((m) => m.length > 3));
const pareil = (a, b) => { const x = mots(a), y = mots(b); return [...x].filter((m) => y.has(m)).length >= Math.min(x.size, y.size) / 2; };

// Un sujet : les quatre premières lettres d'un mot important (cuba, cubain), sauf mots trop courants.
const COURANTS = new Set(['dans', 'avec', 'pour', 'apre', 'avan', 'plus', 'leur', 'sont', 'etre', 'cett', 'comm', 'cont', 'mill', 'pays', 'mort', 'pres', 'mond', 'entr', 'deux', 'troi', 'fran']);
const sujets = (t) => new Set([...mots(t)].map((m) => m.slice(0, 4)).filter((m) => !COURANTS.has(m)));

async function main() {
  const toutes = (await Promise.all(FLUX.map(lire))).flat().sort((a, b) => b.date.localeCompare(a.date));
  const choix = [];
  // Un second tour, sans limite par source, complète la liste si des flux manquent.
  for (const limite of [PAR_SOURCE, NOMBRE]) for (const n of toutes) {
    if (choix.length === NOMBRE) break;
    const redite = [...sujets(n.title)].some((s) => choix.filter((c) => sujets(c.title).has(s)).length >= PAR_SUJET);
    if (redite || choix.filter((c) => c.source === n.source).length >= limite || choix.some((c) => pareil(c.title, n.title))) continue;
    choix.push({ ...n, time: new Date(n.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) });
  }
  choix.sort((a, b) => b.date.localeCompare(a.date));
  // Rien de valable : on garde l'ancienne liste plutôt que de l'effacer.
  if (!choix.length) throw new Error('aucune actualité valide dans les flux');
  fs.writeFileSync('news.json', JSON.stringify(choix, null, 2), 'utf-8');
  choix.forEach((n) => console.log(`  ${n.date.slice(5, 16)} ${n.source} : ${n.title}`));
}

main().catch((e) => { console.error('news.json conservé tel quel :', e.message); process.exitCode = 1; });
