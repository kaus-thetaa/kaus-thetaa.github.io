import './pointer.js?v=portfolio-polish-1';
import {getJSON,getNow,safeURL,sendMessage} from './api.js';
import {particleName} from './particle-name.js?v=portfolio-polish-1';
import {startSculpture} from './sculpture.js?v=portfolio-polish-1';
import {startConstellation} from './constellation.js?v=portfolio-polish-1';
import {requestFrame as requestAnimationFrame,motion as reduced,ambientMotion} from './frame.js?v=portfolio-polish-1';
import {installWorkTools} from './interactions.js?v=portfolio-polish-1';
import {installPortraitReveal} from './portrait-reveal.js?v=1';

const portrait = document.querySelector('.about-portrait');
if (portrait) {
  installPortraitReveal(portrait, ambientMotion);
  let nearby = false, initialized = false;
  function loadPortrait() {
    if (!nearby || initialized || ambientMotion.matches) return;
    initialized = true;
    import('./liquid.js?v=portfolio-polish-1')
      .then(module => module.startLiquid(portrait, ambientMotion))
      .catch(error => console.error('Portrait liquid effect failed to load.', error));
  }
  const observer = new IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
    loadPortrait();
  }, {rootMargin: '200px'});
  observer.observe(portrait);
  ambientMotion.addEventListener('change', loadPortrait);
}
const hero = document.querySelector('.hero-stage');
if (hero) {
  installReturnNav(document.querySelector('.site-header nav'));
  let initialized = false;
  function startParticles() {
    if (initialized || ambientMotion.matches) return;
    initialized = true;
    particleName(hero.querySelector('h1'), ambientMotion);
  }
  ambientMotion.addEventListener('change', startParticles);
  startParticles();
}

function installReturnNav(nav) {
  const destinations = [...nav.querySelectorAll('a')].map(link => {
    // Stay in this document, including when a project filter is active.
    link.setAttribute('href', link.hash);
    return [link, document.querySelector(link.hash)];
  });
  let previous = scrollY, pending = false, exitTimer, current;
  function dismiss() {
    clearTimeout(exitTimer);
    nav.classList.remove('is-returning', 'is-leaving');
    current?.removeAttribute('aria-current');
    current = null;
  }
  function update() {
    pending = false;
    const y = Math.max(0, scrollY);
    const delta = y - previous;
    const returning = nav.classList.contains('is-returning');
    if (y < 145) {
      if (returning) dismiss();
      previous = y;
      return;
    } else if (Math.abs(delta) >= 16) {
      previous = y;
      if (delta < 0) {
        clearTimeout(exitTimer);
        nav.classList.remove('is-leaving');
        nav.classList.add('is-returning');
      } else if (returning && !nav.matches(':has(:focus-visible)') && !nav.classList.contains('is-leaving')) {
        nav.classList.add('is-leaving');
        exitTimer = setTimeout(dismiss, reduced.matches ? 0 : 180);
      }
    }
    if (!returning && !nav.classList.contains('is-returning')) return;
    const line = innerHeight * .36;
    const active = destinations.find(([, section]) => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= line && bounds.bottom > line;
    })?.[0];
    if (active !== current) {
      current?.removeAttribute('aria-current');
      current = active;
      current?.setAttribute('aria-current', 'location');
    }
  }
  function schedule() {
    if (!pending) requestAnimationFrame(update);
    pending = true;
  }
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule);
  // Keep the bar out of the way of keyboard focus in the content.
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target) && nav.classList.contains('is-returning')) dismiss();
  });
}

document.querySelectorAll('[data-film-track]').forEach(track=>{
  const video=track.querySelector('.scroll-film');
  const stage=track.querySelector('.journey-film-stage');
  const ui=track.querySelector('.film-scrub-ui');
  const mode=matchMedia('(min-width: 801px) and (pointer: fine)');
  let frame=0,manual=false,nearby=false,loading=false;

  function scrub(){
    frame=0;
    if(!track.classList.contains('is-scrubbing')||!Number.isFinite(video.duration)||video.seeking)return;
    const top=parseFloat(getComputedStyle(stage).top);
    const travel=Math.max(1,track.offsetHeight-stage.offsetHeight);
    const progress=Math.max(0,Math.min(1,(top-track.getBoundingClientRect().top)/travel));
    const target=progress*Math.max(0,video.duration-.04);
    if(Math.abs(video.currentTime-target)>.04)video.currentTime=target;
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(scrub);}
  function updateMode(){
    const active=mode.matches&&!reduced.matches&&!manual;
    track.classList.toggle('is-scrubbing',active);
    video.controls=!active;
    ui.hidden=!active;
    if(active){
      prepareClip();
      schedule();
    }
  }
  async function prepareClip(){
    if(!nearby||loading||video.src.startsWith('blob:'))return;
    loading=true;
    // A local preview server may deliver the clip without byte-range support.
    try{
      const response=await fetch(video.src);
      if(!response.ok)throw new Error('Launch clip unavailable');
      const clip=await response.blob();
      if(!manual&&track.classList.contains('is-scrubbing')){
        video.src=URL.createObjectURL(clip);
        video.preload='auto';
      }
    }catch{
      manual=true;
      updateMode();
    }finally{
      loading=false;
    }
  }
  new IntersectionObserver(([entry], observer)=>{
    if(!entry.isIntersecting)return;
    observer.disconnect();
    nearby=true;
    if(track.classList.contains('is-scrubbing'))prepareClip();
    else video.preload='metadata';
  },{rootMargin:'250px'}).observe(track);
  ui.querySelector('[data-film-play]').addEventListener('click',()=>{
    manual=true;
    updateMode();
    video.scrollIntoView({block:'nearest',behavior:'instant'});
    video.focus({preventScroll:true});
    video.currentTime=0;
    video.play().catch(()=>{});
  });
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  video.addEventListener('loadedmetadata',schedule);
  video.addEventListener('seeked',schedule);
  video.addEventListener('play',()=>{manual=true;updateMode();});
  mode.addEventListener('change',updateMode);
  reduced.addEventListener('change',updateMode);
  updateMode();
});
const sculpture=document.querySelector('#sculpture');
if(sculpture)startSculpture(sculpture,ambientMotion);
const constellation=document.querySelector('#constellation');if(constellation)startConstellation(constellation,ambientMotion);

const revealTargets=[...document.querySelectorAll('.intro-section > div, .section-heading > h2, .section-heading > p, .work-intro, .work-item, .code-section > div, .syntax-top, .syntax-stage > h2, .journey-entry, .beyond-section h2, .team-photo, .beyond-links > a, .now-section > *, .contact-top, .contact-section h2, .contact-bottom')];
if(revealTargets.length&&'IntersectionObserver' in window){
  const revealObserverTargets=new Map();
  let projectOrder=0;
  revealTargets.forEach(target=>{
    target.classList.add('scroll-reveal');
    if(target.matches('.section-heading > h2, .syntax-stage > h2, .beyond-section h2, .contact-section h2'))target.classList.add('scroll-headline');
    if(target.matches('.work-item'))target.style.setProperty('--reveal-delay',`${projectOrder++*80}ms`);
    const observerTarget=target.classList.contains('scroll-headline')?target.parentElement:target;
    const targets=revealObserverTargets.get(observerTarget)||[];
    targets.push(target);
    revealObserverTargets.set(observerTarget,targets);
  });
  const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){revealObserverTargets.get(entry.target).forEach(target=>target.classList.add('is-revealed'));revealObserver.unobserve(entry.target);}
  }),{threshold:0,rootMargin:'0px 0px -5% 0px'});
  function updateReveals(){
    document.documentElement.classList.toggle('has-scroll-reveals', !reduced.matches);
    if(reduced.matches)revealObserver.disconnect();
    else for(const [target, children] of revealObserverTargets){
      if(children.some(child=>!child.classList.contains('is-revealed')))revealObserver.observe(target);
    }
  }
  reduced.addEventListener('change',updateReveals);
  updateReveals();
}

function workURL(href, filter) {
  const url = new URL(href, location.href);
  if (filter === 'All') url.searchParams.delete('work');
  else url.searchParams.set('work', filter);
  return url;
}

const initialFilter = new URL(location.href).searchParams.get('work');
const gallery = document.querySelector('.work-gallery');
if (gallery) {
  const views = gallery.querySelector('.trace-views');
  if (views) {
    const buttons = [...views.querySelectorAll('button')];
    views.hidden = false;
    for (const button of buttons) {
      button.addEventListener('click', () => {
        for (const option of buttons) {
          option.setAttribute('aria-pressed', String(option === button));
          document.getElementById(option.getAttribute('aria-controls')).hidden = option !== button;
        }
      });
    }
  }
  const items = [...gallery.querySelectorAll('.work-item')];
  const buttons = [...document.querySelectorAll('[data-filter]')];
  const status = document.querySelector('#project-count');
  const empty = document.querySelector('.work-empty');
  const searchIndex = items.map(item => item.textContent.toLowerCase());
  let currentFilter = 'All', terms = [];
  const movePill = installWorkTools(items, value => {
    terms = value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    showWork(currentFilter);
  });

  function showWork(filter, animate = false) {
    currentFilter = filter;
    const positions = animate && !reduced.matches
      ? new Map(items.map(item => [item, item.getBoundingClientRect()]))
      : null;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    movePill(animate);
    gallery.classList.toggle('is-filtered', filter !== 'All' || terms.length > 0);
    let count = 0;
    items.forEach((item, index) => {
      const matchesCategory = filter === 'All' || item.dataset.categories.split(' ').includes(filter);
      item.hidden = !matchesCategory || !terms.every(term => searchIndex[index].includes(term));
      if (!item.hidden) count++;
    });
    empty.hidden = count > 0;
    status.textContent = `${count} project${count === 1 ? '' : 's'}`;
    for (const link of gallery.querySelectorAll('a[href^="/projects/"]')) {
      const url = workURL(link.href, filter);
      link.setAttribute('href', url.pathname + url.search + url.hash);
    }
    if (positions) {
      for (const item of items.filter(item => !item.hidden)) {
        const previous = positions.get(item);
        if (!previous.height) continue;
        const next = item.getBoundingClientRect();
        const shift = Math.max(-24, Math.min(24, previous.top - next.top));
        item.animate([
          { transform: `translateY(${shift}px)`, opacity: .6 },
          { transform: 'none', opacity: 1 }
        ], { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
    }
  }

  if (buttons.some(button => button.dataset.filter === initialFilter)) showWork(initialFilter);
  window.addEventListener('popstate', () => {
    const filter = new URL(location.href).searchParams.get('work');
    showWork(buttons.some(button => button.dataset.filter === filter) ? filter : 'All');
  });
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      showWork(filter, true);
      const url = workURL(location.href, filter);
      url.hash = 'work';
      history.replaceState(history.state, '', url);
      if (button.closest('.constellation-section')) {
        document.querySelector('.work-toolbar button[aria-pressed="true"]').focus({ preventScroll: true });
        document.querySelector('#work-title').scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
      }
    });
  }
}

const returnLinks = document.querySelectorAll('.case-page .back-link, body:has(.case-page) nav a[href="/#work"]');
if (initialFilter) {
  returnLinks.forEach(link => { link.href = workURL(link.href, initialFilter); });
}

const journey=document.querySelector('.journey-layout');
if(journey){
  const groups=[...document.querySelectorAll('[data-year]')],yearDisplay=document.querySelector('.active-year'),bar=document.querySelector('.journey-progress>span');
  let geometry=[],top=0,bottom=0,queued=false;
  function measure(){geometry=groups.map(group=>({year:group.dataset.year,top:group.getBoundingClientRect().top+scrollY}));top=journey.getBoundingClientRect().top+scrollY;bottom=top+journey.offsetHeight-innerHeight*.5;update();}
  function update(){queued=false;const position=scrollY+innerHeight*.35;let current=geometry[0]?.year;for(const group of geometry)if(position>=group.top)current=group.year;
    if(current && yearDisplay.textContent!==current){yearDisplay.textContent=current;if(!reduced.matches)yearDisplay.animate([{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,easing:'ease-out'});}
    document.querySelectorAll('.year-link').forEach(link=>{const active=link.getAttribute('href')==='#year-'+current;link.classList.toggle('is-active',active);if(active)link.setAttribute('aria-current','true');else link.removeAttribute('aria-current');});
    bar.style.transform=`scaleX(${Math.max(0,Math.min(1,(position-top)/Math.max(1,bottom-top)))})`;
  }
  window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(update);}},{passive:true});
  new ResizeObserver(measure).observe(document.body);document.fonts.ready.then(measure);measure();
  const entries=new IntersectionObserver(items=>items.forEach(item=>item.target.classList.toggle('is-current',item.isIntersecting)),{rootMargin:'-15% 0px -30% 0px'});document.querySelectorAll('.journey-entry').forEach(entry=>entries.observe(entry));
}

const time=document.querySelector('#local-time');if(time)time.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}).format(new Date())+' IST';

async function populateRemoteContent(){
const [profile,github]=await Promise.all([getJSON('data/profile.json',{}),getJSON('data/github.json',{repos:[]})]);
const nowMount=document.querySelector('#now-content');
if(nowMount){const now=await getNow(profile.nowCsvUrl);if(now.items?.length){nowMount.replaceChildren();const item=now.items[0],title=document.createElement('strong'),status=document.createElement('p');title.textContent=item.title;status.textContent=item.status;nowMount.append(title,status);}}
const latest=document.querySelector('#latest-commit');if(latest&&github.latestCommit){latest.href=safeURL(github.latestCommit.url)||profile.github;latest.querySelector('span').textContent=`Latest public commit · ${github.latestCommit.repo}`;latest.querySelector('strong').textContent=github.latestCommit.message;}
const formMount=document.querySelector('#contact-form-mount');
if(formMount && profile.contactEndpoint && safeURL(profile.contactEndpoint)){
  formMount.innerHTML='<form class="contact-form"><label for="sender-name">Name</label><input id="sender-name" name="name" autocomplete="name" required maxlength="100"><label for="sender-email">Email</label><input id="sender-email" name="email" type="email" autocomplete="email" required maxlength="254"><label for="sender-message">Message</label><textarea id="sender-message" name="message" required minlength="10" maxlength="4000"></textarea><div class="honeypot" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div><p class="small">Your name, email and message are sent to my private inbox spreadsheet so I can reply.</p><button type="submit">Send message</button><p class="form-status" role="status"></p></form>';
  const form=formMount.querySelector('form');form.addEventListener('submit',async event=>{event.preventDefault();if(!form.reportValidity())return;const button=form.querySelector('button'),status=form.querySelector('.form-status');button.disabled=true;button.textContent='Sending message…';status.textContent='';try{await sendMessage(profile.contactEndpoint,Object.fromEntries(new FormData(form)));status.dataset.error='false';status.textContent='Message sent. Thanks for getting in touch.';form.reset();}catch(error){status.dataset.error='true';status.textContent='Action needed. '+error.message;}finally{button.disabled=false;button.textContent='Send message';}});
}

}
populateRemoteContent().catch(()=>{});
const sourceColumns = document.querySelector('.syntax-field')?.querySelectorAll('.code-roll')
  ?? document.querySelector('#case-code')?.content.querySelectorAll('.code-roll')
  ?? [];
const rollingFields = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    target.classList.toggle('is-in-view', isIntersecting);
    if (!isIntersecting || reduced.matches) continue;
    for (const source of target.querySelectorAll('.code-roll')) {
      if (!source.parentElement.classList.contains('code-loop')) loopSource(source);
    }
  }
});
function loopSource(source) {
  const loop = document.createElement('div');
  loop.className = 'code-loop';
  source.replaceWith(loop);
  loop.append(source, source.cloneNode(true));
}

const hosts = document.querySelectorAll('.hero-stage, #work .section-heading, .constellation-intro, .journey-section .section-heading, .contact-section, .case-heading');
hosts.forEach((host, index) => {
  const column = sourceColumns[index % sourceColumns.length];
  if (!column) return;
  const field = document.createElement('div');
  field.className = 'code-ambient';
  field.setAttribute('aria-hidden', 'true');
  field.inert = true;
  const source = column.cloneNode(false);
  // Shorter sections only need enough rows to cover their visible height.
  for (const row of Array.from(column.children).slice(0, 32)) source.append(row.cloneNode(true));
  host.classList.add('code-host');
  field.append(source);
  host.prepend(field);
  rollingFields.observe(field);
});
reduced.addEventListener('change', () => {
  for (const field of document.querySelectorAll('.code-ambient, .syntax-stage')) {
    rollingFields.unobserve(field);
    rollingFields.observe(field);
  }
});

const syntaxStage=document.querySelector('.syntax-stage');
if(syntaxStage){
  rollingFields.observe(syntaxStage);
  let x=0,y=0,frame=0;
  function updateBackground(){
    frame=0;
    syntaxStage.style.setProperty('--syntax-x',`${x}px`);
    syntaxStage.style.setProperty('--syntax-y',`${y}px`);
  }
  function scheduleBackground(){if(!frame)frame=requestAnimationFrame(updateBackground);}
  function resetBackground(){x=y=0;scheduleBackground();}
  syntaxStage.addEventListener('pointermove',event=>{
    if(reduced.matches||event.pointerType==='touch')return;
    const rect=syntaxStage.getBoundingClientRect();
    x=((event.clientX-rect.left)/rect.width-.5)*42;
    y=((event.clientY-rect.top)/rect.height-.5)*30;
    scheduleBackground();
  },{passive:true});
  syntaxStage.addEventListener('pointerleave',resetBackground);
  reduced.addEventListener('change',resetBackground);
}

document.querySelectorAll('[data-gallery]').forEach(gallery=>{
  const slides=[...gallery.querySelectorAll('.journey-slide')],count=gallery.querySelector('.gallery-count');
  const slideGroup=gallery.querySelector('.journey-slides');
  let current=0,fade;
  reduced.addEventListener('change',()=>{if(reduced.matches)fade?.cancel();});
  const show=index=>{
    current=(index+slides.length)%slides.length;
    slides.forEach((slide,i)=>{const active=i===current;slide.classList.toggle('is-active',active);slide.setAttribute('aria-hidden',String(!active));});
    count.textContent=`${String(current+1).padStart(2,'0')} / ${String(slides.length).padStart(2,'0')}`;
    fade?.cancel();
    if (!reduced.matches) {
      fade = slideGroup.animate([{opacity: .68}, {opacity: 1}], {duration: 300, easing: 'ease-out'});
    }
  };
  gallery.querySelector('[data-gallery-prev]').addEventListener('click',()=>show(current-1));
  gallery.querySelector('[data-gallery-next]').addEventListener('click',()=>show(current+1));
});

const surpriseTrigger = document.querySelector('#open-surprise');
const surpriseDialog = document.querySelector('#surprise-dialog');
if (surpriseTrigger && surpriseDialog) {
  const player = surpriseDialog.querySelector('#surprise-video');
  const mount = player.querySelector('.bonus-player');
  const status = surpriseDialog.querySelector('#bonus-status');
  const play = surpriseDialog.querySelector('#play-surprise');
  const label = play.querySelector('span');
  const close = surpriseDialog.querySelector('#close-surprise');
  let deadline, request;
  function reset() {
    clearTimeout(deadline);
    request = undefined;
    play.removeAttribute('aria-disabled');
    mount.replaceChildren();
    player.classList.remove('is-ready');
    player.hidden = true;
    status.textContent = '';
    label.textContent = 'Play bonus track';
  }
  function loadPlayer() {
    if (request) return;
    const frame = document.createElement('iframe');
    request = frame;
    frame.title = 'Rick Astley music video';
    frame.src = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allowFullscreen = true;
    frame.inert = true;
    player.classList.remove('is-ready');
    player.hidden = false;
    play.setAttribute('aria-disabled', 'true');
    status.textContent = 'Loading video player…';
    function finish(success) {
      if (request !== frame) return;
      clearTimeout(deadline);
      request = undefined;
      play.removeAttribute('aria-disabled');
      if (success) {
        frame.inert = false;
        player.classList.add('is-ready');
        label.textContent = 'Reload player';
        status.textContent = '';
      } else {
        mount.replaceChildren();
        player.hidden = true;
        label.textContent = 'Retry player';
        status.textContent = 'The video player could not load. Try again.';
      }
    }
    frame.addEventListener('load', () => finish(true), {once: true});
    frame.addEventListener('error', () => finish(false), {once: true});
    deadline = setTimeout(() => finish(false), 10000);
    mount.replaceChildren(frame);
  }
  surpriseTrigger.addEventListener('click', () => surpriseDialog.showModal());
  play.addEventListener('click', loadPlayer);
  close.addEventListener('click', () => surpriseDialog.close());
  surpriseDialog.addEventListener('click', event => {
    if (event.target === surpriseDialog) surpriseDialog.close();
  });
  surpriseDialog.addEventListener('close', () => {
    reset();
    surpriseTrigger.focus();
  });
}
