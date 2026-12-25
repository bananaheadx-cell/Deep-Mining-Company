import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage({viewport:{width:1560,height:1080},hasTouch:true})
await p.goto(pathToFileURL('dist/Deep Mining Company.html').href)
await p.waitForSelector('#build')
await p.click('#skip')
await p.addInitScript(()=>{
 if(sessionStorage.getItem('seed'))return
 sessionStorage.setItem('seed','1')
 const s=JSON.parse(localStorage.getItem('deep-mine-v1'))
 s.cash=2000;s.crew=1;s.stamp-=120000
 localStorage.setItem('deep-mine-v1',JSON.stringify(s))
})
await p.reload()
await p.waitForSelector('#build')
await p.waitForTimeout(800)
const check=async rate=>assert.match(await p.locator('#flow').innerText(),new RegExp(rate))
await check('24.0')
assert.ok(Number((await p.locator('#cash').innerText()).replace(/[^0-9]/g,''))>=2024)
await p.click('#build')
await p.mouse.click(1290,865)
await p.click('#belt')
await p.click('#flip')
for(const x of [1170,1050,930])await p.mouse.click(x,865)
await check('22.2')
await p.click('#generator')
await p.mouse.click(330,365)
await check('30.0')
await p.click('#crew')
await p.click('#up-lift')
await p.click('#close')
await check('54.0')
await p.reload()
await p.waitForSelector('#build')
await check('54.0')
await p.setViewportSize({width:844,height:390})
await p.waitForTimeout(500)
await p.screenshot({path:'.test-landscape.png'})
console.log('Second line, power, lift, offline and reload passed')
}finally{await browser.close()}
