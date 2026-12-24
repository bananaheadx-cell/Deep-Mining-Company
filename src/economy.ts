export type Item={k:string,x:number,y:number,flip:boolean,level?:number}
export const sizes:Record<string,number[]>={drill:[3,2],belt:[2,1],'bucket-gold':[1,3],generator:[2,2],furnace:[3,2]}
export const cost:Record<string,number>={drill:250,belt:20,'bucket-gold':60,generator:100,furnace:180}
export const value=[3,6,12,20,60,160]
export const demand:Record<string,number>={drill:14,belt:2,'bucket-gold':4,generator:0,furnace:12}
export const starter:Item[]=[
 {k:'generator',x:9,y:6,flip:false},{k:'drill',x:21,y:6,flip:false},
 {k:'belt',x:19,y:7,flip:true},{k:'bucket-gold',x:18,y:7,flip:false},
 {k:'furnace',x:16,y:10,flip:false},{k:'belt',x:14,y:11,flip:true}]
export function production(items:Item[],crew:number,lift:number,rocks:Set<string>){
 const power=items.reduce((s,i)=>s+(i.k==='generator'?40*(i.level??1):0),0)
 const routes:{path:Item[],rate:number}[]=[]
 const load=items.reduce((s,i)=>s+demand[i.k],0)
 const efficiency=Math.min(1,power/Math.max(1,load))
 const active=new Set<Item>()
 let lines=0,rate=0
 // Each machine occupies a rectangle. Inspect downstream neighbours only.
 function route(a:Item,seen:Set<Item>):Item[]|null{
  if(seen.has(a))return null
  seen.add(a)
  const [w,h]=sizes[a.k]
  const vertical=a.k==='bucket-gold'
  const left=a.k==='furnace'?a.x>12:a.k==='drill'?!a.flip:a.flip
  const x=left?a.x-1:a.x+w
  const y=a.flip?a.y-1:a.y+h
  if(!vertical&&a.k==='belt'&&(x===12||x===13))return [a]
  for(const next of items){
   if(next.k==='drill'||next.k==='generator')continue
   const [nw,nh]=sizes[next.k]
   const contact=vertical?
    next.y<=y&&y<next.y+nh&&next.x<=a.x&&a.x<next.x+nw:
    next.x<=x&&x<next.x+nw&&next.y<a.y+h&&a.y<next.y+nh
   if(contact){
    const path=route(next,seen)
    if(path)return [a,...path]
   }
  }
  return null
 }
 for(const a of items.filter(i=>i.k==='drill')){
  const face=a.flip?a.x-1:a.x+3
  if(![a.y,a.y+1].some(y=>rocks.has(face+','+y)))continue
  const path=route(a,new Set())
  if(!path)continue
  lines++
  const base=(a.y>=12?30:a.y>=8?20:12)*(path.some(i=>i.k==='furnace')?2:1)
  const bonus=path.reduce((s,i)=>s+((i.level??1)-1)*.2,1)
  routes.push({path,rate:base*bonus})
  if(crew){
   path.forEach(i=>active.add(i))
   rate+=base*bonus
  }
 }
 const capacity=30*lift
 const gross=rate*(1+(crew-1)*.35)
 return {power,load,efficiency,active,lines,capacity,gross,routes,perMinute:Math.min(gross,capacity)*efficiency}
}
export const fresh=()=>({
 tutorial:8,storedLevels:{} as Record<string,number[]>,freight:{} as Record<string,number>,
 cash:0,pick:1,bag:1,crew:0,lift:1,earned:0,mission:0,found:0,partial:0,
 counts:value.map(()=>0),stock:{} as Record<string,number>,
 items:starter.map(i=>({...i})),rocks:{} as Record<string,string>,stamp:Date.now()
})
export type State=ReturnType<typeof fresh>
export function accrue(s:State,rate:number,now:number,routes:{path:Item[],rate:number}[]=[]){
 const dt=Math.max(0,Math.min(8*3600000,now-s.stamp))
 const weight=routes.reduce((sum,r)=>sum+r.rate,0)
 let paid=0
 if(weight){
  // One arrival at the shop pays one coin. Keep each drill's progress when paused.
  for(const r of routes){
   const key=r.path[0].x+','+r.path[0].y
   const before=s.freight[key]??0
   const after=before+s.partial+rate*(r.rate/weight)*dt/60000
   s.partial=0
   paid+=Math.floor(after)-Math.floor(before)
   s.freight[key]=after
  }
 }else{
  const total=s.partial+rate*dt/60000
  paid=Math.floor(total);s.partial=total-paid
 }
 s.cash+=paid;s.earned+=paid;s.stamp=now
 return paid
}
export function roll(depth:number){
 const odds=[[.48,.74,.9,.975,.999],[.28,.53,.78,.93,.995],[.12,.29,.49,.72,.96]][depth-1]
 const r=Math.random()
 const i=odds.findIndex(v=>r<v)
 return i<0?5:i
}
