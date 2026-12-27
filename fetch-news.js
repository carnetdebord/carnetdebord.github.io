const fs = require('fs');

async function updateNews() {
  const res = await fetch('https://www.rfi.fr/fr/monde/rss', {
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error('Flux RFI indisponible (HTTP ' + res.status + ')');
  const xml = await res.text();

  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];

  const news = items.map((match) => {
    const block = match[1];
    const title = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1] ||
                   block.match(/<title>(.*?)<\/title>/)?.[1] || '').trim();
    const url = (block.match(/<link>(.*?)<\/link>/)?.[1] || '').trim();
    const pubDate = block.match(/<pubDate>(.*?)<\/pubDate>/)?.[1];

    const parsed = new Date(pubDate || NaN);
    const date = Number.isNaN(parsed.getTime()) ? null : parsed;
    const time = !date ? '' : date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Paris'
    });

    return {
      date: date ? date.toISOString() : '',
      time,
      title,
      url,
      source: 'Monde, RFI'
    };
  })
    .filter((item) => item.title && /^https?:\/\//.test(item.url))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  // Flux vide ou illisible : on garde l'ancien news.json plutôt que de l'effacer.
  if (news.length === 0) throw new Error('Aucune actualité valide dans le flux RFI');

  fs.writeFileSync('news.json', JSON.stringify(news, null, 2), 'utf-8');
  console.log('news.json mis à jour avec', news.length, 'articles.');
}

updateNews().catch((err) => {
  console.error('news.json conservé tel quel :', err.message);
  process.exitCode = 1;
});
