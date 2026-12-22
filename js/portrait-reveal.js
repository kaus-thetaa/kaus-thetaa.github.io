const glyphs = '·:;=+ox%#@';

function renderCharacters(image) {
  const width = image.clientWidth;
  const height = image.clientHeight;
  if (!width || !height) return null;

  const canvas = document.createElement('canvas');
  canvas.className = 'portrait-characters';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = Math.min(width, 480);
  canvas.height = Math.round(height * canvas.width / width);

  const sample = document.createElement('canvas');
  sample.width = Math.ceil(canvas.width / 6);
  sample.height = Math.ceil(canvas.height / 7);
  const sampler = sample.getContext('2d');
  const context = canvas.getContext('2d');
  if (!sampler || !context) return null;

  // Match the crop of the photo beneath the character layer.
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  const [x, y] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
  sampler.drawImage(image, (image.naturalWidth - cropWidth) * x / 100,
    (image.naturalHeight - cropHeight) * y / 100, cropWidth, cropHeight,
    0, 0, sample.width, sample.height);
  const {data} = sampler.getImageData(0, 0, sample.width, sample.height);

  const style = getComputedStyle(image);
  const tones = ['--muted', '--control', '--variable', '--text'].map(token => style.getPropertyValue(token).trim());
  const dx = canvas.width / sample.width;
  const dy = canvas.height / sample.height;
  context.fillStyle = style.getPropertyValue('--well').trim();
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = `${Math.round(dy)}px ui-monospace, monospace`;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  for (let row = 0; row < sample.height; row++) {
    for (let col = 0; col < sample.width; col++) {
      const i = (row * sample.width + col) * 4;
      const light = (.213 * data[i] + .715 * data[i + 1] + .072 * data[i + 2]) / 255;
      const level = Math.min(glyphs.length - 1, Math.floor(light * glyphs.length));
      context.globalAlpha = .2 + light * .8;
      context.fillStyle = tones[Math.min(tones.length - 1, Math.floor(light * tones.length))];
      context.fillText(glyphs[level], (col + .5) * dx, (row + .5) * dy);
    }
  }
  return canvas;
}

export function installPortraitReveal(portrait, motion) {
  const image = portrait.querySelector('img');
  const forcedColors = matchMedia('(forced-colors: active)');
  let prepared;
  function prepare() {
    prepared ??= image.decode().then(() => {
      if (motion.matches || forcedColors.matches) return null;
      return {canvas: renderCharacters(image), width: image.clientWidth, height: image.clientHeight};
    }).catch(() => null);
    return prepared;
  }
  const preloader = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || motion.matches || forcedColors.matches) return;
    preloader.disconnect();
    prepare();
  }, {rootMargin:'240px 0px'});
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting || entry.intersectionRatio < .06) return;
    observer.disconnect();
    preloader.disconnect();
    if (motion.matches || forcedColors.matches) return;

    // Preserve the normal photo when decoding or rendering is unavailable.
    try {
      const layer = await prepare();
      if (!layer || motion.matches || forcedColors.matches) return;
      const bounds = image.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= innerHeight) return;
      const sameSize = layer.width === image.clientWidth && layer.height === image.clientHeight;
      const canvas = sameSize ? layer.canvas : renderCharacters(image);
      if (!canvas) return;
      canvas.style.height = `${image.clientHeight}px`;
      const finish = () => {
        canvas.remove();
        motion.removeEventListener('change', finish);
        forcedColors.removeEventListener('change', finish);
      };
      canvas.addEventListener('animationend', finish, {once:true});
      canvas.addEventListener('animationcancel', finish, {once:true});
      motion.addEventListener('change', finish, {once:true});
      forcedColors.addEventListener('change', finish, {once:true});
      portrait.append(canvas);
    } catch {
      // The image remains in the document as the fallback.
    }
  }, {threshold:.06});
  preloader.observe(image);
  observer.observe(image);
}
