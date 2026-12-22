export function installPalette(lab) {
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
  let worker, selection = 0;

  function compare() {
    comparison.style.setProperty('--split', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + '% original, ' + (100 - slider.value) + '% clustered');
  }
  slider.addEventListener('input', compare);
  compare();

  function fail() {
    worker?.terminate();
    status.textContent = 'Couldn’t process this photo. Choose another to try again.';
    lab.classList.remove('processing');
  }

  async function run() {
    const id = ++selection;
    worker?.terminate();
    const photo = samples.find(btn => btn.matches('[aria-pressed=true]')).querySelector('img');
    const count = Number(options.find(btn => btn.matches('[aria-pressed=true]')).textContent);
    lab.classList.add('processing');
    status.textContent = 'Learning colors…';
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
      ctx.drawImage(photo, (width - w) / 2, (height - h) * cropY, w, h);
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
  for (const buttons of [samples, options]) {
    for (const button of buttons) {
      button.addEventListener('click', () => {
        for (const option of buttons) option.setAttribute('aria-pressed', String(option === button));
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
}
