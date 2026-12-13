import {Tear} from './tear.js';
import {FrayedEdge} from './fibres.js';
import {drawStock,printOnStock} from './printed-stock.js';
export function random(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function canvas(w,h){const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c}
export function pathOf(pts){const path=new Path2D();pts.forEach((p,i)=>i?path.lineTo(...p):path.moveTo(...p));path.closePath();return path}
export function cover(c,image,x,y,w,h){const scale=Math.max(w/image.width,h/image.height),sw=w/scale,sh=h/scale;c.drawImage(image,(image.width-sw)/2,(image.height-sh)/2,sw,sh,x,y,w,h)}
function boundary(w,h,rng){
 const corners=[[6,4],[w-9,1],[w-2,18],[w-1,h-8],[w-8,h-3],[5,h-1],[1,h-7]];
 let result=[];
 corners.forEach(([x,y],i)=>{const [nx,ny]=corners[(i+1)%corners.length];const dx=nx-x,dy=ny-y,d=Math.hypot(dx,dy);
  const steps=Math.ceil(d/2);for(let s=0;s<steps;s++){const f=s/steps,v=(rng()-.5)*1.85+.65*Math.sin(f*31+i*4);
   result.push([x+dx*f+dy/d*v,y+dy*f-dx/d*v])}});
 return pathOf(result);
}
function wrapped(ctx,text,maxW){
 const rows=[];
 for(const para of text.split('\n')){
  let row='';
  for(const ch of para){
   if(row&&ctx.measureText(row+ch).width>maxW){
    const lastSpace=row.lastIndexOf(' ');if(lastSpace>row.length*.32){rows.push(row.slice(0,lastSpace).trimEnd());row=row.slice(lastSpace+1)}
    else{rows.push(row.trimEnd());row=''}
   }
   row+=ch
  }rows.push(row.trimEnd())
 }return rows;
}
function writeLetter(ctx,w,h,text,mobile){
 const edge=w*.105;ctx.save();ctx.globalCompositeOperation='source-atop';
 ctx.fillStyle='#736c5d';ctx.font='small-caps '+(mobile?14:13)+'px Georgia,serif';ctx.fillText('Desk correspondence',edge,h*.144);
 ctx.strokeStyle='rgba(105,94,77,.29)';ctx.lineWidth=.52;ctx.beginPath();ctx.moveTo(edge,h*.19);ctx.lineTo(w-edge,h*.187);ctx.stroke();
 ctx.save();ctx.translate(w*.835,h*.127);ctx.rotate(-.069);ctx.strokeStyle='rgba(141,78,53,.70)';ctx.fillStyle='rgba(141,78,53,.82)';
 ctx.lineWidth=.85;ctx.strokeRect(-35,-10,70,20);ctx.font='10px Georgia,serif';ctx.textAlign='center';ctx.fillText('R E C E I V E D',0,3);ctx.restore();
 const body=text.trim().replace(/\n{3,}/g,'\n\n'),maxW=w*.8,space=h*.50;
 let size=mobile?43:49,rows=[],lineH;
 for(;size>=8;size--){ctx.font='500 '+size+'px Hand,"Segoe Print",Georgia,serif';lineH=size*1.11;rows=wrapped(ctx,body,maxW);if(rows.length*lineH<=space)break}
 ctx.fillStyle='#373a38';ctx.textBaseline='middle';
 const top=h*.505-(rows.length-1)*lineH/2;
 rows.forEach((row,i)=>{
  let x=edge+(i%3)*1.6;const baseline=top+i*lineH;
  // The pen rides over the folded ridge, with small changes of baseline and ink pressure.
  for(const [j,word] of row.split(/(\s+)/).entries()){
   const advance=ctx.measureText(word).width,fold=Math.exp(-((x+advance*.5-w*.5)**2)/110);
   ctx.save();ctx.translate(x,baseline+.65*Math.sin(j*1.7+i)-fold*.9);
   ctx.rotate(.0035*Math.sin(j+i*3));ctx.globalAlpha=.84+.065*Math.sin(j*.8+i);
   ctx.fillText(word,0,0);ctx.restore();x+=advance
  }
 });
 ctx.textBaseline='alphabetic';const bottom=h*.836;ctx.beginPath();ctx.moveTo(edge,bottom);ctx.lineTo(w-edge,bottom+.7);ctx.stroke();
 ctx.font='italic '+(mobile?14:12)+'px Georgia,serif';ctx.fillStyle='#786e5f';ctx.fillText('Termite Bureau',edge,bottom+h*.072);
 ctx.textAlign='right';ctx.font=(mobile?11:10)+'px Georgia,serif';ctx.fillText('Personal stationery',w-edge,bottom+h*.069);ctx.restore();
}
// A material sample spans half a desk pixel. Jaw positions remain in desk coordinates.
export class Paper {
 constructor(w,h,text,photo,rng,mobile,print){
  this.w=w;this.h=h;this.scale=2;
  const art=canvas(w*2,h*2),c=art.getContext('2d',{willReadFrequently:true});c.scale(2,2);
  let corner=0;
  if(photo){
   if(print)corner=drawStock(c,photo);else c.drawImage(photo,0,0,w,h)
  }else{c.fillStyle='#f0e8d5';c.fill(boundary(w,h,rng))}
  if(!print)writeLetter(c,w,h,text,mobile);
  this.mw=art.width;this.mh=art.height;
  const material=c.getImageData(0,0,this.mw,this.mh);
  if(print)this.watch=printOnStock(material,print,corner);
  // Exclude faint scan fringes from both the display and collision mask.
  for(let i=3;i<material.data.length;i+=4)if(material.data[i]<100)material.data[i]=0;
  this.material=material;this.colour=new Uint32Array(material.data.buffer);
  this.original=this.colour.slice();this.patches=[];
  this.tile=c.createImageData(64,64);this.rgba=new Uint32Array(this.tile.data.buffer);
  this.solid=new Uint8Array(this.mw*this.mh);this.total=0;this.gone=0;
  for(let i=0;i<this.solid.length;i++)if(material.data[i*4+3]){
   this.solid[i]=1;this.total++;
  }
  this.nx=Math.ceil(w/32);this.ny=Math.ceil(h/32);this.bins=Array.from({length:this.nx*this.ny},()=>new Set());
  this.tear=new Tear(this);this.fringe=new FrayedEdge(this);this.sites=new Set();this.regions=new Set();this.fullRedraw=true;
  for(let y=0;y<this.mh;y++)for(let x=0;x<this.mw;x++)if(this.exposed(x,y))this.bin(x,y).add(y*this.mw+x);
 }
 bin(x,y){return this.bins[(y>>6)*this.nx+(x>>6)]}
 has(x,y){return x>=0&&x<this.mw&&y>=0&&y<this.mh&&this.solid[y*this.mw+x]}
 onPaper(x,y){return this.has(Math.floor(x*2),Math.floor(y*2))}
 exposed(x,y){return this.has(x,y)&&(!this.has(x-1,y)||!this.has(x+1,y)||!this.has(x,y-1)||!this.has(x,y+1))}
 detour(x,y,tx,ty){
  // Walk around a broad band of intact paper when there is a route across
  // the desk. A thin broken lip can be crossed on foot.
  const clear=(ax,ay,bx,by)=>{
   const n=Math.ceil(Math.hypot(bx-ax,by-ay)/3);let hits=0;
   for(let i=1;i<n;i++){const t=i/n;hits=this.onPaper(ax+(bx-ax)*t,ay+(by-ay)*t)?hits+1:0;if(hits>=3)return false}
   return true
  };
  if(clear(x,y,tx,ty))return [];
  const pitch=10,cols=Math.ceil(this.w/pitch)+5,rows=Math.ceil(this.h/pitch)+5,n=cols*rows;
  const point=i=>({x:(i%cols-2)*pitch,y:(Math.floor(i/cols)-2)*pitch});
  function cell(px,py){return clamp(Math.round(px/pitch)+2,0,cols-1)+clamp(Math.round(py/pitch)+2,0,rows-1)*cols}
  const start=cell(x,y),end=cell(tx,ty),queue=new Int32Array(n),parent=new Int32Array(n).fill(-1);
  let head=0,tail=1,found=-1;queue[0]=start;parent[start]=start;
  while(head<tail){
   const i=queue[head++],here=point(i);
   if(i===end||(Math.hypot(here.x-tx,here.y-ty)<18&&clear(here.x,here.y,tx,ty))){found=i;break}
   for(const step of [-1,1,-cols,cols]){
    const j=i+step;if(j<0||j>=n||parent[j]!==-1||((step===1||step===-1)&&Math.floor(j/cols)!==Math.floor(i/cols)))continue;
    const next=point(j);if(this.onPaper(next.x,next.y))continue;
    parent[j]=i;queue[tail++]=j
   }
  }
  if(found<0)return [];
  const path=[{x:tx,y:ty}];for(let i=found;i!==start;i=parent[i])path.push(point(i));
  path.reverse();const way=[];let last={x,y};
  for(let i=0;i<path.length;i++){
   if(i+1<path.length&&clear(last.x,last.y,path[i+1].x,path[i+1].y))continue;
   way.push(path[i]);last=path[i]
  }
  return way
 }
 roomForHead(x,y,fx,fy,scale){
  // The jaw can reach a little over the lip, but both cheeks and the legs
  // behind them have to fit on the cleared side. This stops pinhole tunnels.
  for(const [back,half] of [[1.4,.70],[2.8,1.60],[4.7,2.05],[7.1,3.1],[9.8,3.95]]){
   const cx=x-back*scale*fx,cy=y-back*scale*fy,span=half*scale;
   if(this.onPaper(cx,cy)||this.onPaper(cx-fy*span,cy+fx*span)||this.onPaper(cx+fy*span,cy-fx*span))return false
  }
  return true
 }
 approach(index,a){
  const ix=index%this.mw,iy=Math.floor(index/this.mw),x=(ix+.5)*.5,y=(iy+.5)*.5;
  let nx=0,ny=0;
  for(let j=-9;j<=9;j+=3)for(let i=-9;i<=9;i+=3)if(this.has(ix+i,iy+j)){nx+=i;ny+=j}
  const normal=nx||ny?Math.atan2(ny,nx):a.angle;
  for(const off of [0,-.33,.33,-.72,.72,-1.27,1.27,Math.PI]){
   const facing=normal+off;
   if(this.roomForHead(x,y,Math.cos(facing),Math.sin(facing),a.scale))return facing
  }
  return null
 }
 claim(a){
  if(this.gone===this.total)return null;
  const mx=a.x+Math.cos(a.angle)*7.4*a.scale,my=a.y+Math.sin(a.angle)*7.4*a.scale;
  const bx=clamp(Math.floor(mx/32),0,this.nx-1),by=clamp(Math.floor(my/32),0,this.ny-1);
  let best=-1,score=Infinity,facing=0;
  for(let r=0;r<Math.max(this.nx,this.ny);r++){
   for(let j=Math.max(0,by-r);j<=Math.min(this.ny-1,by+r);j++)for(let i=Math.max(0,bx-r);i<=Math.min(this.nx-1,bx+r);i++){
    if(Math.max(Math.abs(i-bx),Math.abs(j-by))!==r)continue;
    for(const k of this.bins[j*this.nx+i]){
     const x=(k%this.mw+.5)*.5,y=(Math.floor(k/this.mw)+.5)*.5,d=(x-mx)**2+(y-my)**2;
     if(d>=score)continue;let free=true;
     for(const other of this.sites)if((other.x-x)**2+(other.y-y)**2<170){free=false;break}
     if(free){const dir=this.approach(k,a);if(dir!==null){best=k;score=d;facing=dir}}
    }
   }
   if(r>1&&best>=0&&((r-1)*32)**2>score)break
  }
  if(best<0)return null;
  const x=(best%this.mw+.5)*.5,y=(Math.floor(best/this.mw)+.5)*.5;
  const site={x,y,originX:x,originY:y,angle:facing,index:best};this.sites.add(site);return site;
 }
 acquire(w,h){
  const image=this.patches.pop()||canvas(1,1);
  if(image.width<w||image.height<h){
   image.width=Math.max(32,w);image.height=Math.max(32,h)
  }
  return image
 }
 bite(jx,jy,angle,site,rng,scale=1,power=1){
  if(!this.solid[site.index]||Math.hypot(jx-site.x,jy-site.y)>.45)return null;
  if(!this.roomForHead(jx,jy,Math.cos(angle),Math.sin(angle),scale))return null;
  const piece=this.tear.cut(site,angle,rng,scale,power);
  this.fringe.expose(piece.lip);
  if(this.gone===this.total){
   this.fullRedraw=true
  }
  return piece
 }
 // Approach another strand from the open side, without turning the worker
 // through a full circle at each stroke or drilling straight through the paper.
 followLip(a,lip,side){
  const site=a.site,fx=Math.cos(a.angle),fy=Math.sin(a.angle);
  const facing=a.angle+side*(.025+.046*Math.sin(a.phase*.8+a.meals*.35)**2);
  const nx=Math.cos(facing),ny=Math.sin(facing);
  let best=null,score=Infinity;
  for(const k of lip){
   if(!this.solid[k])continue;
   const x=(k%this.mw+.5)*.5,y=(Math.floor(k/this.mw)+.5)*.5;
   const dx=x-site.x,dy=y-site.y;
   const forward=dx*fx+dy*fy,across=dy*fx-dx*fy;
   // Sweep across the lip and return before deepening the notch.
   const cost=(forward-.25*a.scale)**2+(across-side*.98*a.scale)**2;
   if(cost>=score||forward<-.5||!this.roomForHead(x,y,nx,ny,a.scale))continue;
   let busy=false;
   for(const s of this.sites)if(s!==site&&(s.x-x)**2+(s.y-y)**2<94){busy=true;break}
   if(!busy){best={x,y,index:k};score=cost}
  }
  if(!best)return false;
  a.restAngle=facing;Object.assign(site,best);
  return true
 }
 paintTile(c,u,v){
  // Composite the three contact shadows only where paper is missing.
  // Each offset samples the same physical mask as the jaws.
  const w=this.mw,h=this.mh,ink=this.colour,tile=this.rgba;
  for(let y=v,j=0;y<v+64;y++){
   for(let x=u,k=y*w+x;x<u+64;x++,k++,j++){
    const colour=x<w&&y<h?ink[k]:0;
    if(colour>>>24===255){tile[j]=colour;continue}
    const close=x>0&&x<=w&&y>1&&y<h+2?(ink[k-w*2-1]>>>24)*.40:0;
    const mid=x>1&&x<w+2&&y>3&&y<h+4?(ink[k-w*4-2]>>>24)*.23:0;
    const far=x>3&&x<w+4&&y>7&&y<h+8?(ink[k-w*8-4]>>>24)*.14:0;
    const shadow=255-(255-close)*(1-mid/255)*(1-far/255);
    if(!colour){tile[j]=shadow>0?(Math.round(shadow)<<24)|0x121c28:0;continue}
    const opacity=colour>>>24,alpha=opacity+shadow*(1-opacity/255),ratio=opacity/alpha;
    const r=40+((colour&255)-40)*ratio,g=28+((colour>>>8&255)-28)*ratio,b=18+((colour>>>16&255)-18)*ratio;
    tile[j]=(Math.round(alpha)<<24)|(b<<16)|(g<<8)|r
   }
  }
  c.putImageData(this.tile,u,v)
 }
 draw(c){
  if(this.fullRedraw){
   for(let y=0;y<this.mh+8;y+=64)for(let x=0;x<this.mw+4;x+=64)this.paintTile(c,x,y)
  }else{
   for(const id of this.regions)this.paintTile(c,id%(this.nx+1)*64,Math.floor(id/(this.nx+1))*64)
  }
  this.fringe.draw(c)
 }
}
