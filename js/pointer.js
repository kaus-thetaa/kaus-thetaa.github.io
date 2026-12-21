import {ambientMotion, requestFrame, cancelFrame} from './frame.js?v=portfolio-polish-1';

// The cursor stays native. One small, non-interactive canvas travels with it.
const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
const forced = matchMedia('(forced-colors: active)');
const size = 400, center = size / 2;
const trail = Array.from({length: 15}, () => ({x: 0, y: 0}));
let canvas, ctx, colors, frame, previous = 0, x, y, pageX, pageY;
let surface, image, accent, radius = 0, lens = false;

function makeCanvas() {
  canvas = document.createElement('canvas');
  canvas.className = 'pointer-ink';
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(devicePixelRatio, 1.5);
  canvas.width = canvas.height = size * ratio;
  canvas.style.width = canvas.style.height = size + 'px';
  ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, center * ratio, center * ratio);
  const theme = getComputedStyle(document.documentElement);
  colors = ['--variable', '--control', '--string'].map(name => theme.getPropertyValue(name).trim());
  document.body.append(canvas);
}

function clearSurface() {
  surface?.classList.remove('is-tracking');
  surface = image = null;
  radius = 0;
  lens = false;
}

function stop() {
  clearSurface();
  cancelFrame(frame);
  frame = previous = 0;
  if (canvas) canvas.hidden = true;
}

// Each strand follows the same path with a slightly different delay.
// The short taper avoids drawing a line across the page after a fast move.
function drawTrail(dt) {
  const follow = 1 - Math.pow(.39, dt / 16.67);
  let px = x, py = y;
  for (const point of trail) {
    point.x += (px - point.x) * follow;
    point.y += (py - point.y) * follow;
    px = point.x;
    py = point.y;
  }
  const length = Math.hypot(px - x, py - y);
  if (length < .65) return false;
  const spread = Math.min(1, length / 85);
  ctx.lineCap = 'round';
  for (let strand = 0; strand < 3; strand++) {
    ctx.strokeStyle = colors[strand];
    let lastX = 0, lastY = 0;
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i], q = (i + 1) / trail.length;
      const speed = Math.hypot(p.x - x, p.y - y);
      const falloff = Math.max(0, 1 - speed / 181);
      if (!falloff) break;
      const offset = (strand - 1) * 6 * Math.sin(q * 4.2) * spread;
      const tx = p.x - x - (py - y) / length * offset;
      const ty = p.y - y + (px - x) / length * offset;
      ctx.globalAlpha = falloff * (1 - q) * Math.min(1, length / 16) * (strand === 0 ? .95 : .7);
      ctx.lineWidth = .7 + (1 - q) * (strand === 0 ? 1.35 : .6);
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      lastX = tx;
      lastY = ty;
    }
  }
  ctx.globalAlpha = 1;
  return true;
}

function magnify(dt) {
  // Match object-fit: contain, including any letterboxing around the screenshot.
  const box = image.getBoundingClientRect();
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  if (!scale) return false;
  const left = box.left + (box.width - image.naturalWidth * scale) / 2;
  const top = box.top + (box.height - image.naturalHeight * scale) / 2;
  const sx = (x - left) / scale, sy = (y - top) / scale;
  const edge = Math.min(sx, sy, image.naturalWidth - sx, image.naturalHeight - sy) * scale;
  const goal = Math.max(0, Math.min(84, box.height * .31, edge * 1.65));
  radius += (goal - radius) * (1 - Math.pow(.7, dt / 16.67));
  if (Math.abs(goal - radius) < .25) radius = goal;
  if (radius < 2) return false;
  const sample = radius / (scale * 1.7);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.shadowColor = '#080a11aa';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#111215';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.clip();
  ctx.drawImage(image, sx - sample, sy - sample, sample * 2, sample * 2,
    -radius, -radius, radius * 2, radius * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  return radius !== goal;
}

function draw(now) {
  frame = 0;
  if (!previous || canvas.hidden) return;
  const dt = Math.min(40, Math.max(8, now - previous));
  previous = now;
  canvas.style.transform = 'translate3d(' + (x - center) + 'px,' + (y - center) + 'px,0)';
  ctx.clearRect(-center, -center, size, size);
  if (surface && !lens) {
    const bounds = surface.getBoundingClientRect();
    surface.style.setProperty('--light-x', x - bounds.left + 'px');
    surface.style.setProperty('--light-y', y - bounds.top + 'px');
  }
  const moving = lens ? magnify(dt) : drawTrail(dt);
  if (moving) frame = requestFrame(draw);
  else if (!lens) canvas.hidden = true;
}

function move(event) {
  if (event.pointerType !== 'mouse' || event.buttons || event.target.closest('input, textarea, select, video, [contenteditable], .media-open')) {
    stop();
    return;
  }
  if (!canvas) makeCanvas();
  if (!ctx) return;
  const next = event.target.closest('.work-media, .ai-case-screen .product-screen, .ideas-code, .contact-section h2 a');
  if (next !== surface) {
    clearSurface();
    surface = next;
    if (surface) {
      image = surface.querySelector('.product-screen img');
      if (image) accent = getComputedStyle(surface).getPropertyValue('--field').trim() || colors[0];
      surface.classList.toggle('has-lens', Boolean(image));
      surface.classList.add('is-tracking');
    }
    previous = 0;
  }
  x = event.clientX;
  y = event.clientY;
  pageX = window.scrollX;
  pageY = window.scrollY;
  lens = Boolean(image?.naturalWidth);
  if (!previous || (!lens && performance.now() - previous > 150)) {
    for (const point of trail) { point.x = x; point.y = y; }
    previous = performance.now();
  }
  canvas.hidden = false;
  if (!frame) frame = requestFrame(draw);
}

function sync() {
  stop();
  const enabled = fine.matches && !forced.matches && !ambientMotion.matches;
  if (enabled) document.addEventListener('pointermove', move, {passive: true});
  else document.removeEventListener('pointermove', move);
}
for (const preference of [ambientMotion, fine, forced]) preference.addEventListener('change', sync);
for (const event of ['pointerdown', 'pointercancel', 'keydown', 'visibilitychange', 'pointerleave']) {
  document.addEventListener(event, stop);
}
// A pending scroll event may arrive after a pointermove at the new
// position. Only dismiss the lens if its coordinates are actually stale.
window.addEventListener('scroll', event => {
  if (event.target !== document || pageX !== scrollX || pageY !== scrollY) stop();
}, {passive: true, capture: true});
window.addEventListener('blur', stop);
window.addEventListener('resize', stop);
sync();
