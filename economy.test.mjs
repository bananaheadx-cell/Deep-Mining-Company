import assert from 'node:assert/strict'
import {fresh,production,simulate,empty,carry,slot,worth,ROOM} from './src/economy.ts'
const s=fresh(),rocks=new Set(['24,6','23,15'])
const rate=(items,crew=1,lift=1)=>production(items,crew,lift,rocks).perMinute
assert.equal(rate(s.items),24)
assert.equal(rate(s.items,0),0)
assert.equal(rate(s.items.filter(i=>i.k!=='generator')),0)
assert.equal(rate(s.items.filter(i=>i.k!=='belt')),0)
assert.equal(rate(s.items.filter(i=>i.k!=='bucket-gold')),0)
assert.equal(rate(s.items.map(i=>i.k==='belt'?{...i,flip:false}:i)),0)
assert.equal(rate(s.items,4),30)
assert.equal(rate(s.items,4,2),24*(1+3*.35))
const dual=[...s.items,{k:'drill',x:20,y:14,flip:false},...[14,16,18].map(x=>({k:'belt',x,y:15,flip:true}))]
assert.equal(rate(dual,1,2),40)
const powered=[...dual,{k:'generator',x:2,y:5,flip:false}]
assert.equal(rate(powered),30)
assert.equal(rate(powered,1,2),54)

// Item queue
const minute=60000
const plan=(s,lift=1)=>production(s.items,s.crew,lift,rocks)
const run=(s,ms,lift=1)=>simulate(s,plan(s,lift),s.stamp+ms)
const start=()=>({...fresh(),crew:1})
const inside=s=>Object.values(s.goods).flat().length+s.hopper.length+s.riding.length
const near=(a,b,gap,why)=>assert.ok(Math.abs(a-b)<=gap,why+': '+a+' vs '+b)

const line=start()
assert.equal(run(line,10000),0,'nothing is paid before a piece reaches the shop')
run(line,minute)
near(run(line,60*minute),24*60,4,'starter line')
assert.equal(run(line,0),0)
assert.equal(line.cash,line.earned)

const away=start()
near(run(away,24*60*minute),24*480,20,'offline pay stops at eight hours')

// Small frames and one long jump give the same result.
const frames=start(),jump=start()
frames.stamp=jump.stamp=1e12
const f=plan(frames)
for(let t=0;t<5*minute;t+=16)simulate(frames,f,1e12+t)
simulate(frames,f,1e12+5*minute)
run(jump,5*minute)
assert.equal(frames.cash,jump.cash)

// The simulated rate follows upgrades, crew, lift and power.
for(const items of [base=>base,()=>dual,()=>powered])for(const level of [1,5])for(const crew of [1,4,12])for(const lift of [1,3,12]){
 const s=start();s.crew=crew
 s.items=items(s.items).map(i=>({...i,level}))
 run(s,5*minute,lift)
 const want=plan(s,lift).perMinute
 near(run(s,60*minute,lift)/60,want,want*.01+.1,'level '+level+' crew '+crew+' lift '+lift)
}

// A cut line fills, stops, and resumes with every piece accounted for.
const cut=start()
run(cut,5*minute)
const belt=cut.items.pop(),sold=empty(cut,belt)
assert.ok(sold>=0)
run(cut,30*minute)
const rest=cut.items.filter(i=>i.k!=='generator')
assert.ok(rest.every(i=>cut.goods[slot(i)].length===ROOM),'every machine upstream is full')
const held=inside(cut),cash=cut.cash
assert.equal(run(cut,60*minute),0)
assert.equal(inside(cut),held)
cut.items.push(belt)
assert.ok(run(cut,2*minute)>0)
assert.ok(cut.cash>cash)

// No power freezes the line without losing anything.
const dark=start()
run(dark,5*minute)
const generator=dark.items.shift(),before=JSON.stringify(dark.goods)
assert.equal(run(dark,60*minute),0)
assert.equal(JSON.stringify(dark.goods),before)
dark.items.push(generator)
assert.ok(run(dark,2*minute)>0)

// Contents move with a machine, and are sold when it is stored.
const s2=start()
s2.goods['14,11']=[{bar:true,t:0},{bar:false,t:0}]
carry(s2,'14,11','14,7')
assert.equal(s2.goods['14,11'],undefined)
assert.equal(worth(s2.goods['14,7']),3)
assert.equal(empty(s2,{x:14,y:7}),3)
assert.equal(s2.cash,3)
assert.equal(s2.goods['14,7'],undefined)

// Two lines sharing a full lift both keep moving.
const shared=start();shared.items=dual;shared.crew=12
run(shared,30*minute)
const heads=()=>shared.items.filter(i=>i.k==='belt'&&i.x===14).map(i=>shared.goods[slot(i)][0].t)
const first=heads();run(shared,2*minute)
heads().forEach((t,i)=>assert.ok(t>first[i],'line '+i+' is starved'))
console.log('Economy checks passed')
