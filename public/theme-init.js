(function () {
  try {
    // 'togence:theme' is the registry key (src/lib/storageKeys.ts — duplicated
    // here because this file can't import); 'theme' is the pre-namespace legacy
    // key, still honored until the in-app migration runs.
    var s = localStorage.getItem('togence:theme') || localStorage.getItem('theme');
    var m = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var eff = s === 'dark' || s === 'light' ? s : s === 'system' || !s ? m : m;
    var r = document.documentElement;
    r.classList.remove('light', 'dark');
    r.classList.add(eff);
    r.style.colorScheme = eff;
  } catch (e) {}
})();
