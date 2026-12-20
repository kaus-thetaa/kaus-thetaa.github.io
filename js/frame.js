// Share one browser frame across the canvas effects and scroll handlers.
const jobs = new Map();
const root = document.documentElement;
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const frameBudget = 1000 / 24;
let next = 0, frame = 0, previousTime = 0, missed = 0, cooling = false;

function savedMotion() {
  try { return localStorage.getItem('portfolio-motion'); } catch { return null; }
}
let override = savedMotion();
let enabled = override === 'on' || (override !== 'off' && !preference.matches);

export const motion = new EventTarget();
export const ambientMotion = new EventTarget();
Object.defineProperty(motion, 'matches', { get: () => !enabled });
Object.defineProperty(ambientMotion, 'matches', { get: () => !enabled || cooling });

function applyPreference() {
  enabled = override === 'on' || (override !== 'off' && !preference.matches);
  root.dataset.motion = enabled ? 'on' : 'off';
  resetTiming();
  if (cooling && enabled) setTimeout(checkRecovery, 1000);
  motion.dispatchEvent(new Event('change'));
  ambientMotion.dispatchEvent(new Event('change'));
}

export function setMotion(value) {
  override = value ? 'on' : 'off';
  try { localStorage.setItem('portfolio-motion', override); } catch {}
  applyPreference();
}

preference.addEventListener('change', () => { if (!override) applyPreference(); });
window.addEventListener('storage', event => {
  if (event.key !== 'portfolio-motion' && event.key !== null) return;
  override = savedMotion();
  applyPreference();
});

export function requestFrame(callback) {
  const id = ++next;
  jobs.set(id, callback);
  if (!frame) frame = requestAnimationFrame(tick);
  return id;
}

export function cancelFrame(id) {
  jobs.delete(id);
}

function resetTiming() {
  previousTime = 0;
  missed = 0;
}

function tick(time) {
  frame = 0;
  const pending = [...jobs.values()];
  jobs.clear();
  if (!ambientMotion.matches && !document.hidden && previousTime) {
    missed = time - previousTime > frameBudget ? missed + 1 : 0;
    if (missed >= 5) {
      cooling = true;
      root.dataset.ambient = 'still';
      ambientMotion.dispatchEvent(new Event('change'));
      setTimeout(checkRecovery, 1200);
    }
  }
  for (const callback of pending) callback(time);
  // Jobs that did not schedule another frame were waiting on input.
  previousTime = frame ? time : 0;
}

let probing = false;
function checkRecovery() {
  if (probing || !cooling || !enabled || document.hidden) return;
  probing = true;
  let last = 0, total = 0, samples = 0;
  function sample(time) {
    if (!enabled || document.hidden) {
      probing = false;
      return;
    }
    if (last) {
      total += time - last;
      samples++;
    }
    last = time;
    if (samples < 12) {
      requestAnimationFrame(sample);
      return;
    }
    probing = false;
    if (total / samples > frameBudget * .8) {
      setTimeout(checkRecovery, 1400);
      return;
    }
    cooling = false;
    delete root.dataset.ambient;
    resetTiming();
    ambientMotion.dispatchEvent(new Event('change'));
  }
  requestAnimationFrame(sample);
}

document.addEventListener('visibilitychange', () => {
  resetTiming();
  if (!document.hidden) checkRecovery();
});
