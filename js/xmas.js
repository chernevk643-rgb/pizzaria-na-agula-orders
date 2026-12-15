/* Коледна тема - "На Ъгъла"
   Активна автоматично от 1 декември до 6 януари.
   ?xmas=1 я форсира (за проба), ?xmas=0 я изключва.
   Бутонът ❄ долу вляво спира анимациите (запомня се). */
(function () {
  'use strict';
  var root = document.documentElement;
  var NS = 'http://www.w3.org/2000/svg';

  /* ---------- Кога е активна ---------- */
  var now = new Date();
  var m = now.getMonth(), d = now.getDate();
  var inSeason = m === 11 || (m === 0 && d <= 6);
  var qs = /[?&]xmas=([01])/.exec(location.search);
  try {
    if (qs) localStorage.setItem('xmas_force', qs[1]);
  } catch (e) {}
  var force = null;
  try { force = localStorage.getItem('xmas_force'); } catch (e) {}
  var active = force === '1' ? true : force === '0' ? false : inSeason;
  if (!active) return;

  root.classList.add('xmas');

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var calm = reduce;
  try { if (localStorage.getItem('xmas_fx') === 'off') calm = true; } catch (e) {}
  if (calm) root.classList.add('xmas-calm');

  function el(tag, cls, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  }
  function svg(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function rand(a, b) { return a + Math.random() * (b - a); }

  document.addEventListener('DOMContentLoaded', function () {
    buildLights();
    buildHero();
    buildToggle();
    buildCanvas();
  });

  /* ---------- Гирлянд под хедъра ---------- */
  var COLORS = [
    { fill: '#ff3b4a', glow: 'xgR' },
    { fill: '#ffd34d', glow: 'xgY' },
    { fill: '#3fd17f', glow: 'xgG' },
    { fill: '#4aa8ff', glow: 'xgB' }
  ];
  var lightsBox = null;
  function buildLights() {
    var header = document.querySelector('.site-header');
    if (!header) return;
    lightsBox = el('div', 'xmas-lights', header);
    lightsBox.setAttribute('aria-hidden', 'true');
    drawLights();
    var t;
    window.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(drawLights, 150);
    });
  }
  function drawLights() {
    var w = lightsBox.clientWidth || window.innerWidth;
    var h = 46;
    lightsBox.textContent = '';
    var s = svg('svg', { viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none' }, lightsBox);
    var defs = svg('defs', {}, s);
    COLORS.forEach(function (c) {
      var g = svg('radialGradient', { id: c.glow }, defs);
      svg('stop', { offset: '0', 'stop-color': c.fill, 'stop-opacity': '.95' }, g);
      svg('stop', { offset: '1', 'stop-color': c.fill, 'stop-opacity': '0' }, g);
    });
    var swag = w < 700 ? 150 : 240;
    var step = w < 700 ? 36 : 44;
    var sag = w < 700 ? 12 : 16;
    function yAt(x) {
      var f = (x % swag) / swag;
      return 3 + Math.sin(Math.PI * f) * sag;
    }
    // жица
    var dd = 'M0 3';
    for (var x = 4; x <= w + 4; x += 4) dd += ' L' + x + ' ' + yAt(x).toFixed(1);
    svg('path', { d: dd, 'class': 'wire' }, s);
    // крушки
    var i = 0;
    for (var bx = 20; bx < w; bx += step, i++) {
      var by = yAt(bx);
      var c = COLORS[i % COLORS.length];
      var g2 = svg('g', {}, s);
      var glow = svg('circle', { cx: bx, cy: by + 12, r: 15, fill: 'url(#' + c.glow + ')', 'class': 'glow' }, g2);
      glow.style.animationDelay = (-rand(0, 2.4)).toFixed(2) + 's';
      glow.style.animationDuration = rand(1.6, 3).toFixed(2) + 's';
      svg('rect', { x: bx - 2.5, y: by - 1, width: 5, height: 5, rx: 1, 'class': 'cap' }, g2);
      svg('path', {
        d: 'M' + (bx - 4.5) + ' ' + (by + 4) + ' Q' + bx + ' ' + (by + 22) + ' ' + (bx + 4.5) + ' ' + (by + 4) + ' Z',
        fill: c.fill, 'class': 'bulb'
      }, g2);
      svg('ellipse', { cx: bx - 1.5, cy: by + 8, rx: 1, ry: 2, fill: '#fff', opacity: '.65' }, g2);
    }
  }

  /* ---------- Hero ---------- */
  function buildHero() {
    var hero = document.querySelector('.hero');
    if (!hero) return;

    // небе
    var sky = el('div', 'xmas-sky');
    sky.setAttribute('aria-hidden', 'true');
    el('div', 'xmas-aurora', sky);
    el('div', 'xmas-moon', sky);
    var nStars = window.innerWidth < 700 ? 45 : 90;
    for (var i = 0; i < nStars; i++) {
      var st = el('span', 'xmas-star', sky);
      st.style.left = rand(0, 100).toFixed(1) + '%';
      st.style.top = rand(0, 70).toFixed(1) + '%';
      var sz = rand(1.5, 3.5);
      st.style.width = st.style.height = sz.toFixed(1) + 'px';
      st.style.animationDelay = (-rand(0, 3)).toFixed(2) + 's';
      st.style.animationDuration = rand(2, 5).toFixed(2) + 's';
    }
    hero.insertBefore(sky, hero.firstChild);

    // хълмове с елхи
    var hills = el('div', 'xmas-hills', hero);
    hills.setAttribute('aria-hidden', 'true');
    hills.appendChild(buildHills());

    // Дядо Коледа
    var santa = el('div', 'xmas-santa', hero);
    santa.setAttribute('aria-hidden', 'true');
    el('span', 'sl', santa).textContent = '🛷';
    el('span', 'deer', santa).textContent = '🦌';
    el('span', 'deer', santa).textContent = '🦌';
    function fly() {
      if (document.documentElement.classList.contains('xmas-calm') || document.hidden) return;
      santa.classList.remove('fly');
      void santa.offsetWidth;
      santa.classList.add('fly');
    }
    setTimeout(fly, 2500);
    setInterval(fly, 40000);

    // висящи топки
    var orns = el('div', 'xmas-ornaments', hero);
    orns.setAttribute('aria-hidden', 'true');
    var defs = [
      { x: 6, len: 110, size: 46, c1: '#ff4b5a', c2: '#8f1423', delay: 0 },
      { x: 13, len: 70, size: 34, c1: '#ffe08a', c2: '#c98a1d', delay: -1.4, sm: true },
      { x: 21, len: 135, size: 40, c1: '#52d68f', c2: '#0e6b43', delay: -2.6, sm: true },
      { x: 84, len: 120, size: 40, c1: '#6bb7ff', c2: '#1b57a8', delay: -.8, sm: true },
      { x: 91, len: 75, size: 34, c1: '#ff4b5a', c2: '#8f1423', delay: -2.2, sm: true },
      { x: 96, len: 105, size: 46, c1: '#ffe08a', c2: '#c98a1d', delay: -3.4 }
    ];
    defs.forEach(function (o) {
      var a = el('div', 'xmas-orn' + (o.sm ? ' hide-sm' : ''), orns);
      a.style.left = o.x + '%';
      a.style.top = '70px';
      a.style.animationDelay = o.delay + 's';
      a.style.animationDuration = (3.6 + Math.abs(o.delay) * .3).toFixed(1) + 's';
      var str = el('div', 'str', a);
      str.style.height = o.len + 'px';
      var ball = el('div', 'ball', a);
      ball.style.top = o.len + 'px';
      ball.style.width = ball.style.height = o.size + 'px';
      ball.style.background = 'radial-gradient(circle at 35% 30%, ' + o.c1 + ', ' + o.c2 + ' 75%)';
    });

    // надпис над логото
    var wrap = hero.querySelector('.hero-inner');
    var logo = hero.querySelector('.hero-logo-wrap');
    if (wrap && logo) {
      var g = el('p', 'xmas-greet');
      g.appendChild(el('i')).textContent = '🎄';
      g.appendChild(document.createTextNode('Весели празници'));
      g.appendChild(el('i')).textContent = '🎄';
      wrap.insertBefore(g, logo);
    }
    // обратно броене
    var sub = hero.querySelector('.hero-sub');
    if (sub) {
      var cnt = el('div', 'xmas-count');
      cnt.innerHTML = countdownHtml();
      sub.parentNode.insertBefore(cnt, sub.nextSibling);
    }
  }

  function countdownHtml() {
    var n = new Date();
    var y = n.getFullYear();
    var today = new Date(y, n.getMonth(), n.getDate());
    var xm = new Date(y, 11, 25);
    var days = Math.round((xm - today) / 86400000);
    if (n.getMonth() === 11 && days > 1) return '🎁 До Коледа остават <b>' + days + '</b> дни';
    if (n.getMonth() === 11 && days === 1) return '🎁 <b>Утре</b> е Коледа!';
    if (n.getMonth() === 11 && days === 0) return '🎅 <b>Весела Коледа!</b>';
    if (n.getMonth() === 11) return '✨ Честита <b>Нова година</b> наближава!';
    return '✨ Честита <b>Нова ' + y + ' година!</b>';
  }

  function buildHills() {
    var s = svg('svg', { viewBox: '0 0 1200 150', preserveAspectRatio: 'none' });
    // далечни хълмове
    svg('path', { d: 'M0 90 C150 55 300 95 450 75 C600 55 750 100 900 70 C1050 45 1130 80 1200 70 L1200 150 L0 150 Z', fill: '#0a2a1e' }, s);
    // елхи
    var trees = [40, 110, 190, 300, 380, 520, 640, 760, 870, 960, 1050, 1130, 1175];
    trees.forEach(function (tx, i) {
      var h = 46 + (i * 17 % 30);
      var base = 92 + (i % 3) * 4;
      var w = h * .55;
      var g = svg('g', { fill: i % 2 ? '#0d3b2a' : '#0b3325' }, s);
      for (var k = 0; k < 3; k++) {
        var yy = base - h + k * (h * .27);
        var ww = w * (.55 + k * .3);
        svg('path', { d: 'M' + tx + ' ' + yy + ' L' + (tx + ww) + ' ' + (yy + h * .42) + ' L' + (tx - ww) + ' ' + (yy + h * .42) + ' Z' }, g);
      }
      svg('rect', { x: tx - 2, y: base - 2, width: 4, height: 8, fill: '#2a1a10' }, g);
      // снежна шапка
      svg('path', { d: 'M' + tx + ' ' + (base - h) + ' L' + (tx + w * .42) + ' ' + (base - h + h * .2) + ' L' + (tx - w * .42) + ' ' + (base - h + h * .2) + ' Z', fill: '#e8f0ff', opacity: '.9' }, s);
    });
    // преден снежен хълм (в цвета на следващата секция)
    svg('path', { d: 'M0 120 C200 95 380 125 600 112 C820 100 1000 128 1200 108 L1200 150 L0 150 Z', fill: '#ffffff' }, s);
    svg('path', { d: 'M0 130 C250 112 450 138 700 126 C900 116 1050 134 1200 124 L1200 150 L0 150 Z', fill: '#eef4ff', opacity: '.8' }, s);
    return s;
  }

  /* ---------- Превключвател ---------- */
  function buildToggle() {
    var b = el('button', 'xmas-toggle', document.body);
    b.type = 'button';
    b.textContent = '❄';
    b.setAttribute('aria-label', 'Включи или изключи коледните анимации');
    b.title = 'Коледни анимации';
    b.setAttribute('aria-pressed', calm ? 'false' : 'true');
    b.addEventListener('click', function () {
      calm = !calm;
      root.classList.toggle('xmas-calm', calm);
      b.setAttribute('aria-pressed', calm ? 'false' : 'true');
      try { localStorage.setItem('xmas_fx', calm ? 'off' : 'on'); } catch (e) {}
      if (!calm) startLoop(); else stopLoop();
    });
  }

  /* ---------- Сняг, искри, конфети (един канвас) ---------- */
  var cv, ctx, W = 0, H = 0, dpr = 1;
  var flakes = [], parts = [], raf = 0, last = 0, windMouse = 0;
  var sprites = {};

  function makeSprites() {
    // мек кръгъл сняг
    var a = document.createElement('canvas'); a.width = a.height = 32;
    var c = a.getContext('2d');
    var g = c.createRadialGradient(16, 16, 0, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.55, 'rgba(255,255,255,.95)');
    g.addColorStop(.8, 'rgba(205,224,255,.6)');
    g.addColorStop(1, 'rgba(160,190,235,0)');
    c.fillStyle = g; c.beginPath(); c.arc(16, 16, 15, 0, 7); c.fill();
    sprites.dot = a;
    // кристална снежинка
    var b = document.createElement('canvas'); b.width = b.height = 64;
    var k = b.getContext('2d');
    k.translate(32, 32);
    k.lineCap = 'round';
    function arms(col, wid) {
      k.strokeStyle = col; k.lineWidth = wid;
      for (var i = 0; i < 6; i++) {
        k.save(); k.rotate(i * Math.PI / 3);
        k.beginPath(); k.moveTo(0, 0); k.lineTo(0, -26);
        k.moveTo(0, -15); k.lineTo(-7, -22);
        k.moveTo(0, -15); k.lineTo(7, -22);
        k.moveTo(0, -8); k.lineTo(-4.5, -12.5);
        k.moveTo(0, -8); k.lineTo(4.5, -12.5);
        k.stroke(); k.restore();
      }
    }
    arms('rgba(90,120,170,.55)', 4.2); // контур - за светли фонове
    arms('#ffffff', 2.4);
    sprites.flake = b;
  }

  function buildCanvas() {
    if (!window.HTMLCanvasElement) return;
    cv = el('canvas', null, document.body);
    cv.id = 'xmasSnow';
    cv.setAttribute('aria-hidden', 'true');
    ctx = cv.getContext('2d');
    makeSprites();
    resize();
    window.addEventListener('resize', function () { resize(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop(); else if (!calm) startLoop();
    });
    window.addEventListener('mousemove', function (e) {
      windMouse = (e.clientX / (W || 1) - .5) * 30;
      if (calm || e.pointerType === 'touch') return;
      sparkle(e.clientX, e.clientY);
    }, { passive: true });
    document.addEventListener('click', function (e) {
      if (calm) return;
      var t = e.target.closest && e.target.closest('button, .btn, .add-btn, a');
      if (t && !t.classList.contains('xmas-toggle')) burst(e.clientX, e.clientY);
    });
    if (!calm) startLoop();
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.min(45, Math.round(W / (W < 700 ? 30 : 32)));
    while (flakes.length < n) flakes.push(newFlake(true));
    flakes.length = n;
  }

  function newFlake(anywhere) {
    var z = Math.random(); // дълбочина 0 (далеч) .. 1 (близо)
    return {
      x: rand(0, W), y: anywhere ? rand(-20, H) : rand(-40, -5),
      z: z,
      s: 4 + z * z * 13 + rand(0, 2),
      vy: 22 + z * 60 + rand(0, 14),
      sw: rand(.6, 1.8), ph: rand(0, 6.28), amp: 8 + z * 22,
      rot: rand(0, 6.28), vr: rand(-.8, .8),
      crystal: z > .8 && Math.random() < .35,
      a: .4 + z * .45
    };
  }

  function sparkle(x, y) {
    for (var i = 0; i < 2; i++) {
      parts.push({
        k: 's', x: x + rand(-4, 4), y: y + rand(-4, 4),
        vx: rand(-25, 25), vy: rand(10, 45), g: 80,
        life: 0, ttl: rand(.5, 1), size: rand(5, 11), rot: rand(0, 6), vr: rand(-4, 4),
        col: Math.random() < .7 ? '#f6c85f' : '#ffffff'
      });
    }
    if (parts.length > 260) parts.splice(0, parts.length - 260);
  }
  function burst(x, y) {
    var cols = ['#d1202f', '#f6c85f', '#2fbf71', '#ffffff', '#4aa8ff'];
    for (var i = 0; i < 26; i++) {
      var a = rand(0, 6.28), v = rand(120, 360);
      parts.push({
        k: 'c', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 520,
        life: 0, ttl: rand(.8, 1.5), size: rand(4, 8), rot: rand(0, 6), vr: rand(-12, 12),
        col: cols[i % cols.length]
      });
    }
  }

  function star(c, r) {
    c.beginPath();
    for (var i = 0; i < 4; i++) {
      var a = i * Math.PI / 2;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      c.lineTo(Math.cos(a + Math.PI / 4) * r * .28, Math.sin(a + Math.PI / 4) * r * .28);
    }
    c.closePath(); c.fill();
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min((t - last) / 1000, .05);
    last = t;
    ctx.clearRect(0, 0, W, H);
    var wind = Math.sin(t / 4000) * 14 + windMouse;
    var i, f;
    for (i = 0; i < flakes.length; i++) {
      f = flakes[i];
      f.y += f.vy * dt;
      f.x += (wind * (.3 + f.z) + Math.sin(t / 1000 * f.sw + f.ph) * f.amp * .5) * dt;
      f.rot += f.vr * dt;
      if (f.y > H + 20 || f.x < -30 || f.x > W + 30) {
        var nf = newFlake(false);
        if (f.x < -30) nf.x = W + 10; else if (f.x > W + 30) nf.x = -10;
        flakes[i] = f = nf;
      }
      ctx.globalAlpha = f.a;
      if (f.crystal) {
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        ctx.drawImage(sprites.flake, -f.s, -f.s, f.s * 2, f.s * 2);
        ctx.restore();
      } else {
        ctx.drawImage(sprites.dot, f.x - f.s / 2, f.y - f.s / 2, f.s, f.s);
      }
    }
    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life += dt;
      if (p.life >= p.ttl) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      var k = 1 - p.life / p.ttl;
      ctx.globalAlpha = k;
      ctx.fillStyle = p.col;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      if (p.k === 's') { ctx.shadowColor = p.col; ctx.shadowBlur = 8; star(ctx, p.size * (.5 + k * .5)); }
      else ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function startLoop() {
    if (!ctx || raf) return;
    cv.style.display = '';
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (ctx) ctx.clearRect(0, 0, W, H);
    if (calm && cv) cv.style.display = 'none';
  }
})();
