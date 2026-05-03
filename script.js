/* ============================================================
   ROQVIL — Hero Section Script
   ============================================================ */

(function () {
  var section = document.getElementById('rqh-section');
  var canvas  = document.getElementById('rqh-canvas');
  var orb     = document.getElementById('rqh-orb');
  var rings   = section.querySelector('.rqh-rings');
  var btn     = section.querySelector('.rqh-btn');
  var cursor  = document.getElementById('rqh-cursor');
  var ctx     = canvas.getContext('2d');

  /* ── Canvas size ── */
  function resize() {
    canvas.width  = section.offsetWidth;
    canvas.height = section.offsetHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  /* ════════════════════════════════
     3D SCENE DATA
  ════════════════════════════════ */
  var FIELD = [], HUBS = [];

  function buildScene() {
    FIELD = [];
    for (var i = 0; i < 1800; i++) {
      var outer = Math.random() > .68;
      var r     = (outer ? 180 : 40) + Math.random() * (outer ? 120 : 140);
      var theta = Math.random() * Math.PI * 2;
      var phi   = Math.acos(2 * Math.random() - 1);
      FIELD.push({
        ox:    r * Math.sin(phi) * Math.cos(theta),
        oy:    r * Math.sin(phi) * Math.sin(theta),
        oz:    r * Math.cos(phi),
        phase: Math.random() * Math.PI * 2,
        spd:   .25 + Math.random() * .6,
        size:  .3 + Math.random() * .7,
        op:    .15 + Math.random() * .55
      });
    }

    HUBS = [];
    for (var j = 0; j < 38; j++) {
      var r2 = 40 + Math.random() * 130;
      var t  = Math.random() * Math.PI * 2;
      var p  = Math.acos(2 * Math.random() - 1);
      HUBS.push({
        ox:    r2 * Math.sin(p) * Math.cos(t),
        oy:    r2 * Math.sin(p) * Math.sin(t),
        oz:    r2 * Math.cos(p),
        phase: Math.random() * Math.PI * 2
      });
    }
  }
  buildScene();

  /* ── Icosahedron vertices & edges ── */
  var PHI = (1 + Math.sqrt(5)) / 2;
  var IV = [
    [-1,  PHI, 0], [1,  PHI, 0], [-1, -PHI,  0], [1, -PHI,  0],
    [ 0, -1,  PHI], [0,  1,  PHI], [ 0, -1, -PHI], [0,  1, -PHI],
    [ PHI, 0, -1], [PHI, 0,  1], [-PHI, 0, -1], [-PHI, 0,  1]
  ];
  IV = IV.map(function (v) {
    var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    return [v[0] / l * 38, v[1] / l * 38, v[2] / l * 38];
  });
  var IE = [
    [0,1],[0,5],[0,7],[0,10],[0,11],[1,5],[1,7],[1,8],[1,9],
    [2,3],[2,4],[2,6],[2,10],[2,11],[3,4],[3,6],[3,8],[3,9],
    [4,5],[4,9],[4,11],[5,9],[5,11],[6,7],[6,8],[6,10],
    [7,8],[7,10],[8,9],[10,11]
  ];

  /* ── Projection ── */
  var FOV = 320;
  function proj(x3, y3, z3, camA, camY) {
    var ca = Math.cos(camA), sa = Math.sin(camA);
    var rx = x3 * ca + z3 * sa, rz = -x3 * sa + z3 * ca, ry = y3 - camY;
    var sc = FOV / (FOV + rz + 200);
    if (sc < 0) sc = 0;
    return { x: canvas.width / 2 + rx * sc, y: canvas.height / 2 + ry * sc, s: sc, z: rz };
  }

  /* ── HSL → RGB helpers ── */
  function h2r(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }
  function hsl(h, s, l) {
    var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [
      Math.round(h2r(p, q, h + 1 / 3) * 255),
      Math.round(h2r(p, q, h)         * 255),
      Math.round(h2r(p, q, h - 1 / 3) * 255)
    ];
  }

  /* ── State ── */
  var camAngle = 0, camYOff = 0, time = 0, last = 0;
  var cRX = 0, cRY = 0, r1A = 0, r2A = 0, r3A = 0;
  var pulses = [
    { r: 0, active: false, timer: 2.5, col: '0,255,255' },
    { r: 0, active: false, timer: 6.2, col: '0,80,255'  }
  ];

  /* ── Main loop ── */
  function tick(ts) {
    requestAnimationFrame(tick);
    var dt = Math.min((ts - last) / 1000, .05);
    last = ts;
    time += dt;

    var W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2;
    ctx.clearRect(0, 0, W, H);

    camAngle += dt * .055;
    camYOff   = Math.sin(time * .022) * 50;
    cRX += dt * .0025; cRY += dt * .004;
    r1A += dt * .006;  r2A += dt * .005; r3A -= dt * .004;

    var hue = .505 + Math.sin(time * .08) * .04;
    var rgb = hsl(hue, 1, .6);
    var cm  = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',';

    /* Field particles */
    for (var i = 0; i < FIELD.length; i++) {
      var f = FIELD[i];
      var w = Math.sin(time * f.spd + f.phase) * 5;
      var l = Math.sqrt(f.ox * f.ox + f.oy * f.oy + f.oz * f.oz) || 1;
      var p = proj(f.ox + (f.ox / l) * w, f.oy + (f.oy / l) * w, f.oz + (f.oz / l) * w, camAngle, camYOff);
      if (p.s <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;
      var op = f.op * p.s * 1.6;
      if (op > 1) op = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, f.size * p.s * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = cm + op + ')';
      ctx.fill();
    }

    /* Hub projected positions */
    var hp = [];
    for (var j = 0; j < HUBS.length; j++) {
      var h  = HUBS[j];
      var bw = Math.sin(time * .75 + h.phase) * 6;
      var hl = Math.sqrt(h.ox * h.ox + h.oy * h.oy + h.oz * h.oz) || 1;
      hp.push(proj(h.ox + (h.ox / hl) * bw, h.oy + (h.oy / hl) * bw, h.oz + (h.oz / hl) * bw, camAngle, camYOff));
    }

    /* Connection lines */
    var T2 = 90 * 90;
    for (var a = 0; a < HUBS.length; a++) {
      for (var b = a + 1; b < HUBS.length; b++) {
        var dx = HUBS[a].ox - HUBS[b].ox, dy = HUBS[a].oy - HUBS[b].oy, dz = HUBS[a].oz - HUBS[b].oz;
        if (dx * dx + dy * dy + dz * dz >= T2) continue;
        var pa = hp[a], pb = hp[b];
        if (pa.s <= 0 || pb.s <= 0) continue;
        var as = (pa.s + pb.s) * .5;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.strokeStyle = cm + (as * .22) + ')';
        ctx.lineWidth   = as * 1.1;
        ctx.stroke();
      }
    }

    /* Hub dots */
    var hb = .75 + Math.sin(time * 1.8) * .18;
    for (var k = 0; k < hp.length; k++) {
      var hpk = hp[k];
      if (hpk.s <= 0) continue;
      var hs = 3.5 * hpk.s;
      var g  = ctx.createRadialGradient(hpk.x, hpk.y, 0, hpk.x, hpk.y, hs * 4);
      g.addColorStop(0, cm + (hb * hpk.s * .35) + ')');
      g.addColorStop(1, cm + '0)');
      ctx.beginPath(); ctx.arc(hpk.x, hpk.y, hs * 4, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); ctx.arc(hpk.x, hpk.y, hs,     0, Math.PI * 2);
      ctx.fillStyle = cm + (hb * hpk.s * 1.2) + ')';
      ctx.fill();
    }

    /* Icosahedron core */
    var cosX = Math.cos(cRX), sinX = Math.sin(cRX);
    var cosY = Math.cos(cRY), sinY = Math.sin(cRY);

    function rv(v) {
      var x1 = v[0] * cosY + v[2] * sinY;
      var y1 = v[1];
      var z1 = -v[0] * sinY + v[2] * cosY;
      return proj(x1, y1 * cosX - z1 * sinX, y1 * sinX + z1 * cosX, camAngle, camYOff);
    }

    var vp = IV.map(rv);
    for (var e = 0; e < IE.length; e++) {
      var va = vp[IE[e][0]], vb = vp[IE[e][1]];
      if (va.s <= 0 || vb.s <= 0) continue;
      ctx.beginPath();
      ctx.moveTo(va.x, va.y);
      ctx.lineTo(vb.x, vb.y);
      ctx.strokeStyle = cm + (.22 * (va.s + vb.s)) + ')';
      ctx.lineWidth   = (va.s + vb.s) * .6;
      ctx.stroke();
    }

    /* Orbital rings */
    function drawRing(rad, tilt, ang, op) {
      var cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      var segs = 96;
      ctx.beginPath();
      var first = true;
      for (var s = 0; s <= segs; s++) {
        var a2 = s / segs * Math.PI * 2 + ang;
        var pp = proj(Math.cos(a2) * rad, Math.sin(a2) * rad * cosT, Math.sin(a2) * rad * sinT, camAngle, camYOff);
        if (pp.s <= 0) { first = true; continue; }
        if (first) { ctx.moveTo(pp.x, pp.y); first = false; } else ctx.lineTo(pp.x, pp.y);
      }
      ctx.strokeStyle = cm + op + ')';
      ctx.lineWidth   = 1.2;
      ctx.stroke();
    }
    drawRing(52, Math.PI / 2.2, r1A, .28);
    drawRing(63, .8,            r2A, .18);
    drawRing(76, 1.6,           r3A, .12);

    /* Pulse waves */
    var maxR = Math.min(W, H) * .46;
    for (var pi = 0; pi < pulses.length; pi++) {
      var pu = pulses[pi];
      pu.timer -= dt;
      if (!pu.active && pu.timer <= 0) { pu.active = true; pu.r = 0; }
      if (pu.active) {
        pu.r += dt * maxR * .28;
        var pop = Math.max(0, .32 * (1 - pu.r / maxR));
        if (pop > 0) {
          ctx.beginPath();
          ctx.arc(cx, cy, pu.r, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(' + pu.col + ',' + pop + ')';
          ctx.lineWidth   = 1.2;
          ctx.stroke();
        }
        if (pu.r >= maxR) { pu.active = false; pu.timer = 5 + Math.random() * 5; }
      }
    }

    /* Orb follow */
    orbX += (tOX - orbX) * .07;
    orbY += (tOY - orbY) * .07;
    orb.style.left = orbX + 'px';
    orb.style.top  = orbY + 'px';
  }

  /* ── Mouse tracking ── */
  var orbX = 0, orbY = 0, tOX = 0, tOY = 0;
  var curX = -500, curY = -500, tcX = -500, tcY = -500;

  section.addEventListener('mousemove', function (e) {
    var r = section.getBoundingClientRect();
    tOX = e.clientX - r.left;
    tOY = e.clientY - r.top;
    var rx = ((tOY - r.height / 2) / r.height) * 14;
    var ry = ((tOX - r.width  / 2) / r.width)  * -14;
    rings.style.transform  = 'translate(-50%,-50%) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
    rings.style.transition = 'transform .08s';
    if (btn) {
      var br = btn.getBoundingClientRect();
      btn.style.setProperty('--bx', ((e.clientX - br.left) / br.width  * 100).toFixed(1) + '%');
      btn.style.setProperty('--by', ((e.clientY - br.top)  / br.height * 100).toFixed(1) + '%');
    }
  });

  section.addEventListener('mouseleave', function () {
    rings.style.transform  = 'translate(-50%,-50%) rotateX(0deg) rotateY(0deg)';
    rings.style.transition = 'transform 1s ease';
  });

  document.addEventListener('mousemove', function (e) { tcX = e.clientX; tcY = e.clientY; });

  /* Smooth cursor loop */
  (function cl() {
    curX += (tcX - curX) * .13;
    curY += (tcY - curY) * .13;
    if (cursor) {
      cursor.style.left = curX + 'px';
      cursor.style.top  = curY + 'px';
    }
    requestAnimationFrame(cl);
  })();

  /* Kick off */
  tOX = orbX = section.offsetWidth  / 2;
  tOY = orbY = section.offsetHeight / 2;
  requestAnimationFrame(tick);
})();
