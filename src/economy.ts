export type Item={k:string,x:number,y:number,flip:boolean,level?:number}
export const sizes:Record<string,number[]>={drill:[3,2],belt:[2,1],'bucket-gold':[1,3],generator:[2,2],furnace:[3,2]}
export const cost:Record<string,number>={drill:250,belt:20,'bucket-gold':60,generator:100,furnace:180}
export const value=[3,6,12,20,60,160]
export const demand:Record<string,number>={drill:14,belt:2,'bucket-gold':4,generator:0,furnace:12}
export const starter:Item[]=[
 {k:'generator',x:9,y:6,flip:false},{k:'drill',x:21,y:6,flip:false},
 {k:'belt',x:19,y:7,flip:true},{k:'bucket-gold',x:18,y:7,flip:false},
 {k:'furnace',x:16,y:10,flip:false},{k:'belt',x:14,y:11,flip:true}]
// Each machine holds ROOM pieces and passes one on after DWELL seconds or less.
export const ROOM=4,HOPPER=8,RIDE=6
const DWELL=2.4,STEP=.1
// A raw piece sells for one coin, a smelted bar for two. t is the machine clock on entry.
export type Piece={bar:boolean,t:number,y?:number}
export type Node={item:Item,key:string,next:number,lift:boolean,sources:number[],rate:number}
export const slot=(i:Item)=>i.x+','+i.y
export const worth=(list:Piece[])=>list.reduce((s,p)=>s+(p.bar?2:1),0)
const depthRate=(a:Item)=>a.y>=12?30:a.y>=8?20:12
export const touches=(a:Item,rocks:Set<string>)=>[a.y,a.y+1].some(y=>rocks.has((a.flip?a.x-1:a.x+3)+','+y))
export function production(items:Item[],crew:number,lift:number,rocks:Set<string>){
 const power=items.reduce((s,i)=>s+(i.k==='generator'?40*(i.level??1):0),0)
 const routes:{path:Item[],rate:number}[]=[]
 const load=items.reduce((s,i)=>s+demand[i.k],0)
 const efficiency=Math.min(1,power/Math.max(1,load))
 const active=new Set<Item>()
 let lines=0,rate=0
 // Each machine occupies a rectangle. Inspect downstream neighbours only.
 function neighbours(a:Item):Item[]|'lift'{
  const [w,h]=sizes[a.k]
  const vertical=a.k==='bucket-gold'
  const left=a.k==='furnace'?a.x>12:a.k==='drill'?!a.flip:a.flip
  const x=left?a.x-1:a.x+w
  const y=a.flip?a.y-1:a.y+h
  if(!vertical&&a.k==='belt'&&(x===12||x===13))return 'lift'
  return items.filter(next=>{
   if(next===a||next.k==='drill'||next.k==='generator')return false
   const [nw,nh]=sizes[next.k]
   return vertical?
    next.y<=y&&y<next.y+nh&&next.x<=a.x&&a.x<next.x+nw:
    next.x<=x&&x<next.x+nw&&next.y<a.y+h&&a.y<next.y+nh
  })
 }
 function route(a:Item,seen:Set<Item>):Item[]|null{
  if(seen.has(a))return null
  seen.add(a)
  const list=neighbours(a)
  if(list==='lift')return [a]
  for(const next of list){
   const path=route(next,seen)
   if(path)return [a,...path]
  }
  return null
 }
 for(const a of items.filter(i=>i.k==='drill')){
  if(!touches(a,rocks))continue
  const path=route(a,new Set())
  if(!path)continue
  lines++
  const base=depthRate(a)*(path.some(i=>i.k==='furnace')?2:1)
  const bonus=path.reduce((s,i)=>s+((i.level??1)-1)*.2,1)
  routes.push({path,rate:base*bonus})
  if(crew){
   path.forEach(i=>active.add(i))
   rate+=base*bonus
  }
 }
 const capacity=30*lift
 const boost=1+(crew-1)*.35
 const gross=rate*boost
 // A broken line still fills up to its last machine, so every machine needs a target.
 const nodes:Node[]=items.filter(i=>i.k!=='generator').map(item=>({item,key:slot(item),next:-1,lift:neighbours(item)==='lift',sources:[],rate:0}))
 const index=new Map(nodes.map((n,i)=>[n.item,i]))
 nodes.forEach((n,i)=>{
  if(n.lift)return
  const next=route(n.item,new Set())?.[1]??(neighbours(n.item) as Item[])[0]
  if(!next)return
  n.next=index.get(next)!
  nodes[n.next].sources.push(i)
 })
 let made=0
 for(const n of nodes){
  const a=n.item
  if(a.k!=='drill'||!touches(a,rocks))continue
  const chain=new Set<Node>()
  for(let at:Node|undefined=n;at&&!chain.has(at);at=nodes[at.next])chain.add(at)
  n.rate=depthRate(a)*[...chain].reduce((s,c)=>s+((c.item.level??1)-1)*.2,1)*boost
  made+=n.rate
 }
 // Downstream machines go first so that a freed slot is refilled in the same step.
 const order:number[]=[]
 const visited=new Set<number>()
 const visit=(i:number)=>{
  if(i<0||visited.has(i))return
  visited.add(i);visit(nodes[i].next);order.push(i)
 }
 nodes.forEach((_,i)=>visit(i))
 // Transport speeds up with demand, leaving the drills and lift to set the pace.
 const dwell=Math.min(DWELL,60*ROOM*.7/Math.max(1,Math.min(made,capacity)))
 const speed=crew&&load?efficiency:0
 return {nodes,order,dwell,speed,power,load,efficiency,active,lines,capacity,gross,routes,perMinute:Math.min(gross,capacity)*efficiency}
}
export const fresh=()=>({
 tutorial:8,storedLevels:{} as Record<string,number[]>,goods:{} as Record<string,Piece[]>,dug:{} as Record<string,number>,
 hopper:[] as Piece[],riding:[] as Piece[],lifted:0,clock:0,
 cash:0,pick:1,bag:1,crew:0,lift:1,earned:0,mission:0,found:0,
 counts:value.map(()=>0),stock:{} as Record<string,number>,
 items:starter.map(i=>({...i})),rocks:{} as Record<string,string>,stamp:Date.now()
})
export type State=ReturnType<typeof fresh>
export type Flow=ReturnType<typeof production>
export function simulate(s:State,f:Flow,now:number){
 const ms=Math.max(0,Math.min(8*3600000,now-s.stamp))
 const steps=Math.floor(ms/1000/STEP+1e-6)
 s.stamp=now-Math.max(0,ms-steps*STEP*1000)
 if(!f.speed)return 0
 const h=STEP*f.speed
 const queues=f.nodes.map(n=>s.goods[n.key]??=[])
 let paid=0
 // The piece that has waited longest goes first, so merging lines share fairly.
 const pull=(sources:number[])=>{
  let best=-1
  for(const i of sources){
   const head=queues[i][0]
   if(head&&s.clock-head.t>=f.dwell-1e-6&&(best<0||head.t<queues[best][0].t))best=i
  }
  if(best<0)return null
  const p=queues[best].shift()!
  if(f.nodes[best].item.k==='furnace')p.bar=true
  p.t=s.clock
  return {p,from:f.nodes[best].item}
 }
 const exits=f.nodes.map((n,i)=>n.lift?i:-1).filter(i=>i>=0)
 for(let n=0;n<steps;n++){
  s.clock+=h
  while(s.riding.length&&s.clock-s.riding[0].t>=RIDE)paid+=worth([s.riding.shift()!])
  s.lifted+=f.capacity/60*h
  while(s.hopper.length&&s.lifted>=worth([s.hopper[0]])){
   const p=s.hopper.shift()!
   s.lifted-=worth([p]);p.t=s.clock;s.riding.push(p)
  }
  if(!s.hopper.length)s.lifted=Math.min(s.lifted,2)
  while(s.hopper.length<HOPPER){
   const got=pull(exits)
   if(!got)break
   got.p.y=got.from.y+sizes[got.from.k][1];s.hopper.push(got.p)
  }
  for(const i of f.order){
   const {sources,rate,key}=f.nodes[i],q=queues[i]
   while(sources.length&&q.length<ROOM){
    const got=pull(sources)
    if(!got)break
    q.push(got.p)
   }
   if(!rate)continue
   let dug=(s.dug[key]??0)+rate/60*h
   while(dug>=1&&q.length<ROOM){q.push({bar:false,t:s.clock});dug--}
   s.dug[key]=Math.min(1,dug)
  }
 }
 s.cash+=paid;s.earned+=paid
 return paid
}
// Storing a machine sells whatever is inside it.
export function empty(s:State,a:Item){
 const paid=worth(s.goods[slot(a)]??[])
 delete s.goods[slot(a)];delete s.dug[slot(a)]
 s.cash+=paid;s.earned+=paid
 return paid
}
export function carry(s:State,from:string,to:string){
 if(from===to)return
 for(const box of [s.goods,s.dug] as Record<string,unknown>[]){
  if(from in box)box[to]=box[from]
  delete box[from]
 }
}
export function roll(depth:number){
 const odds=[[.48,.74,.9,.975,.999],[.28,.53,.78,.93,.995],[.12,.29,.49,.72,.96]][depth-1]
 const r=Math.random()
 const i=odds.findIndex(v=>r<v)
 return i<0?5:i
}
