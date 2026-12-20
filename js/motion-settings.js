// A local review link can demonstrate motion on a reduced-motion host.
const previewMotion = ['127.0.0.1', 'localhost'].includes(location.hostname)
  && new URLSearchParams(location.search).get('motion') === 'on';
document.documentElement.dataset.motion = previewMotion || !matchMedia('(prefers-reduced-motion: reduce)').matches
  ? 'on' : 'off';
