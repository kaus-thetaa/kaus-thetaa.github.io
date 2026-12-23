import {createCloud, readDepth} from './depth.js';

export function installPalette(lab, motion) {
  const canvas = lab.querySelector('canvas');
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  if (!ctx || !window.Worker) return;

  const original = lab.querySelector('.lab-original');
  const options = [...lab.querySelectorAll('.lab-options button')];
  const samples = [...lab.querySelectorAll('.lab-samples button')];
  const status = lab.querySelector('[role="status"]');
  const swatches = lab.querySelector('.palette-chips');
  const slider = lab.querySelector('input');
  const comparison = lab.querySelector('.comparison');
  canvas.width = 840;
  canvas.height = 700;
  const modes = [...lab.querySelectorAll('.lab-modes button')];
  const link = lab.querySelector('.action-link');
  const label = link.firstChild;
  const copy = lab.querySelector('.lab-explanation');
  const angleText = lab.querySelector('.cloud-axis b');
  const descriptions = {
    cloud: copy.textContent,
    depth: 'Slide between the photo and the model’s prediction. Bright areas are closer. Each photo has its own depth scale, so these values aren’t distances in meters.',
    palette: 'What if the model only saw color? K-means groups pixels by their RGB values, ignoring where they are in the scene. Choose a palette size and compare.'
  };
  let worker, selection = 0, render, frame;
  let mode = 'cloud';
  let angle = 24;
  let split = 43;

  function configure() {
    const cloud = mode === 'cloud';
    const palette = mode === 'palette';
    comparison.dataset.view = mode;
    lab.querySelector('.color-controls').hidden = !palette;
    copy.textContent = descriptions[mode];
    link.href = palette ? '/js/k-means.js' : '/scripts/depth_maps.py';
    label.textContent = palette ? 'Read the algorithm ' : 'How I generated the maps ';
    slider.min = cloud ? -60 : 0;
    slider.max = cloud ? 60 : 100;
    slider.value = cloud ? angle : split;
    slider.setAttribute('aria-label', cloud ? 'Rotate point cloud' : 'Compare original with ' + (palette ? 'clustered colors' : 'depth map'));
    compare();
  }

  function compare() {
    if (mode === 'cloud') {
      angle = slider.valueAsNumber;
      angleText.textContent = angle + '°';
      slider.setAttribute('aria-valuetext', angle + ' degrees');
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => render?.(angle));
      return;
    }
    split = slider.valueAsNumber;
    comparison.style.setProperty('--split', split + '%');
    slider.setAttribute('aria-valuetext', split + '% original, ' + (100 - split) + (mode === 'depth' ? '% depth map' : '% clustered'));
  }
  slider.addEventListener('input', compare);
  configure();

  function fail() {
    worker?.terminate();
    status.textContent = 'Couldn’t process this photo. Choose another to try again.';
    lab.classList.remove('processing');
  }

  async function run() {
    const id = ++selection;
    entrance.disconnect();
    render = null;
    cancelAnimationFrame(frame);
    worker?.terminate();
    const photo = samples.find(btn => btn.matches('[aria-pressed=true]')).querySelector('img');
    const count = Number(options.find(btn => btn.matches('[aria-pressed=true]')).textContent);
    lab.classList.add('processing');
    status.textContent = mode === 'palette' ? 'Learning colors…' : 'Loading depth…';
    try {
      photo.loading = 'eager';
      await photo.decode();
      if (id !== selection) return;
      original.alt = photo.alt;
      original.src = photo.src;
      const cropY = photo === samples[0].querySelector('img') ? .28 : .5;
      original.style.objectPosition = '50% ' + cropY * 100 + '%';
      const {width, height} = canvas;
      const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
      const w = photo.naturalWidth * scale, h = photo.naturalHeight * scale;
      const crop = [(width - w) / 2, (height - h) * cropY, w, h];
      if (mode !== 'palette') {
        const depth = await readDepth(photo, crop, width, height);
        if (id !== selection) return;
        if (mode === 'depth') {
          ctx.putImageData(new ImageData(depth, width, height), 0, 0);
          status.textContent = 'Drag to compare';
        } else {
          ctx.drawImage(photo, ...crop);
          render = createCloud(ctx, ctx.getImageData(0, 0, width, height).data, depth);
          render(angle);
          if (angle === 24) entrance.observe(comparison);
          status.textContent = 'Drag to rotate';
        }
        lab.classList.remove('processing');
        return;
      }
      ctx.drawImage(photo, ...crop);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      worker = new Worker('/js/k-means.js?v=1');
      worker.onerror = () => { if (id === selection) fail(); };
      worker.onmessage = ({data}) => {
        if (id !== selection) return;
        worker.terminate();
        ctx.putImageData(new ImageData(data.pixels, width, height), 0, 0);
        const chips = [];
        for (let i = 0; i < data.centers.length; i += 3) {
          const chip = document.createElement('span');
          chip.style.backgroundColor = 'rgb(' + data.centers.slice(i, i + 3).join(',') + ')';
          chips.push(chip);
        }
        swatches.replaceChildren(...chips);
        status.textContent = 'Drag to compare';
        lab.classList.remove('processing');
      };
      worker.postMessage({pixels, count}, [pixels.buffer]);
    } catch {
      if (id === selection) fail();
    }
  }
  for (const buttons of [samples, options, modes]) {
    for (const button of buttons) {
      button.addEventListener('click', () => {
        for (const option of buttons) option.setAttribute('aria-pressed', String(option === button));
        if (buttons === modes) {
          mode = button.dataset.mode;
          configure();
        }
        run();
      });
    }
  }
  lab.hidden = false;
  document.querySelector('.lab-jump').hidden = false;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    run();
  }, {rootMargin:'400px'});
  observer.observe(lab);
  let entered = false;
  const entrance = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .35) return;
    entrance.disconnect();
    if (entered || motion.matches || !render || mode !== 'cloud' || angle !== 24) return;
    entered = true;
    const start = performance.now();
    function turn(now) {
      if (!render) return;
      const t = motion.matches ? 1 : Math.min(1, (now-start)/1100);
      const view = angle - 32 * (1-t)**3;
      angleText.textContent = Math.round(view) + '°';
      render(view);
      if (t < 1) frame = requestAnimationFrame(turn);
    }
    frame = requestAnimationFrame(turn);
  }, {threshold:.35});
}
