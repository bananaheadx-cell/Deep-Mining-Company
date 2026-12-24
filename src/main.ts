import Phaser from 'phaser'
let english=false
try{english=localStorage.getItem('dmc-lang')==='en'}catch{}
const tr=(th:string,en:string)=>english?en:th
const $ = (s:string)=>document.querySelector<HTMLElement>(s)!
const modal=document.querySelector('dialog')!
const pack=(window as any).pack
const oreNames=['stone','coal','copper','iron','gold','diamond']
const thai=['หิน','ถ่านหิน','ทองแดง','เหล็ก','ทอง','เพชร']
import {sizes,Item,production,fresh,accrue,roll,value,cost} from './economy'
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
  try{localStorage.setItem('deep-mine-v1',JSON.stringify(this.state))}
  catch{this.saved=false}
 }
 restore(){
  try{
   const data=JSON.parse(localStorage.getItem('deep-mine-v1')||'null')
   if(data&&Array.isArray(data.items)&&data.counts.length===6)this.state=data
  }catch{this.saved=false}
  for(const [key,a] of this.blocks){
   const k=this.state.rocks[key]
   if(oreNames.includes(k))a.setFrame(k)
  }
  this.updateFlow()
  const income=accrue(this.state,this.flow.perMinute,Date.now())
  this.save()
  if(income)this.say(tr('กลับมาแล้ว • รายได้ออฟไลน์ ','Welcome back • Offline earnings ')+ '$'+income,6000)
  window.addEventListener('pagehide',()=>this.settle())
  document.addEventListener('visibilitychange',()=>this.settle())
 }
 settle(){
  accrue(this.state,this.flow.perMinute,Date.now())
  this.save()
  this.hud()
 }
 hud(){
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
  const s=this.state
  this.openPage(tr('คลังแร่และร้านค้า','Storage & shop')+'  $'+s.cash,
   this.counts.map((n,i)=>((s.found>>i)&1?'✓ ':'· ')+tr(thai[i],oreNames[i])+'  × '+n+'   ·   $'+value[i]).join('\n'))
  this.action('sell',tr('ขายทั้งหมด','Sell all')+'  +$'+this.total,()=>{
   s.cash+=this.total;s.earned+=this.total;s.counts.fill(0)
   this.settle();this.shop()
  },!this.total)
  this.upgrade('pick',tr('อีเต้อ • ผลผลิต','Pick • yield'),50,()=>this.shop())
  this.upgrade('bag',tr('กระเป๋า • ความจุ','Bag • capacity'),65,()=>this.shop())
 }
 upgrade(k:'pick'|'bag'|'crew'|'lift',name:string,base:number,again:()=>void){
  const n=this.state[k],price=Math.round(base*1.75**(n-(k==='crew'?0:1)))
  this.action('up-'+k,name+' '+n+(n>=12?' MAX':' → '+(n+1)+'   $'+price),()=>{
   this.settle()
   if(this.state.cash<price)return
   this.state.cash-=price;this.state[k]++
   this.updateFlow();this.settle();again()
  },n>=12||this.state.cash<price)
 }
 team(){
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
  this.upgrade('lift',tr('ลิฟต์','Lift'),160,()=>this.team())
  this.action('restore-layout',tr('ดูวิธีคืนผังเริ่มต้น','Restore layout options'),()=>{
   this.openPage(tr('คืนผังเริ่มต้น','Restore starting layout'),tr('จัดวางสายเดิมและเก็บเครื่องส่วนเกินเข้าคลัง','Restore the original line and store extra machines.'))
   this.action('confirm-layout',tr('ยืนยัน','Confirm'),()=>{
    this.settle()
    const stock=this.state.stock
    for(const a of this.items)stock[a.k]=(stock[a.k]??0)+1
    this.state.items=fresh().items
    for(const a of this.items)stock[a.k]--
    this.moving=undefined;this.drawMachines();this.refresh();this.team()
   })
  })
 }
 keys=new Set<string>()

 floor=2
 target=482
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
 b('shop',370,242,226);b('tower',780,242,178);b('factory',1090,242,182)
 this.art('machines','generator',1360,242,169)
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
 if(l>1)for(const x of [90,1470])b('ladder',x,y+1,72,238)
 }
 this.add.rectangle(780,657,122,780,0x181729,.93).setStrokeStyle(6,0x858599)
 for(const x of [736,776,784,824])this.add.rectangle(x,651,4,790,0xeeba47)
 this.lift=this.art('machines','lift',780,720,118)
 for(const [x,y,k] of [[0,7,2],[25,7,3],[24,6,4],[25,5,0],[0,11,0],[0,10,1],[2,11,2],[3,11,4],[25,11,1],[0,15,5],[2,15,5],[25,15,5],[23,15,3]]){
 this.blocks.set(x+','+y,this.art('ores',oreNames[k],x*60+30,(y+1)*60,61,61))
 }
 this.restore()
 this.drawMachines()
 for(const n of ['miner','worker','engineer'])for(const a of ['idle','walk','carry',n==='engineer'?'repair':'mine']){
 this.anims.create({key:n+a,frames:[0,1,2,3].map(i=>({key:n,frame:a+'-'+i,duration:a==='idle'&&i===0?1800:0})),frameRate:a==='mine'?5:8,repeat:-1})
 }
 const person=(n:string,x:number,y:number)=>this.add.sprite(x,y,n,'idle-0').setOrigin(.5,300/340).setScale(.43).setDepth(4)
 person('engineer',486,480).setFlipX(true).play('engineerrepair')
 person('worker',1290,720).play('workeridle')
 this.hero=person('miner',482,720)
 this.effects=this.add.graphics().setDepth(3)
 this.grid=this.add.graphics().setDepth(6)
 this.ghost=this.add.image(0,0,'machines','drill').setDepth(7).setAlpha(.72).setVisible(false)
 this.language();this.bind();this.resize()
 this.scale.on('resize',()=>this.resize())
 if(!this.hintUntil)this.say(tr('แตะแร่เพื่อขุด • ลากเพื่อสำรวจ • กด ? ดูวิธีเล่น','Tap ore to mine • Drag to explore • ? for help'),4700)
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
 this.setupUI();this.refresh()
 }
 setupUI(){
 $('#help').onclick=()=>this.show(tr('วิธีเล่น','How to play'),tr('แตะพื้นเพื่อเดินหรือใช้ A / D\nแตะแร่เพื่อขุดและขนไปลิฟต์ หรือกด Space ใกล้แร่\nW / S เปลี่ยนชั้น ผ่านบันไดใกล้ตัวหรือลิฟต์กลาง\nลากเพื่อเลื่อนกล้อง จีบนิ้วหรือหมุนล้อเพื่อซูม กด F เพื่อตามตัว\n\nB เปิดโหมดสร้าง เลือกเครื่องแล้วแตะช่องว่าง กด R เพื่อกลับด้าน เลือกย้ายแล้วแตะเครื่องและตำแหน่งใหม่ กด Esc เพื่อยกเลิก\n\nกดเป้าหมายด้านบนเพื่อรับรางวัล ขายของที่คลัง จ้างทีมเพื่อเปิดโรงงาน เซฟอัตโนมัติในเบราว์เซอร์นี้','Tap to walk or use A / D. Tap ore or press Space to mine and carry ore to the lift.\nW / S changes levels by ladder or lift.\nDrag to pan, pinch or scroll to zoom. F follows your miner.\n\nB opens Build. Pick a machine and a free cell. Tap twice on touchscreens. R flips it. Move selects a machine and a new location. Esc cancels.\n\nTap goals to claim rewards. Sell ore in Storage, then hire a crew. Autosaves in this browser.'))
 $('#cash').onclick=$('#ore').onclick=()=>this.shop()
 $('#flow').onclick=()=>this.team()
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
 const actions=[()=>this.mode(false),()=>this.team(),()=>this.mode(!this.buildMode),()=>this.show(tr('คู่มือโรงงาน','Factory guide'),tr('หันหัวสว่านชิดแร่ ส่งออกด้านหลัง ต่อสายพานตามลูกศรเข้าลิฟต์กลาง ถังยกส่งลง กด ↔ ก่อนวางเพื่อกลับทิศ\n\nเตาหลอมเพิ่มมูลค่า 2 เท่า ส่งออกด้านที่ใกล้ลิฟต์ ไฟไม่พอจะช้าลงทั้งโรงงาน กดแถบไฟเพื่อดูสถานะ\n\nลองสายที่สองในถ้ำคริสตัลฝั่งขวา วางสว่านชิดแร่เหล็กแล้วต่อสายพานหันซ้าย 3 เส้นถึงลิฟต์ เพิ่มเครื่องผลิตไฟและอัปเกรดลิฟต์เพื่อให้ได้เต็มกำลัง','Face the drill toward adjacent ore. Connect its back to the central lift with belts pointing along the route. Buckets feed down. Flip before placing to reverse.\n\nFurnaces double value and output toward the shaft. Low power slows all lines. Tap power to inspect.\n\nTry a second line in the right crystal cave. Put a drill against iron and three left-facing belts to the lift. Add a generator and upgrade the lift for full output.')),()=>this.shop()]
 ;['mine','crew','build','research','collection'].forEach((k,i)=>{
 const el=document.createElement('button');el.id=k;el.innerHTML='<i data-icon="'+k+'"></i>'+tr(['เหมือง','ทีมงาน','สร้าง','คู่มือ','คลังขาย'][i],['Mine','Crew','Build','Guide','Ores'][i]);el.onclick=actions[i];$('nav').append(el)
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
 this.ghost.setFrame(k).setPosition((x+w/2)*60,(y+h/2)*60).setFlipX(this.flip).setVisible(true)
 this.ghost.setScale(Math.min(w*60/this.ghost.width,h*60/this.ghost.height))
 }
 place(point:Point,touch=false){
 this.hover=point;this.preview()
 const a=this.items.find(i=>point.x>=i.x*60&&point.x<(i.x+sizes[i.k][0])*60&&point.y>=i.y*60&&point.y<(i.y+sizes[i.k][1])*60)
 if(this.tool==='remove'||(this.tool==='move'&&!this.moving)){
 if(!a)return this.say(tr('เลือกเครื่องจักรใต้ดิน','Select an underground machine'))
 if(this.tool==='remove'){this.settle();const stock=this.state.stock;stock[a.k]=(stock[a.k]??0)+1;this.items.splice(this.items.indexOf(a),1);this.drawMachines();this.refresh();this.say(tr('เก็บแล้ว • วางใหม่ได้ฟรี','Stored • Rebuild for free'))}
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
 if(this.moving)Object.assign(this.moving,item)
 else{
  const s=this.state
  if(s.stock[p.k]>0)s.stock[p.k]--
  else if(s.cash>=cost[p.k])s.cash-=cost[p.k]
  else return this.say(tr('เงินไม่พอ • ขายแร่ที่คลัง','Not enough cash • Sell ore first'))
  this.items.push(item)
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
 c.onpointerdown=e=>{
 c.setPointerCapture(e.pointerId);this.start={x:e.clientX,y:e.clientY};this.drag.set(e.pointerId,this.start);this.moved=this.drag.size>1
 }
 c.onpointermove=e=>{
 const p={x:e.clientX,y:e.clientY},last=this.drag.get(e.pointerId)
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
 const hit=[...this.blocks].find(([,a])=>a.getBounds().contains(p.x,p.y))
 if(hit)this.dig(hit[0]);else this.go(p.x,floorAt(p.y))
 }}
 c.onwheel=e=>{e.preventDefault();this.zoom(e.deltaY<0?1.14:1/1.14,e.clientX,e.clientY)}
 window.onblur=()=>{this.keys.clear();this.drag.clear()}
 window.onkeyup=e=>this.keys.delete(e.code)
 window.onkeydown=e=>{
 if(modal.open||e.ctrlKey||e.metaKey||e.repeat)return
 const k=e.code
 if(k==='Space')e.preventDefault()
 this.keys.add(k)
 if(k==='KeyB')this.mode(!this.buildMode)
 if(k==='KeyF')$('#focus').click()
 if(k==='Escape'){if(this.moving){this.moving=undefined;this.refresh()}else this.mode(false)}
 if(this.buildMode){if(k==='KeyR')$('#flip').click();return}
 if(k==='KeyW'||k==='KeyS')this.go(this.hero.x,clamp(this.floor+(k==='KeyW'?-1:1),0,3))
 if(k==='Space'){
 const near=[...this.blocks].filter(([,a])=>floorAt(a.y)===this.floor).sort((a,b)=>Math.abs(a[1].x-this.hero.x)-Math.abs(b[1].x-this.hero.x))[0]
 if(near)this.dig(near[0]);else this.say(tr('ลงไปขุดแร่ในเหมืองก่อน','Go underground to mine'))
 }
 }
 }
 go(x:number,l:number){
 this.target=clamp(x,45,1515);this.goal=l;this.auto=true;this.pending='';this.mining='';this.carry=0
 }
 dig(key:string){
 if(this.quantity>=this.capacity){this.shop();return}
 const block=this.blocks.get(key)!
 this.go(block.x+(block.x<780?95:-95),floorAt(block.y));this.pending=key
 }
 step(dt:number,time:number){
 const h=this.hero,dir=this.buildMode?0:Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA'))
 if(dir&&!this.transit)this.go(h.x+dir*300,this.floor)
 let anim='idle'
 if(this.transit){
 const dy=levels[this.floor]-h.y
 h.y+=Math.sign(dy)*Math.min(Math.abs(dy),dt*230)
 if(h.x===780)this.lift.y=h.y
 else anim='walk'
 if(h.y===levels[this.floor])this.transit=false
 }else{
 const change=this.goal!==this.floor
 const ladder=Math.min(this.goal,this.floor)>=1?(h.x<435?90:h.x>1125?1470:780):780
 const dest=change?ladder:this.target
 const dx=dest-h.x
 if(Math.abs(dx)>.01){
 h.setFlipX(dx>0);h.x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*265);anim=this.carry?'carry':'walk'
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
 this.say('+'+gained+' '+tr(thai[i]+' • กำลังขนไปลิฟต์',oreNames[i]+' • Taking ore to lift'))
 const next=oreNames[roll(this.floor)]
 this.state.rocks[this.mining]=next
 a.setFrame(next);this.settle();this.mining='';this.carry=1;this.target=780
 }
 }else if(this.carry&&this.lift.y!==h.y){
 const d=h.y-this.lift.y;this.lift.y+=Math.sign(d)*Math.min(Math.abs(d),dt*340);anim='carry'
 }else this.carry=0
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
 const g=this.effects.clear()
 for(const [i,a] of this.machines.entries()){
 if(!this.flow.active.has(this.items[i])||!this.flow.perMinute)continue
 const k=this.items[i].k
 if(k==='belt'){
 const x=a.x+((time/13)%96-48)*(a.flipX?-1:1)
 g.fillStyle(0x251616).fillRoundedRect(x-10,a.y-a.displayHeight-9,20,12,4)
 g.fillStyle(0xffc220).fillRoundedRect(x-8,a.y-a.displayHeight-7,16,8,3)
 }else if(k==='bucket-gold'){
 const travel=(time/12)%(a.displayHeight-20)
 g.fillStyle(0xffe787).fillCircle(a.x,a.y-10-(a.flipX?travel:a.displayHeight-20-travel),4)
 }
 }
 for(const a of this.blocks.values()){
 if(!['gold','diamond'].includes(a.frame.name))continue
 const r=5+5*Math.sin(time/230+a.x)
 g.fillStyle(0xfffbd0).fillRect(a.x+13-r,a.y-44,r*2,2).fillRect(a.x+12,a.y-43-r,2,2*r)
 }
 if(time>this.hintUntil&&$('#tip').textContent)$('#tip').textContent=''
 }
}
new Phaser.Game({type:Phaser.CANVAS,parent:'game',backgroundColor:'#13283e',scale:{mode:Phaser.Scale.RESIZE,width:'100%',height:'100%'},scene:Mine,banner:false})


