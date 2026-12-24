(function () {
  try {
    var s = null;
    try {
      s = localStorage.getItem('togence:theme') || localStorage.getItem('theme');
    } catch {}
    var m = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var eff = s === 'dark' || s === 'light' ? s : m;
    var r = document.documentElement;
    r.classList.remove('light', 'dark');
    r.classList.add(eff);
    r.style.colorScheme = eff;
  } catch {}
})();
