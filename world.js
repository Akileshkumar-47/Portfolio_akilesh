// Home page: fly a ship over a 3D landscape and collect gems.
(() => {
  const canvas = document.getElementById('world');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const hint = document.getElementById('hint');
  const pauseBtn = document.getElementById('pause');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const CELL_X = 1.5, CELL_Z = 1.3, ROWS = 27, CAM_Y = 2.2, SHIP_Z = 6, SPEED = 4.2;
  let W, H, horizon, focal, range;
  let camZ = 0, camX = 0, shipX = 0, vel = 0, target = 0, steerUntil = 0, score = 0, time = 0;
  let gems = [], sparks = [], nextGem = 14;
  const keys = {};

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    horizon = H * (W < 700 ? 0.58 : 0.6);
    focal = Math.min(Math.max(W * 0.55, H * 0.8), H * 0.95);
    range = Math.min(2.6, 0.75 * SHIP_Z * W / 2 / focal);
  }

  // Flat valley in the middle, mountains on both sides
  function ground(x, z) {
    const side = Math.min(1, Math.max(0, (Math.abs(x) - 3) / 8));
    const n = Math.sin(x * 0.35 + z * 0.21) + 0.6 * Math.sin(x * 0.8 - z * 0.33) + 0.6 * Math.sin(z * 0.55 + 1.7 * Math.sin(x * 0.3)) + 1.7;
    return Math.max(0, n) * 1.15 * side * side * (3 - 2 * side);
  }
  const px = (x, z) => W / 2 + (x - camX) * focal / z;
  const py = (y, z) => horizon + (CAM_Y - y) * focal / z;

  // Colours fade into the sky with distance
  // Light and dark palettes; rebuilt when the site switches theme
  let faces = [], lines = [];
  function buildPalette() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const sky = dark ? [14, 17, 23] : [243, 244, 247];
    const base = dark ? [26, 31, 41] : [196, 201, 212], step = dark ? [3.2, 3.4, 3.8] : [5, 4.8, 3.8];
    const line = dark ? [70, 79, 97] : [150, 157, 171];
    const mix = (c, f) => `rgb(${c.map((v, i) => Math.round(v + (sky[i] - v) * f)).join()})`;
    faces = []; lines = [];
    for (let r = 0; r <= ROWS; r++) {
      const fog = Math.min(1, Math.pow(r / (ROWS - 1), 1.6));
      faces[r] = Array.from({ length: 12 }, (_, s) => mix(base.map((v, i) => v + s * step[i]), fog));
      lines[r] = mix(line, fog);
    }
  }
  buildPalette();
  addEventListener('themechange', () => { buildPalette(); if (!raf) render(0); });

  function drawWorld() {
    ctx.clearRect(0, 0, W, H);
    // Sun
    const r = Math.min(W * 0.25, H * 0.3);
    ctx.fillStyle = '#e30613';
    ctx.beginPath();
    ctx.arc(W * (W < 700 ? 0.74 : 0.73) - camX * 6, horizon - r * (W < 700 ? 0 : 0.28), r, 0, 7);
    ctx.fill();

    const first = Math.floor(camZ / CELL_Z) + 1;
    ctx.lineWidth = 1; ctx.lineJoin = 'round';
    for (let row = ROWS; row >= 0; row--) {
      const wz0 = (first + row) * CELL_Z, wz1 = wz0 + CELL_Z;
      const z0 = Math.max(0.6, wz0 - camZ), z1 = wz1 - camZ;
      const half = Math.ceil((W / 2 / focal * z1) / CELL_X) + 1, mid = Math.round(camX / CELL_X);
      ctx.strokeStyle = lines[row];
      for (let c = mid - half; c < mid + half; c++) {
        const x0 = c * CELL_X, x1 = x0 + CELL_X;
        const a = ground(x0, wz0), b = ground(x1, wz0), d = ground(x1, wz1), e = ground(x0, wz1);
        const shade = Math.max(0, Math.min(11, Math.round(7 + (a - b + e - d) * 2.2)));
        ctx.fillStyle = faces[row][shade];
        ctx.beginPath();
        ctx.moveTo(px(x0, z0), py(a, z0)); ctx.lineTo(px(x1, z0), py(b, z0));
        ctx.lineTo(px(x1, z1), py(d, z1)); ctx.lineTo(px(x0, z1), py(e, z1));
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }

  function face(points, color) {
    ctx.fillStyle = color; ctx.beginPath();
    points.forEach(([x, y, z], i) => ctx[i ? 'lineTo' : 'moveTo'](px(x, z), py(y, z)));
    ctx.closePath(); ctx.fill();
  }
  function shadow(x, z, w) {
    ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? 'rgba(0,0,0,.45)' : 'rgba(30,38,56,.2)'; ctx.beginPath();
    ctx.ellipse(px(x, z), py(0, z), w * focal / z, w * 0.3 * focal / z, 0, 0, 7); ctx.fill();
  }

  function drawGem(g) {
    const z = g.z - camZ, y = 0.75 + Math.sin(time * 3 + g.z) * 0.1, s = 0.3;
    ctx.globalAlpha = Math.min(1, Math.max(0, (34 - z) / 8));
    shadow(g.x, z, 0.24);
    const ring = [0, 1, 2, 3].map(i => {
      const a = time * 2 + i * Math.PI / 2;
      return [g.x + Math.cos(a) * s, y, z + Math.sin(a) * s];
    });
    ring.map((p, i) => [p, ring[(i + 1) % 4]]).sort((a, b) => (b[0][2] + b[1][2]) - (a[0][2] + a[1][2])).slice(2).forEach(([a, b]) => {
      const lit = (a[0] + b[0]) / 2 < g.x;
      face([a, b, [g.x, y + s * 1.5, z]], lit ? '#ff4d57' : '#e30613');
      face([a, b, [g.x, y - s * 1.5, z]], lit ? '#c20510' : '#8f0009');
    });
    ctx.globalAlpha = 1;
  }

  function drawShip() {
    const y = 0.8 + Math.sin(time * 2.2) * 0.05, roll = Math.max(-0.6, Math.min(0.6, -vel * 0.16));
    shadow(shipX, SHIP_Z, 0.5);
    const c = Math.cos(roll), s = Math.sin(roll);
    const p = (x, h, z) => [shipX + x * c - h * s, y + x * s + h * c, SHIP_Z + z];
    const nose = p(0, 0, 1.5), left = p(-0.72, -0.04, -0.4), right = p(0.72, -0.04, -0.4), top = p(0, 0.3, -0.25), tail = p(0, 0.02, -0.15);
    const flame = 0.5 + Math.random() * 0.35;
    face([p(-0.13, 0.08, -0.3), p(0.13, 0.08, -0.3), p(0, 0.05, -0.3 - flame)], '#ff6a3d');
    face([nose, left, top], '#3a4354');
    face([nose, right, top], '#1b212d');
    face([left, top, tail], '#e30613');
    face([right, top, tail], '#a5040e');
  }

  function drawSparks(dt) {
    sparks = sparks.filter(s => (s.life -= dt) > 0);
    for (const s of sparks) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt;
      ctx.globalAlpha = s.life * 1.6 > 1 ? 1 : s.life * 1.6;
      ctx.fillStyle = s.c; ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  function update(dt) {
    time += dt; camZ += SPEED * dt;
    const dir = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    if (dir) { target = Math.max(-range, Math.min(range, shipX + dir * 1.2)); steerUntil = time + 2; }
    else if (time > steerUntil) {
      // Nobody steering: fly towards the next gem
      const g = gems.find(g => g.z - camZ > SHIP_Z);
      target = g ? g.x : 0;
    }
    const before = shipX;
    shipX += (target - shipX) * Math.min(1, dt * (time > steerUntil ? 1.8 : 5));
    vel += ((shipX - before) / dt - vel) * Math.min(1, dt * 8);
    camX = shipX * 0.35;

    while (nextGem < camZ + 36) { gems.push({ x: (Math.random() * 2 - 1) * range, z: nextGem }); nextGem += 6 + Math.random() * 4; }
    gems = gems.filter(g => {
      const z = g.z - camZ;
      if (Math.abs(z - SHIP_Z - 0.3) < 0.7 && Math.abs(g.x - shipX) < 0.75) {
        scoreEl.textContent = ++score;
        for (let i = 0; i < 22; i++) {
          const a = Math.random() * 6.28, v = 80 + Math.random() * 260;
          sparks.push({ x: px(g.x, z), y: py(0.8, z), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 3 + Math.random() * 6, life: 0.4 + Math.random() * 0.5, c: i % 3 ? '#e30613' : '#0b0e14' });
        }
        return false;
      }
      return z > 1.2;
    });
  }

  function render(dt) {
    drawWorld();
    [...gems].reverse().filter(g => g.z - camZ >= SHIP_Z).forEach(drawGem);
    drawShip();
    [...gems].reverse().filter(g => g.z - camZ < SHIP_Z).forEach(drawGem);
    drawSparks(dt);
  }

  let last = 0, raf = 0;
  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (scrollY < H) { update(dt); render(dt); } // rest while scrolled out of view
    raf = requestAnimationFrame(loop);
  }
  function setRunning(on) {
    cancelAnimationFrame(raf); raf = 0;
    document.body.classList.toggle('paused', !on);
    pauseBtn.textContent = on ? 'Pause' : 'Play';
    if (on) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  pauseBtn.addEventListener('click', () => setRunning(!raf));
  addEventListener('pointermove', e => {
    target = Math.max(-range, Math.min(range, (e.clientX / W * 2 - 1) * range * 1.25));
    steerUntil = time + 2.5;
  });
  addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) keys[e.key] = true; });
  addEventListener('keyup', e => { keys[e.key] = false; });
  addEventListener('blur', () => { keys.ArrowLeft = keys.ArrowRight = false; });
  addEventListener('resize', () => { resize(); if (!raf) render(0); });
  if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Swipe to fly';

  resize(); update(0.016);
  if (reduced) { setRunning(false); render(0); } else setRunning(true);
})();
