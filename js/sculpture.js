import {requestFrame, cancelFrame} from './frame.js?v=portfolio-polish-1';

export function startSculpture(canvas, reduced) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const stage = canvas.closest('.hero-stage');
  const style = getComputedStyle(canvas);
  const colors = ['--keyword', '--variable', '--control', '--string'].map(key =>
    style.getPropertyValue(key).trim());
  let columns, width, height, scale, visible = false, frame = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0;

  function easeToward(current, target) {
    return current + (target - current) * .08;
  }

  function peak(position, center, spread) {
    const distance = (position - center) / spread;
    return Math.exp(-distance * distance);
  }

  function draw(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const time = reduced.matches ? 0 : now * .00038;
    x = easeToward(x, targetX);
    y = easeToward(y, targetY);
    ctx.clearRect(0, 0, width, height);
    const rows = width < 420 ? 32 : 40;
    const sway = Math.sin(time) * .048 + x * .075;
    const lift = .39 + Math.cos(time * .8) * .04 - y * .09;
    for (let row = 0; row <= rows; row++) {
      const depth = row / rows;
      const phase = Math.PI * depth;
      const crest = .56 + .15 * Math.cos(phase * 1.4 + time * .36) + sway;
      const gain = lift * Math.sin(phase);
      const drift = .045 * Math.sin(phase * 2 + time * .5);
      const base = height * .5 + scale * (.28 * depth - .045);
      ctx.beginPath();
      const offset = phase * 1.7 - time;
      const a = Math.cos(offset), b = Math.sin(offset);
      for (const {u, px, sin, cos} of columns) {
        const ridge = gain * peak(u, crest, .125 + depth * .065);
        const shoulder = .13 * peak(u, .27 + depth * .13 + drift, .14);
        const fold = sin * a + cos * b;
        ctx.lineTo(px, base - scale * (ridge + shoulder + fold));
      }
      ctx.strokeStyle = colors[Math.floor(depth * (colors.length - .01))];
      ctx.globalAlpha = (.26 + .48 * Math.sin(phase)) * (row % 4 ? .76 : 1);
      ctx.lineWidth = row % 4 ? .9 : 1.2;
      ctx.stroke();
    }
    if (!reduced.matches) schedule();
  }
  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestFrame(draw);
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    scale = Math.min(width, height * 1.1);
    // Sample the wave once per column and reuse its spatial terms across rows.
    const steps = Math.max(48, Math.ceil(width / 8));
    columns = Array.from({length: steps + 1}, (_, i) => {
      const u = i / steps, envelope = .085 * Math.sin(Math.PI * u);
      return {u, px: u * width, sin: envelope * Math.sin(10 * u), cos: envelope * Math.cos(10 * u)};
    });
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    schedule();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
    else { cancelFrame(frame); frame = 0; }
  }).observe(canvas);
  stage.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    const bounds = stage.getBoundingClientRect();
    targetX = 2 * (event.clientX - bounds.left) / bounds.width - 1;
    targetY = 2 * (event.clientY - bounds.top) / bounds.height - 1;
  });
  stage.addEventListener('pointerleave', () => { targetX = targetY = 0; });
  reduced.addEventListener('change', () => {
    x = y = targetX = targetY = 0;
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  resize();
}
