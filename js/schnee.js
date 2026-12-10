/* Nordpol-SQL: leiser Schneefall im Hintergrund. Aus bei "Bewegung reduzieren". */
(function () {
  'use strict';
  var c = document.getElementById('schnee');
  if (!c || !c.getContext) return;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var ctx = c.getContext('2d');
  var flocken = [], b = 0, h = 0, dpr = 1, laeuft = false, letzte = 0;

  function groesse() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    b = window.innerWidth; h = window.innerHeight;
    c.width = b * dpr; c.height = h * dpr;
    c.style.width = b + 'px'; c.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var soll = Math.min(140, Math.round(b * h / 11000));
    while (flocken.length < soll) flocken.push(neu(true));
    flocken.length = soll;
  }

  function neu(irgendwo) {
    var r = 0.8 + Math.random() * 2.4;
    return {
      x: Math.random() * b, y: irgendwo ? Math.random() * h : -5,
      r: r, v: 12 + r * 14, phase: Math.random() * 6.3, wind: 6 + Math.random() * 14,
      a: 0.35 + Math.random() * 0.5
    };
  }

  function bild(t) {
    if (!laeuft) return;
    var dt = Math.min(0.05, (t - letzte) / 1000 || 0); letzte = t;
    ctx.clearRect(0, 0, b, h);
    for (var i = 0; i < flocken.length; i++) {
      var f = flocken[i];
      f.y += f.v * dt;
      f.phase += dt * 0.8;
      f.x += Math.sin(f.phase) * f.wind * dt;
      if (f.y > h + 5) { flocken[i] = neu(false); continue; }
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
      ctx.arc(f.x, f.y, f.r, 0, 6.2832);
      ctx.fill();
    }
    requestAnimationFrame(bild);
  }

  function steuern() {
    var soll = !(still && still.matches) && !document.hidden;
    if (soll && !laeuft) { laeuft = true; letzte = performance.now(); requestAnimationFrame(bild); }
    if (!soll) { laeuft = false; ctx.clearRect(0, 0, b, h); }
  }

  groesse();
  window.addEventListener('resize', groesse);
  document.addEventListener('visibilitychange', steuern);
  if (still && still.addEventListener) still.addEventListener('change', steuern);
  steuern();
})();
