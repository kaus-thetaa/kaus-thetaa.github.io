import {requestFrame} from './frame.js?v=portfolio-polish-1';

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

  let dots = [], accentsOnly = [], titleBox, assembled = false;
  const palette = getComputedStyle(stage);
  const text = palette.color;
  const accents = ['--phosphor', '--muted'].map(token => {
    canvas.style.color = 'var(' + token + ')';
    return getComputedStyle(canvas).color;
  });
  canvas.style.removeProperty('color');
  let dirty = null;
  let start = 0;
  let frame = 0;
  let pointer = null;
  let settled = false;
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
    assembled = false;
    dirty = null;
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
    titleBox = {left: titleX, top: titleY, right: titleX + bounds.width, bottom: titleY + bounds.height};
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
    // Keep paint changes out of the hot loop when the pointer scatters the letters.
    for (const dot of dots) dot.color = dot.isPeriod ? accents[0] : dot.muted ? accents[1] : text;
    dots.sort((a, b) => a.color < b.color ? -1 : a.color > b.color ? 1 : 0);
    accentsOnly = dots.filter(dot => dot.muted || dot.isPeriod);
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
    // A pointer in empty space needs no particle redraw. The wave and
    // cursor trail have their own frames and continue independently.
    if (assembled && !dirty && !pointer) return;
    const speed = pointer ? Math.min(1, Math.hypot(pointer.vx, pointer.vy)) : 0;
    let settling = false, lastColor;
    // Clip to the columns swept by moving dots. Round out to whole device
    // pixels so stationary letter edges remain identical as the clip moves.
    let left = 0, right = stageWidth;
    // After the entrance, the HTML heading carries the stationary letters.
    // Clear the full particle layer once, then paint only the displaced specks.
    const sparks = settled && Boolean(pointer || dirty);
    if (sparks && !canvas.classList.contains('is-scattering')) {
      context.clearRect(0, 0, stageWidth, stageHeight);
      canvas.classList.add('has-scattered', 'is-scattering');
    }
    if (assembled) {
      const ratio = context.getTransform().a;
      const minX = Math.min(dirty?.left ?? stageWidth, pointer ? pointer.x - 228 : stageWidth);
      const maxX = Math.max(dirty?.right ?? 0, pointer ? pointer.x + 228 : 0);
      left = Math.floor(minX * ratio) / ratio;
      right = Math.ceil(maxX * ratio) / ratio;
    }
    const partial = left > 0 || right < stageWidth;
    if (partial) {
      context.save();
      context.beginPath();
      context.rect(left, 0, right - left, stageHeight);
      context.clip();
    }
    context.clearRect(0, 0, stageWidth, stageHeight);
    if (!settled) {
      canvas.style.opacity = String(.52 + .48 * progress);
      if (progress === 1) {
        settled = true;
        stage.classList.add('is-settled');
        canvas.style.removeProperty('opacity');
      }
    }
    let min = stageWidth, max = 0;
    for (const dot of sparks ? accentsOnly : dots) {
      if (partial && (dot.x + dot.size < left || dot.x > right)) continue;
      if (lastColor !== dot.color) {
        lastColor = dot.color;
        context.fillStyle = dot.color;
      }
      const dx = pointer ? dot.x - pointer.x : 0;
      const dy = pointer ? dot.y - pointer.y : 0;
      const near = pointer && dx * dx + dy * dy < 220 * 220;
      if (progress === 1 && !near && !dot.dx && !dot.dy && !dot.vx && !dot.vy) {
        if (!sparks) context.fillRect(dot.x, dot.y, dot.size, dot.size);
        continue;
      }
      let targetX = 0;
      let targetY = 0;
      if (near && (dot.muted || dot.isPeriod)) {
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        const reach = 1 - distance / 220;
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
        min = Math.min(min, dot.x + Math.min(0, dot.dx) - 24);
        max = Math.max(max, dot.x + Math.max(0, dot.dx) + dot.size + 24);
      } else {
        dot.dx = 0;
        dot.dy = 0;
        dot.vx = 0;
        dot.vy = 0;
      }

      const displacement = Math.hypot(dot.dx, dot.dy);
      if (sparks && displacement < 3) continue;
      const rest = 1 - Math.min(1, displacement / 20);
      const size = dot.size * (.68 + rest * .32);
      const drift = progress === 1 ? 0 : (1 - Math.max(0, Math.min(1, (progress - dot.delay) / .42))) ** 3;
      context.fillRect(
        dot.x + dot.scatterX * drift + dot.dx,
        dot.y + dot.scatterY * drift + dot.dy,
        size,
        size
      );
    }

    if (partial) context.restore();
    dirty = progress === 1 && settling ? {left: min, right: max} : null;
    // Finish a partial animation with one full paint, clearing any
    // antialiasing at the old boundaries before going idle.
    assembled = progress === 1 && !((partial || sparks) && !settling);
    if (!settling && !pointer) canvas.classList.remove('is-scattering');
    if (dots.length && !title.classList.contains('has-particles')) {
      title.classList.add('has-particles', 'particle-title-active');
      canvas.classList.add('is-visible');
    }
    if (!assembled || settling || pointer) wake();
  }

  function move(event) {
    if (!titleBox || reduced.matches) return;
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (x > titleBox.right + 220 || x < titleBox.left - 220 ||
        y > titleBox.bottom + 220 || y < titleBox.top - 220) {
      if (pointer) leave();
      return;
    }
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
