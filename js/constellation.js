import {requestFrame, cancelFrame} from './frame.js?v=portfolio-neural-1';

// A two-hidden-layer example with fixed weights. Split each coordinate into
// positive and negative parts, sum the pairs, then classify by Manhattan distance.
function forward(x, y) {
  const split = [x, -x, y, -y].map(value => Math.max(0, value));
  const distance = [split[0] + split[1], split[2] + split[3]];
  // The controls move by hundredths. Keep boundary points exactly at 0.5.
  const sum = Math.round((distance[0] + distance[1]) * 100) / 100;
  const score = 1 / (1 + Math.exp(8 * (sum - .9)));
  return [[x, y], split, distance, [score]];
}

const tau = Math.PI * 2;
function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function playground(lab, schedule, theme) {
  const plane = lab.querySelector('#dnn-plane');
  const plot = plane.getContext('2d');
  const graph = lab.querySelector('#dnn-layers');
  const ctx = graph.getContext('2d');
  const inputs = [...lab.querySelectorAll('input')];
  const result = lab.querySelector('.dnn-result output');
  const size = plane.width, half = size / 2;
  const field = document.createElement('canvas');
  field.width = field.height = size;
  const bg = field.getContext('2d');
  const value = document.createElement('small');
  const labels = ['Input', 'First ReLU layer', 'Second ReLU layer', 'Sigmoid'];
  const {ink, accent, panel, muted} = theme;
  let layers;
  bg.fillStyle = panel;
  bg.fillRect(0, 0, size, size);
  for (let y = 5; y < size; y += 10) {
    for (let x = 5; x < size; x += 10) {
      const score = forward(x / half - 1, 1 - y / half)[3][0];
      bg.globalAlpha = .08 + .72 * score;
      dot(bg, x, y, 2.4, accent);
    }
  }
  bg.globalAlpha = .65;
  bg.strokeStyle = accent;
  bg.lineWidth = 2;
  bg.beginPath();
  bg.moveTo(half, half * .1);
  bg.lineTo(half * 1.9, half);
  bg.lineTo(half, half * 1.9);
  bg.lineTo(half * .1, half);
  bg.closePath();
  bg.stroke();

  function update() {
    const [x, y] = inputs.map(input => {
      input.nextElementSibling.value = input.valueAsNumber.toFixed(2);
      return input.valueAsNumber;
    });
    layers = forward(x, y);
    graph.setAttribute('aria-label', layers.map((layer, i) =>
      labels[i] + ' ' + layer.map(n => n.toFixed(2)).join(', ')).join('. '));
    const score = layers[3][0];
    result.replaceChildren(score.toFixed(3), value);
    value.textContent = score >= .5 ? 'Inside' : 'Outside';
    plot.drawImage(field, 0, 0);
    const px = (1 + x) * half, py = (1 - y) * half;
    plot.fillStyle = accent;
    plot.fillRect(px - 1, 0, 2, size);
    plot.fillRect(0, py - 1, size, 2);
    dot(plot, px, py, 17, panel);
    dot(plot, px, py, 11, accent);
    schedule();
  }
  function drag(event) {
    if (!plane.hasPointerCapture(event.pointerId)) return;
    const box = plane.getBoundingClientRect();
    inputs[0].value = 2 * (event.clientX - box.left) / box.width - 1;
    inputs[1].value = 1 - 2 * (event.clientY - box.top) / box.height;
    update();
  }
  plane.addEventListener('pointerdown', event => {
    plane.setPointerCapture(event.pointerId);
    drag(event);
  });
  plane.addEventListener('pointermove', drag);
  inputs.forEach(input => input.addEventListener('input', update));
  update();

  return function drawLayers(time) {
    const width = graph.clientWidth, height = graph.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    if (graph.width !== Math.round(width * ratio) || graph.height !== Math.round(height * ratio)) {
      graph.width = Math.round(width * ratio);
      graph.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    ctx.clearRect(0, 0, width, height);
    const points = layers.map((layer, i) => layer.map((v, j) => ({
      x: (i + .5) * width / 4, y: height * (.5 + (j - (layer.length - 1) / 2) * .24), v
    })));
    // Only draw nonzero weights, including the two sign flips in layer one.
    const edges = [[[0,0],[0,1],[1,2],[1,3]], [[0,0],[1,0],[2,1],[3,1]], [[0,0],[1,0]]];
    edges.forEach((pairs, i) => pairs.forEach(([from, to]) => {
      const a = points[i][from], b = points[i + 1][to];
      const active = i === 0 ? b.v : a.v;
      ctx.globalAlpha = .22 + .78 * active;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1 + active * 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      const t = time % 3 - i;
      if (active && t >= 0 && t < 1) dot(ctx, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 4, accent);
    }));
    ctx.globalAlpha = 1;
    ctx.font = '500 12px ' + theme.mono;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const r = Math.min(height * .105, 29);
    for (const p of points.flat()) {
      dot(ctx, p.x, p.y, r, p.v ? accent : muted);
      dot(ctx, p.x, p.y, r - 1.5, p.v ? ink : panel);
      ctx.fillStyle = p.v ? accent : muted;
      ctx.fillText(p.v.toFixed(2), p.x, p.y);
    }
  };
}

export function startConstellation(canvas, reduced) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const section = canvas.closest('#network');
  const stage = canvas.closest('.constellation-stage');
  const nodes = [...stage.querySelectorAll('.constellation-node')];
  const preview = section.querySelector('#network-preview');
  const previewContent = preview.querySelector('[data-preview-content]');
  const previews = section.querySelector('#network-project-previews').content;
  const modes = section.querySelector('.network-modes');
  const orbit = section.querySelector('#project-orbit');
  const lab = section.querySelector('#dnn');
  const css = getComputedStyle(canvas);
  const token = name => css.getPropertyValue('--' + name).trim();
  const theme = {accent: token('phosphor'), panel: token('panel'), ink: token('ink'), muted: token('muted'), mono: token('mono')};
  const green = 'hsl(' + token('hue') + ' 80% 73%)';
  const compact = matchMedia('(max-width: 700px)');
  let selected = -1, highlighted = -1, frame = 0, visible = false;
  let width, height, radius, anchors, drawLayers;
  let targetX = 0, targetY = 0, x = 0, y = 0;

  // Reuse a soft light sprite for the satellites and travelling pulses.
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  const light = sprite.getContext('2d');
  const gradient = light.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [offset, alpha] of [[0,1],[.08,.74],[.28,.25],[.58,.065],[1,0]]) {
    gradient.addColorStop(offset, 'hsl(' + token('hue') + ' 88% 69% / ' + alpha + ')');
  }
  light.fillStyle = gradient;
  light.fillRect(0, 0, 96, 96);
  function glow(px, py, size) {
    ctx.drawImage(sprite, px - size, py - size, size * 2, size * 2);
  }
  function measure() {
    if (!orbit.hidden) {
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      radius = Math.min(height * .345, width * (compact.matches ? .26 : .142));
      const ratio = Math.min(devicePixelRatio, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      nodes.forEach(node => node.style.setProperty('--node-dx', '0px'));
      anchors = nodes.map(node => {
        const icon = node.querySelector('svg').getBoundingClientRect();
        return {x: icon.left + icon.width / 2 - bounds.left, y: icon.top + icon.height / 2 - bounds.top};
      });
      x = y = 0;
    }
    schedule();
  }

  // Latitudes ripple independently, giving the point cloud a folded surface.
  const bands = 36, samples = 80;
  const angles = Array.from({length: samples}, (_, i) => i * tau / samples);
  const rings = Array.from({length: bands}, (_, i) => {
    const latitude = Math.PI * ((i + .5) / bands - .5);
    return {r: Math.cos(latitude), y: Math.sin(latitude)};
  });
  function sphere(t, active) {
    const tilt = .42 + y * .45 + Math.sin(t * .5) * .09;
    const cosine = Math.cos(tilt), sine = Math.sin(tilt);
    ctx.rotate(-.36 + x * .27);
    ctx.globalAlpha = .32;
    glow(0, 0, radius * 1.9);
    const phase = t * .33 + x * .75;
    const samplesXZ = angles.map(a => [Math.cos(a + phase), Math.sin(a + phase), Math.sin(3*a + t*.68)]);
    const points = [[], [], [], []];
    const sparks = [];
    ctx.strokeStyle = green;
    ctx.lineWidth = .65;
    ctx.beginPath();
    rings.forEach((ring, j) => {
      samplesXZ.forEach(([u, v, wave], i) => {
        const ripple = .105 * wave * ring.r + .047 * Math.cos(j * .46 + v * 4 - t);
        const scale = radius * (1 + ripple);
        const z = ring.r * v;
        const depth = z * cosine + ring.y * sine;
        const px = u * ring.r * scale;
        const py = (ring.y * cosine - z * sine + ripple * .7) * scale;
        const bucket = Math.min(3, Math.max(0, Math.floor(2 + depth * 1.7 + ripple * 4)));
        points[bucket].push(px, py);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
        if ((j * 17 + i * 7) % 97 === 0 && depth > -.2) sparks.push([px, py]);
      });
      ctx.closePath();
    });
    ctx.globalAlpha = .17;
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    points.forEach((list, i) => {
      const size = (.7 + i * .48) * Math.min(1.15, radius / 125);
      ctx.globalAlpha = [.2,.39,.72,1][i];
      ctx.beginPath();
      for (let k = 0; k < list.length; k += 2) ctx.rect(list[k], list[k+1], size, size);
      ctx.fill();
    });
    ctx.globalAlpha = .8;
    for (const [px, py] of sparks) glow(px, py, 13);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate([-.33, .8, .19][i] + .1 * Math.sin(t * .35 + i));
      const a = radius * (1.55 - .12 * i), b = radius * (.34 + .17 * i);
      ctx.globalAlpha = active >= 0 && i === (active >> 1) ? .83 : .36;
      ctx.beginPath();
      ctx.ellipse(0, 0, a, b, 0, 0, tau);
      ctx.stroke();
      const angle = t * (.43 + .11 * i) + i * 2.1;
      const sx = a * Math.cos(angle), sy = b * Math.sin(angle);
      ctx.globalAlpha = 1;
      glow(sx, sy, 22);
      dot(ctx, sx, sy, 2.6, theme.accent);
      ctx.restore();
    }
  }

  function draw(now) {
    frame = 0;
    if (!visible) return;
    const t = reduced.matches ? 0 : now / 1000;
    if (!lab.hidden) {
      drawLayers(t);
    } else {
      const active = highlighted >= 0 ? highlighted : selected;
      const previous = x;
      x += (targetX - x) * .08;
      y += (targetY - y) * .08;
      ctx.clearRect(0, 0, width, height);
      const cx = width / 2 + x * radius * .12, cy = height / 2 + y * radius * .09;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = green;
      if (!compact.matches) anchors.forEach((p, i) => {
        const hot = i === active;
        const dx = x * (i % 2 ? 6 : 8);
        if (Math.abs(previous - x) > .0001) nodes[i].style.setProperty('--node-dx', dx.toFixed(2) + 'px');
        const a = p.x + dx - cx, b = p.y - cy;
        const end = Math.sign(a) * radius * .73, bottom = (Math.floor(i / 2) - 1) * radius * .52;
        const mid = (a + end) / 2;
        ctx.globalAlpha = hot ? .92 : .38;
        ctx.lineWidth = hot ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.bezierCurveTo(mid, b, mid, bottom, end, bottom);
        ctx.stroke();
        const s = (t * .35 + i * .39) % 1, q = 1 - s;
        const px = a*q*q*q + 3*mid*q*s + end*s*s*s;
        const py = b*q*q*(1+2*s) + bottom*s*s*(3-2*s);
        ctx.globalAlpha = hot ? 1 : .78;
        glow(px, py, hot ? 26 : 13);
        dot(ctx, px, py, hot ? 3 : 1.8, theme.accent);
      });
      sphere(t, active);
      ctx.restore();
    }
    if (!reduced.matches) schedule();
  }
  function schedule() { if (!frame && visible) frame = requestFrame(draw); }
  function reset() { targetX = targetY = 0; }
  function visibility() {
    const rect = (lab.hidden ? stage : lab).getBoundingClientRect();
    visible = !document.hidden && rect.bottom > 0 && rect.top < innerHeight;
    if (visible) schedule();
    else { cancelFrame(frame); frame = 0; }
  }
  const intersection = new IntersectionObserver(visibility);
  const resize = new ResizeObserver(measure);
  for (const host of [stage, lab]) {
    intersection.observe(host);
    resize.observe(host);
  }
  document.fonts.ready.then(measure);
  document.addEventListener('visibilitychange', visibility);
  reduced.addEventListener('change', () => { reset(); measure(); });
  stage.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch' || compact.matches) return;
    const bounds = stage.getBoundingClientRect();
    targetX = 2 * (event.clientX - bounds.left) / width - 1;
    targetY = 2 * (event.clientY - bounds.top) / height - 1;
  });
  stage.addEventListener('pointerleave', reset);
  modes.hidden = false;
  section.querySelector('[data-lab-hint]').hidden = false;
  for (const button of modes.children) {
    button.addEventListener('click', () => {
      const demo = button.getAttribute('aria-controls') === lab.id;
      if (demo === orbit.hidden) return;
      for (const item of modes.children) item.setAttribute('aria-pressed', String(item === button));
      orbit.hidden = demo;
      lab.hidden = !demo;
      preview.hidden = true;
      nodes[selected]?.setAttribute('aria-expanded', 'false');
      selected = highlighted = -1;
      if (demo) drawLayers ||= playground(lab, schedule, theme);
      reset();
      measure();
      visibility();
    });
  }
  measure();
  nodes.forEach((node,index)=>{
    const highlight=()=>{highlighted=index;schedule();};
    const clear=()=>{if(!node.matches(':hover,:focus-visible')){highlighted=-1;schedule();}};
    node.addEventListener('pointerenter',highlight);
    node.addEventListener('focus',highlight);
    node.addEventListener('pointerleave',clear);
    node.addEventListener('blur',clear);
    const slug=node.getAttribute('href')?.match(/^\/projects\/([^/]+)\/$/)?.[1];
    const project=slug&&previews.querySelector(`[data-project-preview="${slug}"]`);
    if(!project)return;
    node.setAttribute('aria-controls',preview.id);
    node.setAttribute('aria-expanded','false');
    node.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      nodes[selected]?.setAttribute('aria-expanded','false');
      selected=index;
      node.setAttribute('aria-expanded','true');
      previewContent.replaceChildren(project.cloneNode(true));
      preview.hidden=false;
      schedule();
      preview.querySelector('h3').focus({preventScroll:true});
      preview.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
    });
  });
  preview.querySelector('.network-back').addEventListener('click',()=>{
    const node=nodes[selected];
    if(!node)return;
    node.setAttribute('aria-expanded','false');
    selected=-1;
    preview.hidden=true;
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
    schedule();
  });
}
