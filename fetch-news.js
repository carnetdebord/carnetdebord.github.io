// Brèves : géopolitique, relations internationales et finance, tirées de plusieurs flux vers news.json.
const fs = require('fs');

// Rubrique, source, adresse. Un titre n'est gardé que s'il parle vraiment du sujet de sa rubrique.
const FLUX = [
  ['geo', 'Les Echos', 'https://services.lesechos.fr/rss/les-echos-monde.xml'],
  ['geo', 'Courrier international', 'https://www.courrierinternational.com/feed/all/rss.xml'],
  ['geo', 'Le Grand Continent', 'https://legrandcontinent.eu/fr/feed/'],
  ['geo', 'France 24', 'https://www.france24.com/fr/rss'],
  ['geo', 'RFI', 'https://www.rfi.fr/fr/rss'],
  ['fin', 'Les Echos', 'https://services.lesechos.fr/rss/les-echos-finance-marches.xml'],
  ['fin', 'La Tribune', 'https://www.latribune.fr/feed.xml'],
  ['fin', 'France 24', 'https://www.france24.com/fr/%C3%A9co-tech/rss'],
  ['fin', 'RFI', 'https://www.rfi.fr/fr/%C3%A9conomie/rss']
];
const NOMBRE = { geo: 4, fin: 2 };  // brèves par rubrique
const PAR_SOURCE = 2;               // au plus, pour garder un mélange
const AGE_MAX = { geo: 48, fin: 72 }; // heures

// Mots cherchés dans les titres, sans accents ni majuscules.
const SUJET = {
  geo: /\b(guerres?|frappes?|frappe|bombard\w*|offensives?|attaque\w*|armees?|militaires?|soldats?|troupes|navales?|missiles?|drones?|nucleaire|f-35|otan|onu|nations unies|conseil de securite|diplomat\w*|ambassad\w*|sanctions?|embargo|blocus|traites?|sommets?|pourparlers|negociations?|treve|cessez-le-feu|accord de paix|paix|frontier\w*|souverainete|annex\w*|coup d.etat|putsch|junte|rebelles?|djihad\w*|jihad\w*|terroris\w*|hezbollah|hamas|houthis?|kremlin|maison.blanche|pentagone|union europeenne|bruxelles|pekin|moscou|washington|teheran|kiev|poutine|trump|xi jinping|zelensky|netanyahou|ingerence\w*|espion\w*|geopoliti\w*|president elu|elu president|election\w*|presidentielle|legislatives|refugies|detroit|mer de chine|taiwan)\b/,
  fin: /\b(bourses?|marches? (financiers?|mondiaux|obligataires?|actions)|wall street|cac 40|nasdaq|banques? centrales?|bce|fed|reserve federale|taux|inflation|dettes?|obligations?|obligataires?|deficits?|budgets?|fmi|banque mondiale|dollars?|euro|yuan|yen|rouble|devises?|monnaies?|crypto\w*|bitcoin|petrole|petroliers?|gaz|opep|matieres premieres|metaux|terres rares|cuivre|uranium|cereales|ble|droits de douane|douaniers?|commerciales?|commerce mondial|exportations?|importations?|exporter|export|puces|semi-conducteurs|sanctions?|embargo|recession|croissance|pib|brics|fonds souverains?)\b/
};
// Écarté d'office : faits divers, fêtes, sport, culture, émissions, et politique intérieure française.
const HORS_SUJET = /\b(concerts?|bousculade|fetes?|noel|reveillon|nouvel an|recettes?|vins?|mode|festival|films?|series?|musique|chanteu\w*|acteurs?|actrices?|celebrit\w*|football|foot|match|coupe du monde|ligue|jo|tennis|rugby|mercato|meteo|canicule|incendie|accidents?|meurtres?|assassinat d.un|viols?|disparition|crash|sante|tele|podcast|horoscope|marine le pen|bardella|melenchon|lisnard|matignon|les sages|conseil constitutionnel|bercy|indemnites|assemblee nationale|projet de loi de finances|presidentielle 2027|municipales|le journal|revue de presse|en images|video|quiz)\b/;
const ECARTER = /\/(podcasts?|emissions?|%C3%A9missions?|sports?|culture|people|vid[eé]os?|journal|faits-divers|meteo|tv-programmes)(\/|-|$)/i;

const entites = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç' };
const texte = (s) => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&(\w+);/g, (m, n) => entites[n] ?? m).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/'/g, '’').trim();
// Titres : guillemets français, sans les étiquettes du type « TEMOIGNAGES. »
const propre = (t) => t.replace(/^(?:[A-ZÀ-Ü][A-ZÀ-Ü -]{4,}[.:]|(?:direct|en direct|reportage|vrai ou faux)\s*[.:])\s*/i, (m) => (m === m.toUpperCase() || /^(en direct|direct|reportage|vrai)/i.test(m) ? '' : m)).replace(/[“”]/g, '"').replace(/"([^"]+)"/g, '«\u00a0$1\u00a0»').replace(/(\S) ?([:;!?»])(?=\s|$)/g, '$1\u00a0$2').replace(/\u00a0+/g, '\u00a0').replace(/^«\s*/, '«\u00a0');
const balise = (bloc, nom) => bloc.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`))?.[1];

const plat = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00a0/g, ' ');

async function lire([rubrique, source, adresse]) {
  try {
    const res = await fetch(adresse, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (lecteur RSS)' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const xml = await res.text();
    const tous = [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].map((m) => {
      const d = new Date(texte(balise(m[1], 'pubDate') || balise(m[1], 'dc:date')) || NaN);
      return { date: Number.isNaN(d.getTime()) ? '' : d.toISOString(), title: propre(texte(balise(m[1], 'title'))), url: texte(balise(m[1], 'link')).replace(/’/g, "'"), source, rubrique };
    });
    const bons = tous.filter((n) => {
      const t = plat(n.title), age = (Date.now() - new Date(n.date)) / 36e5;
      return t && n.date && age < AGE_MAX[rubrique] && age > -0.2 && /^https?:\/\//.test(n.url) && !ECARTER.test(n.url) && SUJET[rubrique].test(t) && !HORS_SUJET.test(t);
    });
    console.log(`${rubrique} ${source} : ${tous.length} lues, ${bons.length} gardées`);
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
const COURANTS = new Set(['dans', 'avec', 'pour', 'apre', 'avan', 'plus', 'leur', 'sont', 'etre', 'cett', 'comm', 'cont', 'mill', 'pays', 'mort', 'pres', 'mond', 'entr', 'deux', 'troi', 'fran', 'amer', 'pres', 'frap', 'atta', 'mili', 'trum', 'wash', 'inte', 'mond', 'marc', 'banq', 'cent', 'econ', 'pour', 'face', 'cinq', 'anne', 'dece', 'euro', 'guer', 'etat', 'unis', 'unie', 'gouv', 'nouv', 'cont', 'selo', 'depu', 'tout', 'fait', 'anne']);
const sujets = (t) => new Set([...mots(t)].map((m) => m.slice(0, 4)).filter((m) => !COURANTS.has(m)));

async function main() {
  const toutes = (await Promise.all(FLUX.map(lire))).flat().sort((a, b) => b.date.localeCompare(a.date));
  const choix = [];
  // Une brève par sujet et peu par source ; on assouplit seulement s'il en manque.
  for (const rubrique of ['fin', 'geo']) {
    const pris = () => choix.filter((c) => c.rubrique === rubrique).length;
    for (const [parSource, memeSujet] of [[PAR_SOURCE, 1], [9, 1], [9, 2]]) for (const n of toutes) {
      if (pris() === NOMBRE[rubrique]) break;
      if (n.rubrique !== rubrique || choix.filter((c) => c.source === n.source).length >= parSource || choix.some((c) => c.url === n.url || pareil(c.title, n.title))) continue;
      if ([...sujets(n.title)].some((x) => choix.filter((c) => sujets(c.title).has(x)).length >= memeSujet)) continue;
      choix.push({ ...n, time: new Date(n.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) });
    }
  }
  choix.sort((a, b) => b.date.localeCompare(a.date));
  // Rien de valable : on garde l'ancienne liste plutôt que de l'effacer.
  if (!choix.length) throw new Error('aucune actualité valide dans les flux');
  fs.writeFileSync('news.json', JSON.stringify(choix, null, 2), 'utf-8');
  choix.forEach((n) => console.log(`  ${n.date.slice(5, 16)} ${n.rubrique} ${n.source} : ${n.title}`));
}

main().catch((e) => { console.error('news.json conservé tel quel :', e.message); process.exitCode = 1; });
