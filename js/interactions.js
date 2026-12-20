import {motion, setMotion, requestFrame} from './frame.js?v=portfolio-interactions-1';

const toggle = document.querySelector('.motion-toggle');
if (toggle) {
  const sync = () => toggle.setAttribute('aria-checked', String(!motion.matches));
  toggle.addEventListener('click', () => {
    const enabling = motion.matches;
    setMotion(enabling);
    toggle.classList.remove('is-enabling', 'is-disabling');
    toggle.getBoundingClientRect();
    toggle.classList.add(enabling ? 'is-enabling' : 'is-disabling');
  });
  motion.addEventListener('change', sync);
  sync();
  toggle.hidden = false;
}

export function installWorkTools(items, onSearch) {
  const toolbar = document.querySelector('.work-toolbar');
  const tools = toolbar.querySelector('.work-tools');
  const search = tools.querySelector('.project-search');
  const searchToggle = search.querySelector('.search-toggle');
  const field = search.querySelector('.search-field');
  const input = search.querySelector('input');
  const filters = toolbar.querySelector('.filters');
  const pill = document.createElement('span');
  pill.className = 'filter-pill';
  pill.setAttribute('aria-hidden', 'true');
  filters.prepend(pill);

  let glide;
  function movePill(animate = false) {
    const button = filters.querySelector('[aria-pressed="true"]');
    const previous = pill.getBoundingClientRect();
    const origin = filters.getBoundingClientRect();
    const next = button.getBoundingClientRect();
    const left = next.left - origin.left;
    const top = next.top - origin.top + 4;
    glide?.cancel();
    Object.assign(pill.style, {left: left + 'px', top: top + 'px', width: next.width + 'px'});
    if (!animate || motion.matches || !previous.width || Math.abs(previous.top - next.top - 4) > 2) return;
    const oldLeft = previous.left - origin.left;
    const right = left + next.width;
    const oldRight = oldLeft + previous.width;
    const front = left >= oldLeft ? .66 : .28;
    const back = left >= oldLeft ? .28 : .66;
    const middleLeft = oldLeft + (left - oldLeft) * back;
    const middleRight = oldRight + (right - oldRight) * front;
    glide = pill.animate([
      {left: oldLeft + 'px', width: previous.width + 'px'},
      {left: middleLeft + 'px', width: Math.max(22, middleRight - middleLeft) + 'px', offset: .45},
      {left: left + 'px', width: next.width + 'px'}
    ], {duration: 350, easing: 'cubic-bezier(.2,.8,.3,1)'});
  }
  new ResizeObserver(() => movePill()).observe(filters);
  motion.addEventListener('change', () => glide?.cancel());

  function expand(open) {
    searchToggle.setAttribute('aria-expanded', String(open));
    field.inert = !open;
    if (open) input.focus({preventScroll: true});
    else {
      input.value = '';
      onSearch('');
      searchToggle.focus();
    }
  }
  searchToggle.addEventListener('click', () => expand(field.inert));
  search.addEventListener('submit', event => event.preventDefault());
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !field.inert) {
      event.preventDefault();
      expand(false);
    }
  });
  input.addEventListener('input', () => onSearch(input.value));
  installSavedProjects(tools, items);
  tools.hidden = false;
  return movePill;
}

function installSavedProjects(tools, items) {
  const trigger = tools.querySelector('.saved-trigger');
  const panel = tools.querySelector('.saved-panel');
  const title = panel.querySelector('h3');
  const list = panel.querySelector('.saved-list');
  const message = panel.querySelector('.saved-message');
  const clear = panel.querySelector('.clear-saved');
  const help = panel.querySelector('#saved-help');
  const confirm = panel.querySelector('.clear-confirm');
  const confirmClear = confirm.querySelector('[data-confirm-clear]');
  const cancel = confirm.querySelector('[data-cancel-clear]');
  const storageKey = 'portfolio-saved-projects';
  const projects = new Map(items.map(item => [item.dataset.project, {
    button: item.querySelector('.project-save'),
    link: item.querySelector('h3 a')
  }]));
  let saved = new Set();
  let holdTimer, pointer;
  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || '[]');
      saved = new Set(Array.isArray(value) ? value.filter(slug => projects.has(slug)) : []);
    } catch {}
  }
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify([...saved])); } catch {}
  }
  function render() {
    const links = [];
    for (const [slug, {button, link}] of projects) {
      const active = saved.has(slug);
      button.setAttribute('aria-pressed', String(active));
      button.title = active ? 'Remove saved ' + link.textContent : 'Save ' + link.textContent;
      if (active) {
        const row = document.createElement('li');
        const savedLink = document.createElement('a');
        savedLink.href = new URL(link.href).pathname;
        savedLink.textContent = link.textContent;
        row.append(savedLink);
        links.push(row);
      }
    }
    list.replaceChildren(...links);
    message.textContent = saved.size ? '' : 'No saved projects yet.';
    clear.hidden = help.hidden = !saved.size;
  }

  function position() {
    const bounds = trigger.getBoundingClientRect();
    const width = Math.min(280, innerWidth - 24);
    const left = Math.min(innerWidth - width - 12, Math.max(12, bounds.right - width));
    const above = panel.offsetHeight > innerHeight - bounds.bottom - 16 && bounds.top > innerHeight - bounds.bottom;
    const top = above ? Math.max(8, bounds.top - panel.offsetHeight - 8) : bounds.bottom + 8;
    panel.style.setProperty('--menu-x', left + 'px');
    panel.style.setProperty('--menu-y', top + 'px');
    panel.style.setProperty('--menu-origin', Math.max(0, bounds.left + bounds.width / 2 - left) + 'px ' + (above ? 'bottom' : 'top'));
  }
  function stopHold() {
    clearTimeout(holdTimer);
    clear.classList.remove('is-holding');
    if (pointer !== undefined && clear.hasPointerCapture(pointer)) clear.releasePointerCapture(pointer);
    pointer = undefined;
  }
  function clearAll() {
    stopHold();
    saved.clear();
    persist();
    confirm.hidden = true;
    render();
    message.textContent = 'Saved projects cleared.';
    title.focus({preventScroll: true});
  }
  clear.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || pointer !== undefined) return;
    pointer = event.pointerId;
    clear.setPointerCapture(pointer);
    clear.classList.add('is-holding');
    holdTimer = setTimeout(clearAll, 850);
  });
  clear.addEventListener('pointermove', event => {
    if (pointer !== event.pointerId) return;
    const box = clear.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) stopHold();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
    clear.addEventListener(event, stopHold);
  }
  clear.addEventListener('click', event => {
    if (event.detail !== 0 || !saved.size) return;
    confirm.hidden = false;
    confirmClear.focus();
    position();
  });
  confirmClear.addEventListener('click', clearAll);
  cancel.addEventListener('click', () => {
    confirm.hidden = true;
    clear.focus();
    position();
  });
  panel.addEventListener('toggle', event => {
    const open = event.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (open) position();
    else {
      stopHold();
      confirm.hidden = true;
    }
  });
  panel.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') requestFrame(position);
  });
  let pending;
  function reposition() {
    if (pending || !panel.matches(':popover-open')) return;
    pending = requestFrame(() => {
      pending = 0;
      position();
    });
  }
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', reposition, {passive: true});
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    load();
    render();
    reposition();
  });

  load();
  render();
  for (const [slug, {button}] of projects) {
    button.hidden = false;
    button.addEventListener('click', () => {
      if (saved.has(slug)) saved.delete(slug);
      else saved.add(slug);
      button.classList.toggle('is-sloshing', saved.has(slug) && !motion.matches);
      persist();
      render();
    });
  }
}

export function installSignal(button, send) {
  if (!button || !send) return;
  const face = button.querySelector('.signal-face');
  let drag, latest, pending, flash;
  button.hidden = false;
  button.addEventListener('click', () => {
    send();
    button.classList.add('is-signaling');
    clearTimeout(flash);
    flash = setTimeout(() => button.classList.remove('is-signaling'), 600);
  });
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || motion.matches) return;
    const {clientX: x, clientY: y, timeStamp: time} = event;
    drag = {id: event.pointerId, x, y, lastX: x, time, velocity: 0};
    button.setPointerCapture(drag.id);
    button.classList.add('is-dragging');
  });
  const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n));
  button.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const {clientX: x, clientY: y, timeStamp: time} = event;
    drag.velocity = drag.velocity * .42 + (x - drag.lastX) / Math.max(1, time - drag.time) * .58;
    drag.lastX = x;
    drag.time = time;
    latest = [clamp((x - drag.x) * .42, 16), clamp((y - drag.y) * .42, 16), clamp(drag.velocity * 15, 22)];
    if (!pending) pending = requestFrame(() => {
      pending = 0;
      if (!drag) return;
      const [dx, dy, angle] = latest;
      face.style.setProperty('--drag-x', dx + 'px');
      face.style.setProperty('--drag-y', dy + 'px');
      face.style.setProperty('--drag-angle', angle + 'deg');
    });
  });
  const settle = () => {
    const id = drag?.id;
    drag = undefined;
    if (id !== undefined && button.hasPointerCapture(id)) button.releasePointerCapture(id);
    button.classList.remove('is-dragging');
    face.removeAttribute('style');
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, settle);
  motion.addEventListener('change', settle);
}

const magnetic = document.querySelector('.magnetic-link');
if (magnetic) {
  const reset = () => magnetic.removeAttribute('style');
  let x, y, pending, bounds;
  magnetic.addEventListener('pointerenter', () => { bounds = magnetic.getBoundingClientRect(); });
  magnetic.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches || !bounds) return;
    x = (event.clientX - bounds.left) / bounds.width - .5;
    y = (event.clientY - bounds.top) / bounds.height - .5;
    if (!pending) pending = requestFrame(() => {
      pending = 0;
      if (!bounds || motion.matches) return;
      magnetic.style.setProperty('--mag-x', x * 8 + 'px');
      magnetic.style.setProperty('--mag-y', y * 6 + 'px');
      magnetic.style.setProperty('--mag-rx', y * -13 + 'deg');
      magnetic.style.setProperty('--mag-ry', x * 13 + 'deg');
      magnetic.style.setProperty('--mag-label-x', x * 12 + 'px');
      magnetic.style.setProperty('--mag-label-y', y * 9 + 'px');
    });
  });
  magnetic.addEventListener('pointerleave', () => { bounds = null; reset(); });
  motion.addEventListener('change', reset);
}
