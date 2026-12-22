// Learn a palette from a small sample, then assign each pixel to its nearest color.
// The worker receives only the selected photograph's RGB data from this page.
function nearest(pixels, offset, centers) {
  let best = Infinity, group = 0;
  for (let i = 0; i < centers.length; i += 3) {
    const red = pixels[offset] - centers[i];
    const green = pixels[offset + 1] - centers[i + 1];
    const blue = pixels[offset + 2] - centers[i + 2];
    const distance = red * red + green * green + blue * blue;
    if (distance < best) {
      group = i;
      best = distance;
    }
  }
  return group;
}

function learn(pixels, count) {
  const centers = new Float32Array(count * 3);
  const stride = Math.max(1, Math.floor(pixels.length / 4 / 6000)) * 4;
  // Start with samples spanning the photograph, from shadows to highlights.
  const sample = [];
  for (let i = 0; i < pixels.length; i += stride) sample.push(i);
  const light = i => pixels[i] * .21 + pixels[i + 1] * .72 + pixels[i + 2] * .07;
  sample.sort((a, b) => light(a) - light(b));
  for (let k = 0; k < count; k++) {
    const i = sample[Math.floor((k + .5) * sample.length / count)];
    centers.set(pixels.subarray(i, i + 3), k * 3);
  }

  for (let pass = 0; pass < 14; pass++) {
    const sums = new Float32Array(centers.length);
    const sizes = new Uint32Array(count);
    for (const i of sample) {
      const group = nearest(pixels, i, centers);
      sizes[group / 3]++;
      for (let channel = 0; channel < 3; channel++) sums[group + channel] += pixels[i + channel];
    }
    let shift = 0;
    for (let k = 0; k < count; k++) {
      if (!sizes[k]) continue;
      for (let i = k * 3; i < k * 3 + 3; i++) {
        const mean = sums[i] / sizes[k];
        shift = Math.max(shift, Math.abs(centers[i] - mean));
        centers[i] = mean;
      }
    }
    if (shift < .4) break;
  }
  return Uint8ClampedArray.from(centers);
}

self.onmessage = ({data: {pixels, count}}) => {
  const centers = learn(pixels, count);
  for (let i = 0; i < pixels.length; i += 4) {
    const group = nearest(pixels, i, centers);
    pixels[i] = centers[group];
    pixels[i + 1] = centers[group + 1];
    pixels[i + 2] = centers[group + 2];
  }
  self.postMessage({pixels, centers}, [pixels.buffer]);
};
