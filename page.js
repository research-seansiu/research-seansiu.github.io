const email = document.querySelector('.contact .email');
document.addEventListener('click', event => {
  if (email.open && !email.contains(event.target)) email.open = false;
});
email.addEventListener('keydown', event => {
  if (event.key === 'Escape' && email.open) {
    email.open = false;
    email.querySelector('summary').focus();
  }
});

const filters = document.querySelector('#filters');
const buttons = [...filters.querySelectorAll('[data-filter]')];
const list = document.querySelector('#projects');
const entries = [...list.querySelectorAll('article')];
const showAll = document.querySelector('#show-all');

function matches(entry, view) {
  if (view === 'selected') return entry.hasAttribute('data-selected');
  return view === 'all' || entry.dataset.topic === view || entry.dataset.origin === view;
}

function filterProjects(view) {
  list.dataset.view = view;
  for (const entry of entries) entry.hidden = !matches(entry, view);
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === view));
  }
  filters.querySelector('.note').hidden = view !== 'selected';
  const count = entries.filter(entry => !entry.hidden).length;
  filters.querySelector('[role="status"]').textContent = count + ' projects shown';
}

for (const button of buttons) {
  const view = button.dataset.filter;
  const count = entries.filter(entry => matches(entry, view)).length;
  button.textContent += ' (' + count + ')';
  button.addEventListener('click', () => filterProjects(view));
}
showAll.textContent = 'See all ' + entries.length + ' projects';
showAll.addEventListener('click', () => {
  filterProjects('all');
  filters.querySelector('[data-filter="all"]').focus({preventScroll: true});
});
filterProjects('selected');
filters.hidden = false;

// Keep direct MP4 links for new tabs and browsers without dialog support.
const demo = document.getElementById('so101-demo');
if (demo?.showModal) {
  const video = demo.querySelector('video');
  for (const link of document.querySelectorAll('#so101 a[href$=".mp4"]:not(dialog a)')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      demo.showModal();
      video.play().catch(() => {}); // Native controls remain available if playback is blocked.
    });
  }
  demo.addEventListener('close', () => {
    video.pause();
    video.currentTime = 0;
  });
}

// Small, self-contained teaching examples. They use no experimental or company data.
function prepareSketch(id) {
  const canvas = document.getElementById(id);
  const context = canvas.getContext('2d');
  context.scale(canvas.width / 160, canvas.height / 120);
  const box = canvas.closest('article').querySelector('.example');
  const toggle = box.querySelector('.example-link');
  const note = box.querySelector('.explanation');
  toggle.addEventListener('click', () => {
    note.hidden = !note.hidden;
    toggle.setAttribute('aria-expanded', String(!note.hidden));
  });
  box.hidden = false;
  return {context, canvas, box};
}

function connectChoices(box, render) {
  const options = box.querySelectorAll('.choices button');
  for (const option of options) {
    option.addEventListener('click', () => {
      for (const item of options) item.setAttribute('aria-pressed', String(option === item));
      render(option.dataset);
    });
  }
  render(box.querySelector('.choices button[aria-pressed="true"]').dataset);
}

function flowSketch() {
  const {context: ctx, canvas, box} = prepareSketch('flow');
  // Advect a thin sheet of passive tracers in an analytic 2D vortex pair.
  // The integration is shared by the two display modes.
  function velocity(x, y) {
    const left = 0.18 / ((x + 0.32) ** 2 + (y - 0.68) ** 2 + 0.007);
    const right = -0.18 / ((x - 0.32) ** 2 + (y - 0.68) ** 2 + 0.007);
    return [(left + right) * (0.68 - y), left * (x + 0.32) + right * (x - 0.32) - 0.27];
  }
  let seed = 317;
  function uniform() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const colors = ['19,62,126', '13,126,173', '9,160,162', '236,139,37'];
  const particles = [];
  for (let i = 0; i < 2800; ++i) {
    let x = 1.42 * (uniform() - 0.5);
    const layer = uniform();
    let y = 0.618 + 0.056 * Math.sin(x * 9) + 0.11 * (layer - 0.5);
    for (let step = 0; step < 160; ++step) {
      const [ux, uy] = velocity(x, y);
      const [vx, vy] = velocity(x + 0.005 * ux, y + 0.005 * uy);
      x += vx * 0.01;
      y += vy * 0.01;
    }
    const color = colors[layer < 0.29 ? 0 : layer < 0.58 ? 1 : layer < 0.88 ? 2 : 3];
    particles.push([80 + x * 112, 126 - y * 97, color]);
  }
  connectChoices(box, ({mode}) => {
    ctx.clearRect(0, 0, 160, 120);
    for (const [x, y, color] of particles) {
      if (mode === 'points') {
        ctx.fillStyle = 'rgba(' + color + ',0.92)';
        ctx.beginPath();
        ctx.arc(x, y, 0.51, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const radius = 3.6;
        const kernel = ctx.createRadialGradient(x, y, 0, x, y, radius);
        for (let i = 0; i <= 8; i++) {
          const r = i / 8;
          const opacity = i === 8 ? 0 : 0.55 * Math.exp(-4.5 * r * r);
          kernel.addColorStop(r, 'rgba(' + color + ',' + opacity + ')');
        }
        ctx.fillStyle = kernel;
        ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
      }
    }
    canvas.setAttribute('aria-label', 'Two vortices illustrated with the same 2,800 tracers, shown as ' +
      (mode === 'points' ? 'particle centers.' : 'overlapping Gaussian footprints.'));
  });
}

function timingSketch() {
  const {context: ctx, box, canvas} = prepareSketch('timing');
  const g = 9.81;
  const height = 1.1;
  const fps = 30;
  const exactContact = Math.sqrt(2 * height / g);
  const exactFrame = Math.ceil(exactContact * fps);
  const result = document.getElementById('timing-result');

  function plot(left, label, samples, color) {
    const frame = samples.length - 1;
    ctx.fillStyle = '#384f64';
    ctx.textAlign = 'center';
    ctx.font = '10px Arial, sans-serif';
    ctx.fillText(label, left + 35, 12);
    ctx.fillStyle = '#a4b7c8';
    ctx.fillRect(left, 92, 70, 1);
    for (let i = 0; i <= frame; ++i) {
      const x = left + 6 + i * 3.85;
      const y = 87 - 63 * samples[i] / height;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.2 + i / frame * 0.8;
      ctx.beginPath();
      ctx.arc(x, y, i === frame ? 5 : 2.55, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText('Frame ' + frame, left + 35, 108);
  }
  const exact = Array.from({length: exactFrame + 1}, (_, frame) =>
    Math.max(0, height - 0.5 * g * (frame / fps) ** 2));
  connectChoices(box, ({steps}) => {
    const dt = 1 / (fps * Number(steps));
    const trajectory = [height];
    let y = height;
    let v = 0;
    let ticks = 0;
    while (y > 0) {
      for (let s = 0; s < Number(steps); s++) {
        v -= g * dt;
        y += v * dt;
        ticks++;
        if (y <= 0) break;
      }
      trajectory.push(Math.max(0, y));
    }
    const frame = trajectory.length - 1;
    ctx.clearRect(0, 0, 160, 120);
    plot(4, 'Simulated', trajectory, '#c4691b');
    plot(86, 'Exact', exact, '#176bad');
    const time = (ticks * dt).toFixed(3);
    result.textContent = 'The simulation first detects contact at ' + time + ' s (frame ' + frame +
      '). The exact trajectory reaches the ground at ' + exactContact.toFixed(3) + ' s (frame ' + exactFrame + ').';
    canvas.setAttribute('aria-label', result.textContent);
  });
}

for (const gallery of document.querySelectorAll('#splatfire details')) {
  const frames = gallery.querySelectorAll('[data-frame]');
  connectChoices(gallery, ({view}) => {
    for (const frame of frames) frame.hidden = frame.dataset.frame !== view;
  });
  gallery.querySelector('.choices').hidden = false;
}

if (document.getElementById('flow').getContext('2d')) flowSketch();
if (document.getElementById('timing').getContext('2d')) timingSketch();

// Load the 3D viewer only when requested, including direct links to the demo.
const footDialog = document.querySelector('#foot-demo');
let footViewer;
const footPreview = document.querySelector('.foot-preview video');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const previewObserver = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !footDialog.open) {
      previewObserver.disconnect();
      footPreview.play().catch(() => {}); // Keep the poster if autoplay is disabled.
    }
  }, {threshold: 0.6});
  previewObserver.observe(footPreview);
}
function openFoot() {
  if (footDialog.open) return;
  footPreview.pause();
  footDialog.showModal();
  footDialog.scrollTop = 0;
  footViewer ??= import('./assets/foot-view.js?v=2').then(module => module.setup(footDialog));
  footViewer.then(viewer => {
    if (footDialog.open) viewer.start();
  }).catch(() => {
    footDialog.querySelector('.foot-loading').textContent = 'Could not load the demo. Refresh to try again.';
  });
}
for (const link of document.querySelectorAll('a[href="#foot-demo"]')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openFoot();
  });
}
footDialog.querySelector('#foot-close').addEventListener('click', () => footDialog.close());
footDialog.addEventListener('click', event => {
  if (event.target !== footDialog) return;
  const r=footDialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
    footDialog.close();
});
footDialog.addEventListener('close', () => {
  if (location.hash === '#foot-demo') history.replaceState(null, '', '#contact-geometry');
});
function checkFootLink() {
  if (location.hash === '#foot-demo') openFoot();
}
window.addEventListener('hashchange', checkFootLink);
checkFootLink();
