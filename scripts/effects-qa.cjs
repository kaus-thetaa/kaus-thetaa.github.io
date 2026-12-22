const {chromium}=require('playwright');
const {default:AxeBuilder}=require('@axe-core/playwright');
const assert=require('node:assert/strict');
const projects=[
  ...require('../data/projects.json').projects,
  ...require('../data/project-additions.json').projects,
];
const mlProjects=projects.filter(project=>project.category.includes('ML')).length;

(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/opt/google/chrome/chrome',args:['--no-sandbox','--enable-unsafe-swiftshader']});const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8000/');await page.locator('#hero-title.particle-title-active').waitFor();assert(await page.locator('#hero-title').isVisible());assert.equal(await page.locator('#hero-title').evaluate(title=>getComputedStyle(title).color),'rgba(0, 0, 0, 0)','solid title should stay hidden during particle intro');
assert.equal(await page.locator('.signal-bubble, .motion-toggle').count(),0);
await page.locator('.hero-stage').scrollIntoViewIfNeeded();
const particleCanvas=page.locator('.particle-name');
await page.locator('.particle-name.is-visible').waitFor();
const firstScatter=await particleCanvas.evaluate(canvas=>canvas.toDataURL());
await page.waitForTimeout(650);
assert.notEqual(await particleCanvas.evaluate(canvas=>canvas.toDataURL()),firstScatter,'intro particles should assemble into the name');
await page.waitForTimeout(1200);
const particleRest=await particleCanvas.evaluate(canvas=>canvas.toDataURL());
assert.equal(await particleCanvas.evaluate(canvas => getComputedStyle(canvas).opacity), '1', 'The name should stay in particles after assembly');
assert.equal(await page.locator('#hero-title').evaluate(title => getComputedStyle(title).color), 'rgba(0, 0, 0, 0)');
const particleColors=await particleCanvas.evaluate(canvas=>{
  const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  const canvasBounds=canvas.getBoundingClientRect(),periodBounds=document.querySelector('.title-period').getBoundingClientRect();
  const scale=canvas.width/canvasBounds.width;
  const swatch=document.createElement('canvas').getContext('2d');
  swatch.fillStyle=getComputedStyle(document.querySelector('.hero-sculpture canvas')).color;
  swatch.fillRect(0,0,1,1);
  const [red,greenChannel,blue]=swatch.getImageData(0,0,1,1).data;
  let green=0,other=0,outsidePeriod=0;
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<128)continue;
    const isGreen=Math.abs(data[i]-red)<=4&&Math.abs(data[i+1]-greenChannel)<=4&&Math.abs(data[i+2]-blue)<=4;
    if(!isGreen){other++;continue;}
    green++;
    const x=canvasBounds.left+(i/4%canvas.width)/scale,y=canvasBounds.top+Math.floor(i/4/canvas.width)/scale;
    if(x<periodBounds.left-4||x>periodBounds.right+4||y<periodBounds.top-4||y>periodBounds.bottom+4)outsidePeriod++;
  }
  return{green,other,outsidePeriod};
});
assert(particleColors.green>0&&particleColors.other>0&&particleColors.outsidePeriod===0,'only the title period should be theme green');
const titleBox=await page.locator('#hero-title').boundingBox();
await page.mouse.move(titleBox.x+titleBox.width*.18,titleBox.y+titleBox.height*.48,{steps:10});
await page.mouse.move(titleBox.x+titleBox.width*.82,titleBox.y+titleBox.height*.52,{steps:14});
await page.waitForTimeout(220);
assert.notEqual(await particleCanvas.evaluate(canvas=>canvas.toDataURL()),particleRest);
await page.waitForTimeout(1000);
assert.equal(await particleCanvas.evaluate(canvas=>canvas.toDataURL()),particleRest);
await page.locator('.constellation-stage').scrollIntoViewIfNeeded();const networkBox=await page.locator('.constellation-stage').boundingBox(),networkNode=page.locator('.constellation-node').first();const nodeBefore=await networkNode.evaluate(node=>node.getBoundingClientRect().x);await page.mouse.move(networkBox.x+networkBox.width*.17,networkBox.y+networkBox.height*.29,{steps:10});await page.waitForTimeout(300);const nodeAfter=await networkNode.evaluate(node=>node.getBoundingClientRect().x);assert.notEqual(nodeAfter,nodeBefore);
assert.equal(await page.locator('#network-pulse').count(),0);
assert.equal(await page.locator('.work-item').count(),projects.length);await page.locator('.about-portrait').scrollIntoViewIfNeeded();await page.waitForSelector('.liquid-portrait');const box=await page.locator('.about-portrait img').boundingBox();await page.mouse.move(box.x+40,box.y+50);await page.mouse.move(box.x+150,box.y+180,{steps:12});await page.waitForTimeout(500);await page.screenshot({path:'artifacts/effects-portrait.png'});
await page.getByRole('button',{name:'Machine learning',exact:true}).click();assert.equal(await page.locator('.work-item:visible').count(),mlProjects);await page.locator('[data-filter="All"]').click();
for(const width of [360,768,1440]){await page.setViewportSize({width,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
for(const el of await page.locator('.scroll-reveal').all())await el.scrollIntoViewIfNeeded();await page.waitForTimeout(1000);const axe=await new AxeBuilder({page}).exclude('.syntax-field').withTags(['wcag2a','wcag2aa']).analyze();console.log('Accessibility:',axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})));
await page.emulateMedia({reducedMotion:'reduce'});await page.reload();assert(await page.locator('.scroll-film').evaluate(v=>v.controls));assert.equal(await page.locator('.liquid-portrait').count(),0);
const fallback=await browser.newPage({viewport:{width:360,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true});await fallback.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:original.call(this,type,...args);};});await fallback.goto('http://127.0.0.1:8000/');await fallback.waitForTimeout(3200);await fallback.locator('.about-portrait').scrollIntoViewIfNeeded();assert(await fallback.locator('.about-portrait img').isVisible());await fallback.waitForSelector('.liquid-portrait');await fallback.evaluate(()=>{const portrait=document.querySelector('.about-portrait');window.scrollTo(0,portrait.getBoundingClientRect().top+scrollY-80);});
await fallback.waitForFunction(() => {
  const portrait = document.querySelector('.about-portrait');
  const photo = portrait.querySelector('img');
  const rect = photo.getBoundingClientRect();
  return rect.top < innerHeight && rect.bottom > 0 && photo.naturalWidth > 0 &&
    getComputedStyle(portrait).clipPath === 'none' && !portrait.querySelector('.portrait-characters');
});
const image=await fallback.locator('.about-portrait img').boundingBox();await fallback.locator('.about-portrait').dispatchEvent('pointermove',{clientX:image.x+image.width/2,clientY:image.y+image.height/2,pointerType:'touch'});await fallback.waitForTimeout(100);assert(await fallback.locator('.liquid-portrait').evaluate(canvas=>canvas.getContext('2d').getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height/2),1,1).data[3]>0));
console.log('Console errors:',errors);assert.equal(errors.length,0);await browser.close();})().catch(e=>{console.error(e);process.exit(1);});
