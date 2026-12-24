import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
for(const mobile of [false,true]){
const width=mobile?390:1560,height=mobile?844:1080
const p=await b.newPage({viewport:{width,height},hasTouch:true})
p.setDefaultTimeout(7000)
const errors=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
const tap=async(x,y)=>mobile?p.touchscreen.tap(x,y):p.mouse.click(x,y)
const click=async s=>mobile?p.tap(s):p.click(s)
const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('deep-mine-v1')))
const show=async n=>p.screenshot({path:'.test-t'+width+n+'.png'})
await p.goto(process.env.GAME_URL||pathToFileURL('dist/Deep Mining Company.html').href)
await p.waitForSelector('#lesson')
await p.waitForTimeout(450)
await show(1)
if(!mobile)await tap(210,610)
else await tap(110,481)
await p.waitForFunction(()=>document.querySelector('#lesson').textContent.startsWith('2/'))
await click('#ore')
await click('#sell')
await click('#up-pick')
await click('#crew')
await click('#up-crew')
await show(6)
assert.equal((await save()).tutorial,5)
for(const [x,y] of [[1350,420],[1200,450],[1110,510],[1050,660],[900,690],[600,420]]){
 if(mobile)await tap(195,Math.min(422,y*.85))
 else await tap(x,y<540?y:y-110)
 await p.waitForTimeout(180)
}
console.log(width,(await save()).tutorial)
await show(8)
assert.equal((await save()).tutorial,8)
await click('#close')
await p.waitForTimeout(400)
await show(9)
if(!mobile){
 await p.keyboard.down('d')
 await p.waitForTimeout(850)
 await p.keyboard.up('d')
 assert.equal(await p.locator('canvas').getAttribute('data-cell'),'6')
 await tap(610,681)
 await p.waitForTimeout(600)
 assert.equal(await p.locator('canvas').getAttribute('data-cell'),'7')
 await p.mouse.move(1340,420)
 await p.waitForSelector('#hint:not(:empty)')
 assert.match(await p.locator('#hint').innerText(),/สว่าน/)
 await tap(1340,420)
 await p.waitForSelector('#upgradeMachine')
 await click('#upgradeMachine')
 await click('#close')
 assert.equal((await save()).items[0].level,2)
}
const before=await save()
await click('#help')
await click('#replay')
await p.waitForSelector('#lesson')
await click('#skip')
await p.waitForSelector('#paths')
assert.deepEqual((await save()).items,before.items)
assert.ok((await save()).cash>=before.cash)
assert.deepEqual(errors,[])
await p.close()
}
}finally{await b.close()}

