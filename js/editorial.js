import {requestFrame} from './frame.js?v=portfolio-polish-1';

const symbols = '+=<>{}[]/01*^?%#';
const randomSymbol = () => symbols[Math.floor(Math.random() * symbols.length)];

// The real letters continue to determine line breaks and the accessible name.
function decode(heading, motion) {
  if (motion.matches || matchMedia('(forced-colors:active)').matches || heading.querySelector('.decode-run')) return;
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
  }
  const letters = [];
  const originals = nodes.map(node => {
    const run = document.createElement('i');
    run.className = 'decode-run';
    for (const letter of node.data) {
      if (/\s/.test(letter)) {
        run.append(letter);
        continue;
      }
      const slot = document.createElement('i');
      slot.textContent = letter;
      slot.dataset.symbol = randomSymbol();
      run.append(slot);
      letters.push(slot);
    }
    node.replaceWith(run);
    return [node, run];
  });
  const started = performance.now();
  let next = 0;
  function step() {
    const elapsed = performance.now() - started;
    const boundary = Math.round(letters.length * Math.min(1, elapsed / 740));
    if (motion.matches || boundary === letters.length || !heading.isConnected) {
      for (const [node, run] of originals) run.replaceWith(node);
      return;
    }
    while (next < boundary) letters[next++].removeAttribute('data-symbol');
    for (const slot of letters.slice(next, next + 7)) slot.dataset.symbol = randomSymbol();
    setTimeout(step, 54);
  }
  step();
}

export function installHeadings(motion) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      decode(entry.target, motion);
    }
  }, {rootMargin:'0px 0px -8% 0px'});
  document.querySelectorAll('main h2, .hero-kicker > span:first-child, .hero-quote q, .journey-entry h4').forEach(el => observer.observe(el));
}

// Rasterize both layers once. Only the opacity of the brighter glyphs animates at rest.
function drawSilhouette(image) {
  const grid = document.createElement('canvas');
  grid.width = Math.max(56, Math.min(94, Math.round(image.clientWidth / 7.3)));
  grid.height = Math.round(grid.width * 1.1);
  const canvas = document.createElement('canvas');
  canvas.width = grid.width * 10;
  canvas.height = grid.height * 14;
  canvas.setAttribute('aria-hidden', 'true');
  const accents = canvas.cloneNode();
  accents.className = 'glyph-accents';
  const accent = accents.getContext('2d');
  const sample = grid.getContext('2d');
  const ctx = canvas.getContext('2d');
  if (!sample || !ctx || !accent) return;
  sample.drawImage(image, 0, 0, grid.width, grid.height);
  const {data} = sample.getImageData(0, 0, grid.width, grid.height);
  const theme = getComputedStyle(image);
  const colors = ['--control','--variable','--type','--text'].map(key => theme.getPropertyValue(key).trim());
  const tones = [' .:;+=s0M#@', ' .,~^-t6O%#', ' .;,~*v8W@#'];
  ctx.font = accent.font = 'bold 14px monospace';
  ctx.textAlign = accent.textAlign = 'center';
  for (let i = 0; i < data.length; i += 4) {
    const light = .3 * data[i] + .6 * data[i+1] + .1 * data[i+2];
    const value = Math.max(0, Math.min(1, (light - 26) / 133));
    const col = (i / 4) % grid.width;
    const row = Math.floor(i / 4 / grid.width);
    ctx.fillStyle = colors[value > .73 ? 3 : (col + row * 7) % 11 < 2 ? 0 : value > .42 ? 1 : 2];
    ctx.globalAlpha = .24 + value * .59;
    const ramp = tones[(col * 17 + row * 7 + Math.floor(light)) % tones.length];
    ctx.fillText(ramp[Math.round(value * (ramp.length - 1))], col * 10 + 5, row * 14 + 12);
    if (value > .32 && Math.random() < .14) {
      accent.fillStyle = colors[3];
      accent.fillText(randomSymbol(), col * 10 + 5, row * 14 + 12);
    }
  }
  return [canvas, accents];
}

function syncPortraitScroll(stage, reveal, canvas, motion) {
  const field = stage.querySelector('.syntax-field');
  const columns = canvas.width / 10;
  const rows = canvas.height / 14;
  const firstRow = Math.floor(rows * .20);
  const lastRow = Math.ceil(rows * .77);
  const cellCount = (lastRow - firstRow) * columns;
  let active = false;
  let pending = false;
  let previous = -1;

  function update() {
    pending = false;
    if (motion.matches) {
      reveal.style.removeProperty('clip-path');
      field.style.removeProperty('--scroll-drift');
      previous = -1;
      return;
    }
    const {top, bottom, height} = stage.getBoundingClientRect();
    const travel = Math.min(innerHeight * .46, height * .88);
    const progress = Math.max(0, Math.min(1,
      (innerHeight * .87 - top) / travel,
      (bottom - innerHeight * .12) / travel
    ));
    field.style.setProperty('--scroll-drift', `${(top + height / 2 - innerHeight / 2) * .036}px`);
    const cells = Math.round(progress * cellCount);
    if (cells === previous) return;
    previous = cells;
    if (cells === cellCount) {
      reveal.style.removeProperty('clip-path');
      return;
    }
    // Keep complete rows and just the typed characters on the current row.
    const row = firstRow + Math.floor(cells / columns);
    const x = (cells % columns) / columns * 100;
    const y = row / rows * 100;
    const nextY = (row + 1) / rows * 100;
    reveal.style.clipPath = `polygon(0 0,100% 0,100% ${y}%,${x}% ${y}%,${x}% ${nextY}%,0 ${nextY}%)`;
  }

  function schedule() {
    if (pending) return;
    pending = true;
    requestFrame(update);
  }
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === active) return;
    active = entry.isIntersecting;
    if (active) {
      window.addEventListener('scroll', schedule, {passive:true});
      window.addEventListener('resize', schedule);
    } else {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    }
    schedule();
  });
  visibility.observe(stage);
  motion.addEventListener('change', schedule);
  update();
}

export function installSilhouette(motion) {
  const frame = document.querySelector('.silhouette-frame');
  const image = frame.querySelector('img');
  const button = document.querySelector('.ascii-toggle');
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    try { await image.decode(); } catch { return; }
    const layers = drawSilhouette(image);
    if (!layers) return;
    const reveal = document.createElement('div');
    reveal.className = 'silhouette-reveal';
    reveal.append(...layers, image);
    frame.append(reveal);
    syncPortraitScroll(frame.closest('.syntax-stage'), reveal, layers[0], motion);
    frame.classList.add('rendered');
    button.hidden = false;
    button.addEventListener('click', () => {
      const ascii = frame.classList.toggle('all-ascii');
      button.setAttribute('aria-pressed', String(ascii));
      decode(document.querySelector('#syntax-title'), motion);
    });
    let pending = false, offset = 0;
    function shift(value) {
      offset = value;
      if (pending) return;
      pending = true;
      requestFrame(() => {
        frame.style.setProperty('--scan', offset + '%');
        pending = false;
      });
    }
    frame.addEventListener('pointermove', event => {
      if (motion.matches || event.pointerType === 'touch') return;
      const rect = frame.getBoundingClientRect();
      shift(((event.clientX - rect.left) / rect.width - .5) * 80);
    });
    frame.addEventListener('pointerleave', () => shift(0));
  }, {rootMargin:'300px'});
  observer.observe(frame.parentElement);
}

export function installPhotos() {
  const viewer = document.querySelector('.photo-viewer');
  if (!viewer.showModal) return;
  const full = viewer.querySelector('img');
  const [close, prev, next] = viewer.querySelectorAll('button');
  const status = viewer.querySelector('[role="status"]');
  let photos, index;
  function show(i) {
    index = (i + photos.length) % photos.length;
    const photo = photos[index];
    full.alt = photo.querySelector('img').alt;
    full.src = photo.href;
    status.textContent = (index + 1) + ' / ' + photos.length;
  }
  document.querySelectorAll('.moments a').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      photos = [...link.parentElement.querySelectorAll('a')];
      show(photos.indexOf(link));
      viewer.showModal();
    });
  });
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  close.addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') show(index + 1);
    if (event.key === 'ArrowLeft') show(index - 1);
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  let touch;
  full.addEventListener('touchstart', e => { touch = e.touches[0]; }, {passive:true});
  full.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy))) show(index + Math.sign(-dx));
    touch = null;
  });
}
