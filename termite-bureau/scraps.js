// The ink and shadow share an atlas. Keep the full-resolution image
// until another bite changes the contour or the canvas is recycled.
function imprint(piece,count=piece.pulp.length){
 if(piece.image&&piece.drawn===count)return;
 const {paper,w,h,x,y,pulp}=piece;
 const image=piece.image??=paper.acquire(w,2*h+2),context=image.getContext('2d');
 const copy=context.createImageData(w,2*h+2),pixels=new Uint32Array(copy.data.buffer);
 const base=2*y*paper.mw+2*x,shade=(h+2)*w;
 for(let i=0;i<count;i++){
  const k=pulp[i];
  pixels[k]=paper.original[base+Math.floor(k/w)*paper.mw+k%w];
  pixels[shade+k]=0xff102036
 }
 context.putImageData(copy,0,0);piece.drawn=count
}
// A tear keeps the exact print and torn contour of the material in the jaws.
// The outer edge rolls into the grip. Its contact shadow moves across the wood.
export function drawPull(c,pull,jx,jy){
 const {piece,age,duration,angle,side}=pull;
 imprint(piece);
 const t=Math.min(1,age/duration);
 const lift=Math.sin(t*Math.PI),curl=t*t*(3-2*t);
 const dx=piece.x-pull.x,dy=piece.y-pull.y;
 c.save();
 c.translate(pull.x+(jx-pull.x)*t,pull.y+(jy-pull.y)*t);
 c.rotate(angle+side*lift*.14);
 c.scale(1-.97*curl,1-.95*curl*curl);
 c.rotate(-angle);
 c.globalAlpha=.32*lift;
 c.drawImage(piece.image,0,piece.h+2,piece.w,piece.h,dx+.55+lift,dy+1+lift,piece.w*.5,piece.h*.5);
 c.globalAlpha=1-.38*curl;
 c.drawImage(piece.image,0,0,piece.w,piece.h,dx,dy-lift*.9,piece.w*.5,piece.h*.5);
 c.restore();
 if(t>.08&&t<.91){
  const anchor=pull.anchor;
  const x=anchor?.x??piece.cx,y=anchor?.y??piece.cy;
  c.save();c.beginPath();c.moveTo(jx,jy);
  c.quadraticCurveTo((jx+x)*.5,(jy+y)*.5-1.7*lift,x,y);
  if(anchor){
   c.moveTo(x+side*.7,y);
   c.quadraticCurveTo((jx+x)*.5+side*1.7,(jy+y)*.5-.9*lift,jx,jy)
  }
  c.globalAlpha=1-curl*.7;c.strokeStyle='#fff2d6';c.lineWidth=.31;c.stroke();c.restore()
 }
}
export function sliver(c,x,y,angle,length,width,ink){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(length,width);
 c.beginPath();c.moveTo(-.55,.1);c.quadraticCurveTo(-.12,-.78,.54,-.25);
 c.quadraticCurveTo(.07,.34,-.55,.38);c.closePath();
 c.fillStyle='#61432c8c';c.fill();c.translate(0,-.42);
 c.fillStyle=ink||'#ecdeb9';c.fill();c.restore()
}

// A torn flake has a pale fibrous back and a small folded, sometimes inked, face.
const flakeOutline=new Path2D('M-.57 .18 L-.23 -.37 .09 -.29 .36 -.48 .53 .12 .12 .5 Z');
const foldedTip=new Path2D('M-.57 .18 L.1 -.04 .53 .12 .12 .5 Z');
function drawShaving(c,d){
 if(!d.flake){sliver(c,d.x,d.y-d.z,d.rot,d.length,d.width,d.ink);return}
 c.save();c.translate(d.x+.28+d.z*.36,d.y+.38+d.z*.36);
 c.rotate(d.rot);c.scale(d.length,d.width);
 c.fillStyle='#29160670';c.fill(flakeOutline);c.restore();
 c.save();c.translate(d.x,d.y-d.z);c.rotate(d.rot);c.scale(d.length,d.width);
 c.fillStyle='#f6eacf';c.fill(flakeOutline);
 c.fillStyle=d.ink||'#c8ad83';c.fill(foldedTip);c.restore()
}

export class Scraps {
 constructor(rng){
  this.rng=rng;this.flying=[];this.resting=[];this.fragments=[];
 }
 shed(x,y,angle,ink,carried=false,side=1){
  const random=this.rng;
  const size=carried?.52+random()**2*1.24:1.24+random()**2*1.16;
  // Pull loose fibres off to the side of the jaw, clear of the next bite.
  const direction=angle+Math.PI+(carried?(random()-.5)*2.5:side*(.68+random()*.64));
  const impulse=(carried?3:17+random()*13)/Math.sqrt(size);
  this.flying.push({x,y,z:carried?.4:.65,vz:carried?1:random()*5+2,vx:Math.cos(direction)*impulse,
   vy:Math.sin(direction)*impulse,rot:direction,spin:(random()-.5)*8,ink,
   length:size,width:carried?.2+size*(.1+.16*random()):size*(.44+random()*.24),
   age:0,carried,flake:!carried,lifetime:carried?Infinity:12+size*4})
 }
 detach(piece,a){
  const random=this.rng;
  const mass=Math.sqrt(piece.area);
  const impulse=6.5/Math.max(1,mass*.23);
  const fragment={piece,x:piece.cx,y:piece.cy,angle:0,
   vx:-Math.cos(a.angle)*impulse,vy:-Math.sin(a.angle)*impulse,omega:(random()-.5)*2.7,
   age:0,height:.65,remaining:1,owner:null,count:piece.pulp.length};
  this.fragments.push(fragment);
  return fragment
 }
 // Evaluate the nearest edge from the approaching worker's side. Use a
 // narrow band through the piece to avoid targeting a long side whisker.
 reach(f,angle){
  const {piece:p}=f,nx=Math.cos(angle-f.angle),ny=Math.sin(angle-f.angle);
  let reach=-Infinity;
  for(let i=0;i<f.count;i++){
   const k=p.pulp[i],x=p.x+(k%p.w+.5)*.5-p.cx,y=p.y+(Math.floor(k/p.w)+.5)*.5-p.cy;
   reach=Math.max(reach,-x*nx-y*ny-Math.abs(x*ny-y*nx)*.62)
  }
  return Math.max(.25,reach)
 }
 nibble(f,angle,radius,area){
  const {piece:p}=f,nx=Math.cos(angle-f.angle),ny=Math.sin(angle-f.angle);
  // Small tears expose the next edge, keeping surviving type at full size.
  let nearest=Infinity;
  for(let i=0;i<f.count;i++){
   const k=p.pulp[i],x=p.x+(k%p.w+.5)*.5-p.cx,y=p.y+(Math.floor(k/p.w)+.5)*.5-p.cy;
   nearest=Math.min(nearest,(x+nx*radius)**2+(y+ny*radius)**2)
  }
  const limit=nearest+area*.61;
  let mx=0,my=0,removed=0;
  for(let i=f.count-1;i>=0;i--){
   const k=p.pulp[i],u=k%p.w,v=Math.floor(k/p.w);
   const x=p.x+(u+.5)*.5-p.cx,y=p.y+(v+.5)*.5-p.cy;
   if(removed>=12||(x+nx*radius)**2+(y+ny*radius)**2>limit){mx+=x;my+=y;continue}
   p.pulp[i]=p.pulp[--f.count];removed++
  }
  if(!f.count){f.remaining=0;return}
  // Shift the centre of mass without translating any surviving print.
  mx/=f.count;my/=f.count;
  const co=Math.cos(f.angle),si=Math.sin(f.angle);
  p.cx+=mx;p.cy+=my;f.x+=co*mx-si*my;f.y+=si*mx+co*my;
  f.omega+=(mx*ny-my*nx)*removed/p.pulp.length*.26;
  f.remaining=f.count/p.pulp.length
 }
 step(dt,workers){
  for(const f of this.fragments){
   f.age+=dt;
   const friction=Math.exp(-dt*4.3);
   f.x+=dt*f.vx;f.y+=dt*f.vy;f.angle+=dt*f.omega;
   f.vx*=friction;f.vy*=friction;f.omega*=friction;f.height*=Math.exp(-dt*7);
  }
  for(let i=this.flying.length-1;i>=0;i--){
   const d=this.flying[i];d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.vz-=38*dt;
   d.rot+=d.spin*dt;d.vx*=1-2*dt;d.vy*=1-2*dt;
   if(d.z>0)continue;
   this.flying.splice(i,1);
   d.z=0;
   this.resting.push(d);
   // The oldest shavings disperse as the workers brush the desk.
   if(this.resting.length>175){
    const oldest=this.resting.find(v=>v.carried);
    if(oldest){oldest.carried=false;oldest.lifetime=oldest.age+5;oldest.kicks=2}
   }
  }
  for(let i=this.resting.length-1;i>=0;i--){
   const d=this.resting[i];d.age+=dt;
   // Loose fluff is collected or brushed aside. A handful of heavier
   // transported shavings remain in small groups after the last bite.
   if(d.age>=d.lifetime){this.resting.splice(i,1);continue}
   if(d.age<.35||d.kicks>=2||d.lifetime-d.age<5)continue;
   for(const worker of workers){
    if(!worker.visible||worker.walking<.55)continue;
    const x=d.x-worker.x,y=d.y-worker.y;
    if(x*x+y*y>22*worker.scale*worker.scale)continue;
    const speed=10/d.length;
    d.vx=x*speed;d.vy=y*speed;d.vz=1;d.z=.12;d.spin=speed*.6;d.kicks=(d.kicks||0)+1;
    this.resting.splice(i,1);this.flying.push(d);break
   }
  }
 }
 draw(c){
  for(const f of this.fragments){
   const p=f.piece;imprint(p,f.count);
   c.save();c.translate(f.x,f.y);c.rotate(f.angle);
   c.scale(1,1-f.height*.18);
   const x=p.x-p.cx,y=p.y-p.cy;
   c.globalAlpha=.33;
   c.drawImage(p.image,0,p.h+2,p.w,p.h,x+.8,y+1.25+f.height,p.w/2,p.h/2);
   c.globalAlpha=1;
   c.drawImage(p.image,0,0,p.w,p.h,x,y-f.height,p.w/2,p.h/2);c.restore()
  }
  c.save();
  for(const d of this.resting){
   c.globalAlpha=Math.min(.94,(d.lifetime-d.age)/5);
   drawShaving(c,d)
  }
  c.restore();
  for(const d of this.flying)drawShaving(c,d)
 }
}
