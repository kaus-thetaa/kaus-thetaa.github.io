// Set the initial preference before the first paint.
(() => {
  let saved;
  try { saved = localStorage.getItem('portfolio-motion'); } catch {}
  const enabled = saved === 'on' || (saved !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  document.documentElement.dataset.motion = enabled ? 'on' : 'off';
})();
