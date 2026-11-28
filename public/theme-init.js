(function () {
  try {



    var s = localStorage.getItem('togence:theme') || localStorage.getItem('theme');
    var m = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var eff = s === 'dark' || s === 'light' ? s : s === 'system' || !s ? m : m;
    var r = document.documentElement;
    r.classList.remove('light', 'dark');
    r.classList.add(eff);
    r.style.colorScheme = eff;
  } catch {}
})();
