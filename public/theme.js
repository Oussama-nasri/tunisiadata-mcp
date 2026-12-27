// Runs before the page is drawn, so a saved choice of light or dark never flashes the other one.
(() => {
  const root = document.documentElement;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const saved = () => { try { return localStorage.getItem('theme'); } catch { return null; } };
  const apply = () => { root.dataset.theme = saved() ?? (dark.matches ? 'dark' : 'light'); };
  root.classList.add('js');
  apply();
  dark.addEventListener('change', apply);
})();
