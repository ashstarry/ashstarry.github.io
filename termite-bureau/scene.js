import {Scraps,drawPull,sliver} from './scraps.js';
import {drawWorker} from './worker-art.js';
import {Paper,canvas,random,clamp,cover} from './paper.js';
const TAU=Math.PI*2;
function oval(c,x,y,rx,ry,color,rotation=0){c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,TAU);c.fillStyle=color;c.fill()}
let contactShade;
function shadow(){
 if(contactShade)return contactShade;
 contactShade=canvas(44,18);const c=contactShade.getContext('2d');c.translate(22,9);c.scale(2,2);
 for(let i=3;i>0;i--)oval(c,-.6,0,6.8+i*.4,1.1+i*.45,'rgba(36,20,9,.095)');
 return contactShade
}
export function crest(target){const c=target.getContext('2d');c.save();c.translate(target.width*.49,target.height*.51);c.rotate(-.35);c.scale(3.55,3.55);drawWorker(c,.06,0,.8,.3);c.restore()}
function infoSeed(text){let h=37;for(const ch of text)h=(Math.imul(h,16777619)^ch.codePointAt(0))>>>0;return h}
export const MIN_WORKERS=8,MAX_WORKERS=48,DEFAULT_WORKERS=24;
const blend=(a,b,f)=>a+(b-a)*f;
function turn(a,heading,dt){
 a.steered=true;
 let error=Math.atan2(Math.sin(heading-a.angle),Math.cos(heading-a.angle));
 if(Math.abs(error)>3.02&&Math.abs(a.turnSpeed)>.4)error=Math.sign(a.turnSpeed)*Math.abs(error);
 const wanted=clamp(error*7.4,-3.15,3.15);
 a.turnSpeed+=clamp(wanted-a.turnSpeed,-dt*17,dt*17);
 a.angle+=a.turnSpeed*dt
}
function remember(a){
 a.prevX=a.x;a.prevY=a.y;a.prevAngle=a.angle;a.prevBend=a.bend;a.prevRecoil=a.recoil;
 a.prevGait=a.gait;a.prevStride=a.stride;a.prevGap=a.gap;a.prevSurface=a.surface;a.prevProbe=a.probe;a.prevTwist=a.twist
}
export class Scene{
 constructor(text,small,materials,print=null,count=DEFAULT_WORKERS){
  this.text=text;this.small=small;this.W=small?560:1000;this.H=small?570:478;this.pw=small?424:660;this.ph=small?355:319;
  if(print){
   const ratio=print.width/print.height,maxW=this.W*(small?.83:.79),maxH=this.H*(small?.81:.86);
   this.pw=Math.max(1,Math.round(Math.min(maxW,maxH*ratio)));this.ph=Math.max(1,Math.round(Math.min(maxH,maxW/ratio)));
  }
  this.cx=this.W*.503;this.cy=this.H*.498;this.angle=small?-.057:-.047;
  this.rng=random(infoSeed(text));this.paper=new Paper(this.pw,this.ph,text,materials.paper,this.rng,small,print);
  this.table=canvas(this.W*1.3,this.H*1.3);const table=this.table.getContext('2d');table.scale(1.3,1.3);
  table.fillStyle='#805f43';table.fillRect(0,0,this.W,this.H);if(materials.wood)cover(table,materials.wood,0,0,this.W,this.H);
  const warm=table.createLinearGradient(0,0,this.W,this.H);warm.addColorStop(0,'rgba(249,228,196,.13)');warm.addColorStop(.5,'rgba(93,68,47,.03)');warm.addColorStop(1,'rgba(36,32,27,.18)');table.fillStyle=warm;table.fillRect(0,0,this.W,this.H);
  this.surface=canvas((this.pw+8)*2,(this.ph+12)*2);this.layer=this.surface.getContext('2d',{willReadFrequently:true});
  this.scraps=new Scraps(random(infoSeed(text)+113));this.debris=this.scraps.flying;
  this.pulls=[];this.settled=0;this.carried=0;this.activeTime=0;this.t=0;this.started=false;this.done=false;
  this.zoom=1;this.wantZoom=false;this.focus=null;this.follow={x:this.W*.32,y:this.H*.71};this.scent=new Float32Array(66*50);this.evaporate=0;
  this.insects=[];this.workerCount=0;this.setWorkerCount(count);
 }
 unproject(x,y){
  const dx=x-this.cx,dy=y-this.cy,c=Math.cos(this.angle),s=Math.sin(this.angle);
  return {x:this.pw/2+c*dx+s*dy,y:this.ph/2-s*dx+c*dy}
 }
 fitDesk(width,height){
  if(!(width>0&&height>0))return;
  // Use one scale for both axes. The rotated sheet and its margins must fit.
  const cos=Math.cos(this.angle),sin=Math.abs(Math.sin(this.angle));
  const minW=(this.pw*cos+this.ph*sin)/.87,minH=(this.ph*cos+this.pw*sin)/.84;
  const scale=Math.min(width/minW,height/minH),w=width/scale,h=height/scale;
  if(Math.abs(this.W-w)<.01&&Math.abs(this.H-h)<.01)return;
  const oldX=this.cx,oldY=this.cy;
  this.W=w;this.H=h;this.cx=w*.503;this.cy=h*.498;
  for(const point of [this.follow,this.focus]){
   if(point){point.x+=this.cx-oldX;point.y+=this.cy-oldY}
  }
  for(const worker of this.insects){
   if(!worker.visible){
    const pos=this.entryPosition(worker.edge,worker.entryFraction,worker.entryPad);
    worker.x=pos.x;worker.y=pos.y;
    worker.angle=Math.atan2(this.ph*.5-pos.y,this.pw*.5-pos.x);remember(worker)
   }else if(worker.mode==='exit')this.sendHome(worker)
  }
 }
 entryPosition(edge,along,pad){
  const x=edge===0?-pad:edge===2?this.W+pad:along*this.W;
  const y=edge===1?-pad:edge===3?this.H+pad:along*this.H;
  return this.unproject(x,y)
 }
 entrant(i){
  // Every group uses all four edges, with separate diagonal corner approaches.
  const edge=i%4,corner=Math.floor(i/4)%2===1,pad=17+this.rng()*9;
  const along=corner?(.035+this.rng()*.055):(.16+this.rng()*.68);
  const f=corner&&(edge===1||edge===2)?1-along:along;
  const pos=this.entryPosition(edge,f,pad),angle=Math.atan2(this.ph*.5-pos.y,this.pw*.5-pos.x);
  const a={...pos,entryFraction:f,entryPad:pad,edge,angle,pos:i,scale:(.83+this.rng()*.25)*.88,speed:18+this.rng()*14,
   phase:this.rng()*TAU,gait:this.rng()*TAU,probe:this.rng()*TAU,mode:'dormant',visible:false,
   route:[],trail:[],tracing:false,misses:0,carryAt:2+(i*7)%9,meals:0,bouts:0,surface:0,velocity:0,turnSpeed:0,avoid:0,blocked:0,pause:0,
   walking:0,feelLeft:0,feelRight:0,groom:0,groomTime:0,
   tempo:.87+this.rng()*.24,patience:15+Math.floor(this.rng()*22),
   hesitate:1+this.rng()*3,recoil:0,twist:0,bend:0,stride:0,gap:.25,pullTime:-1};
  remember(a);return a
 }
 setWorkerCount(value){
  if(!Number.isFinite(value))return;
  const n=clamp(Math.round(value),MIN_WORKERS,MAX_WORKERS);
  while(this.insects.length<n)this.insects.push(this.entrant(this.insects.length));
  const old=this.workerCount;this.workerCount=n;
  for(const a of this.insects){
   if((a.pos>=old||n<old)&&a.pos<n&&(a.mode==='dormant'||a.mode==='exit')&&!this.done){
    if(!a.visible){
     const home=this.entryPosition(a.edge,a.entryFraction,a.entryPad);
     a.x=home.x;a.y=home.y;a.angle=Math.atan2(this.ph*.5-a.y,this.pw*.5-a.x);
     a.trail=[];a.tracing=true;remember(a)
    }
    a.mode='wait';a.route=[];a.misses=0;a.sidestep=null;a.timer=(Math.max(0,a.pos-(this.started?old:0))*.17)+this.rng()*.25;
    a.hesitate=1+this.rng()*3;a.blocked=0
   }else if(a.pos>=n&&a.mode!=='dormant'&&a.mode!=='exit'&&a.mode!=='carry')this.sendHome(a)
  }
 }
 sendHome(a){
  this.releaseSite(a);
  if(!a.visible){a.mode='dormant';return}
  const home=this.entryPosition(a.edge,a.entryFraction,a.entryPad);
  // Rejoin the closest part of this worker's approach, then follow it outward.
  const trail=a.trail.filter(p=>{
   const q=this.project(p.x,p.y);return q.x>=0&&q.y>=0&&q.x<=this.W&&q.y<=this.H
  });
  let nearest=-1,distance=Math.hypot(home.x-a.x,home.y-a.y);
  trail.forEach((p,i)=>{
   const d=Math.hypot(p.x-a.x,p.y-a.y);
   if(d<distance){nearest=i;distance=d}
  });
  const back=trail.slice(0,nearest+1).reverse(),join=back[0]||home;
  a.route=[...this.paper.detour(a.x,a.y,join.x,join.y),...back];
  a.tx=home.x;a.ty=home.y;a.mode='exit';a.tracing=false;a.sidestep=null;
  a.pause=.15+this.rng()*1.45;a.blocked=0
 }
 get returning(){return this.done&&this.insects.some(a=>a.visible)}
 carryTarget(a){
  // Fragments need a clear resting place a few body lengths from this cut.
  const back=a.angle+Math.PI,side=this.rng()<.5?-1:1;
  for(const offset of [0,.52,-.52,1.05,-1.05]){
   const angle=back+side*offset,d=17+this.rng()*14;
   const x=a.x+Math.cos(angle)*d,y=a.y+Math.sin(angle)*d,p=this.project(x,y);
   if(p.x<10||p.y<10||p.x>this.W-10||p.y>this.H-10||this.paper.onPaper(x,y))continue;
   if(this.insects.some(other=>other!==a&&other.visible&&
    (Math.hypot(other.x-x,other.y-y)<12||(other.mode==='carry'&&Math.hypot(other.tx-x,other.ty-y)<14))))continue;
   return {x,y}
  }
  return null
 }
 get progress(){
  const loose=this.scraps.fragments.reduce((area,f)=>area+f.remaining*f.piece.area,0);
  return clamp((this.paper.gone-4*loose)/this.paper.total,0,1)
 }
 project(x,y){const dx=x-this.pw/2,dy=y-this.ph/2;return{x:this.cx+dx*Math.cos(this.angle)-dy*Math.sin(this.angle),y:this.cy+dx*Math.sin(this.angle)+dy*Math.cos(this.angle)}}
 scentAt(x,y){return clamp(Math.floor((y+100)/12),0,49)*66+clamp(Math.floor((x+90)/13),0,65)}
 walk(a,x,y,dt,slow=false){
  let dx=x-a.x,dy=y-a.y;const d=Math.hypot(dx,dy);
  if(d<.65){a.velocity=0;return true}
  if(a.pause>0){a.pause-=dt;a.velocity=0;return false}
  a.hesitate-=dt;if(a.hesitate<0&&d>18){a.hesitate=2+this.rng()*4.5;a.pause=.12+this.rng()*.28}
  let dir=Math.atan2(dy,dx);
  if(d>12){
   let steer=0;
   for(const other of this.insects){
    if(a===other||!other.visible)continue;
    const ox=other.x-a.x,oy=other.y-a.y,front=ox*Math.cos(dir)+oy*Math.sin(dir),side=oy*Math.cos(dir)-ox*Math.sin(dir);
    if(front>0&&front<16&&Math.abs(side)<6)steer+=(side>0?-1:1)*(1-front/16)*(1-Math.abs(side)/7);
   }
   const left=this.scent[this.scentAt(a.x+8*Math.cos(dir-.5),a.y+8*Math.sin(dir-.5))],right=this.scent[this.scentAt(a.x+8*Math.cos(dir+.5),a.y+8*Math.sin(dir+.5))];
   a.avoid+=(clamp(steer,-1,1)-a.avoid)*(1-Math.exp(-dt*4));
   dir+=a.avoid*1.25+Math.sin(this.t*1.25+a.phase)*.09+(right-left)/Math.max(4,left+right)*.12;
  }
  const on=this.paper.onPaper(a.x+Math.cos(a.angle)*3,a.y+Math.sin(a.angle)*3)?1:0;
  if(on!==a.lastSurface&&a.lastSurface!==undefined){a.pause=.10+this.rng()*.10;a.velocity*=.5}
  a.lastSurface=on;
  turn(a,dir,dt);const delta=dir-a.angle;
  const wanted=Math.min(a.speed*(slow?.76:1),d*5)*Math.max(0,Math.cos(delta));
  a.velocity+=clamp(wanted-a.velocity,-dt*130,dt*70);
  const step=Math.min(d,a.velocity*dt),fx=Math.cos(a.angle),fy=Math.sin(a.angle);
  let sx=fx*step,sy=fy*step;
  // Give a planted worker right of way. Two overlapping abdomen/head discs
  // approximate each body; remove the inward component of the walking step.
  if(step>0)for(const other of this.insects){
   if(a===other||!other.visible||(other.x-a.x)**2+(other.y-a.y)**2>160)continue;
   const ofx=Math.cos(other.angle),ofy=Math.sin(other.angle);
   for(const ownPart of [-3.0,2.7])for(const otherPart of [-3.0,2.7]){
    const nx=a.x+sx+fx*ownPart*a.scale-other.x-ofx*otherPart*other.scale;
    const ny=a.y+sy+fy*ownPart*a.scale-other.y-ofy*otherPart*other.scale;
    const ds=nx*nx+ny*ny,diam=1.95*(a.scale+other.scale);
    if(ds>=diam*diam||ds<.001)continue;
    const inward=(sx*nx+sy*ny)/ds;
    if(inward<0){sx-=nx*inward;sy-=ny*inward}
   }
  }
  a.x+=sx;a.y+=sy;
  if(step>.04&&Math.hypot(sx,sy)<step*.22){a.blocked=(a.blocked||0)+dt}
  else a.blocked=Math.max(0,(a.blocked||0)-dt);
  if(a.blocked>.6){
   a.blocked=0;
   if(a.mode==='go'&&a.site){this.paper.sites.delete(a.site);a.site=null;a.mode='wait';a.timer=.25+this.rng()*.35}
   else if((a.mode==='carry'||a.mode==='exit'||a.mode==='flake')&&!a.sidestep){
    const side=this.rng()<.5?1:-1;
    a.sidestep={x:a.x-fy*side*11-fx*3,y:a.y+fx*side*11-fy*3,time:1.15}
   }
  }
  if(a.mode==='carry'){const ix=this.scentAt(a.x,a.y);this.scent[ix]=Math.min(25,this.scent[ix]+dt*3)}
  return false;
 }
 travel(a,x,y,dt){
  if(a.sidestep){
   const p=a.sidestep;p.time-=dt;
   if(p.time<=0||this.walk(a,p.x,p.y,dt,true))a.sidestep=null;
   return false
  }
  if(!a.route?.length)return this.walk(a,x,y,dt,a.mode==='carry'||a.mode==='survey');
  const p=a.route[0];
  if(Math.hypot(p.x-a.x,p.y-a.y)<2||this.walk(a,p.x,p.y,dt,a.mode==='carry'))a.route.shift();
  return false
 }
 releaseSite(a){
  if(a.site){this.paper.sites.delete(a.site);a.site=null}
  if(a.fragment){
   const f=a.fragment;
   if(f.owner===a){f.owner=f.helper;f.helper=null}
   else if(f.helper===a)f.helper=null;
   a.fragment=null
  }
 }
 recruit(a,f){
  this.releaseSite(a);
  if(f.owner)f.helper=a;else f.owner=a;
  a.fragment=f;a.mode='flake';a.timer=.21*a.tempo;a.route=[];a.blocked=0;
  const bearing=Math.atan2(f.y-a.y,f.x-a.x),reach=7.4*a.scale;
  a.tx=f.x-Math.cos(bearing)*reach;a.ty=f.y-Math.sin(bearing)*reach;
  a.route=this.paper.detour(a.x,a.y,a.tx,a.ty)
 }
 feedLoose(a,dt,onSound){
  const f=a.fragment,angle=Math.atan2(f.y-a.y,f.x-a.x);
  const ox=Math.cos(angle),oy=Math.sin(angle);
  const radius=this.scraps.reach(f,angle);
  if(f.helper===a&&f.remaining*f.piece.area<28){
   this.releaseSite(a);a.mode='wait';a.timer=.3;return
  }
  const reach=7.4*a.scale+radius;
  const distance=Math.hypot(f.x-a.x,f.y-a.y);
  if(distance>reach+2){
   if(this.travel(a,f.x-ox*reach,f.y-oy*reach,dt))a.route=[];
   return
  }
  a.route=[];turn(a,angle,dt);
  const shift=clamp(distance-reach,-dt*12,dt*20);
  a.x+=ox*shift;a.y+=oy*shift;
  if(Math.cos(a.angle-angle)<.995||Math.abs(distance-reach)>.45)return;
  a.timer-=dt;
  a.gap=.035+.8*Math.sin(Math.PI*clamp(a.timer/(.29*a.tempo),0,1))**2;
  if(a.timer>0)return;
  a.gap=.035;a.timer=.29*a.tempo;
  const strength=1/Math.max(1,Math.sqrt(f.piece.area*f.remaining)/7);
  f.vx-=ox*1.45*strength;f.vy-=oy*1.45*strength;
  f.omega+=(this.rng()-.5)*.64*strength;f.height=.28;
  a.pullTime=0;a.pullSide=f.omega<0?-1:1;
  onSound?.('bite',this.project(f.x-ox*radius,f.y-oy*radius),a.pos);
  this.scraps.nibble(f,angle,radius,(1.25+this.rng()*.95)*a.scale);
  if(f.remaining>0)return;
  this.scraps.fragments.splice(this.scraps.fragments.indexOf(f),1);
  if(f.piece.image)this.paper.patches.push(f.piece.image);
  const partners=[f.owner,f.helper];
  for(const worker of partners)if(worker){
   this.releaseSite(worker);worker.mode='wait';worker.timer=.08
  }
 }
 endBout(a){
  this.releaseSite(a);a.bouts++;
  const drop=a.bouts>=a.carryAt&&a.forageMass>1?this.carryTarget(a):null;
  if(a.bouts>=a.carryAt)a.carryAt=a.bouts+22+Math.floor(this.rng()*20);
  if(drop){
   a.mode='carry';a.tx=drop.x;a.ty=drop.y;
   a.route=this.paper.detour(a.x,a.y,a.tx,a.ty);a.cargoLength=1.05+this.rng()*1.35
  }else{
   a.mode='wait';a.timer=.13+this.rng()*.36;
   if(this.rng()<.085){a.groomTime=.55+this.rng()*.53;a.timer=a.groomTime}
  }
 }
 feed(a,dt,onSound){
  const site=a.site;
  if(!this.paper.solid[site.index]){this.endBout(a);return}
  a.chew+=dt;
  const arc=clamp(a.chew/a.phaseTime,0,1);
  a.steered=true;a.turnSpeed=0;
  a.angle=a.startAngle+(a.restAngle-a.startAngle)*arc*arc*(3-2*arc);
  const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy);
  const t=Math.min(1,a.chew/a.phaseTime);
  const advance=Math.min(d,dt*11*clamp((t-.12)*5,0,1));
  if(d>.01){a.x+=dx/d*advance;a.y+=dy/d*advance}
  // Open on the approach and hold the mandibles closed through the pull.
  // A closure is also the only point at which the mask and audio change.
  a.gap=.035+.87*Math.sin(Math.PI*clamp((t-.11)/.88,0,1))**2;
  if(t<1||d>.17)return;
  a.gap=.035;
  const x=a.x+Math.cos(a.angle)*7.4*a.scale,y=a.y+Math.sin(a.angle)*7.4*a.scale;
  const power=(a.meals===0?.42:a.meals===1?.72:1)*(.9+.20*this.rng());
  const piece=this.paper.bite(x,y,a.angle,site,this.rng,a.scale,power);
  if(!piece){this.endBout(a);return}
  const {lip,loose}=piece;
  a.startAngle=a.angle;a.meals++;a.forageMass+=piece.area;
  a.pullTime=0;a.pullSide=a.sweep;
  // Two short scrapes followed by a longer pull and a moment of rest.
  const tug=a.meals%3===0;
  a.phaseTime=((tug?.33:.18)+.085*this.rng())*a.tempo;a.chew=0;
  const root=lip.find(k=>this.paper.solid[k]);
  const anchor=root==null?null:{k:root,x:(root%this.paper.mw+.5)*.5,y:(Math.floor(root/this.paper.mw)+.5)*.5};
  this.pulls.push({a,piece,x,y,anchor,angle:a.angle,side:a.sweep,age:0,duration:a.phaseTime*(tug?.85:.68)});
  const type=loose.some(f=>f.area>4)?'tear':tug&&this.rng()<.18?'fibre':'bite';
  onSound?.(type,this.project(x,y),a.pos);
  const colour=this.paper.original[site.index],green=(colour>>>8)&255;
  a.ink=green<185?'rgb('+(colour&255)+' '+green+' '+((colour>>>16)&255)+')':null;
  if(type==='tear'||(tug&&this.scraps.rng()<.2))this.scraps.shed(x,y,a.angle,a.ink,false,a.sweep);
  if(loose.length){
   const fragments=loose.map(part=>this.scraps.detach(part,a));
   const peeled=fragments.find(f=>f.piece.area>12);
   if(peeled){this.recruit(a,peeled);return}
  }
  if(this.rng()<(tug?.60:.15))a.sweep*=-1;
  if(--a.boutLeft>0&&this.paper.followLip(a,lip,a.sweep)){
   this.retarget(a,site)
  }else this.endBout(a)
 }
 retarget(a,site){
  a.tx=site.x-Math.cos(a.restAngle)*7.4*a.scale;a.ty=site.y-Math.sin(a.restAngle)*7.4*a.scale
 }
 begin(){this.started=true}
 step(dt,onSound){
  this.t+=dt;
  if(!this.started)return;
  this.activeTime+=dt;this.evaporate+=dt;if(this.evaporate>2){this.evaporate=0;for(let i=0;i<this.scent.length;i++)this.scent[i]*=.92}
  for(let i=this.pulls.length-1;i>=0;i--){
   const pull=this.pulls[i];pull.age+=dt;
   if(pull.anchor&&!this.paper.solid[pull.anchor.k])pull.anchor=null;
   if(pull.age>=pull.duration){
    if(pull.piece.image)this.paper.patches.push(pull.piece.image);
    this.pulls.splice(i,1)
   }
  }
  for(const a of this.insects){
   if(a.mode==='dormant')continue;
   remember(a);a.steered=false;
   const height=this.paper.onPaper(a.x,a.y)?1:0;a.surface+=(height-a.surface)*Math.min(1,dt*9);
   if((a.pos>=this.workerCount||this.done)&&a.mode!=='exit'&&a.mode!=='carry')this.sendHome(a);
   if(a.mode==='dormant')continue;
   if(a.mode==='exit'){
    this.travel(a,a.tx,a.ty,dt);
    const q=this.project(a.x,a.y);
    if(q.x < -13||q.y < -13||q.x>this.W+13||q.y>this.H+13){a.visible=false;a.mode='dormant';a.velocity=0}
    continue
   }
   if(a.mode==='flake'){this.feedLoose(a,dt,onSound);continue}
   if(a.mode==='wait'){
    a.timer-=dt;if(a.timer>0)continue;
    if(a.pos===2&&!a.surveyed){
     a.surveyed=true;a.visible=true;a.mode='survey';a.tx=clamp(a.x,this.pw*.06,this.pw*.94);a.ty=clamp(a.y,this.ph*.06,this.ph*.94);a.surveyPause=.7;continue
    }
    let fragment=null,nearest=this.paper.gone===this.paper.total?Infinity:38;
    for(const f of this.scraps.fragments){
     const d=Math.hypot(a.x-f.x,a.y-f.y);
     if(d>=nearest)continue;
     if(f.owner){
      // Two opposing pulls move the same piece. A second worker can
      // help only from a clear side of a large enough loose fragment.
      if(f.helper||d>30||f.remaining*f.piece.area<68)continue;
      if((f.owner.x-f.x)*(a.x-f.x)+(f.owner.y-f.y)*(a.y-f.y)>0)continue
     }
     nearest=d;fragment=f
    }
    if(fragment){a.visible=true;this.recruit(a,fragment);continue}
    const site=this.paper.claim(a);
    if(!site){
     a.misses++;
     // As the last edges fill up, idle foragers stop queuing for occupied slots.
     const leaveThreshold=.89+.09*((a.pos*19)%47)/46;
     if(this.progress>leaveThreshold&&a.misses>=4+a.pos%5&&
      this.insects.filter(w=>w.pos<this.workerCount&&w.mode!=='dormant'&&w.mode!=='exit').length>4)this.sendHome(a);
     else a.timer=.25+this.rng()*.45;
     continue
    }
    a.misses=0;a.visible=true;a.site=site;
    const dist=Math.hypot(site.x-a.x,site.y-a.y);
    a.restAngle=site.angle;
    this.retarget(a,site);a.route=dist>22?this.paper.detour(a.x,a.y,a.tx,a.ty):[];
    a.mode=dist<18?'sniff':'go';a.timer=.08+this.rng()*.12;
   }
   if(a.mode==='survey'){
    if(this.travel(a,a.tx,a.ty,dt)){a.surveyPause-=dt;if(a.surveyPause<=0){a.mode='wait';a.timer=.2}}
    continue
   }
   if(a.mode==='go'){
    if(!this.paper.solid[a.site.index]){this.releaseSite(a);a.mode='wait';a.timer=.03;continue}
    if(this.travel(a,a.tx,a.ty,dt)){a.mode='sniff';a.velocity=0}continue
   }
   if(a.mode==='sniff'){
    if(!this.paper.solid[a.site.index]){this.releaseSite(a);a.mode='wait';a.timer=.03;continue}
    a.tracing=false;
    const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy),bearing=Math.atan2(dy,dx);
    turn(a,d>11?bearing:a.restAngle,dt);
    const step=Math.min(d,dt*(d>2?19:8))*(d>11?Math.max(0,Math.cos(bearing-a.angle)):1);
    if(d>.015){a.x+=dx/d*step;a.y+=dy/d*step}
    const delta=Math.atan2(Math.sin(a.restAngle-a.angle),Math.cos(a.restAngle-a.angle));
    if(d<.15&&Math.abs(delta)<.035&&Math.abs(a.turnSpeed)<.27){a.timer-=dt;if(a.timer<=0){
     a.mode='eat';a.startAngle=a.angle;a.restAngle=a.angle+delta;a.chew=0;a.phaseTime=.24+this.rng()*.10;a.boutLeft=a.patience+Math.floor(this.rng()*7);
     a.sweep=this.rng()<.5?-1:1;a.forageMass=0
    }}continue
   }
   if(a.mode==='eat'){this.feed(a,dt,onSound);continue}
   if(a.mode==='carry'){if(this.travel(a,a.tx,a.ty,dt)){
    const x=a.x+Math.cos(a.angle)*7.4*a.scale,y=a.y+Math.sin(a.angle)*7.4*a.scale;
    this.scraps.shed(x,y,a.angle,a.ink,true);this.carried++;
    if(a.pos%3===0)this.scraps.shed(x,y,a.angle+.5,null,true);
    onSound?.('drop',this.project(x,y),a.pos);a.mode='wait';a.timer=.3+this.rng()*.5}
    continue
   }

  }
  for(const a of this.insects){
   if(!a.visible)continue;
   if(a.tracing){
    const last=a.trail.at(-1);
    if(!last||Math.hypot(a.x-last.x,a.y-last.y)>28)a.trail.push({x:a.x,y:a.y})
   }
   if(!a.steered&&a.turnSpeed)turn(a,a.angle,dt);
   const distance=Math.hypot(a.x-a.prevX,a.y-a.prevY),rotation=a.angle-a.prevAngle;
   // The legs travel a shorter distance per gait cycle on smaller workers.
   const effort=distance/a.scale+Math.abs(rotation)*2.1;
   a.gait+=effort*.86;
   const walking=clamp(effort/(dt*11),0,1);
   a.walking+=(walking-a.walking)*(1-Math.exp(-dt*25));
   const fx=Math.cos(a.angle),fy=Math.sin(a.angle);
   const tipX=a.x+10*fx*a.scale,tipY=a.y+10*fy*a.scale,span=3*a.scale;
   let left=this.paper.onPaper(tipX+fy*span,tipY-fx*span);
   let right=this.paper.onPaper(tipX-fy*span,tipY+fx*span);
   if(!left||!right)for(const b of this.insects){
    if(a===b||!b.visible)continue;
    const x=b.x-tipX,y=b.y-tipY;
    if(x*x+y*y>64)continue;
    if((x-fy*span)**2+(y+fx*span)**2<19*b.scale*b.scale)left=true;
    if((x+fy*span)**2+(y-fx*span)**2<19*b.scale*b.scale)right=true
   }
   a.feelLeft+=(Number(left)-a.feelLeft)*(1-Math.exp(-dt*12));
   a.feelRight+=(Number(right)-a.feelRight)*(1-Math.exp(-dt*12));
   a.groomTime=Math.max(0,a.groomTime-dt);
   a.groom+=(Number(a.groomTime>0)-a.groom)*(1-Math.exp(-dt*13));
   a.stride+=(Math.sin(a.gait)*walking-a.stride)*(1-Math.exp(-dt*25));
   a.bend+=(clamp(-rotation/dt*.075,-.18,.18)-a.bend)*(1-Math.exp(-dt*8));
   a.probe+=dt*(1.8+walking*.9)+distance*.03;
   if(a.mode!=='eat'&&a.mode!=='flake')a.gap+=(.28-a.gap)*(1-Math.exp(-dt*16));
   if(a.pullTime>=0){
    a.pullTime+=dt;const u=Math.min(1,a.pullTime/.16);
    a.recoil=(a.meals%3===0?.23:.11)*a.scale*Math.sin(u*Math.PI)**2;a.twist=a.pullSide*a.recoil*.04;
    if(u===1){a.pullTime=-1;a.recoil=0;a.twist=0}
   }
  }
  this.scraps.step(dt,this.insects);
  this.settled=this.scraps.resting.length;
  this.done=this.paper.gone===this.paper.total&&!this.scraps.fragments.length&&!this.pulls.length;
 }
 composite(){
  const p=this.paper;if(!p.fullRedraw&&!p.regions.size)return;
  // Build the transparent paper and its contact shadow in paper coordinates.
  // Tiles cover integer texture pixels before the single rotation onto the desk.
  const c=this.layer;c.save();
  if(!p.fullRedraw){
   c.beginPath();for(const id of p.regions)c.rect(id%(p.nx+1)*64,Math.floor(id/(p.nx+1))*64,64,64);
   c.clip()
  }
  c.scale(2,2);p.draw(c);
  c.restore();p.regions.clear();p.fullRedraw=false
 }
 pointAt(x,y){this.focus={x:this.follow.x+(x-this.W/2)/this.zoom,y:this.follow.y+(y-this.H/2)/this.zoom}}
 render(c,dt=0,fraction=1){
  const px=c.canvas.width/this.W,py=c.canvas.height/this.H;c.setTransform(px,0,0,py,0,0);
  let targetZoom=this.wantZoom?(this.small?4:4.2):1;
  let target=this.focus;
  if(!target){
   const feeding=a=>a.mode==='eat'||a.mode==='flake';
   if(!this.wantZoom)this.tracked=null;
   else if(!this.tracked?.visible||this.tracked.mode==='exit'||
    (!feeding(this.tracked)&&this.t-this.lastMeal>2.8)){
    const current=this.tracked;
    let best=Infinity;this.tracked=null;
    for(const a of this.insects){
     if(!a.visible||a.mode==='exit')continue;
     const p=this.project(a.x,a.y);if(p.x<0||p.y<0||p.x>this.W||p.y>this.H)continue;
     const score=Math.hypot(p.x-this.follow.x,p.y-this.follow.y)+(feeding(a)?0:180)-(a===current?65:0);
     if(score<best){best=score;this.tracked=a}
    }
    if(current!==this.tracked)this.lastMeal=this.t
   }
   const a=this.tracked;
   if(a&&feeding(a))this.lastMeal=this.t;
   target=a?this.project(blend(a.prevX,a.x,fraction),blend(a.prevY,a.y,fraction)):
    this.wantZoom?this.follow:{x:this.W/2,y:this.H/2}
  }
  // Widen the field during long transfers. Resolve the new subject
  // before closing in, rather than speeding across an empty desk.
  if(this.wantZoom&&!this.focus){
   const span=Math.max(Math.abs(target.x-this.follow.x)/this.W,Math.abs(target.y-this.follow.y)/this.H);
   targetZoom=Math.min(targetZoom,.5/Math.max(.05,span))
  }
  this.zoom+=(Math.max(1,targetZoom)-this.zoom)*(1-Math.exp(-dt*4.1));
  const z=this.zoom,cx=this.W/2,cy=this.H/2;
  const dx=clamp(target.x,cx/z,this.W-cx/z)-this.follow.x,dy=clamp(target.y,cy/z,this.H-cy/z)-this.follow.y;
  const ease=Math.min(1-Math.exp(-dt*3.9),dt*(this.zoom<2.6?360:188)/Math.max(1,Math.hypot(dx,dy)));
  this.follow.x=clamp(this.follow.x+dx*ease,cx/z,this.W-cx/z);
  this.follow.y=clamp(this.follow.y+dy*ease,cy/z,this.H-cy/z);
  c.translate(cx,cy);c.scale(z,z);c.translate(-this.follow.x,-this.follow.y);
  this.composite();
  // In close-up, draw the visible wood instead of scaling the entire desk.
  const scale=Math.max(this.W/this.table.width,this.H/this.table.height);
  const sw=this.W/(z*scale),sh=this.H/(z*scale);
  const tx=this.follow.x-cx/z,ty=this.follow.y-cy/z;
  c.drawImage(this.table,(this.table.width-this.W/scale)/2+tx/scale,
   (this.table.height-this.H/scale)/2+ty/scale,sw,sh,tx,ty,this.W/z,this.H/z);
  c.translate(this.cx,this.cy);c.rotate(this.angle);c.translate(-this.pw/2,-this.ph/2);
  c.drawImage(this.surface,0,0,this.pw+8,this.ph+12);
  this.scraps.draw(c);
  for(const pull of this.pulls){
   const a=pull.a,angle=blend(a.prevAngle,a.angle,fraction);
   const reach=7.4*a.scale-blend(a.prevRecoil,a.recoil,fraction);
   drawPull(c,pull,blend(a.prevX,a.x,fraction)+Math.cos(angle)*reach,blend(a.prevY,a.y,fraction)+Math.sin(angle)*reach)
  }
  for(const a of this.insects){if(!a.visible)continue;
   const x=blend(a.prevX,a.x,fraction),y=blend(a.prevY,a.y,fraction);
   const angle=blend(a.prevAngle,a.angle,fraction),h=blend(a.prevSurface,a.surface,fraction);
   const recoil=blend(a.prevRecoil,a.recoil,fraction),twist=blend(a.prevTwist,a.twist,fraction);
   c.save();c.translate(x+.65*a.scale,y+.85*a.scale+h*.28);c.rotate(angle);c.scale(a.scale,a.scale);
   c.drawImage(shadow(),-11,-4.5,22,9);c.restore();
   c.save();c.translate(x,y-h*.40);c.rotate(angle+twist);c.translate(-recoil,0);c.scale(a.scale,a.scale);
   drawWorker(c,blend(a.prevStride,a.stride,fraction),blend(a.prevBend,a.bend,fraction),
    blend(a.prevProbe,a.probe,fraction),blend(a.prevGap,a.gap,fraction),{
     gait:blend(a.prevGait,a.gait,fraction),walking:a.walking,feelLeft:a.feelLeft,feelRight:a.feelRight,groom:a.groom,variant:a.pos
    });
   if(a.mode==='carry')sliver(c,7.65,.08,.13,a.cargoLength,.38,a.ink)
   c.restore()
  }
  c.setTransform(1,0,0,1,0,0);
 }
}
