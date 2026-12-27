from pathlib import Path
from string import Template
import json, html, re

ROOT = Path(__file__).resolve().parent.parent
ESC = html.escape
profile = json.loads((ROOT / 'data/profile.json').read_text())
projects = json.loads((ROOT / 'data/projects.json').read_text())['projects']
projects += json.loads((ROOT / 'data/project-additions.json').read_text())['projects']
timeline = json.loads((ROOT / 'data/timeline.json').read_text())
if any(not p.get('confirmed') or '[verify]' in json.dumps(p) for p in projects):
    raise SystemExit('Confirm or remove unverified projects before rendering.')

def write(path, text):
    dest = ROOT / path
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(text)

ARROW = '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>'
def link(url, label, cls=''):
    return f'<a class="{cls}" href="{ESC(url)}" rel="noopener">{ESC(label)}{ARROW}</a>'

SITE_URL = 'https://kaus-thetaa.github.io'
ASSET_VERSION = 'portfolio-polish-1'
SOCIAL_IMAGE_ALTS = {
    'og.jpg': 'Kaustubh Chaturvedi, machine learning and software. Portfolio and selected work.',
    'ai-os-og.jpg': 'AI-OS project preview',
    'ground-station-og.jpg': 'Ground Station project preview',
    'orbit-gesture-studio-og.jpg': 'ORBIT Gesture Studio project preview',
    'raceline-ai-og.jpg': 'RACELINE AI project preview',
    'veilrelay-og.jpg': 'VeilRelay project preview',
}

def head(title, description, path='/', image='og.jpg', *, noindex=False):
    if image not in SOCIAL_IMAGE_ALTS or not (ROOT / 'assets' / image).is_file():
        image = 'og.jpg'
    url = SITE_URL + path
    case_code = ('<template id="case-code">' + syntax_field((7,)) + '</template>'
                 if path.startswith('/projects/') else '')
    image_url = f'{SITE_URL}/assets/{image}'
    image_alt = ESC(SOCIAL_IMAGE_ALTS[image])
    robots = '<meta name="robots" content="noindex">' if noindex else ''
    research_stylesheet = ('<link rel="stylesheet" href="/css/indiacite.css?v=1">\n'
                           if path in ('/', '/projects/indiacite/') else '')
    return f'''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#111215">
<meta name="color-scheme" content="dark">
<title>{ESC(title)}</title>
<meta name="description" content="{ESC(description)}">
{robots}
<link rel="canonical" href="{url}">
<meta property="og:site_name" content="{ESC(profile['displayName'])}">
<meta property="og:locale" content="en_IN">
<meta property="og:type" content="website">
<meta property="og:title" content="{ESC(title)}">
<meta property="og:description" content="{ESC(description)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{image_url}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{image_alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{ESC(title)}">
<meta name="twitter:description" content="{ESC(description)}">
<meta name="twitter:image" content="{image_url}">
<meta name="twitter:image:alt" content="{image_alt}">
<link rel="icon" href="/assets/favicon.svg?v=kc" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/body.woff2" as="font" type="font/woff2" crossorigin>
<script src="/js/motion-settings.js?v={ASSET_VERSION}"></script>
<link rel="stylesheet" href="/css/tokens.css?v={ASSET_VERSION}">
<link rel="stylesheet" href="/css/style.css?v={ASSET_VERSION}">
<link rel="stylesheet" href="/css/effects.css?v={ASSET_VERSION}-dotted-title">
<link rel="stylesheet" href="/css/interactions.css?v={ASSET_VERSION}">
{research_stylesheet}</head><body><a class="skip-link" href="#main">Skip to content</a>{case_code}'''

def nav():
    return f'''<header class="site-header shell"><a class="brand" href="/" aria-label="KC — Kaustubh Chaturvedi home">K<span>C</span><span class="brand-dot">.</span></a><span class="header-location">Independent mind.<br>Manipal, India <span id="local-time"></span></span><nav aria-label="Main navigation"><a href="/#work">Work</a><a href="/#about">About</a><a href="/#network">Map</a><a href="/#journey">Journey</a><a href="/#contact">Let’s talk {ARROW}</a></nav></header>'''

def footer():
    return f'''<footer class="site-footer shell"><div><span>Kaustubh Chaturvedi</span><span>Made with curiosity & code.</span><button class="surprise-trigger" id="open-surprise" type="button">One more thing?</button></div><div>{link(profile['zanskar'],'Zanskar')}{link(profile['github'],'GitHub')}<a href="#main">Back to top {ARROW}</a></div></footer><dialog class="surprise-dialog" id="surprise-dialog" aria-labelledby="surprise-title"><div class="surprise-dialog__top"><span>Bonus track / no redirects</span><button class="surprise-close" id="close-surprise" type="button" aria-label="Close surprise">×</button></div><div class="surprise-dialog__content"><div class="surprise-poster" aria-hidden="true"><span>♪</span><span>unexpected<br>but not unwelcome</span><i></i></div><div><h2 id="surprise-title">You found the<br><em>bonus track.</em></h2><p>Stay right here. The work will still be waiting when you get back.</p><button class="progress-button" id="play-surprise" type="button"><span>Play bonus track</span></button><p id="bonus-status" class="bonus-status" role="status"></p><div class="surprise-video" id="surprise-video" hidden><div class="bonus-player"></div><div class="video-shimmer" aria-hidden="true"></div></div></div></div></dialog><script type="module" src="/js/app.js?v={ASSET_VERSION}-safari"></script></body></html>'''

def project_image(slug):
    return ROOT/'assets/projects'/f'{slug}.png'

def artwork(p):
    slug=p['slug']
    if slug=='indiacite':
        return (ROOT/'templates/indiacite-card.html').read_text().strip()
    if project_image(slug).is_file():
        extras={'digicam':['digicam-code','digicam-display'],'stockbin':['stockbin-sheet']}.get(slug,[])
        return f'<div class="project-art product-screen"><img src="/assets/projects/{slug}.png" alt="{ESC(p["title"])} project screenshot or prototype" loading="lazy"></div>'+('' if not extras else '<div class="project-evidence">'+''.join(f'<img src="/assets/projects/{name}.png" alt="{ESC(name.replace("-"," "))} development evidence" loading="lazy">' for name in extras)+'</div>')
    labels=''.join(f'<span>{ESC(s)}</span>' for s in p['diagram'])
    if slug=='ai-os':
        art='''<div class="ai-files" aria-hidden="true"><div class="document doc-back"><span>Index</span><i></i><i></i><i></i><b>01—</b></div><div class="document doc-front"><span>Local intelligence</span><strong>Aa</strong><i></i><i></i><small>Your files, understood.</small></div><div class="query-chip">Find it by meaning.<span>Local / private</span></div></div>'''
    elif slug=='orbit-gesture-studio':
        art='''<svg class="orbit-hand" viewBox="0 0 700 500" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1"><ellipse cx="350" cy="255" rx="205" ry="163" transform="rotate(-24 350 255)" opacity=".2"/><ellipse cx="350" cy="255" rx="205" ry="163" transform="rotate(35 350 255)" opacity=".2"/><circle cx="350" cy="255" r="206" opacity=".16"/><path d="M275 418 225 303 172 247 151 211 167 192 195 205 257 259 240 151 232 94 245 78 262 85 278 145 302 228 301 99 301 54 319 42 335 56 339 220 355 110 369 70 387 72 399 90 380 240 410 162 425 141 442 146 447 167 417 299 404 373 368 419Z" stroke-width="2"/><path d="m275 418 27-190 37-8 41 20 37 59-142 119m27-190-45 31-32 44 114-83 29 199 12-179-78-12m-45 31 111 160M302 228l115 71" opacity=".45"/></g><g fill="currentColor"><circle cx="275" cy="418" r="5"/><circle cx="302" cy="228" r="5"/><circle cx="339" cy="220" r="5"/><circle cx="380" cy="240" r="5"/><circle cx="257" cy="259" r="5"/><circle cx="417" cy="299" r="5"/><circle cx="368" cy="419" r="5"/></g></svg><span class="art-word orbit-word" aria-hidden="true">ORBIT</span>'''
    elif slug=='raceline-ai':
        art='''<svg class="race-track" viewBox="0 0 900 530" fill="none" aria-hidden="true"><path d="M200 170C115 60 620 20 690 139S534 255 585 347 280 495 222 384 308 280 200 170Z" stroke="#41443d" stroke-width="68"/><path d="M200 170C115 60 620 20 690 139S534 255 585 347 280 495 222 384 308 280 200 170Z" stroke="#a9b39d" stroke-width="1.5" stroke-dasharray="6 12"/><path d="M200 170C115 60 620 20 690 139S534 255 585 347 280 495 222 384 308 280 200 170Z" stroke="#d8e1cc" stroke-width="1" transform="translate(6 -8)"/><rect x="210" y="175" width="12" height="28" fill="#e2e5dc" transform="rotate(-25 216 189)"/></svg><span class="art-word race-word" aria-hidden="true">Learn.<br>Lap. Repeat.</span>'''
    elif slug=='veilrelay':
        art='''<div class="veil-type" aria-hidden="true"><span>Some things</span><span>stay <i>private.</i></span><div class="redaction"><span>Detected value</span><b>[REDACTED]</b></div></div>'''
    elif slug=='tmit-plotter':
        art='''<div class="plotter-interface" aria-hidden="true"><div class="plotter-top"><span>THRUSTMIT / TELEMETRY</span><span>SIMULATED SIGNAL <i></i></span></div><div class="plotter-readouts"><div><span>ALTITUDE</span><strong>1,284<span>m</span></strong></div><div><span>VELOCITY</span><strong>46.8<span>m/s</span></strong></div><div><span>FLIGHT STATE</span><strong>COAST</strong></div></div><svg class="plotter-chart" viewBox="0 0 760 220" fill="none"><path d="M0 180h760M0 125h760M0 70h760M80 0v220M230 0v220M380 0v220M530 0v220M680 0v220" stroke="currentColor" opacity=".12"/><path d="M0 176C66 176 77 165 118 168S180 155 224 160 273 120 316 136 372 102 416 113 464 70 512 86 570 44 608 54 661 28 760 18" stroke="currentColor" stroke-width="2"/><path d="M0 176C66 176 77 165 118 168S180 155 224 160 273 120 316 136 372 102 416 113 464 70 512 86 570 44 608 54 661 28 760 18V220H0Z" fill="currentColor" opacity=".07"/></svg><div class="plotter-bottom"><span>DISPLAY</span><span>TELEMETRY</span><span>MOTOR TEST</span><span>FILTERS</span></div></div>'''
    else:
        art='''<div class="ground-art" aria-hidden="true"><div class="ground-label"><span>Acquire.</span><span>Understand.</span><span>Act.</span></div><svg viewBox="0 0 900 300" fill="none"><path d="M0 150h900M0 75h900M0 225h900M150 0v300M300 0v300M450 0v300M600 0v300M750 0v300" stroke="currentColor" opacity=".12"/><path d="M0 235h90l18-15 18 20 22-55 22 48 23-130 24 112 22-48 22 24 20-75 25 65 20-132 20 90 25-72 25 80 26-43 25 75 30-30 25 39 30-19 25 48 32-20 30 43 25-15 25 25h130" stroke="currentColor" stroke-width="2"/></svg><strong>Signal to system.</strong></div>'''
    return f'<div class="project-art art-{slug}">{art}<div class="art-caption"><span>{ESC(p.get("visualLabel","Concept study"))}</span><span>{ESC(p["title"])}</span></div></div>'

def project_field(project):
    return next(field for field in ('ML', 'Flight', 'Embedded', 'Software') if field in project['category'])

def project_markup():
    output=[]
    featured=['ai-os','indiacite','digicam','stockbin']
    priority={slug:index for index,slug in enumerate(featured)}
    ordered_projects=sorted(projects,key=lambda p: priority.get(p['slug'],len(featured)))
    for p in ordered_projects:
        slug=p['slug']
        layout='work-lead' if slug==featured[0] else 'work-feature' if slug in priority else 'work-compact'
        if slug=='indiacite':
            layout+=' work-research'
        description={
            'ai-os': 'I paired sentence embeddings and ChromaDB with Phi-3 Mini to search and summarize files offline. You review file changes before they happen.',
        }.get(slug, p['subtitle'])
        project_links=[link(p['repoUrl'],'View repository')]
        if p.get('demo'):
            project_links.insert(0,link(p['demo'],'Live demo'))
        if slug in ('ai-os','indiacite'):
            project_links.insert(0,link(f'/projects/{slug}/','Read case study','work-case-link'))
        actions=''.join(project_links)
        status={'building':'In progress','research':'Research pilot'}.get(p.get('status'),'Ready to explore')
        media=f'''<a class="work-media" href="/projects/{p['slug']}/" aria-label="Explore {ESC(p['title'])}">{artwork(p)}<span class="media-open" aria-hidden="true"><span>Case study</span>{ARROW}</span></a>'''
        if slug == 'ai-os':
            media=Template((ROOT/'templates/search-trace.html').read_text()).substitute(media=media)
        output.append(f'''<article class="work-item {layout}" data-project="{ESC(slug)}" data-field="{project_field(p)}" data-categories="{' '.join(p['category'])}">{media}<div class="work-meta"><div><span class="work-category"><span>{' / '.join(p['category'])}</span> <i>·</i> {status}</span><h3><a href="/projects/{p['slug']}/">{ESC(p['title'])}</a></h3></div><p>{ESC(description)}</p></div><div class="work-actions">{actions}<button class="project-save" type="button" aria-label="Save {ESC(p['title'])}" title="Save {ESC(p['title'])}" aria-pressed="false" hidden><span class="save-heart" aria-hidden="true"></span></button></div></article>''')
    return ''.join(output)

def network_previews():
    previews=[]
    for p in projects:
        slug=ESC(p['slug'])
        visual=f'<img src="/assets/projects/{slug}.png" alt="" decoding="async">' if project_image(p['slug']).is_file() else artwork(p)
        previews.append(f'''<article data-project-preview="{slug}"><div class="network-preview-media" aria-hidden="true">{visual}</div><div class="network-preview-copy"><p class="network-preview-meta">{ESC(' / '.join(p['category']))}</p><h3 tabindex="-1">{ESC(p['title'])}</h3><p>{ESC(p['built'])}</p>{link(f'/projects/{slug}/','Open case study','action-link')}</div></article>''')
    return ''.join(previews)

def timeline_markup():
    groups=[]
    for group in timeline['groups']:
        entries=[]
        for entry in group['entries']:
            if not entry.get('confirmed') or '[verify]' in json.dumps(entry): continue
            e={k:ESC(str(v)) for k,v in entry.items()}
            ongoing=entry['end'] is None
            folder=re.sub(r'[^a-z0-9]+','-',entry['organization'].lower()+'-'+entry['role'].lower()).strip('-')
            media_dir=ROOT/'assets'/'journey'/folder
            media_dir.mkdir(parents=True,exist_ok=True)
            files=sorted(p for p in media_dir.iterdir() if p.suffix.lower() in ['.jpg','.jpeg','.png','.webp','.mp4'])
            image_items=[]
            for item in entry.get('gallery',[]):
                image_items.append({
                    'src':f'/assets/photos/{item["photo"]}.webp',
                    'alt':item['alt'],
                    'caption':item['caption'],
                    'width':int(item['width']),
                    'height':int(item['height']),
                })
            film_items=[]
            for media_file in files:
                src='/'+media_file.relative_to(ROOT).as_posix()
                if media_file.suffix.lower()=='.mp4':
                    if not film_items:
                        caption=re.sub(r'^\d+[-_. ]*','',media_file.stem).replace('-',' ').replace('_',' ').title().replace('Irec','IREC')
                        film_items.append({'src':src,'caption':caption})
                else:
                    image_items.append({
                        'src':src,
                        'alt':f'{entry["organization"]} — {media_file.stem.replace("-"," ").replace("_"," ")}',
                        'caption':media_file.stem.replace('-',' ').replace('_',' ').title(),
                    })
            if not image_items and entry.get('photo'):
                image_items.append({
                    'src':f'/assets/photos/{e["photo"]}.webp',
                    'alt':e['photoAlt'],
                    'caption':e['photoCaption'],
                    'width':1600,
                    'height':1200 if entry['photo']=='thrustmit-rocket' else 900,
                })

            def image_markup(item):
                dimensions=f' width="{item["width"]}" height="{item["height"]}"' if item.get('width') and item.get('height') else ''
                return f'<img src="{ESC(item["src"])}" alt="{ESC(item["alt"])}"{dimensions} loading="lazy" decoding="async">'

            photo=''
            if len(image_items)==1:
                item=image_items[0]
                photo=f'<figure class="journey-photo"><div class="journey-slide-frame">{image_markup(item)}</div><figcaption>{ESC(item["caption"])}</figcaption></figure>'
            elif image_items:
                slides=''.join(
                    f'''<figure class="journey-slide{' is-active' if index==0 else ''}" data-slide="{index}" aria-hidden="{'false' if index==0 else 'true'}"><div class="journey-slide-frame">{image_markup(item)}</div><figcaption>{ESC(item["caption"])}</figcaption></figure>'''
                    for index,item in enumerate(image_items)
                )
                photo=f'''<div class="journey-gallery" data-gallery aria-label="{ESC(entry["organization"])} photographs"><div class="journey-slides">{slides}</div><div class="gallery-controls"><span class="gallery-count" aria-live="polite">01 / {len(image_items):02d}</span><div><button type="button" data-gallery-prev aria-label="Previous photograph">←</button><button type="button" data-gallery-next aria-label="Next photograph">→</button></div></div></div>'''

            films=''.join(
                f'''<figure class="journey-film"><div class="journey-film-track" data-film-track><div class="journey-film-stage"><video class="scroll-film" src="{ESC(item["src"])}" controls muted playsinline preload="none" {'poster="/assets/photos/irec-launch-poster.webp"' if entry['organization']=='thrustMIT' else ''} aria-label="{ESC(entry["organization"])} launch film"></video><div class="film-scrub-ui" hidden><span>Scroll to follow the launch</span><button type="button" data-film-play>Play launch</button></div></div></div><figcaption>{ESC(item["caption"])}</figcaption></figure>'''
                for item in film_items
            )
            media=photo+films
            if entry['organization']=='thrustMIT' and films:
                workbench={'src':'/assets/photos/hardware-lab.webp','alt':'Laptop and development boards on an electronics workbench','width':1600,'height':2134}
                media=f'''<div class="launch-story" id="thrustmit-launch">
                  <figure class="launch-still">{image_markup(workbench)}<figcaption><strong>At the workbench</strong> Embedded systems testing with the code, breadboards and development boards together.</figcaption></figure>
                  <h5>Liftoff at IREC</h5>
                  {films}
                  <figure class="launch-still"><img src="/assets/photos/thrustmit-rocket.webp" width="1600" height="1200" loading="lazy" decoding="async" alt="Kaustubh holding the thrustMIT Vyom rocket at a campus display"><figcaption><strong>With Vyom</strong> At a thrustMIT display.</figcaption></figure>
                  <details class="launch-gallery"><summary>More thrustMIT photos</summary>{photo}</details>
                </div>'''
            if entry.get('moments'):
                thumbs = ''.join(
                    f'<a href="/assets/photos/{ESC(shot["photo"])}.webp"><img loading="lazy" decoding="async" src="/assets/photos/{ESC(shot["photo"])}.webp" alt="{ESC(shot["alt"])}"></a>'
                    for shot in entry['moments']
                )
                media += f'<div class="moments" role="group" aria-label="{e["role"]} photos">{thumbs}</div>'
            org=link(entry['url'],entry['organization']) if entry.get('url') else e['organization']
            anchor = f' id="{e["anchor"]}"' if e.get("anchor") else ""
            entries.append(f'''<li{anchor} class="journey-entry {e.get('emphasis','')}"><div class="journey-date"><time datetime="{e['start']}">{e['dateLabel']}</time>{'<span class="ongoing">Current role</span>' if ongoing else ''}</div><p class="journey-org">{org}</p><h4>{e['role']}</h4><p class="journey-description">{e['description']}</p><span class="journey-category">{e['type']}</span>{media}</li>''')
        year=ESC(group['year'])
        groups.append(f'<section class="journey-year-group" id="year-{year}" data-year="{year}" aria-labelledby="label-{year}"><h3 id="label-{year}">{year}</h3><ol>{"".join(entries)}</ol></section>')
    return ''.join(groups)

sculpture_source=(ROOT/'js/sculpture.js').read_text()
sculpture_excerpt=sculpture_source[sculpture_source.index('  function easeToward'):sculpture_source.index('  function draw')]

syntax_token = re.compile(
    r'(?P<comment>//.*)|(?P<string>[`][^`]*[`]|"[^"]*"|\x27[^\x27]*\x27)'
    r'|(?P<control>\b(?:return|if|for|of|else)\b)'
    r'|(?P<keyword>\b(?:const|let|function|true|false)\b)'
    r'|(?P<number>\b\d+(?:\.\d+)?\b)|(?P<call>\b\w+(?=\())'
    r'|(?P<variable>\b[A-Za-z_]\w*)'
)

def highlight(line):
    parts = []
    end = 0
    for match in syntax_token.finditer(line):
        parts.append(ESC(line[end:match.start()]))
        parts.append(f'<span class="syntax-{match.lastgroup}">{ESC(match.group())}</span>')
        end = match.end()
    return ''.join(parts) + ESC(line[end:])

def syntax_field(offsets=(0, 7, 14, 21)):
    lines = [line.strip() for line in sculpture_source.splitlines()
             if 8 < len(line.strip()) < 100]
    columns = []
    for offset in offsets:
        rows = ''.join('<div class="syntax-line">'+highlight(line)+'</div>'
                       for line in lines[offset:]+lines[:offset])
        columns.append(f'<div class="syntax-column"><div class="code-roll">{rows}</div></div>')
    return ''.join(columns)

context={
 'linkedin_url':ESC(profile['linkedin']),
 'syntax_field':syntax_field(),
 'sculpture_excerpt':'\n'.join(highlight(line.removeprefix('  ')) for line in sculpture_excerpt.rstrip().splitlines()),
 'network_previews':network_previews(),
 'nav':nav(),'footer':footer(),'arrow':ARROW,'project_items':project_markup(),'timeline_groups':timeline_markup(),
 'project_total':len(projects),
 'github':link(profile['github'],'GitHub'),'zanskar':link(profile['zanskar'],'Zanskar'),
 'linkedin':link(profile['linkedin'],'LinkedIn'),'instagram':link(profile['instagram'],'Instagram'),
 'email':ESC(profile['publicEmail']),
 'year_links':''.join(f'<a href="#year-{g["year"]}" class="year-link">{g["year"]}</a>' for g in timeline['groups']),
}
body=Template((ROOT/'templates/home.html').read_text()).substitute(context,zanskar_url=ESC(profile['zanskar']))
for project in projects:
    path = ESC(project['slug'])
    anchor = f'class="constellation-node" href="/projects/{path}/"'
    fields = ESC(' '.join(project['category']))
    body = body.replace(anchor, f'{anchor} data-field="{project_field(project)}" data-categories="{fields}"')
body=body.replace('20261125-5','20261202')
body=body.replace('aria-label="Explore ', 'aria-label="Case study: ')
schema={'@context':'https://schema.org','@type':'Person','name':profile['displayName'],'url':'https://kaus-thetaa.github.io/','email':profile['publicEmail'],'sameAs':[profile['github'],profile['linkedin'],profile['instagram']],'affiliation':{'@type':'CollegeOrUniversity','name':'MIT Manipal'},'description':'Computer Science and Engineering student building AI and software systems.'}
write('index.html',head('Kaustubh Chaturvedi — ML, software & a curious mind','Kaustubh Chaturvedi, CSE student at MIT Manipal. Explore my work in local AI, embedded hardware and inventory software.').replace('</head>','<script type="application/ld+json">'+json.dumps(schema)+'</script></head>')+body)
for p in projects:
    if p['slug']=='indiacite':
        case=Template((ROOT/'templates/indiacite.html').read_text()).substitute(
            headline=ESC(p['subtitle']),
            source=link(p['repoUrl'],'GitHub repository','action-link'),
            log=link(p['sourceUrl'],'Experiment log','action-link'),
            results=link(p['resultsUrl'],'Saved results (CSV)','action-link'),
        )
        write('projects/indiacite/index.html',head(p['title']+' — Kaustubh Chaturvedi',p['problem'],'/projects/indiacite/')+nav()+case+footer())
        continue
    if p['slug']=='ai-os':
        case=Template((ROOT/'templates/ai-os.html').read_text()).substitute(
            artwork=artwork(p), source=link(p['repoUrl'],'View source','action-link'),
            stack=''.join('<li>'+ESC(s)+'</li>' for s in p['stack']),
            contact=link('mailto:'+profile['publicEmail'],'Let’s talk','action-link'),
        )
        write('projects/ai-os/index.html',head(p['title']+' — Kaustubh Chaturvedi',p['problem'],'/projects/ai-os/','ai-os-og.jpg')+nav()+case+footer())
        continue
    write('projects/'+p['slug']+'/index.html',head(p['title']+' — Kaustubh Chaturvedi',p['problem'],'/projects/'+p['slug']+'/',p['slug']+'-og.jpg')+nav()+f'''<main id="main" class="case-page shell" data-field="{project_field(p)}"><a class="back-link" href="/#work">Back to the work</a><header class="case-heading"><span>{' / '.join(p['category'])}</span><h1>{ESC(p['title'])}</h1><p>{ESC(p['subtitle'])}</p></header>{artwork(p)}<div class="case-layout"><article><h2>The problem.</h2><p>{ESC(p['problem'])}</p><h2>What I built.</h2><p>{ESC(p['built'])}</p><p>{ESC(p['detail'])}</p><h2>What it does.</h2><p>{ESC(p['result'])}</p><h2>The constraints.</h2><p>{ESC(p['limit'])}</p><p class="source-note">{link(p['sourceUrl'],'Read the project documentation')}</p></article><aside><h2>Inside the system</h2><ol class="architecture">{''.join('<li>'+ESC(s)+'</li>' for s in p['diagram'])}</ol><p class="small">Conceptual architecture</p><ul class="stack-tags">{''.join('<li>'+ESC(s)+'</li>' for s in p['stack'])}</ul>{link(p['repoUrl'],'View source','action-link')}{link(p['demo'],'Open simulation','action-link') if p.get('demo') else ''}</aside></div><div class="case-next"><h2>Something on your mind?</h2>{link('mailto:'+profile['publicEmail'],'Let’s talk','action-link')}</div></main>'''+footer())
write('404.html',head('Page not found — Kaustubh Chaturvedi','This page could not be found.', '/404.html', noindex=True)+nav()+'<main id="main" class="not-found shell"><span>404</span><h1>A small<br>wrong turn.</h1><a class="action-link" href="/">Back to the portfolio '+ARROW+'</a></main>'+footer())
write('robots.txt','User-agent: *\nAllow: /\nSitemap: https://kaus-thetaa.github.io/sitemap.xml\n')
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>https://kaus-thetaa.github.io'+p+'</loc></url>' for p in ['/']+['/projects/'+p['slug']+'/' for p in projects])+'</urlset>')
