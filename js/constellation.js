import {requestFrame, cancelFrame} from './frame.js?v=portfolio-polish-1';

export function startConstellation(canvas, reduced) {
  const ctx = canvas.getContext('2d');
  const stage = canvas.closest('.constellation-stage');
  const section = stage.closest('#network');
  const fields = [...stage.querySelectorAll('[data-filter]')];
  const group = stage.querySelector('.constellation-nodes');
  const nodes = [...group.querySelectorAll('.constellation-node')];
  const preview = section.querySelector('#network-preview');
  const previewContent = preview.querySelector('[data-preview-content]');
  const previews = section.querySelector('#network-project-previews').content;
  const connections = fields.flatMap(field => nodes.flatMap(node => {
    if (!node.dataset.categories.split(' ').includes(field.dataset.filter)) return [];
    return [{field, node, color: getComputedStyle(field).color}];
  }));
  let selected = -1, active = null, frame = 0, visible = false;
  let width, height, shift = 0, target = 0;
  let pointer = null, lastFrame = 0, pointerBounds;
  const mobile = matchMedia('(max-width: 700px)');

  function measure() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    target = shift = 0;
    pointerBounds = null;
    pointer = null;
    group.style.transform = 'none';
    for (const edge of connections) {
      const a = edge.field.getBoundingClientRect();
      const b = edge.node.getBoundingClientRect();
      edge.offset = edge.velocity = 0;
      edge.x = a.right - bounds.left - 3;
      edge.y = a.top - bounds.top + a.height / 2;
      edge.endX = b.left - bounds.left + 2;
      edge.endY = b.top - bounds.top + b.height / 2;
    }
    schedule();
  }

  function draw(now) {
    frame = 0;
    if (!visible || !ctx) return;
    ctx.clearRect(0, 0, width, height);
    const step = Math.min(1.6, (now - lastFrame) / 16.67);
    lastFrame = now;
    const focus = active || nodes[selected];
    if (Math.abs(target - shift) > .01) {
      shift += (target - shift) * .12;
      group.style.transform = 'translate3d(' + shift.toFixed(2) + 'px,0,0)';
    }
    connections.forEach((edge, index) => {
      const {field, node, color, x, y, endX, endY} = edge;
      const lit = focus === node || focus === field;
      const dx = endX + shift - x, dy = endY - y;
      const bend = .48 + .05 * (index % 3);
      // Pluck the lines near the pointer while both endpoints stay fixed.
      let pull = 0;
      if (pointer && dx > 0 && !focus) {
        const u = Math.max(0, Math.min(1, (pointer.x - x) / dx));
        const distance = pointer.y - (y + dy * u * u * (3 - 2 * u));
        pull = distance * Math.exp(-((distance / 68) ** 2)) * Math.sin(Math.PI * u) * 1.55;
      }
      edge.velocity += (pull - edge.offset) * .105 * step;
      edge.velocity *= Math.pow(.76, step);
      edge.offset += edge.velocity * step;
      const offset = edge.offset;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + dx * bend, y + offset, x + dx * (1 - bend), endY + offset, x + dx, endY);
      ctx.strokeStyle = color;
      ctx.lineWidth = lit ? 2 : 1.25;
      ctx.globalAlpha = lit ? .95 : focus ? .14 : .5;
      ctx.stroke();
      if (reduced.matches || (focus && !lit)) return;
      // Follow the same cubic curve as the stroke, offsetting the trails.
      const t = (now / 6400 + index * .372) % 1;
      const q = 1 - t;
      const u = 3 * q * t * (q * bend + t * (1 - bend)) + t ** 3;
      const v = t * t * (3 - 2 * t);
      ctx.beginPath();
      ctx.arc(x + u * dx, y + v * dy + 3 * q * t * offset, lit ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.globalAlpha = .92;
      ctx.fillStyle = color;
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (!reduced.matches) schedule();
  }

  function schedule() {
    if (!frame && visible) frame = requestFrame(draw);
  }
  function visibility() {
    const bounds = stage.getBoundingClientRect();
    visible = !document.hidden && bounds.bottom > 0 && bounds.top < innerHeight;
    if (visible) schedule();
    else { cancelFrame(frame); frame = 0; }
  }
  const resize = new ResizeObserver(measure);
  resize.observe(stage);
  const intersection = new IntersectionObserver(visibility);
  intersection.observe(stage);
  document.fonts.ready.then(measure);
  document.addEventListener('visibilitychange', visibility);
  reduced.addEventListener('change', measure);
  stage.addEventListener('pointermove', event => {
    if (reduced.matches || mobile.matches || event.pointerType === 'touch') return;
    pointerBounds ??= stage.getBoundingClientRect();
    pointer = {x: event.clientX - pointerBounds.left, y: event.clientY - pointerBounds.top};
    target = 8 * (pointer.x / width - .5);
  });
  function release() { target = 0; pointer = pointerBounds = null; }
  stage.addEventListener('pointerleave', release);
  window.addEventListener('scroll', release, {passive: true});

  function highlight(control) {
    active = control;
    for (const node of nodes) {
      node.classList.toggle('is-connected', connections.some(edge => edge.field === active && edge.node === node));
    }
    schedule();
  }
  for (const control of [...fields, ...nodes]) {
    control.addEventListener('pointerenter', () => highlight(control));
    control.addEventListener('focus', () => highlight(control));
    const clear = () => {
      if (active === control && !control.matches(':hover,:focus-visible')) highlight(null);
    };
    control.addEventListener('pointerleave', clear);
    control.addEventListener('blur', clear);
  }

  measure();
  nodes.forEach((node,index)=>{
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
