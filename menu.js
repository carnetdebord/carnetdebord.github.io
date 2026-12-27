// Bandeau des régions : un seul menu ouvert, fermé au clic ailleurs, au choix ou avec Échap.
{
  const rg = document.getElementById('rg'), tel = matchMedia('(max-width:1000px)');
  const menus = [...rg.querySelectorAll('details')];
  const fermer = (sauf) => menus.forEach((d) => { if (d !== sauf) d.open = false; });
  menus.forEach((d) => d.addEventListener('toggle', () => { if (d.open) fermer(d); }));
  document.addEventListener('click', (e) => { if (!tel.matches && !e.target.closest('.rg details')) fermer(); });
  document.addEventListener('keydown', (e) => {
    const d = menus.find((x) => x.open);
    if (e.key === 'Escape' && d) { fermer(); d.querySelector('summary').focus(); }
  });
  rg.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    // Sur téléphone, une sous-rubrique qui a des pays se déplie au premier appui.
    const g = a.classList.contains('gt') && a.nextElementSibling?.tagName === 'UL' ? a.parentElement : null;
    if (tel.matches && g) { e.preventDefault(); g.classList.toggle('ouv'); } else fermer();
  });
}
