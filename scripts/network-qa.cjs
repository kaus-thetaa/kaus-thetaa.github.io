const {chromium} = require('playwright');
const {default: Axe} = require('@axe-core/playwright');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:8000/';
const errors = [];

async function run(browser) {
  const context = await browser.newContext({viewport: {width: 1440, height: 900}});
  context.on('page', page => {
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  });
  const page = await context.newPage();
  await page.goto(base + '#work');
  const search = page.locator('.project-search');
  const toggle = page.locator('.search-toggle');
  const input = page.locator('#work-search');
  async function checkWidth(open) {
    await page.waitForTimeout(400);
    const width = (await search.boundingBox()).width;
    assert(open ? width > 140 : width === 44, 'Search width ' + width);
    assert.equal(await toggle.getAttribute('aria-expanded'), String(open));
  }
  await checkWidth(false);
  await toggle.hover();
  await checkWidth(true);
  assert(!await input.evaluate(el => el.matches(':focus')));
  await page.mouse.move(0, 0);
  await checkWidth(false);
  await toggle.click();
  await input.fill('DigiCam');
  assert.equal(await page.locator('.work-item:visible').count(), 1);
  assert.equal(await page.locator('.work-item:visible').getAttribute('data-project'), 'digicam');
  await page.mouse.move(0, 0);
  await checkWidth(true);
  await page.keyboard.press('Escape');
  await checkWidth(false);
  assert(await toggle.evaluate(el => el.matches(':focus')));
  await page.keyboard.press('Enter');
  assert(await input.evaluate(el => el.matches(':focus')));
  await page.keyboard.press('Tab');
  await checkWidth(false);
  const screenshot = page.locator('.work-lead .product-screen img');
  await screenshot.hover();
  const pointer = page.locator('.pointer-ink');
  await pointer.waitFor({state:'visible'});
  await page.waitForFunction(() => {
    const el = document.querySelector('.pointer-ink');
    return el.getContext('2d').getImageData(el.width/2, el.height/2, 1, 1).data[3] === 255;
  });
  assert.equal(await pointer.evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  await page.mouse.wheel(0, 80);
  await pointer.waitFor({state:'hidden'});
  await page.mouse.move(4, 4, {steps: 10});
  await pointer.waitFor({state:'hidden'});
  const trace = page.getByRole('button', {name:'Trace a search'});
  await trace.focus();
  const height = await page.locator('.lead-visual').evaluate(el => el.offsetHeight);
  await page.keyboard.press('Enter');
  assert.equal(await trace.getAttribute('aria-pressed'), 'true');
  assert(await page.locator('#ai-trace').isVisible());
  assert(!await screenshot.isVisible());
  assert.equal(await page.locator('.lead-visual').evaluate(el => el.offsetHeight), height);
  await page.getByRole('button', {name:'Screenshot', exact:true}).click();
  assert(await screenshot.isVisible());
  await page.locator('.work-lead').evaluate(el => el.scrollIntoView({behavior:'instant'}));
  await page.waitForTimeout(250);
  await page.evaluate(() => scrollBy({top:-100, behavior:'instant'}));
  await page.locator('.site-header nav.is-returning [aria-current="location"]').waitFor();
  assert.equal(await page.locator('.site-header [aria-current]').textContent(), 'Work');
  await page.getByRole('link', {name:'Map', exact:true}).click();
  await page.waitForTimeout(950);
  const nodes = page.locator('.constellation-node');
  for (const node of await nodes.all()) {
    await node.focus();
    await page.keyboard.press('Enter');
    const preview = page.locator('#network-preview');
    assert(await preview.isVisible());
    assert.equal(await preview.locator('.action-link').getAttribute('href'), await node.getAttribute('href'));
    await preview.locator('.network-back').evaluate(el => el.click());
    assert(await node.evaluate(el => el.matches(':focus')));
  }
  const fields = page.locator('.map-fields button');
  for (const field of await fields.all()) {
    const category = await field.getAttribute('data-filter');
    await field.focus();
    const matched = await page.locator('.constellation-node.is-connected').count();
    assert.equal(matched, await page.locator('.work-item[data-categories~="' + category + '"]').count());
  }
  const audit = await new Axe({page}).include('#network').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  assert.deepEqual(audit.violations.map(v => [v.id, v.nodes.map(n => n.target)]), []);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.mouse.move(40, 260, {steps: 8});
  assert(!await pointer.isVisible());
  const canvas = page.locator('#constellation');
  await page.waitForTimeout(300);
  const before = await canvas.evaluate(el => el.toDataURL());
  await page.waitForTimeout(400);
  assert.equal(await canvas.evaluate((el, previous) => el.toDataURL() === previous, before), true);
  for (const width of [320, 360, 390, 700, 768, 901, 1024, 1440]) {
    await page.setViewportSize({width, height: 900});
    await toggle.click();
    await checkWidth(true);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
    assert(await page.evaluate(() => [...document.querySelectorAll('.site-header a,.work-tools button, .constellation-node')].every(n => n.getBoundingClientRect().right <= innerWidth)), 'Edge at ' + width);
    await page.keyboard.press('Escape');
  }
  const mobile = await browser.newPage({isMobile: true, hasTouch: true, viewport:{width:390,height:844}});
  await mobile.goto(base + '#work');
  await mobile.locator('.search-toggle').tap();
  assert(await mobile.locator('#work-search').evaluate(el => el.matches(':focus')));
  await mobile.locator('#work-title').tap();
  assert.equal(await mobile.locator('.search-toggle').getAttribute('aria-expanded'), 'false');
  assert.equal(await mobile.locator('.pointer-ink').count(), 0);
  await mobile.getByRole('button', {name:'Trace a search'}).tap();
  assert(await mobile.locator('#ai-trace').isVisible());
  await mobile.getByRole('button', {name:'Screenshot', exact:true}).tap();
  assert(await mobile.locator('#ai-screen').isVisible());
  assert.deepEqual(errors, []);
  console.log('Search, project previews, field connections, accessibility, reduced motion and viewport checks passed.');
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH, args: ['--no-sandbox']});
  try { await run(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
