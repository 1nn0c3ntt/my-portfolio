/* Hero background animations, one per page (set via <body data-hero="...">). */
(function () {
  var kind = document.body.getAttribute('data-hero');
  var old = document.querySelector('.hero-abstract, .bg-anim');
  if (!kind || !old) return;
  var host = old.parentElement;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

  var cv = document.createElement('canvas');
  cv.className = 'hero-canvas';
  cv.setAttribute('aria-hidden', 'true');
  host.insertBefore(cv, host.firstChild);
  var ctx = cv.getContext('2d');

  var W = 0, H = 0, DPR = 1;
  function resize() {
    var r = host.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(host);
  else window.addEventListener('resize', resize);

  var GRAY = '138,136,128', INK = '14,14,14', LIGHT = '214,150,60';
  var FONT = '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif';
  function col(c, a) { return 'rgba(' + c + ',' + Math.max(0, Math.min(1, a)) + ')'; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp01(x); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
  function mobile() { return W < 700; }

  // Draw a polyline only up to fraction f of its length (CAD-style "drawing in").
  function partial(pts, f, closed) {
    var p = closed ? pts.concat([pts[0]]) : pts, total = 0, i, seg = [];
    for (i = 1; i < p.length; i++) { var d = Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1]); seg.push(d); total += d; }
    var left = total * clamp01(f);
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (i = 1; i < p.length && left > 0; i++) {
      var s = seg[i-1];
      if (left >= s) { ctx.lineTo(p[i][0], p[i][1]); left -= s; }
      else { var k = left / s; ctx.lineTo(p[i-1][0] + (p[i][0]-p[i-1][0])*k, p[i-1][1] + (p[i][1]-p[i-1][1])*k); left = 0; }
    }
    ctx.stroke();
  }
  function tf(pts, x, y, s) { return pts.map(function (q) { return [x + q[0]*s, y + q[1]*s]; }); }

  // LED profile cross-sections, unit size, light exits downwards. led = [x, y] of the LED.
  var SHAPES = [
    { name: 'U 17.5', w: '17.5', h: '15', parts: [[[0,0],[1,0],[1,0.86],[0.9,0.86],[0.9,0.1],[0.1,0.1],[0.1,0.86],[0,0.86]]], cover: [[0.1,0.8],[0.5,0.92],[0.9,0.8]], led: [0.5,0.14] },
    { name: 'FLAT 24', w: '24', h: '7', parts: [[[0,0.3],[1,0.3],[1,0.62],[0.92,0.62],[0.92,0.38],[0.08,0.38],[0.08,0.62],[0,0.62]]], cover: [[0.08,0.6],[0.92,0.6]], led: [0.5,0.42] },
    { name: 'CORNER 16', w: '16', h: '16', parts: [[[0,0],[0.18,0],[0.18,0.64],[0.82,0.64],[0.82,0.82],[0,0.82]],[[0.18,0.3],[0.52,0.64]]], cover: [[0.2,0.03],[0.79,0.62]], led: [0.36,0.465], dir: -Math.PI/4 },
    { name: 'TRIMLESS 35', w: '35', h: '14', parts: [[[0,0.36],[0.22,0.36],[0.22,0],[0.78,0],[0.78,0.36],[1,0.36],[1,0.42],[0.7,0.42],[0.7,0.08],[0.3,0.08],[0.3,0.42],[0,0.42]]], cover: [[0.3,0.4],[0.7,0.4]], led: [0.5,0.12] },
    { name: 'ROUND 30', w: '30', h: '30', circle: true, parts: [], cover: [[0.12,0.62],[0.5,0.9],[0.88,0.62]], led: [0.5,0.2] }
  ];
  function drawShape(sh, x, y, s, f, alpha) {
    ctx.strokeStyle = col(INK, 0.42 * alpha); ctx.lineWidth = 1.2;
    if (sh.circle) {
      ctx.beginPath(); ctx.arc(x + 0.5*s, y + 0.5*s, 0.45*s, -Math.PI/2, -Math.PI/2 + Math.PI*2*clamp01(f)); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 0.5*s, y + 0.5*s, 0.39*s, -Math.PI/2, -Math.PI/2 + Math.PI*2*clamp01(f)); ctx.stroke();
    }
    sh.parts.forEach(function (p, i) { partial(tf(p, x, y, s), f * (i ? 1.2 : 1) - (i ? 0.2 : 0), i === 0 && p.length > 4); });
    ctx.setLineDash([3, 3]); ctx.strokeStyle = col(GRAY, 0.55 * alpha);
    partial(tf(sh.cover, x, y, s), (f - 0.5) * 2, false);
    ctx.setLineDash([]);
  }
  function drawLight(sh, x, y, s, a, spread) {
    var lx = x + sh.led[0]*s, ly = y + sh.led[1]*s;
    var dir = sh.dir === undefined ? Math.PI/2 : sh.dir;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(dir - Math.PI/2);
    ctx.fillStyle = col(LIGHT, 0.9 * a);
    ctx.fillRect(-0.07*s, -0.02*s, 0.14*s, 0.04*s);
    ctx.restore();
    for (var i = -4; i <= 4; i++) {
      var ang = dir + i * (spread || 0.16), len = s * (1.25 - Math.abs(i) * 0.07);
      var g = ctx.createLinearGradient(lx, ly, lx + Math.cos(ang)*len, ly + Math.sin(ang)*len);
      g.addColorStop(0, col(LIGHT, 0.55 * a)); g.addColorStop(1, col(LIGHT, 0));
      ctx.strokeStyle = g; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(ang)*len, ly + Math.sin(ang)*len); ctx.stroke();
    }
  }
  function dimension(x1, y1, x2, y2, label, a, vertical) {
    ctx.strokeStyle = col(GRAY, 0.7 * a); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    [[x1, y1], [x2, y2]].forEach(function (p) { ctx.beginPath(); ctx.moveTo(p[0]-4, p[1]+4); ctx.lineTo(p[0]+4, p[1]-4); ctx.stroke(); });
    ctx.fillStyle = col(GRAY, 0.9 * a); ctx.font = '11px ' + FONT; ctx.textAlign = 'center';
    if (vertical) { ctx.save(); ctx.translate(x1 + 14, (y1+y2)/2); ctx.rotate(-Math.PI/2); ctx.fillText(label, 0, 0); ctx.restore(); }
    else ctx.fillText(label, (x1+x2)/2, y1 + 16);
  }

  /* ---------- About: viewport floor grid with a slowly turning wireframe ---------- */
  var PHI = (1 + Math.sqrt(5)) / 2;
  var IV = [[-1,PHI,0],[1,PHI,0],[-1,-PHI,0],[1,-PHI,0],[0,-1,PHI],[0,1,PHI],[0,-1,-PHI],[0,1,-PHI],[PHI,0,-1],[PHI,0,1],[-PHI,0,-1],[-PHI,0,1]];
  var IE = [];
  for (var a = 0; a < 12; a++) for (var b = a+1; b < 12; b++) {
    var d = Math.hypot(IV[a][0]-IV[b][0], IV[a][1]-IV[b][1], IV[a][2]-IV[b][2]);
    if (Math.abs(d - 2) < 0.01) IE.push([a, b]);
  }
  var spin = { ry: 0, rx: 0.45, vy: 0.35, vx: 0, drag: false, last: 0, ox: 0, oy: 0, R: 0 };
  function about(t) {
    var hz = H * 0.58, cx = W * (mobile() ? 0.5 : 0.62);
    // object with simple physics: gravity, bounces, rolling, drag and throw
    var R = mobile() ? 46 : Math.min(W, H) * 0.11, r = R * 0.95;
    var dt = Math.min(0.033, Math.max(0, t - spin.last)); spin.last = t;
    var hr = cv.getBoundingClientRect(), txt = host.querySelector('.hero-text-content');
    var floor = txt ? txt.getBoundingClientRect().top - hr.top - 14 : H * 0.55;
    var ceil = 70, nav = document.querySelector('nav');
    if (nav) ceil = Math.max(0, nav.getBoundingClientRect().bottom - hr.top) + 8;
    if (!spin.init) { spin.x = W * (mobile() ? 0.72 : 0.74); spin.y = ceil + r; spin.vx2 = -40; spin.vy2 = 0; spin.rz = 0; spin.init = true; }
    if (spin.drag) {
      var nx = spin.px - spin.gx, ny = spin.py - spin.gy;
      spin.vx2 = (nx - spin.x) / Math.max(dt, 0.008); spin.vy2 = (ny - spin.y) / Math.max(dt, 0.008);
      spin.x = nx; spin.y = ny;
    } else {
      spin.vy2 += 2400 * dt;
      spin.x += spin.vx2 * dt; spin.y += spin.vy2 * dt;
      var onFloor = false;
      if (spin.y + r > floor) {
        spin.y = floor - r;
        if (spin.vy2 > 0) spin.vy2 = Math.abs(spin.vy2) < 120 ? 0 : -spin.vy2 * 0.55;
        onFloor = true;
      }
      if (spin.y - r < ceil) { spin.y = ceil + r; if (spin.vy2 < 0) spin.vy2 = -spin.vy2 * 0.5; }
      if (spin.x - r < 0) { spin.x = r; if (spin.vx2 < 0) spin.vx2 = -spin.vx2 * 0.6; }
      if (spin.x + r > W) { spin.x = W - r; if (spin.vx2 > 0) spin.vx2 = -spin.vx2 * 0.6; }
      if (onFloor) spin.vx2 *= Math.max(0, 1 - 1.6 * dt);
    }
    spin.vx2 = Math.max(-4000, Math.min(4000, spin.vx2)); spin.vy2 = Math.max(-4000, Math.min(4000, spin.vy2));
    spin.rz += spin.vx2 / r * dt;
    spin.ry += 0.3 * dt; spin.rx += (0.45 - spin.rx) * Math.min(1, dt);
    var ox = spin.x, oy = spin.y, ry = spin.ry, rx = spin.rx, cz = Math.cos(spin.rz), sz = Math.sin(spin.rz);
    spin.ox = ox; spin.oy = oy; spin.R = R;
    var P = IV.map(function (v) {
      var x = v[0]*Math.cos(ry) + v[2]*Math.sin(ry), z = -v[0]*Math.sin(ry) + v[2]*Math.cos(ry), y = v[1];
      var y2 = y*Math.cos(rx) - z*Math.sin(rx), z2 = y*Math.sin(rx) + z*Math.cos(rx);
      var k = 4 / (4 + z2 * 0.5), px = x * R * 0.53 * k, py = y2 * R * 0.53 * k;
      return [ox + px*cz - py*sz, oy + px*sz + py*cz, z2];
    });
    // contact shadow on the floor, smaller and lighter the higher the object is
    var hgt = clamp01((floor - r - oy) / (H * 0.5));
    ctx.fillStyle = col(INK, 0.07 * (1 - hgt));
    ctx.beginPath(); ctx.ellipse(ox, floor - 2, r * (1 - 0.5*hgt), r * 0.1 * (1 - 0.5*hgt), 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 1;
    IE.forEach(function (e) {
      var p = P[e[0]], q = P[e[1]], depth = (p[2] + q[2]) / 2;
      ctx.strokeStyle = col(INK, depth > 0 ? 0.12 : 0.38);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    });
    P.forEach(function (p) { ctx.fillStyle = col(INK, p[2] > 0 ? 0.2 : 0.55); ctx.fillRect(p[0]-1.5, p[1]-1.5, 3, 3); });
  }

  /* ---------- Visuals: a small scene, wireframe first, then rendered tile by tile ---------- */
  var ISO = { x: [0.707, 0.408], z: [-0.707, 0.408], y: [0, -0.816] };
  function iso(cx, cy, k, x, y, z) {
    return [cx + (x*ISO.x[0] + z*ISO.z[0]) * k, cy + (x*ISO.x[1] + z*ISO.z[1] + y*ISO.y[1]) * k];
  }
  var tileCache = null;
  function sceneDraw(cx, cy, k, shaded, a) {
    var P = function (x, y, z) { return iso(cx, cy, k, x, y, z); };
    var cube = { x: -1.5, z: 1.0, s: 1.1 }, sph = { x: 1.6, z: -1.2, r: 0.62 }, cyl = { x: 0.2, z: 0.2, r: 0.45, h: 1.25 };
    function poly(pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
    var c0 = cube.x - cube.s/2, c1 = cube.x + cube.s/2, z0 = cube.z - cube.s/2, z1 = cube.z + cube.s/2, h = cube.s;
    var cTop = [P(c0,h,z0), P(c1,h,z0), P(c1,h,z1), P(c0,h,z1)];
    var cRight = [P(c1,0,z0), P(c1,h,z0), P(c1,h,z1), P(c1,0,z1)];
    var cLeft = [P(c0,0,z1), P(c1,0,z1), P(c1,h,z1), P(c0,h,z1)];
    var sc = P(sph.x, sph.r, sph.z), sr = sph.r * k;
    var ct = P(cyl.x, cyl.h, cyl.z), cb = P(cyl.x, 0, cyl.z), crx = cyl.r * k, cry = cyl.r * k * 0.577;
    if (shaded) {
      // soft shadows, light from upper left
      ctx.fillStyle = 'rgba(14,14,14,0.08)';
      var g0 = P(cube.x + 0.45, 0, cube.z + 0.5); ctx.beginPath(); ctx.ellipse(g0[0], g0[1], k*0.8, k*0.42, 0, 0, Math.PI*2); ctx.fill();
      var g1 = P(sph.x + 0.35, 0, sph.z + 0.35); ctx.beginPath(); ctx.ellipse(g1[0], g1[1], sr*0.95, sr*0.5, 0, 0, Math.PI*2); ctx.fill();
      var g2 = P(cyl.x + 0.35, 0, cyl.z + 0.4); ctx.beginPath(); ctx.ellipse(g2[0], g2[1], crx*1.2, cry*1.3, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#dedcd6'; poly(cTop); ctx.fill();
      ctx.fillStyle = '#b8b6af'; poly(cLeft); ctx.fill();
      ctx.fillStyle = '#9d9b94'; poly(cRight); ctx.fill();
      var rg = ctx.createRadialGradient(sc[0] - sr*0.4, sc[1] - sr*0.45, sr*0.05, sc[0], sc[1], sr);
      rg.addColorStop(0, '#f1efeb'); rg.addColorStop(0.55, '#c2c0b9'); rg.addColorStop(1, '#8c8a83');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sc[0], sc[1], sr, 0, Math.PI*2); ctx.fill();
      var lg = ctx.createLinearGradient(cb[0] - crx, 0, cb[0] + crx, 0);
      lg.addColorStop(0, '#c9c7c0'); lg.addColorStop(0.35, '#d9d7d1'); lg.addColorStop(1, '#8f8d86');
      ctx.fillStyle = lg; ctx.beginPath();
      ctx.moveTo(ct[0] - crx, ct[1]); ctx.lineTo(cb[0] - crx, cb[1]);
      ctx.ellipse(cb[0], cb[1], crx, cry, 0, Math.PI, 0, true);
      ctx.lineTo(ct[0] + crx, ct[1]); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e6e4df'; ctx.beginPath(); ctx.ellipse(ct[0], ct[1], crx, cry, 0, 0, Math.PI*2); ctx.fill();
      return;
    }
    ctx.lineWidth = 1;
    // ground grid
    for (var gi = -3; gi <= 3; gi++) {
      ctx.strokeStyle = col(GRAY, 0.16 * a);
      var p1 = P(gi, 0, -3), p2 = P(gi, 0, 3), p3 = P(-3, 0, gi), p4 = P(3, 0, gi);
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.moveTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]); ctx.stroke();
    }
    ctx.strokeStyle = col(INK, 0.4 * a);
    [cTop, cLeft, cRight].forEach(function (f) { poly(f); ctx.stroke(); });
    ctx.strokeStyle = col(INK, 0.15 * a);
    var hid = [P(c0,0,z0), P(c1,0,z0), P(c0,h,z0), P(c0,0,z1)];
    ctx.beginPath(); ctx.moveTo(hid[0][0], hid[0][1]); ctx.lineTo(hid[1][0], hid[1][1]); ctx.moveTo(hid[0][0], hid[0][1]); ctx.lineTo(hid[2][0], hid[2][1]); ctx.moveTo(hid[0][0], hid[0][1]); ctx.lineTo(hid[3][0], hid[3][1]); ctx.stroke();
    ctx.strokeStyle = col(INK, 0.4 * a);
    ctx.beginPath(); ctx.arc(sc[0], sc[1], sr, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = col(INK, 0.2 * a);
    for (var m = 0; m < 3; m++) { ctx.beginPath(); ctx.ellipse(sc[0], sc[1], sr * Math.abs(Math.cos(m * Math.PI/3 + 0.3)), sr, 0, 0, Math.PI*2); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(sc[0], sc[1], sr, sr * 0.577, 0, 0, Math.PI*2); ctx.stroke();
    ctx.strokeStyle = col(INK, 0.4 * a);
    ctx.beginPath(); ctx.ellipse(ct[0], ct[1], crx, cry, 0, 0, Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cb[0], cb[1], crx, cry, 0, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ct[0]-crx, ct[1]); ctx.lineTo(cb[0]-crx, cb[1]); ctx.moveTo(ct[0]+crx, ct[1]); ctx.lineTo(cb[0]+crx, cb[1]); ctx.stroke();
  }
  function visuals(t) {
    var cycle = 11, u = t % cycle;
    var k = Math.min(W * (mobile() ? 0.13 : 0.08), H * (mobile() ? 0.2 : 0.105));
    var cx = W * 0.5, cy = H * (mobile() ? 0.52 : 0.42);
    var rx0 = cx - 3.0*k, rx1 = cx + 3.0*k, ry0 = cy - 2.0*k, ry1 = cy + 1.6*k;
    var ts = mobile() ? 28 : 46;
    var key = [rx0, ry0, rx1, ry1, ts].join();
    if (!tileCache || tileCache.key !== key) {
      var tiles = [];
      for (var ty = ry0; ty < ry1; ty += ts) for (var tx = rx0; tx < rx1; tx += ts)
        tiles.push([tx, ty, Math.min(ts, rx1 - tx), Math.min(ts, ry1 - ty)]);
      tiles.sort(function (a, b) { return Math.hypot(a[0] + ts/2 - cx, a[1] + ts/2 - cy) - Math.hypot(b[0] + ts/2 - cx, b[1] + ts/2 - cy); });
      tileCache = { key: key, tiles: tiles };
    }
    var tiles = tileCache.tiles, N = tiles.length;
    var fade = 1 - clamp01((u - 9.8) / 1.0);
    var wire = clamp01(u / 1.2) * fade;
    var done = Math.floor(clamp01((u - 1.6) / 5.2) * N);
    // frame of the render region
    ctx.strokeStyle = col(GRAY, 0.25 * wire); ctx.lineWidth = 1;
    ctx.strokeRect(rx0 + 0.5, ry0 + 0.5, rx1 - rx0, ry1 - ry0);
    sceneDraw(cx, cy, k, false, wire);
    if (done > 0) {
      ctx.save(); ctx.globalAlpha = fade;
      ctx.beginPath();
      for (var i = 0; i < done; i++) ctx.rect(tiles[i][0], tiles[i][1], tiles[i][2], tiles[i][3]);
      ctx.clip();
      ctx.fillStyle = '#eceae5'; ctx.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
      sceneDraw(cx, cy, k, true, 1);
      ctx.restore();
    }
    // tiles being rendered right now: corner brackets
    if (done < N && u > 1.6) {
      ctx.strokeStyle = col(INK, 0.5 * fade); ctx.lineWidth = 1;
      for (var j = done; j < Math.min(N, done + 4); j++) {
        var T = tiles[j], L = 6;
        ctx.beginPath();
        ctx.moveTo(T[0], T[1] + L); ctx.lineTo(T[0], T[1]); ctx.lineTo(T[0] + L, T[1]);
        ctx.moveTo(T[0] + T[2] - L, T[1]); ctx.lineTo(T[0] + T[2], T[1]); ctx.lineTo(T[0] + T[2], T[1] + L);
        ctx.moveTo(T[0], T[1] + T[3] - L); ctx.lineTo(T[0], T[1] + T[3]); ctx.lineTo(T[0] + L, T[1] + T[3]);
        ctx.moveTo(T[0] + T[2] - L, T[1] + T[3]); ctx.lineTo(T[0] + T[2], T[1] + T[3]); ctx.lineTo(T[0] + T[2], T[1] + T[3] - L);
        ctx.stroke();
      }
    }
    if (u > 1.6) {
      var secs = Math.min(u - 1.6, 5.2) * 2.37;
      ctx.fillStyle = col(GRAY, 0.85 * fade); ctx.font = '11px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText('Tiles ' + done + '/' + N, rx0, ry1 + 18);
      ctx.textAlign = 'right';
      ctx.fillText('Time 00:' + (secs < 10 ? '0' : '') + secs.toFixed(2), rx1, ry1 + 18);
    }
  }

  /* ---------- Motion: graph editor with F-curves, keyframes and a playhead ---------- */
  var CURVES = [
    { base: 0.3, amp: 0.08, seed: 1.3, dash: false },
    { base: 0.38, amp: 0.065, seed: 2.7, dash: false },
    { base: 0.34, amp: 0.1, seed: 4.1, dash: true }
  ];
  function motion(t) {
    var step = mobile() ? 90 : 150, keys = Math.ceil(W / step) + 2;
    // frame ruler
    ctx.font = '10px ' + FONT; ctx.textAlign = 'left';
    for (var f = 0; f * step / 4 < W; f++) {
      var fx = f * step / 4, major = f % 4 === 0;
      ctx.strokeStyle = col(GRAY, major ? 0.2 : 0.1);
      ctx.beginPath(); ctx.moveTo(fx, H * 0.16); ctx.lineTo(fx, major ? H * 0.5 : H * 0.18); ctx.stroke();
      if (major) { ctx.fillStyle = col(GRAY, 0.45); ctx.fillText(String(f * 6), fx + 3, H * 0.16 - 4); }
    }
    var px = (t * 70) % (W + 40) - 20;
    CURVES.forEach(function (c, ci) {
      var pts = [];
      for (var k = 0; k < keys; k++) {
        var v = c.base + c.amp * Math.sin(k * c.seed + ci) * (0.8 + 0.2 * Math.sin(t * 0.4 + k));
        pts.push([k * step - step * 0.5, H * v]);
      }
      ctx.strokeStyle = col(INK, ci === 2 ? 0.14 : 0.24); ctx.lineWidth = 1.2;
      if (c.dash) ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 0; i < pts.length - 1; i++) {
        var p = pts[i], q = pts[i+1], h = step * 0.4;
        ctx.bezierCurveTo(p[0] + h, p[1], q[0] - h, q[1], q[0], q[1]);
      }
      ctx.stroke(); ctx.setLineDash([]);
      pts.forEach(function (p) {
        var near = Math.abs(p[0] - px) < 12;
        ctx.strokeStyle = col(GRAY, 0.35); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p[0] - step*0.22, p[1]); ctx.lineTo(p[0] + step*0.22, p[1]); ctx.stroke();
        [-1, 1].forEach(function (sgn) { ctx.fillStyle = col(GRAY, 0.5); ctx.beginPath(); ctx.arc(p[0] + sgn*step*0.22, p[1], 2, 0, Math.PI*2); ctx.fill(); });
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.PI/4);
        ctx.fillStyle = col(INK, near ? 0.75 : 0.4); var r = near ? 4.5 : 3.5; ctx.fillRect(-r, -r, r*2, r*2);
        ctx.restore();
      });
      // value under the playhead
      var seg = Math.floor((px + step * 0.5) / step), p0 = pts[seg], p1 = pts[seg + 1];
      if (p0 && p1) {
        var tt = (px - p0[0]) / step, mt = 1 - tt, h2 = step * 0.4;
        var y = mt*mt*mt*p0[1] + 3*mt*mt*tt*p0[1] + 3*mt*tt*tt*p1[1] + tt*tt*tt*p1[1];
        ctx.fillStyle = col(INK, 0.6); ctx.beginPath(); ctx.arc(px, y, 3, 0, Math.PI*2); ctx.fill();
      }
    });
    ctx.strokeStyle = col(INK, 0.35); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px, H * 0.16); ctx.lineTo(px, H * 0.5); ctx.stroke();
    ctx.fillStyle = col(INK, 0.55); ctx.fillRect(px - 14, H * 0.16 - 16, 28, 14);
    ctx.fillStyle = 'rgba(247,246,243,0.95)'; ctx.textAlign = 'center'; ctx.font = '10px ' + FONT;
    ctx.fillText(String(Math.round(px / step * 24)), px, H * 0.16 - 5);
  }

  /* ---------- Profiles: a row of cross-sections, lit one after another ---------- */
  function profiles(t) {
    var n = mobile() ? 3 : SHAPES.length, gap = W / (n + 1), s = Math.min(gap * 0.5, H * 0.17);
    var active = Math.floor(t / 1.6) % n, local = (t % 1.6) / 1.6;
    for (var i = 0; i < n; i++) {
      var sh = SHAPES[i], x = gap * (i + 1) - s/2, y = mobile() ? Math.max(H * 0.16, 90) : H * 0.3;
      drawShape(sh, x, y, s, 1, i === active ? 1 : 0.55);
      if (i === active) drawLight(sh, x, y, s, Math.sin(local * Math.PI));
    }
  }

  /* ---------- Covers: one LED, one diffuser, light leaving it as soft waves ---------- */
  function covers(t) {
    var w = mobile() ? Math.min(W * 0.16, 60) : Math.min(W * 0.11, 170);
    var cx = W * 0.5, hy = H * (mobile() ? 0.85 : 0.44), h = w * 0.7, s = w * 0.4;
    var top = hy - h, Rc = (w*w + s*s) / (2*s), yc = top - s + Rc;
    var thL = Math.atan2(top - yc, -w), thR = Math.atan2(top - yc, w);
    ctx.lineWidth = 1;
    // housing
    ctx.strokeStyle = col(INK, 0.35);
    ctx.beginPath(); ctx.moveTo(cx - w, top); ctx.lineTo(cx - w, hy); ctx.lineTo(cx + w, hy); ctx.lineTo(cx + w, top); ctx.stroke();
    // LED and a few rays inside
    ctx.fillStyle = col(LIGHT, 0.9); ctx.fillRect(cx - w * 0.1, hy - 4, w * 0.2, 3);
    for (var i = 0; i < 3; i++) {
      var th = thL + (thR - thL) * (i + 1) / 4;
      ctx.strokeStyle = col(LIGHT, 0.25);
      ctx.beginPath(); ctx.moveTo(cx, hy - 4); ctx.lineTo(cx + Rc * Math.cos(th), yc + Rc * Math.sin(th)); ctx.stroke();
    }
    // the cover
    ctx.strokeStyle = col(INK, 0.45); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, yc, Rc, thL, thR); ctx.stroke();
    // light leaving the cover: two calm waves
    var reach = mobile() ? H * 0.35 : H * 0.22, period = 3.2, count = 2;
    ctx.lineWidth = 1;
    for (var k = 0; k < count; k++) {
      var f = ((t / period + k / count) % 1);
      ctx.strokeStyle = col(LIGHT, 0.5 * Math.sin(f * Math.PI));
      ctx.beginPath(); ctx.arc(cx, yc, Rc + f * reach, thL - 0.08 * f, thR + 0.08 * f); ctx.stroke();
    }
  }

  /* ---------- CV: a quiet wireframe turning in the corner ---------- */
  function cvAnim(t) {
    var R = 78, ox = W - 46, oy = 44, ry = t * 0.25, rx = 0.5 + Math.sin(t * 0.15) * 0.2;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]); ctx.strokeStyle = col(GRAY, 0.25);
    ctx.beginPath(); ctx.moveTo(ox, 0); ctx.lineTo(ox, oy + R * 1.8); ctx.moveTo(ox - R * 1.8, oy); ctx.lineTo(W, oy); ctx.stroke();
    ctx.setLineDash([]);
    var P = IV.map(function (v) {
      var x = v[0]*Math.cos(ry) + v[2]*Math.sin(ry), z = -v[0]*Math.sin(ry) + v[2]*Math.cos(ry), y = v[1];
      var y2 = y*Math.cos(rx) - z*Math.sin(rx), z2 = y*Math.sin(rx) + z*Math.cos(rx);
      var k = 4 / (4 + z2 * 0.5);
      return [ox + x * R * 0.53 * k, oy + y2 * R * 0.53 * k, z2];
    });
    IE.forEach(function (e) {
      var p = P[e[0]], q = P[e[1]], depth = (p[2] + q[2]) / 2;
      ctx.strokeStyle = col(INK, depth > 0 ? 0.05 : 0.14);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    });
    P.forEach(function (p) { ctx.fillStyle = col(INK, p[2] > 0 ? 0.08 : 0.22); ctx.fillRect(p[0]-1.5, p[1]-1.5, 3, 3); });
  }

  var draw = { cv: cvAnim, about: about, visuals: visuals, motion: motion, profiles: profiles, covers: covers }[kind];
  if (!draw) return;
  // Grab, drag and throw the wireframe on the About page
  if (kind === 'about') {
    cv.style.pointerEvents = 'auto';
    cv.style.touchAction = 'pan-y';
    var local = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    var near = function (q) { return Math.hypot(q[0] - spin.ox, q[1] - spin.oy) < spin.R * 1.2; };
    cv.addEventListener('pointermove', function (e) {
      var q = local(e);
      if (!spin.drag) { cv.style.cursor = near(q) ? 'grab' : ''; return; }
      spin.px = q[0]; spin.py = q[1];
    });
    cv.addEventListener('pointerdown', function (e) {
      var q = local(e); if (!near(q)) return;
      spin.drag = true; spin.px = q[0]; spin.py = q[1]; spin.gx = q[0] - spin.ox; spin.gy = q[1] - spin.oy;
      cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
      if (e.pointerType !== 'mouse') cv.style.touchAction = 'none';
    });
    var end = function () { spin.drag = false; cv.style.cursor = ''; cv.style.touchAction = 'pan-y'; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }

  // Scroll hint at the bottom of the hero
  if (kind !== 'cv') (function () {
    var section = host.closest('section') || host;
    var holder = kind === 'about' ? host : section;
    var lang = (document.documentElement.lang || 'en').slice(0, 2);
    var label = { de: 'Scrollen', ru: 'Листайте' }[lang] || 'Scroll';
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'scroll-cue';
    b.innerHTML = '<span class="scroll-cue-line"></span><span class="scroll-cue-text">' + label + '</span>';
    b.addEventListener('click', function () {
      var navH = (document.querySelector('nav') || { offsetHeight: 0 }).offsetHeight;
      window.scrollTo({ top: section.getBoundingClientRect().bottom + window.pageYOffset - navH, behavior: 'smooth' });
    });
    holder.appendChild(b);
  })();

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var visible = true, start = performance.now(), raf = 0;
  function frame(now) {
    raf = 0;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var fullH = H, band = mobile() && kind !== 'about';
    if (band) { ctx.translate(0, 40); H = 240; }
    draw(reduce ? 5.5 : Math.max(0, now - start) / 1000);
    H = fullH;
    if (!reduce && visible) raf = requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    }).observe(host);
  }
  raf = requestAnimationFrame(frame);
})();
