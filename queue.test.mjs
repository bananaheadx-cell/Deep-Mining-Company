import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage({viewport:{width:1560,height:1080}})
p.setDefaultTimeout(7000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('deep-mine-v1')))
// The page saves on exit, so swap the save in before the next load starts.
const load=async s=>{
 await p.evaluate(s=>sessionStorage.setItem('seed',JSON.stringify(s)),s)
 await p.reload()
 await p.waitForSelector('#build')
 await p.waitForTimeout(900)
}
await p.addInitScript(()=>{
 const seed=sessionStorage.getItem('seed')
 if(!seed)return
 sessionStorage.removeItem('seed')
 localStorage.setItem('deep-mine-v1',seed)
})
await p.goto(process.env.GAME_URL||pathToFileURL('dist/Deep Mining Company.html').href)
await p.waitForSelector('#build')
await p.click('#skip')
const base=await read()

// A save from before the queue opens with its money, machines and offline pay.
const old={...base,cash:500,crew:1,stamp:Date.now()-600000,freight:{'21,6':12.5},partial:.5}
for(const k of ['goods','dug','hopper','riding','lifted','clock'])delete old[k]
await load(old)
let s=await read()
assert.ok(s.cash>=700&&s.cash<=745,'old save pay '+s.cash)
assert.deepEqual(s.items,base.items)
assert.equal(s.freight,undefined)
await p.waitForTimeout(3000)
await p.screenshot({path:'.test-queue-run.png'})

// Take the last belt away: the machines upstream fill and say why they stopped.
s=await read()
await load({...s,items:s.items.filter(i=>i.x!==14),stamp:Date.now()-600000})
s=await read()
for(const k of ['21,6','19,7','18,7','16,10'])assert.equal(s.goods[k].length,4,k)
await p.screenshot({path:'.test-queue-full.png'})
await p.mouse.click(1050,660)
assert.match(await p.locator('article').innerText(),/สายขาด[\s\S]*4\/4/)
await p.click('#close')
const cash=s.cash
await p.waitForTimeout(1500)
assert.equal((await read()).cash,cash)

// Contents survive a reload, and storing a machine sells them.
await p.reload()
await p.waitForSelector('#build')
await p.waitForTimeout(900)
assert.equal((await read()).goods['16,10'].length,4)
await p.mouse.click(1050,660)
await p.click('#storeOne')
s=await read()
assert.equal(s.cash,cash+4)
assert.equal(s.goods['16,10'],undefined)

// Moving a machine takes its contents along.
await p.mouse.click(1200,460)
await p.click('#relocate')
await p.mouse.click(930,460)
s=await read()
assert.equal(s.goods['19,7'],undefined)
const moved=s.items.find(i=>i.k==='belt')
assert.notEqual(moved.x,19)
assert.equal(s.goods[moved.x+','+moved.y].length,4)
assert.deepEqual(errors,[])
console.log('Queue, pause, reload, store and move passed')
}finally{await browser.close()}
