import { chromium } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const studio = resolve(import.meta.dirname, '..')
const output = resolve(studio, '../media/images')
const sources = resolve(studio, '../media/source-html')
mkdirSync(output, { recursive: true })
mkdirSync(sources, { recursive: true })
const uri = (path, mime = 'image/png') => `data:${mime};base64,${readFileSync(join(studio, 'public', path)).toString('base64')}`
const logo = uri('brand/dark.png')
const mark = uri('brand/dark-mark.png')
const display = uri('fonts/display.woff2', 'font/woff2')
const body = uri('fonts/body.woff2', 'font/woff2')
const screen = name => uri(`screens/${name}.png`)
const art = `<svg viewBox="0 0 900 650" xmlns="http://www.w3.org/2000/svg" aria-label="Original travel-plan illustration">
  <defs><linearGradient id="r" x2="1" y2="1"><stop stop-color="#a978ff"/><stop offset=".52" stop-color="#f25caa"/><stop offset="1" stop-color="#ffab59"/></linearGradient></defs>
  <circle cx="430" cy="320" r="244" fill="none" stroke="#a978ff" stroke-opacity=".16"/>
  <circle cx="430" cy="320" r="195" fill="none" stroke="#a978ff" stroke-opacity=".12"/>
  <path d="M124 442 C242 454 266 174 430 203 S583 480 780 257" fill="none" stroke="url(#r)" stroke-width="5" stroke-dasharray="10 13"/>
  <g transform="translate(92 198) rotate(-13 135 145)"><rect width="262" height="294" rx="30" fill="#221b36" stroke="#a978ff" stroke-width="2"/><rect x="26" y="30" width="66" height="7" rx="3" fill="#a978ff"/><path d="M119 101 L142 144 L202 161 L204 178 L145 170 L136 209 L157 220 L156 232 L127 219 L99 232 L97 220 L119 209 L109 170 L54 179 L53 162 L110 144Z" fill="#cdb4ff"/><text x="30" y="266" fill="#eee5fa" font-family="Body,Arial" font-size="24">FLIGHTS</text></g>
  <g transform="translate(324 132) rotate(4 130 147)"><rect width="262" height="294" rx="30" fill="#fff5ed"/><rect x="26" y="30" width="66" height="7" rx="3" fill="#f25caa"/><path d="M63 151 L131 93 L199 151 V210 H63Z" fill="#e8c6d9"/><rect x="111" y="159" width="40" height="51" rx="6" fill="#bd6797"/><text x="30" y="266" fill="#392238" font-family="Body,Arial" font-size="24">STAYS</text></g>
  <g transform="translate(568 245) rotate(13 130 147)"><rect width="262" height="294" rx="30" fill="#392631" stroke="#ffab59" stroke-opacity=".6" stroke-width="2"/><rect x="26" y="30" width="66" height="7" rx="3" fill="#ffab59"/><circle cx="131" cy="119" r="36" fill="#ffca81"/><path d="M57 180 Q90 158 130 178 T204 178 M80 214 Q111 196 143 212 T186 212" fill="none" stroke="#ffab59" stroke-width="11" stroke-linecap="round"/><text x="30" y="266" fill="#fff0dc" font-family="Body,Arial" font-size="24">ACTIVITIES</text></g>
  <path d="M712 79 Q721 121 762 131 Q721 142 712 184 Q702 142 662 131 Q702 121 712 79Z" fill="#ffcf99"/>
  <circle cx="182" cy="548" r="9" fill="#a978ff"/><circle cx="782" cy="224" r="7" fill="#ffab59"/>
</svg>`
mkdirSync(resolve(output, '../source-art'), { recursive: true })
writeFileSync(resolve(output, '../source-art/travel-plan.svg'), art)
writeFileSync(join(studio, 'public/brand/travel-art.svg'), art)
const wordmark = `<div class="wordmark"><img src="${mark}" alt=""/><b>Caddie</b></div>`
const footer = (light = false) => `<footer class="${light ? 'light' : ''}"><span>OPEN SOURCE · OPTIONAL AI</span><span>github.com/BotleApps/caddie</span></footer>`
const proof = (name, mode = 'full') => `<div class="proof ${mode}"><div class="bar"><i></i><i></i><i></i><span>Caddie / ${name}</span></div><div class="image"><img src="${screen(name)}" alt="Caddie ${name} view with illustrative data"/></div><div class="sample">Illustrative demo data</div></div>`
const crop = (name, x, y, width, height) => `<div class="crop" style="aspect-ratio:${width}/${height}"><img src="${screen(name)}" style="width:${1680 / width * 100}%;left:${-x / width * 100}%;top:${-y / height * 100}%" alt="Caddie ${name} detail"/><span class="sample">Illustrative data</span></div>`

const css = `@font-face{font-family:Display;src:url('${display}');font-weight:100 900}@font-face{font-family:Body;src:url('${body}');font-weight:100 900}
*{box-sizing:border-box}html,body{margin:0}body{background:#100d1b;color:#fff9f4;font-family:Body,Arial,sans-serif}main{width:var(--w);height:var(--h);overflow:hidden;position:relative;padding:var(--pad,72px);background:radial-gradient(ellipse at 84% 6%,#342044 0%,#181123 42%,#100d1b 75%)}
h1,h2,p{margin:0}h1,h2{font-family:Display,Arial,sans-serif;letter-spacing:-.05em;font-weight:700;line-height:.98}h1{font-size:var(--title,92px)}h2{font-size:60px}.accent{color:#ffbc85}.muted{color:#b9abc8}.eyebrow{font-size:20px;letter-spacing:.16em;color:#ccaff4;font-weight:650;text-transform:uppercase}.wordmark{display:flex;gap:12px;align-items:center}.wordmark img{width:64px;height:64px}.wordmark b{font-family:Display;font-size:38px;letter-spacing:-.04em}header{display:flex;justify-content:space-between;align-items:center;margin-bottom:44px}.sub{font-size:30px;line-height:1.35;color:#d4c8de;max-width:750px}.art{width:100%;}.art svg{width:100%;display:block}footer{position:absolute;bottom:42px;left:var(--pad,72px);right:var(--pad,72px);display:flex;justify-content:space-between;gap:20px;border-top:1px solid #ffffff21;padding-top:21px;font-size:17px;color:#b6a9c6}.proof{overflow:hidden;border-radius:22px;border:1px solid #e8ceff45;background:#fbfaf7;box-shadow:0 30px 65px #0006;position:relative}.bar{height:38px;display:flex;gap:6px;align-items:center;padding:0 16px;background:#f0edf2;color:#837889}.bar i{width:7px;height:7px;background:#d8cfdd;border-radius:50%}.bar span{margin-left:12px;font-size:13px}.proof .image img{width:100%;display:block}.sample{position:absolute;bottom:8px;right:12px;background:#fffdf3ed;color:#5e5267;font-size:12px;padding:4px 9px;border-radius:5px}.crop{overflow:hidden;position:relative;background:#f6f5f2;border-radius:18px}.crop img{position:absolute;max-width:none;display:block}.chips{display:flex;gap:12px;flex-wrap:wrap}.chip{border:1px solid #c4a8e04d;color:#f0ddff;padding:12px 19px;border-radius:100px;font-size:22px}.feature{display:flex;flex-direction:column;gap:32px}.feature h1{font-size:90px}.feature .proof{margin-top:10px}.number{color:#ffa75e;font-family:Display;font-size:30px}.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}.step{padding:25px 0;border-top:1px solid #c497e759}.step p{font-size:25px;line-height:1.25;margin-top:13px}.ig .wordmark b{font-size:32px}.ig .eyebrow{font-size:17px}.ig h1{font-size:93px}.ig .sub{font-size:31px;max-width:820px}.ig .body-stack{display:flex;flex-direction:column;gap:30px}.ig .counter{font-size:22px;color:#ccaff4}.ig footer{font-size:16px}.hero-grid{display:grid;grid-template-columns:.83fr 1.25fr;gap:65px;align-items:center;height:720px}.hero-grid .left{display:flex;flex-direction:column;gap:30px}.hero-grid .proof{rotate:-2deg}.hero-grid h1{font-size:103px}.hero-grid .sub{font-size:30px}.hero-grid .art{width:450px;margin-top:-25px;margin-bottom:-55px}.gallery{--pad:48px}.gallery header{margin-bottom:12px}.gallery h1{font-size:60px;max-width:1040px;margin-top:12px}.gallery .proof{width:1174px;margin-top:28px;border-radius:16px}.gallery .proof .image{height:420px;overflow:hidden}.gallery .proof .image img{margin-top:-44px}.gallery footer{display:none}.gallery .caption{font-size:23px;color:#c6b7d5;margin-top:17px}.thumb{--pad:54px}.thumb header{margin-bottom:35px}.thumb .row{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:36px}.thumb h1{font-size:104px}.thumb .right{position:relative}.thumb .right>img{width:290px;display:block;margin:0 auto}.thumb .right .crop{margin-top:-45px;rotate:-5deg;box-shadow:0 16px 40px #0005}.thumb .sub{font-size:25px}.story .body-stack{display:flex;flex-direction:column;gap:45px;padding-top:40px}.story h1{font-size:113px}.story .sub{font-size:40px}.story .art{margin:25px -55px;width:calc(100% + 110px)}.story .big-logo{width:380px;align-self:center}.story footer{bottom:170px;flex-direction:column;font-size:25px;gap:15px}.story{padding-top:110px}.story .cta{font-size:34px;color:#ffd1a7;border-top:1px solid #cf95ef55;padding-top:25px}.original .title{max-width:850px}.original .art{margin:10px -70px;width:calc(100% + 140px)}.original .sub{font-size:32px}.og header{margin-bottom:28px}.og h1{font-size:84px}.og .row{display:grid;grid-template-columns:1.05fr 1fr;gap:30px;align-items:center}.og .art{width:510px}.og footer{bottom:32px;font-size:16px}.release-tag{font-size:16px;border:1px solid #ffffff40;padding:9px 15px;border-radius:100px;color:#ead6ff}.workflow{display:flex;flex-direction:column;gap:38px}.workflow .proof{margin-top:3px}.phone-label{font-size:26px;color:#ffbf8a}.big-statement{font-family:Display;font-size:65px;line-height:1.05;letter-spacing:-.04em}.cover .body-stack{padding-top:165px}.cover h1{font-size:126px}.cover .art{margin-top:75px}.cover .tag{font-size:29px;letter-spacing:.1em;color:#d0b3ed}.cover .wordmark b{font-size:42px}`
const assets = []
function add(name, width, height, cls, content, alt) { assets.push({ name, width, height, cls, content, alt }) }

add('launch-hero',1920,1080,'',`<header>${wordmark}<span class="eyebrow">Meet your trip workbench</span></header><div class="hero-grid"><div class="left"><h1>Less planning.<br><span class="accent">More exploring.</span></h1><p class="sub">From one prompt to a trip<br>you can actually manage.</p><div class="art">${art}</div></div>${proof('trip')}</div>${footer()}`,'Caddie launch hero with trip screenshot and original flight, stay and activity illustration.')
add('launch-square',1080,1080,'original',`<header>${wordmark}<span class="eyebrow">Meet Caddie</span></header><h1 class="title">A real plan.<br><span class="accent">From one prompt.</span></h1><div class="art">${art}</div><p class="sub">Flights. Stays. Days. Together.</p>${footer()}`,'Original Caddie launch artwork with three travel cards connected by a route.')
add('open-graph',1200,630,'og',`<header>${wordmark}<span class="release-tag">OPEN-SOURCE DESKTOP APP</span></header><div class="row"><h1>Your whole trip.<br><span class="accent">Finally together.</span></h1><div class="art">${art}</div></div>${footer()}`,'Caddie link-preview artwork: Your whole trip, finally together.')
add('linkedin-workflow',1200,1400,'',`<header>${wordmark}<span class="eyebrow">One connected workflow</span></header><div class="workflow"><h1>Travel advice.<br><span class="accent">Meet an actual plan.</span></h1><div class="steps"><div class="step"><span class="number">01</span><p>Describe<br>your trip.</p></div><div class="step"><span class="number">02</span><p>Compare<br>your options.</p></div><div class="step"><span class="number">03</span><p>Make it<br>your own.</p></div></div>${proof('trip')}<p class="sub">Your choices connect the budget,<br>itinerary and preparation checklist.</p></div>${footer()}`,'Three-step workflow graphic with a real Caddie trip screenshot.')
add('linkedin-compare',1200,1400,'feature',`<header>${wordmark}<span class="eyebrow">Choose with context</span></header><h1>Three stays.<br><span class="accent">One clearer decision.</span></h1><p class="sub">See the trade-offs together.</p>${crop('compare',675,190,960,560)}<div class="chips"><span class="chip">Price</span><span class="chip">Location</span><span class="chip">Comfort</span><span class="chip">Flexibility</span></div><p class="sub">Pick what fits your trip.<br>Keep the decision editable.</p>${footer()}`,'Screenshot-based stay comparison graphic showing prices and priorities.')
add('linkedin-budget',1200,1400,'feature',`<header>${wordmark}<span class="eyebrow">Keep costs connected</span></header><h1>Choose the trip.<br><span class="accent">See the total.</span></h1><p class="sub">A change of stay should not mean<br>rebuilding your spreadsheet.</p>${crop('budget',535,115,1010,600)}<div class="chips"><span class="chip">Package total</span><span class="chip">Per person</span><span class="chip">Remaining budget</span></div>${footer()}`,'Budget feature graphic with sample package total and cost breakdown.')

for (const [name,title,caption] of [
  ['trip','One workspace. Your whole trip.','Flights, stays, activities and your package budget.'],
  ['compare','Compare the options. Keep the context.','Your priorities, side by side.'],
  ['itinerary','Turn your choices into days.','An editable itinerary, connected to your plan.'],
  ['prepare','Ready means more than booked.','A checklist for what to pack and arrange.']
]) add(`product-hunt-${name}`,1270,760,'gallery',`<header>${wordmark}<span class="eyebrow">Open-source desktop planner</span></header><h1>${title}</h1><p class="caption">${caption}</p>${proof(name)}`,`Product gallery image: ${title}`)

const instagram = [
  ['One prompt.<br><span class="accent">A whole trip.</span>','Meet the open-source desktop planner that puts the pieces together.',`<div class="art">${art}</div>`],
  ['Start with<br><span class="accent">your kind of trip.</span>','Dates. People. Budget. What matters to you.',`${crop('home',475,332,735,192)}<div class="big-statement" style="margin-top:42px">“Four nights in Goa.<br>Beach time.<br>Room to slow down.”</div>`],
  ['Advice becomes<br><span class="accent">an editable plan.</span>','Stops, stays and journey legs have a place.',`${crop('trip',448,137,1173,417)}<div class="steps" style="margin-top:32px"><div class="step"><span class="number">01</span><p>Stops</p></div><div class="step"><span class="number">02</span><p>Options</p></div><div class="step"><span class="number">03</span><p>Your choices</p></div></div>`],
  ['Compare the<br><span class="accent">trade-offs.</span>','Price is only one part of the decision.',crop('compare',698,199,934,685)],
  ['Keep the costs<br><span class="accent">in the picture.</span>','Your budget and itinerary follow your choices.',crop('budget',552,132,971,699)],
  ['Make it<br><span class="accent">your trip.</span>','Optional AI. Manual Classic mode. Local trip storage.',`<img src="${logo}" style="width:330px;align-self:center;margin:15px 0" alt="Magic Cove icon"/><div class="big-statement" style="font-size:49px">Explore the source.<br>Watch the demo.</div><p class="phone-label">github.com/BotleApps/caddie</p>`]
]
instagram.forEach(([title,sub,visual],index)=>add(`instagram-card-${String(index+1).padStart(2,'0')}`,1080,1350,'ig',`<header>${wordmark}<span class="counter">${String(index+1).padStart(2,'0')} / 06</span></header><div class="body-stack"><h1>${title}</h1><p class="sub">${sub}</p>${visual}</div>${footer()}`,`Instagram card ${index+1}: ${title.replace(/<[^>]+>/g,' ')}`))

for (const [i,title,sub,visual] of [
  [1,'Your next trip.<br><span class="accent">Less scattered.</span>','Bring the options into one plan.',`<div class="art">${art}</div>`],
  [2,'Plan the days.<br><span class="accent">Pack the right things.</span>','Keep the practical details connected.',crop('prepare',559,134,995,628)],
  [3,'A little magic.<br><span class="accent">A clearer plan.</span>','Meet Caddie, your open-source desktop trip workbench.',`<img class="big-logo" src="${logo}" alt="Magic Cove icon"/>`]
]) add(`instagram-story-${i}`,1080,1920,'story',`<header>${wordmark}</header><div class="body-stack"><h1>${title}</h1><p class="sub">${sub}</p>${visual}<p class="cta">Explore the project<br>BotleApps/caddie on GitHub</p></div>${footer()}`,`Caddie story ${i}, with a project link space and ${i===2?'packing checklist':'original branded artwork'}.`)

for (const [name,title,tag] of [
  ['youtube-prompt','One prompt.<br><span class="accent">One real plan.</span>','SEE IT COME TOGETHER'],
  ['youtube-choice','AI helps.<br><span class="accent">You decide.</span>','CADDIE PRODUCT DEMO']
]) add(name,1280,720,'thumb',`<header>${wordmark}<span class="eyebrow">${tag}</span></header><div class="row"><h1>${title}</h1><div class="right"><img src="${logo}" alt="Magic Cove icon"/>${crop(name==='youtube-choice'?'compare':'trip',520,260,990,445)}</div></div><p class="sub" style="margin-top:27px">Open-source desktop trip planning</p>`,`${tag}. Large Caddie icon with a product detail.`)
for (const [name,title,tag] of [
  ['reel-cover-prompt','Type the trip.<br><span class="accent">Watch it take shape.</span>','PROMPT → PLAN'],
  ['reel-cover-options','Too many tabs?<br><span class="accent">Meet one plan.</span>','MEET CADDIE']
]) add(name,1080,1920,'story cover',`<header>${wordmark}</header><div class="body-stack"><span class="tag">${tag}</span><h1>${title}</h1><div class="art">${art}</div></div>${footer()}`,`Vertical video cover: ${title.replace(/<[^>]+>/g,' ')}`)

const browser = await chromium.launch({ headless: true })
try {
  for (const asset of assets) {
    const refinements = `.original .art{width:760px;max-width:100%;margin:0 auto -30px}.workflow .proof .image{height:460px;overflow:hidden}.workflow .sub{font-size:28px}.feature{gap:26px}.feature header{margin-bottom:4px}.thumb h1{font-size:90px}.thumb .right>img{width:250px}.thumb .right .crop{margin-top:-65px}`
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Caddie — ${asset.name}</title><style>${css}${refinements}</style></head><body><main class="${asset.cls}" style="--w:${asset.width}px;--h:${asset.height}px">${asset.content}</main></body></html>`
    writeFileSync(join(sources, `${asset.name}.html`), html)
    const page = await browser.newPage({ viewport: { width: asset.width, height: asset.height }, deviceScaleFactor: 1 })
    await page.setContent(html)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0))
    const collisions = await page.evaluate(() => {
      const footer = document.querySelector('footer')?.getBoundingClientRect()
      const bottom = footer?.height ? footer.top - 12 : innerHeight - 22
      return [...document.querySelectorAll('h1,.sub,.chips,.big-statement,.cta')].filter(el => el.getBoundingClientRect().bottom > bottom).map(el => el.textContent.trim())
    })
    if (collisions.length) throw new Error(`${asset.name}: content overlaps the safe area: ${collisions.join(' / ')}`)
    await page.screenshot({ path: join(output, `${asset.name}.png`) })
    await page.close()
    console.log(`Image: ${asset.name} (${asset.width}×${asset.height})`)
  }
} finally { await browser.close() }
writeFileSync(resolve(output, '../images.json'), JSON.stringify(assets.map(({name,width,height,alt})=>({file:`images/${name}.png`,width,height,alt})),null,2))
