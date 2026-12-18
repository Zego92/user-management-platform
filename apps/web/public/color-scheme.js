(function () {
  var mode = 'system';
  try {
    mode = window.localStorage.getItem('mui-mode') || 'system';
  } catch {
    mode = 'system';
  }
  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  var dark = mode === 'dark' || (mode === 'system' && prefersDark);
  var root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(dark ? 'dark' : 'light');
})();
