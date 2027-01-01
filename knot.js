(() => {
  'use strict';
  const canvas = document.getElementById('knot');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const {sin, cos, sqrt, PI, min, max} = Math;
  const clamp = x => min(1, max(0, x));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let seed = 0x2355b;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Cache the radial Gaussian kernels. Each draw projects one kernel onto
  // the screen as an ellipse, with its long axis following the tube.
  const tile = 40, shades = 48;
  const atlas = document.createElement('canvas');
  atlas.width = tile * shades;
  atlas.height = tile * 2;
  const brush = atlas.getContext('2d');
  const ramps = [
    [[4, 27, 47], [6, 59, 79], [6, 109, 122], [16, 157, 155], [104, 211, 196], [209, 252, 227]],
    [[89, 41, 34], [141, 60, 31], [185, 80, 34], [221, 117, 56], [248, 163, 91], [255, 215, 150]]
  ];
  ramps.forEach((ramp, row) => {
    for (let i = 0; i < shades; i++) {
      const t = i * (ramp.length - 1) / (shades - 1);
      const k = min(ramp.length - 2, Math.floor(t));
      const rgb = ramp[k].map((v, j) => Math.round(v + (ramp[k + 1][j] - v) * (t - k)));
      const x = (i + 0.5) * tile, y = (row + 0.5) * tile;
      const g = brush.createRadialGradient(x, y, 0, x, y, tile / 2);
      for (let j = 0; j <= 16; j++) {
        const r = j / 16, a = j === 16 ? 0 : Math.exp(-4.9 * r * r);
        g.addColorStop(r, 'rgba(' + rgb.join(',') + ',' + a + ')');
      }
      brush.fillStyle = g;
      brush.fillRect(i * tile, row * tile, tile, tile);
    }
  });

  // Low-discrepancy samples in the normal planes of a (2,3) torus knot.
  const points = [];
  const count = 6100;
  for (let i = 0; i < count; i++) {
    const t = (i + random()) * 2 * PI / count;
    const phi = i * 2.39996322973 + (random() - .5) * .19;
    const x = sin(t) + 2 * sin(2*t), y = cos(t) - 2 * cos(2*t), z = -sin(3*t);
    const dx = cos(t) + 4 * cos(2*t), dy = -sin(t) + 4 * sin(2*t), dz = -3 * cos(3*t);
    const xy = sqrt(dx*dx + dy*dy), speed = sqrt(xy*xy + dz*dz);
    const a = dx/xy, b = dy/xy, c = dz/speed, d = xy/speed;
    const cp = cos(phi), sp = sin(phi);
    const nx = -b*cp - a*c*sp, ny = a*cp - b*c*sp, nz = d*sp;
    const twist = .29*sin(3*t + .7) + .18 + .44*(random() - .5);
    const ct = cos(twist), st = sin(twist);
    const vx = dx/speed*ct + (b*sp - a*c*cp)*st;
    const vy = dy/speed*ct + (-a*sp - b*c*cp)*st;
    const vz = c*ct + d*cp*st;
    const stray = random() < .067;
    const radius = .452 + .047*(random()-.5) + (stray ? .06 + .27*random()**1.7 : 0);
    const size = (.137 + .101*random()) * sqrt(speed / 4.6) * (stray ? .83 : 1);
    const copper = Math.abs(t - 1.49 + .043*sp) < .105 + .062*random() || (stray && random() < .13);
    points.push({
      x:x + radius*nx, y:y + radius*ny, z:z + radius*nz, nx,ny,nz,vx,vy,vz,
      size, aspect:.37 + .22*random(), row:copper ? tile : 0,
      tone:(random()-.5)*.28, opacity:stray ? .42 + .47*random() : .80 + .20*random(),
      u:0, v:0, depth:0, scale:0
    });
  }

  const homeYaw = -.085, homePitch = .105;
  let yaw = homeYaw, pitch = homePitch;
  const cr = cos(.15), sr = sin(.15);
  const depthSort = (p,q) => p.depth - q.depth;

  function draw() {
    const w = canvas.width, h = canvas.height;
    if (!w || !h) return;
    const ca = cos(yaw), sa = sin(yaw), cb = cos(pitch), sb = sin(pitch);
    const xx = cr*ca - sr*sa*sb, xy = -sr*cb, xz = cr*sa + sr*ca*sb;
    const yx = sr*ca + cr*sa*sb, yy = cr*cb, yz = sr*sa - cr*ca*sb;
    const zx = -sa*cb, zy = sb, zz = ca*cb;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const p of points) {
      p.depth = zx*p.x + zy*p.y + zz*p.z;
      p.scale = 19/(19 - p.depth);
      p.u = (xx*p.x + xy*p.y + xz*p.z) * p.scale;
      p.v = (yx*p.x + yy*p.y + yz*p.z) * p.scale;
      const edge = p.size*p.scale;
      left = min(left,p.u-edge); right = max(right,p.u+edge);
      top = min(top,p.v-edge); bottom = max(bottom,p.v+edge);
    }
    const zoom = .997*min(w/(right-left),h/(bottom-top));
    const cx = (w - zoom*(left+right))/2, cy = (h - zoom*(top+bottom))/2;
    points.sort(depthSort);
    ctx.resetTransform();
    ctx.clearRect(0,0,w,h);
    for (const p of points) {
      const nx = xx*p.nx + xy*p.ny + xz*p.nz;
      const ny = yx*p.nx + yy*p.ny + yz*p.nz;
      const nz = zx*p.nx + zy*p.ny + zz*p.nz;
      const key = max(0,-.47*nx - .71*ny + .52*nz);
      const gloss = max(0,-.27*nx - .41*ny + .871*nz);
      const rim = max(0,.89*nx + .39*ny - .23*nz);
      const tone = clamp(.136 + .48*key + .22*gloss**14 + .17*rim**3 + .105*p.depth + p.tone);
      const shade = Math.round(tone*(shades-1));
      const tx = xx*p.vx + xy*p.vy + xz*p.vz;
      const ty = yx*p.vx + yy*p.vy + yz*p.vz;
      const length = sqrt(tx*tx + ty*ty) || 1;
      const radius = zoom * p.size * p.scale;
      const m = radius * (.54 + .46*length) / length;
      const n = radius * p.aspect / length;
      ctx.globalAlpha = p.opacity * (.80 + .2*clamp(nz*3));
      ctx.setTransform(m*tx, m*ty, -n*ty, n*tx, cx + zoom*p.u, cy + zoom*p.v);
      ctx.drawImage(atlas,shade*tile,p.row,tile,tile,-1,-1,2,2);
    }
    ctx.resetTransform();
    ctx.globalAlpha = 1;
  }

  let queued = 0, intro = 0, pointer = null, lastX, lastY;
  function redraw() {
    if (!queued) queued = requestAnimationFrame(() => { queued = 0; draw(); });
  }
  function stopIntro() {
    if (intro) cancelAnimationFrame(intro);
    intro = 0;
  }
  function reset() {
    stopIntro();
    yaw = homeYaw;
    pitch = homePitch;
    redraw();
  }
  function fit() {
    const ratio = min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth*ratio), h = Math.round(canvas.clientHeight*ratio);
    if (w && h && (w !== canvas.width || h !== canvas.height)) {
      canvas.width = w;
      canvas.height = h;
      redraw();
    }
  }
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
  if (!canvas.hasAttribute('aria-label')) {
    canvas.setAttribute('aria-label','A trefoil knot made of Gaussian splats. Drag or use arrow keys to rotate. Press Home to reset.');
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    stopIntro();
    pointer = e.pointerId;
    lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(pointer);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer) return;
    const scale = PI / max(180, min(canvas.clientWidth,canvas.clientHeight));
    yaw += (e.clientX-lastX)*scale;
    pitch -= (e.clientY-lastY)*scale;
    lastX = e.clientX; lastY = e.clientY;
    redraw();
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    canvas.style.cursor = 'grab';
  });
  canvas.addEventListener('keydown', e => {
    const step = e.shiftKey ? .34 : .12;
    switch (e.key) {
      case 'ArrowUp': pitch += step; break;
      case 'ArrowDown': pitch -= step; break;
      case 'ArrowRight': yaw += step; break;
      case 'ArrowLeft': yaw -= step; break;
      case 'Home': reset(); break;
      default: return;
    }
    e.preventDefault();
    stopIntro();
    redraw();
  });
  document.getElementById('knot-reset')?.addEventListener('click',reset);
  motion.addEventListener?.('change', reset);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(canvas);
  window.addEventListener('resize',fit,{passive:true});
  fit();
  redraw();

  // A single small turn settles into the canonical view. No idle render loop.
  if (!motion.matches && !document.hidden) {
    const start = performance.now();
    let previous = -Infinity;
    function turn(now) {
      const t = clamp((now - start)/3400);
      if (now - previous >= 50 || t === 1) {
        previous = now;
        yaw = homeYaw + .155*(1-t)**2;
        pitch = homePitch - .062*(1-t)**2;
        draw();
      }
      intro = t < 1 ? requestAnimationFrame(turn) : 0;
    }
    intro = requestAnimationFrame(turn);
  }
})();
