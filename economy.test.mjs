import assert from 'node:assert/strict'
import {fresh,production,accrue} from './src/economy.ts'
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
assert.equal(accrue(s,24,s.stamp+60000),24)
assert.equal(accrue(s,24,s.stamp+24*3600000),24*480)
assert.equal(accrue(s,24,s.stamp),0)
console.log('Economy checks passed')
