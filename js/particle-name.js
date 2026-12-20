import {requestFrame} from './frame.js?v=portfolio-interactions-1';

export function particleName(title, reduced) {
  const stage = title.parentElement;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  const raster = mask.getContext('2d', { willReadFrequently: true });
  if (!context || !raster) {
    title.classList.remove('particle-title-active');
    return;
  }

  canvas.className = 'particle-name';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);

  let dots = [];
  const palette = getComputedStyle(stage);
  const text = palette.color;
  const accents = ['--phosphor', '--muted'].map(token => {
    canvas.style.color = 'var(' + token + ')';
    return getComputedStyle(canvas).color;
  });
  canvas.style.removeProperty('color');
  let start = 0;
  let frame = 0;
  let pointer = null;
  let visible = false;
  let stageWidth = 0;
  let stageHeight = 0;
  const arrivalDuration = 920;
  const wake = () => {
    if (!frame && visible && !reduced.matches) frame = requestFrame(draw);
  };

  function build() {
    const bounds = title.getBoundingClientRect();
    const stageBounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height || !stageBounds.width || !stageBounds.height) return;
    const scale = Math.min(devicePixelRatio, 1.5);
    mask.width = Math.ceil(bounds.width);
    mask.height = Math.ceil(bounds.height);
    stageWidth = stageBounds.width;
    stageHeight = stageBounds.height;
    canvas.width = Math.ceil(stageWidth * scale);
    canvas.height = Math.ceil(stageHeight * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    canvas.style.left = '0px';
    canvas.style.top = '0px';
    canvas.style.width = `${stageWidth}px`;
    canvas.style.height = `${stageHeight}px`;

    const style = getComputedStyle(title);
    raster.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    raster.letterSpacing = style.letterSpacing;
    raster.textBaseline = 'alphabetic';
    raster.fillStyle = '#fff';
    for (const line of title.children) {
      const box = line.getBoundingClientRect();
      const metrics = raster.measureText(line.textContent);
      const baseline = (box.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
      const transform = getComputedStyle(line).transform;
      const shift = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
      raster.fillText(line.textContent, box.left - bounds.left, box.top - bounds.top - shift + baseline);
    }

    const pixels = raster.getImageData(0, 0, mask.width, mask.height).data;
    dots = [];
    const step = Math.max(2, Math.sqrt(mask.width * mask.height / 15000));
    const titleX = bounds.left - stageBounds.left;
    const titleY = bounds.top - stageBounds.top;
    const periodBounds = title.querySelector('.title-period')?.getBoundingClientRect();
    const period = periodBounds ? {
      left: periodBounds.left - bounds.left,
      top: periodBounds.top - bounds.top,
      right: periodBounds.right - bounds.left,
      bottom: periodBounds.bottom - bounds.top
    } : null;
    for (let y = 0; y < mask.height; y += step) {
      for (let x = 0; x < mask.width; x += step) {
        if (pixels[(Math.floor(y) * mask.width + Math.floor(x)) * 4 + 3] < 150) continue;
        const dotX = x + Math.random() * step * .35;
        const dotY = y + Math.random() * step * .35;
        dots.push({
          x: titleX + dotX,
          y: titleY + dotY,
          delay: x / mask.width * .48 + y / mask.height * .1,
          scatterX: -step * (4 + Math.random() * 13),
          scatterY: step * (Math.random() - .5) * 8,
          isPeriod: Boolean(period && dotX >= period.left && dotX <= period.right && dotY >= period.top && dotY <= period.bottom),
          muted: Math.random() > .81,
          size: step * .9,
          dx: 0,
          dy: 0,
          vx: 0,
          vy: 0
        });
      }
    }
    if (dots.length) {
      pointer = null;
      wake();
    }
  }

  function draw(now) {
    frame = 0;
    if (!visible || !dots.length || document.hidden || reduced.matches) return;
    if (!start) start = now;
    const progress = Math.min(1, (now - start) / arrivalDuration);
    if (pointer && now - pointer.time > 180) pointer = null;
    const interacting = Boolean(pointer);
    let settling = false;
    context.clearRect(0, 0, stageWidth, stageHeight);
    canvas.style.opacity = String(.52 + .48 * progress);

    for (const dot of dots) {
      let targetX = 0;
      let targetY = 0;
      if (pointer) {
        const dx = dot.x - pointer.x;
        const dy = dot.y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        const reach = Math.max(0, 1 - distance / 220);
        const speed = Math.min(1, Math.hypot(pointer.vx, pointer.vy));
        const spread = reach * reach * (44 + speed * 58);
        targetX = dx / distance * spread + pointer.vx * reach * 25;
        targetY = dy / distance * spread + pointer.vy * reach * 25;
      }

      dot.vx = (dot.vx + (targetX - dot.dx) * .12) * .76;
      dot.vy = (dot.vy + (targetY - dot.dy) * .12) * .76;
      dot.dx += dot.vx;
      dot.dy += dot.vy;
      if (Math.abs(dot.dx) + Math.abs(dot.dy) + Math.abs(dot.vx) + Math.abs(dot.vy) > .08) {
        settling = true;
      } else if (!pointer) {
        dot.dx = 0;
        dot.dy = 0;
        dot.vx = 0;
        dot.vy = 0;
      }

      const displacement = Math.hypot(dot.dx, dot.dy);
      const settled = 1 - Math.min(1, displacement / 20);
      const size = dot.size * (.68 + settled * .32);
      const drift = progress === 1 ? 0 : (1 - Math.max(0, Math.min(1, (progress - dot.delay) / .42))) ** 3;
      context.fillStyle = dot.isPeriod ? accents[0] : dot.muted ? accents[1] : text;
      context.fillRect(
        dot.x + dot.scatterX * drift + dot.dx,
        dot.y + dot.scatterY * drift + dot.dy,
        size,
        size
      );
    }

    if (dots.length && !title.classList.contains('has-particles')) {
      title.classList.add('has-particles', 'particle-title-active');
      canvas.classList.add('is-visible');
    }
    if (progress < 1 || settling || interacting) wake();
  }

  function move(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const now = performance.now();
    const elapsed = pointer ? Math.max(1, now - pointer.time) : 16;
    pointer = {
      x,
      y,
      vx: pointer ? Math.max(-1, Math.min(1, (x - pointer.x) / elapsed)) : 0,
      vy: pointer ? Math.max(-1, Math.min(1, (y - pointer.y) / elapsed)) : 0,
      time: now
    };
    wake();
  }

  function leave() {
    pointer = null;
    wake();
  }

  stage.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch') move(event);
  }, { passive: true });
  stage.addEventListener('pointerdown', move, { passive: true });
  stage.addEventListener('pointerleave', leave);
  stage.addEventListener('pointerup', leave);
  stage.addEventListener('pointercancel', leave);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', wake);
  document.fonts.ready.then(() => {
    const resize = new ResizeObserver(build);
    resize.observe(title);
    resize.observe(stage);
  });
}
