// Project the sampled RGB pixels using a precomputed relative inverse depth map.
export async function readDepth(photo, crop, width, height) {
  const map = new Image();
  map.src = photo.src.replace('/photos/', '/depth/').replace('.webp', '.png');
  await map.decode();
  const sample = document.createElement('canvas');
  sample.width = width;
  sample.height = height;
  const ctx = sample.getContext('2d');
  ctx.drawImage(map, ...crop);
  return ctx.getImageData(0, 0, width, height).data;
}

export function createCloud(ctx, rgb, depth) {
  const {width, height} = ctx.canvas;
  const frame = ctx.createImageData(width, height);
  const pixels = new Uint32Array(frame.data.buffer);
  const points = [];
  // Draw distant samples first, so closer surfaces cover them.
  for (let y = 0; y < height; y += 3) {
    for (let x = 0; x < width; x += 3) {
      const i = (y * width + x) * 4;
      const z = Math.sqrt(depth[i] / 255);
      const r = Math.min(255, rgb[i] * .85 + 44 + 18 * z);
      const g = Math.min(255, rgb[i+1] * .85 + 75 - 34 * z);
      const b = Math.min(255, rgb[i+2] * .85 + 99 - 44 * z);
      points.push({x:x-width/2, y:y-height/2, z:(z-.45)*width*.62,
        color:0xff000000 | (b << 16) | (g << 8) | r});
    }
  }
  points.sort((a,b) => a.z-b.z);
  return angle => {
    const radians = angle * Math.PI / 180;
    const sin = Math.sin(radians), cos = Math.cos(radians);
    pixels.fill(0xff151211);
    for (const point of points) {
      const x = point.x*cos + point.z*sin;
      const z = point.z*cos - point.x*sin;
      const scale = .76 / (1 - z / (width * 4));
      const col = Math.round(width/2 + x*scale);
      const row = Math.round(height*.46 + (point.y - z*.065)*scale);
      if (col < 0 || col >= width-1 || row < 0 || row >= height-1) continue;
      const i = row*width + col;
      pixels[i] = pixels[i+1] = pixels[i+width] = pixels[i+width+1] = point.color;
    }
    ctx.putImageData(frame, 0, 0);
  };
}
