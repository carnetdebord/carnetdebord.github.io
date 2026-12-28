// Signale à GoatCounter qu'un article a été lu : la fin du texte est vue ET le lecteur est resté assez longtemps.
{
  const textes = document.querySelectorAll('.txt .body'), fin = textes.length && textes[textes.length - 1].lastElementChild;
  if (fin) {
    const mots = [...textes].reduce((n, t) => n + t.textContent.trim().split(/\s+/).length, 0);
    const mini = Math.max(10, mots / 8); // secondes : environ deux fois plus vite qu'une lecture normale
    const nom = location.pathname.split('/').filter(Boolean).pop();
    let temps = 0, vu = false;
    new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) vu = true; }).observe(fin);
    const minuteur = setInterval(() => {
      if (document.visibilityState === 'visible') temps++;
      if (!vu || temps < mini || !window.goatcounter?.count) return;
      clearInterval(minuteur);
      window.goatcounter.count({ path: 'lu-' + nom, title: 'Lu jusqu’au bout : ' + document.querySelector('h1').textContent, event: true });
    }, 1000);
  }
}
