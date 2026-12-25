import Phaser from 'phaser'
let english=false
try{english=localStorage.getItem('dmc-lang')==='en'}catch{}
const tr=(th:string,en:string)=>english?en:th
const $ = (s:string)=>document.querySelector<HTMLElement>(s)!
const modal=document.querySelector('dialog')!
const pack=(window as any).pack
const oreNames=['stone','coal','copper','iron','gold','diamond']
const thai=['หิน','ถ่านหิน','ทองแดง','เหล็ก','ทอง','เพชร']
import {sizes,Item,starter,demand,production,fresh,simulate,empty,carry,slot,worth,touches,ROOM,HOPPER,RIDE,roll,value,cost} from './economy'
const labels:Record<string,string>={drill:'สว่าน',belt:'สายพาน','bucket-gold':'ถังยก',generator:'ไฟฟ้า',furnace:'เตาหลอม',move:'ย้าย',remove:'เก็บ'}

type Point={x:number,y:number}
const enLabels:Record<string,string>={drill:'Drill',belt:'Belt','bucket-gold':'Buckets',generator:'Power',furnace:'Furnace',move:'Move',remove:'Store'}
const levels=[240,480,720,960]
const clamp=Phaser.Math.Clamp
const floorAt=(y:number)=>clamp(Math.floor((y-22)/240),0,3)

class Mine extends Phaser.Scene{
 hero!:Phaser.GameObjects.Sprite
 lift!:Phaser.GameObjects.Image
 grid!:Phaser.GameObjects.Graphics
 ghost!:Phaser.GameObjects.Image
 blocks=new Map<string,Phaser.GameObjects.Image>()
 practice=false
 offerLesson=false
 routesOn=false
 uiReady=false
 get stage(){return this.state.tutorial}
 get learning(){return this.stage<8}
 get blueprint(){
  const index=[1,2,3,4,5,0][this.items.length]
  return starter[index]
 }
 beginLesson(){
  this.state=fresh()
  this.state.items=[]
  this.state.tutorial=0
 }
 replay(){
  this.settle()
  location.hash='practice'
  location.reload()
 }
 advance(n:number){
  if(this.stage!==n)return
  this.state.cash+=[20,10,40,50,100,150,200,250][n]
  this.state.tutorial++
  if(!this.learning){
   this.state.mission=4
   this.finishLesson()
   return
  }
  this.settle();this.coach(true)
 }
 finishLesson(skip=false){
  if(this.practice){location.hash='';location.reload();return}
  if(skip)this.state.items=fresh().items
  this.state.tutorial=8
  this.drawMachines()
  this.mode(false);this.coach()
  if(!skip){
   this.routesOn=true
   this.auto=false;this.cx=1010;this.cy=500;this.cameraStep(1)
   this.show(tr('โรงงานเดินเครื่องแล้ว','Production started'),tr('รับ $250 • สายแรกขายได้ $24 ต่อนาที\nแร่ไหลจากสว่าน ผ่านเตา ไปยังลิฟต์ กดเครื่องที่มีกรอบเพื่อดูสถานะ กดแถบไฟเพื่อเช็กกำลังผลิต','+$250 • Your first line earns $24/min.\nFollow the ore through the furnace to the lift. Select any outlined machine to inspect it, or tap power for a summary.'))
  }
 }
 coach(center=false){
  if(!this.uiReady)return
  const n=this.stage
  $('#coach').hidden=!this.learning
  $('#quest').hidden=this.learning
  $('#paths').hidden=this.learning
  $('#paths').textContent=tr('⇢ เส้นทาง','⇢ Routes')
  $('#paths').classList.toggle('on',this.routesOn)
  $('#paths').onclick=()=>{this.routesOn=!this.routesOn;this.coach();if(this.routesOn){this.auto=false;this.cx=1050;this.cy=545;this.cameraStep(1)}}
  document.querySelectorAll('.next').forEach(b=>b.classList.remove('next'))
  if(!this.learning)return
  const a=this.blueprint
  const name=a?tr(labels[a.k],enLabels[a.k]):''
  const desc=[
   tr('แตะทองที่มีลูกศรเพื่อขุด','Tap the marked gold to mine'),
   tr('เปิดคลังแร่ ดูของที่ขุดได้','Open your ore bag'),
   tr('กดขายทั้งหมดเพื่อรับเงิน','Sell all your ore'),
   tr('เพิ่มผลผลิตด้วยอีเต้อระดับ 2','Upgrade your pick to level 2'),
   tr('เปิดทีมงาน แล้วจ้างทีมแรก','Open Crew and hire your first team'),
   tr('วางสว่านข้างแร่ที่กรอบสีทอง','Place the drill in the gold outline'),
   tr('ต่อไปยังลิฟต์ • วาง ','Connect to the lift • Place ')+name+' '+(this.items.length)+'/4',
   tr('จ่ายไฟ • วางเครื่องผลิตไฟ','Power up • Place the generator')
  ][n]
  $('#lesson').textContent=(n+1)+'/8  '+desc+'  +$'+[20,10,40,50,100,150,200,250][n]
  $('#skip').textContent=this.practice?tr('กลับเกม','Exit'):tr('ข้าม','Skip')
  $('#skip').onclick=()=>this.finishLesson(true)
  $('#lesson').onclick=()=>{
   if(n===0)this.dig('3,11')
   else if(n<=3)this.shop()
   else if(n===4)this.team()
   else this.coach(true)
  }
  const focus=['','#ore','#sell','#up-pick','#up-crew'][n]
  if(focus)(document.querySelector(focus)??$(n===4?'#crew':'#ore')).classList.add('next')
  if(center&&n>=5&&a){
   this.auto=false;this.ratio=1
   this.cx=(a.x+sizes[a.k][0]/2)*60
   this.cy=(a.y+sizes[a.k][1]/2)*60
   this.cameraStep(1)
  }
  if(center&&n===0){this.auto=false;this.cx=310;this.cy=620;this.cameraStep(1)}
 }
 teachBuild(p:Point){
  const a=this.blueprint
  if(!a)return
  const [w,h]=sizes[a.k]
  if(p.x<a.x*60||p.x>(a.x+w)*60||p.y<a.y*60||p.y>(a.y+h)*60)return this.coach(true)
  this.items.push({...a})
  this.drawMachines()
  if(this.items.length===1)this.advance(5)
  else if(this.items.length===5)this.advance(6)
  else if(this.items.length===6)this.advance(7)
  else this.coach(true)
 }
 marks!:Phaser.GameObjects.Graphics
 pointer?:Point
 stride?:{start:number,end:number,elapsed:number}
 fixed:{a:Phaser.GameObjects.Image|Phaser.GameObjects.Sprite,kind:string}[]=[]
 travelVia=0
 get spots(){
  const all=[...this.blocks].map(([key,a])=>({key,a,title:tr('ขุด ','Mine ')+tr(thai[oreNames.indexOf(a.frame.name)],a.frame.name),click:()=>this.dig(key)}))
  const result:{key:string,a:Phaser.GameObjects.Image|Phaser.GameObjects.Sprite,title:string,click:()=>void}[]=all
  for(const {a,kind} of this.fixed){
   if(!a.visible)continue
   const shop=kind==='shop',lift=kind==='tower'||kind==='lift',ladder=kind==='ladder'
   const title=shop?tr('ขายแร่','Sell ore'):lift?tr('เลือกระดับลิฟต์','Choose floor'):ladder?tr('ใช้บันได','Use ladder'):tr('ทีมและไฟฟ้า','Crew & power')
   result.push({a,key:kind,title,click:()=>{
    if(shop)this.shop()
    else if(lift||ladder){
     this.show(title,tr('เลือกชั้นปลายทาง','Select a destination'))
     levels.forEach((_,i)=>{
      if(ladder&&i===0)return
      this.action('floor'+i,tr(['พื้นดิน','ชั้น 1','ชั้น 2','ถ้ำคริสตัล'][i],['Surface','Level 1','Level 2','Crystal Cave'][i]),()=>{
       modal.close()
       const x=ladder?(a.x<780?120:1440):780
       this.go(x,i);this.travelVia=x
      })
     })
    }else this.team()
   }})
  }
  this.machines.forEach((a,i)=>{
   const k=this.items[i].k
   result.push({a,key:k,title:tr('ตรวจ '+labels[k],'Inspect '+enLabels[k]),click:()=>this.inspect(this.items[i])})
  })
  return result
 }
 inspect(a:Item){
  const f=this.flow,k=a.k,n=a.level??1
  const route=f.routes.find(r=>r.path.includes(a))
  const next=route?.path[route.path.indexOf(a)+1]
  const name=tr(labels[k],enLabels[k])
  const node=f.nodes.find(o=>o.item===a)
  const held=this.state.goods[slot(a)]??[]
  const target=node&&f.nodes[node.next]
  const full=held.length>=ROOM
  const status=k==='generator'?tr('จ่ายไฟทั่วเหมือง','Supplying the entire mine'):
    !this.state.crew?tr('จ้างทีมในเมนูทีมงาน','Hire a crew first'):
    !f.power?tr('ไม่มีไฟ • ของข้างในไม่หาย วางเครื่องผลิตไฟเพื่อเดินต่อ','No power • Items are safe. Place a generator to resume'):
    k==='drill'&&!touches(a,new Set(this.blocks.keys()))?tr('หัวสว่านไม่ชิดแร่','Drill is not touching ore'):
    !route&&full?tr('พัก • ของเต็มเพราะสายขาด ต่อสายแล้วจะเดินต่อเอง','Paused • Full because the line is broken. Reconnect to resume'):
    k==='drill'&&!route?tr('สายขาด • ตรวจทิศลูกศร และสายพานเข้าลิฟต์','Disconnected • Check arrows and belt to lift'):
    full&&node?.lift&&this.state.hopper.length>=HOPPER?tr('พัก • รอลิฟต์ อัปเกรดลิฟต์ในทีมงาน','Paused • Waiting for the lift. Upgrade it in Crew'):
    full&&target&&(this.state.goods[target.key]?.length??0)>=ROOM?tr('พัก • ปลายทางเต็ม จะเดินต่อเมื่อมีที่ว่าง','Paused • Next machine is full. Resumes when space opens'):
    f.load>f.power?tr('ไฟไม่พอ • ทุกเครื่องช้าลง เพิ่มเครื่องผลิตไฟ','Low power • Everything runs slower. Add a generator'):tr('กำลังทำงาน','Running')
  const price=cost[k]*n
  this.show(name+' Lv.'+n,status+'\n⚡ '+(k==='generator'?'+'+40*n:'−'+demand[k])+' kW'+
   (node?'\n'+tr('ของข้างใน ','Items inside ')+held.length+'/'+ROOM+' • $'+worth(held):'')+
   (route?'\n→ '+(next?tr(labels[next.k],enLabels[next.k]):tr('ลิฟต์','Lift'))+'\n'+tr('กำลังผลิตสายนี้ ','Base line output ')+'$'+route.rate.toFixed(1)+tr('/นาที','/min'):''))
  this.action('upgradeMachine',tr('อัปเกรด','Upgrade')+(n>=5?' MAX':(k==='generator'?' +40 kW':' +20%')+'   $'+price),()=>{
   this.settle();if(this.state.cash<price)return
   this.state.cash-=price;a.level=n+1;this.updateFlow();this.settle();this.inspect(a)
  },n>=5||this.state.cash<price)
  this.action('relocate',tr('ย้าย','Move'),()=>{
   modal.close();this.mode(true);this.tool='move';this.moving=a;this.flip=a.flip;this.refresh()
  })
  this.action('storeOne',tr('เก็บเข้าคลัง','Store'),()=>{modal.close();this.storeItem(a)})
 }
 bank(a:Item){
  const s=this.state
  const paid=empty(s,a)
  s.stock[a.k]=(s.stock[a.k]??0)+1
  ;(s.storedLevels[a.k]??=[]).push(a.level??1)
  return paid
 }
 takeLevel(k:string){return this.state.storedLevels[k]?.pop()??1}
 storeItem(a:Item){
  this.settle();const paid=this.bank(a);this.items.splice(this.items.indexOf(a),1)
  this.drawMachines();this.refresh();this.say(tr('เก็บแล้ว • วางใหม่ได้ฟรี','Stored • Rebuild for free')+(paid?tr(' • ขายของข้างใน +$',' • Sold contents +$')+paid:''))
 }
 cues(time:number){
  const g=this.marks.clear()
  const hint=$('#hint')
  const pulse=(1+Math.sin(time/180))/2
  const highlight=(x:number,y:number,w:number,h:number)=>{
   g.fillStyle(0xffd338,.13+.12*pulse).fillRoundedRect(x,y,w,h,9)
   g.lineStyle(4,0xffe555,1).strokeRoundedRect(x,y,w,h,9)
   const cx=x+w/2,cy=y-8-pulse*7
   g.fillStyle(0xffef69).fillTriangle(cx-14,cy-16,cx+14,cy-16,cx,cy)
  }
  let text=''
  const p=this.pointer?this.world(this.pointer):null
  if(this.learning&&this.stage>=5){
   const a=this.blueprint
   if(a){
    const [w,h]=sizes[a.k]
    highlight(a.x*60,a.y*60,w*60,h*60)
    this.ghost.setVisible(true).setFrame(a.k).setFlipX(a.flip).setPosition((a.x+w/2)*60,(a.y+h/2)*60)
    this.ghost.setScale(Math.min(w*56/this.ghost.width,h*56/this.ghost.height)).setAlpha(.48)
   }
  }else if(!this.buildMode){
   for(const s of this.spots){
    if(this.learning&&s.key!=='3,11')continue
    const b=s.a.getBounds()
    const hover=p&&b.contains(p.x,p.y)&&!text
    const active=this.learning?this.stage===0:!!hover
    if(active)highlight(b.x,b.y,b.width,b.height)
    else if(!this.learning){
     g.lineStyle(2,0x84ffe8,.55+pulse*.25).strokeRoundedRect(b.x,b.y,b.width,b.height,8)
    }
    if(hover)text=s.title
   }
   if(!this.transit&&!this.stride&&!this.pending&&!this.mining){
    for(const d of [-60,60]){
     const x=this.hero.x+d
     if(x<60||x>1500)continue
     g.fillStyle(0x122537,.82).fillRoundedRect(x-20,this.hero.y+3,40,23,8)
     g.fillStyle(0xffffff).fillTriangle(x-d*.08,this.hero.y+7,x-d*.08,this.hero.y+22,x+d*.12,this.hero.y+14)
    }
   }
  }
  if(hint.textContent!==text)hint.textContent=text
  if(text&&this.pointer){hint.style.left=clamp(this.pointer.x,95,this.scale.width-95)+'px';hint.style.top=Math.max(5,this.pointer.y-54)+'px'}
 }
 // Points a piece visits inside one machine, in travel order.
 track(a:Item){
  const img=this.machines[this.items.indexOf(a)]
  if(a.k==='bucket-gold'){
   const ends=[{x:img.x,y:img.y-img.displayHeight},{x:img.x,y:img.y}]
   return a.flip?ends.reverse():ends
  }
  if(a.k==='belt')return [-1,1].map(d=>({x:img.x+d*(a.flip?-52:52),y:img.y-img.displayHeight-6}))
  return [{x:img.x,y:img.y-img.displayHeight*.5}]
 }
 along(points:Point[],t:number){
  const lengths=points.slice(1).map((b,i)=>Math.hypot(b.x-points[i].x,b.y-points[i].y))
  let left=clamp(t,0,1)*lengths.reduce((s,n)=>s+n,0)
  let i=0
  while(i<lengths.length-1&&left>lengths[i])left-=lengths[i++]
  const a=points[i],b=points[i+1],u=left/Math.max(1,lengths[i])
  return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}
 }
 piece({x,y}:Point,bar:boolean){
  const g=this.effects
  if(bar){
   g.fillStyle(0x241300).fillRoundedRect(x-14,y-8,28,16,4)
   g.fillStyle(0xffb821).fillRoundedRect(x-11,y-6,22,11,3)
   g.fillStyle(0xfff48a).fillRect(x-8,y-5,16,3)
  }else{
   g.fillStyle(0x181421).fillCircle(x,y,11)
   g.fillStyle(0xe89548).fillCircle(x,y,8)
   g.fillStyle(0xffdda6).fillCircle(x-2,y-3,3)
  }
 }
 cargo(){
  const f=this.flow,g=this.effects,s=this.state
  if(this.routesOn)for(const r of f.routes){
   const points=r.path.flatMap(a=>this.track(a))
   points.push({x:780,y:points[points.length-1].y},{x:780,y:202},{x:370,y:202})
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    g.lineStyle(5,0x5affcd,.82).lineBetween(a.x,a.y,b.x,b.y)
    const t=Math.atan2(b.y-a.y,b.x-a.x),x=(a.x+b.x)/2,y=(a.y+b.y)/2
    g.fillStyle(0xffed80).fillTriangle(x+11*Math.cos(t),y+11*Math.sin(t),x-8*Math.sin(t),y+8*Math.cos(t),x+8*Math.sin(t),y-8*Math.cos(t))
   }
  }
  // Time since the last whole step keeps the motion smooth between steps.
  const clock=s.clock+Math.max(0,Date.now()-s.stamp)/1000*f.speed
  for(const n of f.nodes){
   const q=s.goods[n.key]
   if(!q?.length)continue
   const points=this.track(n.item),last=points[points.length-1]
   if(n.lift)points.push({x:780,y:last.y})
   else if(n.next>=0)points.push(this.track(f.nodes[n.next].item)[0])
   else if(points.length<2)points.push({x:last.x+((n.item.k==='furnace'?n.item.x>12:!n.item.flip)?-1:1)*sizes[n.item.k][0]*28,y:last.y})
   // Waiting pieces line up behind the first one.
   q.forEach((p,j)=>this.piece(this.along(points,Math.min((clock-p.t)/f.dwell,1-j/ROOM)),p.bar))
   const target=f.nodes[n.next]
   const stuck=q.length>=ROOM&&(n.lift?s.hopper.length>=HOPPER:!target||s.goods[target.key]?.length>=ROOM)
   if(!stuck)continue
   const img=this.machines[this.items.indexOf(n.item)],x=img.x,y=img.y-img.displayHeight-24
   g.fillStyle(0x181421).fillCircle(x,y,15)
   g.fillStyle(0xffa02e).fillCircle(x,y,12)
   g.fillStyle(0x181421).fillRect(x-6,y-6,4,12).fillRect(x+2,y-6,4,12)
  }
  s.hopper.forEach((p,i)=>this.piece({x:765+i%2*30,y:p.y!*60-16-Math.floor(i/2)*18},p.bar))
  for(const p of s.riding)this.piece(this.along([{x:780,y:p.y!*60-16},{x:780,y:202},{x:370,y:202}],(clock-p.t)/RIDE),p.bar)
 }
 state=fresh()
 machines:Phaser.GameObjects.Image[]=[]
 effects!:Phaser.GameObjects.Graphics
 get items(){return this.state.items}
 get counts(){return this.state.counts}
 get capacity(){return this.state.bag*10}
 get quantity(){return this.counts.reduce((a,b)=>a+b,0)}
 get total(){return this.counts.reduce((s,c,i)=>s+c*value[i],0)}
 flow=production([],0,1,new Set())
 saved=true
 tick=0
 updateFlow(){this.flow=production(this.items,this.state.crew,this.state.lift,new Set(this.blocks.keys()))}
 save(){
  if(this.practice)return
  try{localStorage.setItem('deep-mine-v1',JSON.stringify(this.state))}
  catch{this.saved=false}
 }
 restore(){
  try{
   const data=JSON.parse(localStorage.getItem('deep-mine-v1')||'null')
   this.practice=location.hash==='#practice'
   if(!this.practice&&data&&Array.isArray(data.items)&&data.counts.length===6){
    this.offerLesson=data.tutorial===undefined
    delete data.freight;delete data.partial
    this.state={...fresh(),...data}
   }
   else this.beginLesson()
  }catch{this.saved=false}
  for(const [key,a] of this.blocks){
   const k=this.state.rocks[key]
   if(oreNames.includes(k))a.setFrame(k)
  }
  this.updateFlow()
  const income=simulate(this.state,this.flow,Date.now())
  this.save()
  if(income)this.say(tr('กลับมาแล้ว • รายได้ออฟไลน์ ','Welcome back • Offline earnings ')+ '$'+income,6000)
  window.addEventListener('pagehide',()=>this.settle())
  document.addEventListener('visibilitychange',()=>this.settle())
 }
 unshown=0
 settle(){
  const paid=this.unshown+simulate(this.state,this.flow,Date.now())
  this.unshown=0
  if(paid&&this.uiReady){
   const coin=this.add.text(370,168,'+$'+paid,{font:'bold 26px Arial',color:'#ffec69',stroke:'#28160c',strokeThickness:5}).setDepth(9)
   this.tweens.add({targets:coin,y:105,alpha:0,duration:1200,onComplete:()=>coin.destroy()})
  }
  this.save()
  this.hud()
 }
 hud(){
  for(const {a,kind} of this.fixed)if(kind==='crew')a.setVisible(this.state.crew>0)
  const s=this.state,f=this.flow
  $('#ore').innerText='◆ '+this.quantity+'/'+this.capacity
  $('#cash').innerText='$'+s.cash.toLocaleString('en-US')
  $('#flow').innerText='⚡ '+f.load+'/'+f.power+' kW   +$'+f.perMinute.toFixed(1)+tr('/นาที','/min')
  $('#flow').classList.toggle('warn',f.load>f.power||!f.lines)
  $('#quest').innerText=this.saved?this.mission().text:tr('บันทึกไม่ได้','Save unavailable')
 }
 mission(){
  const s=this.state
  const list=[
   [tr('ขุดแร่ก้อนแรก','Mine your first ore'),s.found>0,20],
   [tr('เปิดคลังแล้วขายแร่','Sell ore in Storage'),s.earned>0,40],
   [tr('จ้างทีมเดินเครื่อง','Hire a crew'),s.crew>0,80],
   [tr('อัปเกรดอีเต้อ','Upgrade pickaxe'),s.pick>=2,100],
   [tr('สะสมแร่ครบ 6 ชนิด','Discover all six ores'),s.found===63,400],
   [tr('ต่อสว่านถึงลิฟต์ 2 สาย','Connect two drill lines'),this.flow.lines>=2,600]
  ] as const
  const goal=1000*2**(s.mission-list.length)
  const [name,done,reward]=list[s.mission]??[tr('รายได้สะสม ','Earn in total ')+'$'+goal,s.earned>=goal,Math.round(goal*.1)]
  return {text:(done?tr('รับรางวัล','Claim'):name)+'  +$'+reward,done,reward}
 }
 openPage(title:string,body:string){
  if(!modal.open)this.show(title,body)
  else{$('h2').innerText=title;$('article').innerText=body}
 }
 action(id:string,label:string,fn:()=>void,disabled=false){
  const b=document.createElement('button')
  b.id=id;b.textContent=label;b.disabled=disabled;b.onclick=fn;$('article').append(b)
 }
 shop(){
  if(this.learning&&(this.stage===0||this.stage>3)){this.coach(true);return}
  if(this.stage===1)this.advance(1)
  const s=this.state
  this.openPage(tr('คลังแร่และร้านค้า','Storage & shop')+'  $'+s.cash,
   this.counts.map((n,i)=>((s.found>>i)&1?'✓ ':'· ')+tr(thai[i],oreNames[i])+'  × '+n+'   ·   $'+value[i]).join('\n'))
  this.action('sell',tr('ขายทั้งหมด','Sell all')+'  +$'+this.total,()=>{
   s.cash+=this.total;s.earned+=this.total;s.counts.fill(0)
   this.advance(2);this.settle();this.shop()
  },!this.total)
  this.upgrade('pick',tr('อีเต้อ • ผลผลิต','Pick • yield'),50,()=>this.shop())
  if(this.learning){
   if(this.stage<3)$('#up-pick').hidden=true
   this.coach()
   return
  }
  this.upgrade('bag',tr('กระเป๋า • ความจุ','Bag • capacity'),65,()=>this.shop())
 }
 upgrade(k:'pick'|'bag'|'crew'|'lift',name:string,base:number,again:()=>void){
  const n=this.state[k],price=Math.round(base*1.75**(n-(k==='crew'?0:1)))
  this.action('up-'+k,name+' '+n+(n>=12?' MAX':' → '+(n+1)+'   $'+price),()=>{
   this.settle()
   if(this.state.cash<price)return
   this.state.cash-=price;this.state[k]++
   this.updateFlow();this.settle()
   if(this.learning){
    modal.close()
    this.advance(k==='pick'?3:4)
    return
   }
   again()
  },n>=12||this.state.cash<price)
 }
 team(){
  if(this.learning&&this.stage!==4){this.coach(true);return}
  const f=this.flow
  this.openPage(tr('ทีมและโรงงาน','Crew & factory')+'  $'+this.state.cash,
   tr('สายที่เชื่อมลิฟต์ ','Lines to lift ')+f.lines+'   •   '+Math.round(f.efficiency*100)+'%\n'+$('#flow').innerText+'\n'+
   tr('กำลังผลิต / ลิฟต์ ','Output / lift ')+f.gross.toFixed(1)+' / '+f.capacity+tr(' ต่อ นาที',' per min')+'\n'+
   (!this.state.crew?tr('จ้างทีมแรกเพื่อเริ่มขายแร่อัตโนมัติ','Hire your first crew to start auto sales'):
   !f.lines?tr('สายขาด • ดูคู่มือเพื่อต่อเส้นทาง','Line disconnected • See Guide'):
   f.load>f.power?tr('ไฟไม่พอ • เพิ่มเครื่องผลิตไฟ','Low power • Add a generator'):
   f.gross>f.capacity?tr('ลิฟต์เต็ม • อัปเกรดลิฟต์','Lift full • Upgrade the lift'):
   tr('ขายอัตโนมัติ • ออฟไลน์สูงสุด 8 ชม.','Auto sales • Up to 8 hours offline')))
  this.upgrade('crew',tr('ทีมงาน','Crew'),50,()=>this.team())
  if(this.learning){this.coach();return}
  this.upgrade('lift',tr('ลิฟต์','Lift'),160,()=>this.team())
  this.action('restore-layout',tr('ดูวิธีคืนผังเริ่มต้น','Restore layout options'),()=>{
   this.openPage(tr('คืนผังเริ่มต้น','Restore starting layout'),tr('จัดวางสายเดิมและเก็บเครื่องส่วนเกินเข้าคลัง','Restore the original line and store extra machines.'))
   this.action('confirm-layout',tr('ยืนยัน','Confirm'),()=>{
    this.settle()
    const stock=this.state.stock
    for(const a of this.items)this.bank(a)
    this.state.items=fresh().items
    for(const a of this.items){stock[a.k]--;a.level=this.takeLevel(a.k)}
    this.moving=undefined;this.drawMachines();this.refresh();this.team()
   })
  })
 }
 keys=new Set<string>()

 floor=2
 target=480
 goal=2
 transit=false
 pending=''
 mining=''
 carry=0
 nextHit=0
 auto=true
 buildMode=false
 tool='drill'
 flip=false
 moving?:Item
 confirmCell=''
 hover?:Point
 hintUntil=0
 base=1
 ratio=1
 cx=780
 cy=500
 drag=new Map<number,Point>()
 moved=false
 start={x:0,y:0}
 preload(){
 for(const n of ['miner','engineer','worker','ui','buildings','ores','machines','backgrounds']){
 const path='/assets/'+(['worker','engineer','miner'].includes(n)?'characters':n)+'/'+n
 this.load.atlas(n,pack?.[n].url??path+'.png',pack?.[n].atlas??path+'.json')
 }}
 art(n:string,k:string,x:number,y:number,w:number,h?:number){
 const a=this.add.image(x,y,n,k).setOrigin(.5,1)
 return a.setDisplaySize(w,h??w*a.height/a.width)
 }
 create(){
 const b=(k:string,x:number,y:number,w:number,h?:number)=>this.art('buildings',k,x,y,w,h)
 this.art('backgrounds','surface',780,277,1560,277)
 this.art('backgrounds','earth',780,759,1560,483)
 this.art('backgrounds','crystal',780,1190,1560,432)
 this.fixed.push({a:b('shop',370,242,226),kind:'shop'},{a:b('tower',780,242,178),kind:'tower'},
 {a:b('factory',1090,242,182),kind:'factory'},{a:this.art('machines','generator',1360,242,169),kind:'power'})
 for(let i=0;i<5;i++){
 const puff=this.add.circle(1150,108,9,0xfff4dc,0)
 this.tweens.add({targets:puff,x:1195,y:7,alpha:{from:.66,to:0},scale:2.6,duration:2650,delay:530*i,repeat:-1})
 }
 for(const [l,y] of levels.entries()){
 if(!l)continue
 for(const x of [124,550,1000,1436]){
 b('timber',x,y-53,144,154).setFlipX(x>780)
 const lamp=this.add.circle(x,y-149,17,0xffc141,.15)
 this.tweens.add({targets:lamp,alpha:.36,scale:1.35,duration:560+x/6,yoyo:true,repeat:-1})
 }
 for(const x of [120,360,600,960,1200,1440])b('platform',x,y+43,246,76)
 if(l>1)for(const x of [120,1440])this.fixed.push({a:b('ladder',x,y+1,72,238),kind:'ladder'})
 }
 this.add.rectangle(780,657,122,780,0x181729,.93).setStrokeStyle(6,0x858599)
 for(const x of [736,776,784,824])this.add.rectangle(x,651,4,790,0xeeba47)
 this.lift=this.art('machines','lift',780,720,118)
 for(const [x,y,k] of [[0,7,2],[25,7,3],[24,6,4],[25,5,0],[0,11,0],[0,10,1],[2,11,2],[3,11,4],[25,11,1],[0,15,5],[2,15,5],[25,15,5],[23,15,3]]){
 this.blocks.set(x+','+y,this.art('ores',oreNames[k],x*60+30,(y+1)*60,61,61))
 }
 this.fixed.push({a:this.lift,kind:'lift'})
 this.restore()
 this.drawMachines()
 for(const n of ['miner','worker','engineer'])for(const a of ['idle','walk','carry',n==='engineer'?'repair':'mine']){
 this.anims.create({key:n+a,frames:[0,1,2,3].map(i=>({key:n,frame:a+'-'+i,duration:a==='idle'&&i===0?1800:0})),frameRate:a==='mine'?5:8,repeat:-1})
 }
 const person=(n:string,x:number,y:number)=>this.add.sprite(x,y,n,'idle-0').setOrigin(.5,300/340).setScale(.43).setDepth(4)
 this.fixed.push({a:person('engineer',486,480).setFlipX(true).play('engineerrepair'),kind:'crew'},
 {a:person('worker',1290,720).play('workeridle'),kind:'crew'})
 this.hero=person('miner',480,720)
 this.marks=this.add.graphics().setDepth(8)
 this.effects=this.add.graphics().setDepth(3)
 this.grid=this.add.graphics().setDepth(6)
 this.ghost=this.add.image(0,0,'machines','drill').setDepth(7).setAlpha(.72).setVisible(false)
 this.uiReady=true;this.language();this.bind();this.resize();this.coach(true)
 if(this.offerLesson){
  this.show(tr('อยากลองบทสอนไหม?','Try the new tutorial?'),tr('ฝึกขุด ขาย และต่อสายพานใน 8 ขั้น เงินกับโรงงานของคุณจะยังอยู่เหมือนเดิม เปิดซ้ำได้จากปุ่ม ?','Practice mining, selling and building a line in 8 steps. Your save stays separate. Replay anytime from ?.'))
  this.action('practiceNow',tr('เริ่มฝึก','Start practice'),()=>this.replay())
 }
 modal.onclose=()=>this.coach()
 for(const {a,kind} of this.fixed)if(kind==='crew')a.setVisible(this.state.crew>0)
 this.scale.on('resize',()=>{this.resize();this.coach(true)})
 if(!this.learning&&!this.hintUntil)this.say(tr('แตะแร่เพื่อขุด • ลากเพื่อสำรวจ • กด ? ดูวิธีเล่น','Tap ore to mine • Drag to explore • ? for help'),4700)
 }
 drawMachines(){
 this.updateFlow();this.settle()
 this.machines.forEach(a=>a.destroy())
 this.machines=this.items.map(({k,x,y,flip})=>{
 const [w,h]=sizes[k]
 const a=this.art('machines',k,(x+w/2)*60,(y+h)*60,w*60-2).setFlipX(flip).setDepth(2)
 if(a.displayHeight>h*60)a.displayHeight=h*60
 return a
 })
 }
 say(s:string,ms=2300){$('#tip').innerText=s;this.hintUntil=this.time.now+ms}
 icon(e:HTMLElement,k:string,n='ui'){
 const f=this.textures.getFrame(n,k)
 const scale=Math.min(e.clientWidth/f.width,e.clientHeight/f.height)
 e.style.backgroundImage='url("'+(pack?.[n].url??'/assets/'+n+'/'+n+'.png')+'")'
 e.style.backgroundSize=f.source.width*scale+'px '+f.source.height*scale+'px'
 e.style.backgroundPosition=((e.clientWidth-f.width*scale)/2-f.cutX*scale)+'px '+((e.clientHeight-f.height*scale)/2-f.cutY*scale)+'px'
 }
 show(title:string,content:string){
 this.keys.clear();$('h2').innerText=title;$('article').innerText=content;modal.showModal()
 }
 language(){
 document.documentElement.lang=english?'en':'th'
 $('#lang').innerText=english?'TH':'EN'
 $('#lang').onclick=()=>{
 english=!english
 try{localStorage.setItem('dmc-lang',english?'en':'th')}catch{}
 this.language()
 this.say(tr('เปลี่ยนเป็นภาษาไทยแล้ว','Switched to English'))
 }
 $('#close').innerText=tr('กลับเข้าเหมือง','Back to mine')
 $('#help').ariaLabel=tr('วิธีเล่น','How to play')
 $('#focus').ariaLabel=tr('กลับหาตัวละคร','Follow miner')
 $('#tools').replaceChildren();$('nav').replaceChildren()
 this.setupUI();this.refresh();this.coach()
 }
 setupUI(){
 $('#help').onclick=()=>{this.show(tr('วิธีเล่น','How to play'),tr('แตะพื้นหรือกด A / D ครั้งละหนึ่งช่อง แตะกรอบสีเขียวเพื่อใช้งาน\nแตะแร่เพื่อเดินไปขุดและเก็บเข้ากระเป๋า หรือกด Space ใกล้แร่\nW / S เปลี่ยนชั้น ผ่านบันไดใกล้ตัวหรือลิฟต์กลาง\nลากเพื่อเลื่อนกล้อง จีบนิ้วหรือหมุนล้อเพื่อซูม กด F เพื่อตามตัว\n\nB เปิดโหมดสร้าง เลือกเครื่องแล้วแตะช่องว่าง กด R เพื่อกลับด้าน เลือกย้ายแล้วแตะเครื่องและตำแหน่งใหม่ กด Esc เพื่อยกเลิก\n\nกดเป้าหมายด้านบนเพื่อรับรางวัล ขายของที่คลัง จ้างทีมเพื่อเปิดโรงงาน เซฟอัตโนมัติในเบราว์เซอร์นี้','Tap the ground or press A / D for one step. Tap outlined objects to interact. Tap ore or press Space to mine into your bag.\nW / S changes levels by ladder or lift.\nDrag to pan, pinch or scroll to zoom. F follows your miner.\n\nB opens Build. Pick a machine and a free cell. Tap twice on touchscreens. R flips it. Move selects a machine and a new location. Esc cancels.\n\nTap goals to claim rewards. Sell ore in Storage, then hire a crew. Autosaves in this browser.'))
 if(!this.learning)this.action('replay',tr('ฝึกเล่นอีกครั้ง • ไม่กระทบเซฟ','Replay tutorial • Separate practice'),()=>this.replay())
 else this.action('stopLesson',tr('ออกจากบทสอน','Exit tutorial'),()=>{modal.close();this.finishLesson(true)})
 }
 $('#cash').onclick=$('#ore').onclick=()=>this.stage===0?this.coach(true):this.shop()
 $('#flow').onclick=()=>this.stage<4?this.coach(true):this.team()
 $('#quest').onclick=()=>{
  const m=this.mission()
  if(m.done){this.state.cash+=m.reward;this.state.mission++;this.settle();this.say('+$'+m.reward)}
  else if(this.state.mission===0)this.dig('3,11')
  else if(this.state.mission===2)this.team()
  else if(this.state.mission===5)this.mode(true)
  else this.shop()
 }
 this.hud()
 $('#close').onclick=()=>modal.close()
 $('#plus').onclick=()=>this.zoom(1.2)
 $('#minus').onclick=()=>this.zoom(1/1.2)
 $('#focus').onclick=()=>{this.auto=true;this.ratio=1;this.resize()}
 const actions=[()=>this.mode(false),()=>this.team(),()=>this.mode(!this.buildMode),()=>this.show(tr('คู่มือโรงงาน','Factory guide'),tr('หันหัวสว่านชิดแร่ ส่งออกด้านหลัง ต่อสายพานตามลูกศรเข้าลิฟต์กลาง ถังยกส่งลง กด ↔ ก่อนวางเพื่อกลับทิศ\n\nเตาหลอมเพิ่มมูลค่า 2 เท่า ส่งออกด้านที่ใกล้ลิฟต์ ไฟไม่พอจะช้าลงทั้งโรงงาน กดแถบไฟเพื่อดูสถานะ\n\nแต่ละเครื่องเก็บของได้ 4 ชิ้น ถ้าปลายทางเต็มจะขึ้นเครื่องหมายพัก แล้วเดินต่อเองเมื่อมีที่ว่าง ได้เงินเมื่อของถึงร้าน\n\nลองสายที่สองในถ้ำคริสตัลฝั่งขวา วางสว่านชิดแร่เหล็กแล้วต่อสายพานหันซ้าย 3 เส้นถึงลิฟต์ เพิ่มเครื่องผลิตไฟและอัปเกรดลิฟต์เพื่อให้ได้เต็มกำลัง','Face the drill toward adjacent ore. Connect its back to the central lift with belts pointing along the route. Buckets feed down. Flip before placing to reverse.\n\nFurnaces double value and output toward the shaft. Low power slows all lines. Tap power to inspect.\n\nEach machine holds 4 items. A pause mark means the next stop is full, and work resumes when space opens. You are paid when an item reaches the shop.\n\nTry a second line in the right crystal cave. Put a drill against iron and three left-facing belts to the lift. Add a generator and upgrade the lift for full output.')),()=>this.shop()]
 ;['mine','crew','build','research','collection'].forEach((k,i)=>{
 const el=document.createElement('button');el.id=k;el.innerHTML='<i data-icon="'+k+'"></i>'+tr(['เหมือง','ทีมงาน','สร้าง','คู่มือ','คลังขาย'][i],['Mine','Crew','Build','Guide','Ores'][i]);el.onclick=()=>{
 if(this.learning&&i!==3){
  if(i===4&&this.stage>0&&this.stage<4)this.shop()
  else if(i===1&&this.stage===4)this.team()
  else this.coach(true)
 }else actions[i]()
 };$('nav').append(el)
 })
 for(const k of [...Object.keys(labels),'flip']){
 const el=document.createElement('button');el.id=k;el.innerHTML=(sizes[k]?'<i></i>':'')+(tr(labels[k],enLabels[k])??'↔')
 el.onclick=()=>{if(k==='flip')this.flip=!this.flip;else{this.tool=k;this.moving=undefined}
 this.refresh();this.say(this.tool==='move'?tr('แตะเครื่องที่จะย้าย','Select a machine to move'):this.tool==='remove'?tr('แตะเครื่องเพื่อเก็บ','Select a machine to store'):tr('แตะช่องเพื่อวาง • ','Choose a cell • ')+(this.flip?tr('หันซ้าย','Facing left'):tr('หันขวา','Facing right')))}
 $('#tools').append(el)
 }
 }
 refresh(){
 this.confirmCell=''
 document.querySelectorAll<HTMLElement>('[data-icon]').forEach(e=>this.icon(e,e.dataset.icon!))
 for(const k in sizes){
 const btn=$('#'+k)
 const n=this.state.stock[k]??0
 btn.lastChild!.textContent=tr(labels[k],enLabels[k])+(n?' ×'+n:' $'+cost[k])
 }
 for(const k in sizes)this.icon($('#'+k+' i'),k,'machines')
 for(const el of document.querySelectorAll('#tools button'))el.classList.toggle('on',el.id===this.tool||(el.id==='flip'&&this.flip))
 $('#mine').classList.toggle('on',!this.buildMode);$('#build').classList.toggle('on',this.buildMode)
 this.preview()
 }
 mode(on:boolean){
 this.buildMode=on;this.moving=undefined;this.hover=undefined;$('#tools').hidden=!on
 this.tool='drill';this.flip=false;this.refresh()
 if(on){this.auto=false;this.say(tr('เลือกเครื่องแล้วแตะช่องว่าง • ลากจอเพื่อเลื่อน','Choose a machine and a free cell • Drag to pan'));this.cy+=65}
 else this.auto=true
 }

 placement(){
 const k=this.moving?.k??this.tool
 if(!this.hover||!sizes[k])return
 const [w,h]=sizes[k],x=clamp(Math.floor(this.hover.x/60)-Math.floor(w/2),0,26-w),y=Math.floor(this.hover.y/60)-h+1
 const valid=y>=4&&y+h<=16&&(k==='bucket-gold'||Math.floor(y/4)===Math.floor((y+h-1)/4))&&(x+w<=12||x>=14)&&
 !this.items.some(a=>a!==this.moving&&a.x<x+w&&a.x+sizes[a.k][0]>x&&a.y<y+h&&a.y+sizes[a.k][1]>y)&&
 ![...this.blocks.keys()].some(key=>{const [i,j]=key.split(',').map(Number);return i>=x&&i<x+w&&j>=y&&j<y+h})&&
 !((x<=1&&x+w>1||x<=24&&x+w>24)&&y+h>8)
 return {k,x,y,w,h,valid}
 }
 preview(){
 this.grid.clear();this.ghost.setVisible(false)
 if(!this.buildMode)return
 this.grid.lineStyle(1,0xe5f7ff,.55)
 for(let i=0;i<26;i++)for(let j=4;j<16;j++)if(i<12||i>=14)this.grid.strokeRect(i*60,j*60,60,60)
 const p=this.placement()
 if(!p)return
 const {x,y,w,h,k,valid}=p
 this.grid.fillStyle(valid?0x37ff99:0xff3030,.5).fillRect(x*60,y*60,w*60,h*60)
 this.ghost.setAlpha(.72).setFrame(k).setPosition((x+w/2)*60,(y+h/2)*60).setFlipX(this.flip).setVisible(true)
 this.ghost.setScale(Math.min(w*60/this.ghost.width,h*60/this.ghost.height))
 }
 place(point:Point,touch=false){
 this.hover=point;this.preview()
 const a=this.items.find(i=>point.x>=i.x*60&&point.x<(i.x+sizes[i.k][0])*60&&point.y>=i.y*60&&point.y<(i.y+sizes[i.k][1])*60)
 if(this.tool==='remove'||(this.tool==='move'&&!this.moving)){
 if(!a)return this.say(tr('เลือกเครื่องจักรใต้ดิน','Select an underground machine'))
 if(this.tool==='remove')this.storeItem(a)
 else{this.moving=a;this.flip=a.flip;this.say(tr('แตะตำแหน่งใหม่เพื่อย้าย','Choose a new location'));this.refresh()}
 return
 }
 const p=this.placement()
 if(!p?.valid){this.confirmCell='';return this.say(tr('วางไม่ได้ • เลือกช่องว่างในชั้นเดียวกัน','Blocked • Pick an empty space on one level'))}
 const cell=p.x+','+p.y
 if(touch&&this.confirmCell!==cell){
 this.confirmCell=cell
 return this.say(tr('แตะช่องเดิมอีกครั้งเพื่อยืนยันวาง','Tap the same cell again to confirm'))
 }
 const item={k:p.k,x:p.x,y:p.y,flip:this.flip}
 this.settle()
 if(this.moving){
  carry(this.state,slot(this.moving),slot(item))
  Object.assign(this.moving,item)
 }
 else{
  const s=this.state
  if(s.stock[p.k]>0)s.stock[p.k]--
  else if(s.cash>=cost[p.k])s.cash-=cost[p.k]
  else return this.say(tr('เงินไม่พอ • ขายแร่ที่คลัง','Not enough cash • Sell ore first'))
  this.items.push({...item,level:this.takeLevel(p.k)})
 }
 this.moving=undefined;this.hover=undefined;this.drawMachines();this.refresh();this.say(tr('วาง'+labels[item.k]+'แล้ว',enLabels[item.k]+' placed'),900)
 }
 resize(){
 const {width:w,height:h}=this.scale
 this.base=Math.max(w/1560,h/1120,Math.min(.85,h/560))
 this.ratio=Math.max(this.ratio,w/1560/this.base,h/1190/this.base)
 this.refresh();this.cameraStep(1)
 }
 zoom(f:number,x=this.scale.width/2,y=this.scale.height/2){
 const old=this.base*this.ratio
 this.ratio=clamp(this.ratio*f,Math.max(.55,this.scale.width/1560/this.base,this.scale.height/1190/this.base),2.35)
 this.auto=false
 const change=1/old-1/(this.base*this.ratio)
 this.cx+=(x-this.scale.width/2)*change;this.cy+=(y-this.scale.height/2)*change;this.cameraStep(1)
 }
 cameraStep(t:number){
 const cam=this.cameras.main,z=this.base*this.ratio
 const w=this.scale.width/z,h=this.scale.height/z
 if(this.auto){
 this.cx+=((w>=1500?780:this.hero.x)-this.cx)*t
 this.cy+=(this.hero.y-(h>800?190:60)-this.cy)*t
 }
 this.cx=clamp(this.cx,w/2,1560-w/2)
 this.cy=clamp(this.cy,h/2,1190-h/2)
 cam.setZoom(z).centerOn(this.cx,this.cy)
 }
 world(p:Point){return {x:this.cx+(p.x-this.scale.width/2)/(this.base*this.ratio),y:this.cy+(p.y-this.scale.height/2)/(this.base*this.ratio)}}
 bind(){
 const c=this.game.canvas
 const distance=()=>{const [a,b]=[...this.drag.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 c.onpointerleave=()=>{this.pointer=undefined}
 c.onpointerdown=e=>{
 c.setPointerCapture(e.pointerId);this.start={x:e.clientX,y:e.clientY};this.drag.set(e.pointerId,this.start);this.moved=this.drag.size>1
 }
 c.onpointermove=e=>{
 const p={x:e.clientX,y:e.clientY},last=this.drag.get(e.pointerId)
 this.pointer=e.pointerType==='mouse'?p:undefined
 if(!last){if(this.buildMode){this.hover=this.world(p);this.preview()}return}
 const d=this.drag.size===2?distance():0;this.drag.set(e.pointerId,p)
 if(d){const [a,b]=[...this.drag.values()];this.zoom(distance()/d,(a.x+b.x)/2,(a.y+b.y)/2);return}
 if(Math.hypot(p.x-this.start.x,p.y-this.start.y)>6)this.moved=true
 if(this.moved){this.auto=false;this.cx-=(p.x-last.x)/(this.base*this.ratio);this.cy-=(p.y-last.y)/(this.base*this.ratio);this.cameraStep(1)}
 }
 c.onpointercancel=e=>{this.drag.delete(e.pointerId);this.moved=true}
 c.onpointerup=e=>{
 if(!this.drag.delete(e.pointerId)||this.moved)return
 const p=this.world({x:e.clientX,y:e.clientY})
 if(this.buildMode)this.place(p,e.pointerType==='touch')
 else{
 if(this.learning&&this.stage>=5)return this.teachBuild(p)
 if(!this.learning&&Math.abs(p.y-this.hero.y-14)<15&&Math.abs(Math.abs(p.x-this.hero.x)-60)<24)return this.single(Math.sign(p.x-this.hero.x))
 const hit=this.spots.find(s=>s.a.visible&&s.a.getBounds().contains(p.x,p.y))
 if(this.learning&&hit&&hit.key!=='3,11'){this.coach(true);return}
 if(hit)hit.click()
 else this.single(Math.sign(p.x-this.hero.x))
 }}
 c.onwheel=e=>{e.preventDefault();this.zoom(e.deltaY<0?1.14:1/1.14,e.clientX,e.clientY)}
 window.onblur=()=>{this.keys.clear();this.drag.clear()}
 window.onkeyup=e=>this.keys.delete(e.code)
 window.onkeydown=e=>{
 if(modal.open||e.ctrlKey||e.metaKey||e.repeat)return
 const k=e.code
 if(k==='Space')e.preventDefault()
 this.keys.add(k)
 if(k==='KeyB'&&!this.learning)this.mode(!this.buildMode)
 if(k==='KeyF')$('#focus').click()
 if(k==='Escape'){if(this.moving){this.moving=undefined;this.refresh()}else{this.mode(false);this.go(this.stride?.end??this.hero.x,this.floor)}}
 if(this.buildMode){if(k==='KeyR')$('#flip').click();return}
 if(k==='KeyA'||k==='KeyD'||k==='ArrowLeft'||k==='ArrowRight')this.single(k==='KeyA'||k==='ArrowLeft'?-1:1)
 if(this.learning&&this.stage!==0)return
 if(k==='KeyW'||k==='KeyS')this.go(this.hero.x,clamp(this.floor+(k==='KeyW'?-1:1),0,3))
 if(k==='Space'){
 if(this.learning)return this.dig('3,11')
 const near=[...this.blocks].filter(([,a])=>floorAt(a.y)===this.floor).sort((a,b)=>Math.abs(a[1].x-this.hero.x)-Math.abs(b[1].x-this.hero.x))[0]
 if(near)this.dig(near[0]);else this.say(tr('ลงไปขุดแร่ในเหมืองก่อน','Go underground to mine'))
 }
 }
 }
 single(dir:number){
 if(this.transit)return
 this.go((this.stride?.end??this.hero.x)+dir*60,this.floor)
 }
 go(x:number,l:number){
 this.travelVia=0
 this.target=clamp(Math.round(x/60)*60,60,1500);this.goal=l;this.auto=true;this.pending='';this.mining='';this.carry=0
 }
 dig(key:string){
 if(this.learning&&this.stage!==0)return this.coach(true)
 if(this.quantity>=this.capacity){this.shop();return}
 const block=this.blocks.get(key)!
 this.go(block.x+(block.x<780?95:-95),floorAt(block.y));this.pending=key
 }
 step(dt:number,time:number){
 const h=this.hero
 let anim='idle'
 if(this.stride){
  const s=this.stride
  s.elapsed+=dt
  const u=Math.min(1,s.elapsed/.18)
  h.x=s.start+(s.end-s.start)*(u*u*(3-2*u))
  h.y=levels[this.floor]-Math.sin(u*Math.PI)*8
  if(s.elapsed>=.235){this.stride=undefined;h.x=s.end;h.y=levels[this.floor]}
  h.play('minerwalk',true)
  return
 }
 if(this.transit){
 const dy=levels[this.floor]-h.y
 h.y+=Math.sign(dy)*Math.min(Math.abs(dy),dt*230)
 if(h.x===780)this.lift.y=h.y
 else anim='walk'
 if(h.y===levels[this.floor])this.transit=false
 }else{
 const change=this.goal!==this.floor
 const ladder=Math.min(this.goal,this.floor)>=1?(this.travelVia||(h.x<435?120:h.x>1125?1440:780)):780
 const dest=change?ladder:this.target
 const dx=dest-h.x
 if(Math.abs(dx)>.01){
 h.setFlipX(dx>0);this.stride={start:h.x,end:h.x+Math.sign(dx)*60,elapsed:0};anim='walk'
 }else if(change){
 if(ladder===780&&this.lift.y!==h.y){
 const d=h.y-this.lift.y;this.lift.y+=Math.sign(d)*Math.min(Math.abs(d),dt*340)
 }else{this.transit=true;this.floor+=Math.sign(this.goal-this.floor)}
 }else if(this.pending){
 this.mining=this.pending;this.pending='';this.nextHit=time+560;h.setFlipX(this.blocks.get(this.mining)!.x>h.x)
 }else if(this.mining){
 anim='mine'
 if(time>=this.nextHit){
 const a=this.blocks.get(this.mining)!,i=oreNames.indexOf(a.frame.name)
 for(let j=0;j<9;j++){
 const chip=this.add.rectangle(a.x,a.y-30,8,7,j%2?0xffec77:0xab7963).setDepth(5)
 this.tweens.add({targets:chip,x:a.x+Math.random()*100-50,y:a.y-45-Math.random()*75,alpha:0,angle:240,duration:440,onComplete:()=>chip.destroy()})
 }
 const gained=Math.min(this.state.pick,this.capacity-this.quantity)
 this.counts[i]+=gained;this.state.found|=1<<i
 this.say('+'+gained+' '+tr(thai[i]+' • เก็บเข้ากระเป๋า',oreNames[i]+' • In your bag'))
 const next=oreNames[roll(this.floor)]
 this.state.rocks[this.mining]=next
 a.setFrame(next);this.advance(0);this.settle();this.mining='';this.carry=time+480
 }
 }else if(time<this.carry)anim='carry'
 }
 h.play('miner'+anim,true)
 $('#level').innerText=tr(['พื้นดิน','ชั้น 1','ชั้น 2','ถ้ำคริสตัล'][this.floor],['Surface','Level 1','Level 2','Crystal Cave'][this.floor])
 }
 update(time:number,delta:number){
 if(!this.hero)return
 if(time>=this.tick){this.tick=time+1000;this.settle()}
 if(modal.open)return
 const dt=Math.min(delta,50)/1000
 this.step(dt,time);this.cameraStep(Math.min(1,dt*6))
 this.game.canvas.dataset.cell=String(Math.round(this.hero.x/60))
 const g=this.effects.clear()
 this.unshown+=simulate(this.state,this.flow,Date.now())
 this.cargo();this.cues(time)
 for(const a of this.blocks.values()){
 if(!['gold','diamond'].includes(a.frame.name))continue
 const r=5+5*Math.sin(time/230+a.x)
 g.fillStyle(0xfffbd0).fillRect(a.x+13-r,a.y-44,r*2,2).fillRect(a.x+12,a.y-43-r,2,2*r)
 }
 if(time>this.hintUntil&&$('#tip').textContent)$('#tip').textContent=''
 }
}
new Phaser.Game({type:Phaser.CANVAS,parent:'game',backgroundColor:'#13283e',scale:{mode:Phaser.Scale.RESIZE,width:'100%',height:'100%'},scene:Mine,banner:false})


