// The cutting front grows from one contact. Only contiguous fibres inside
// the stress lobe can peel off, even when two notches almost meet.
export class Tear {
 constructor(paper){
  this.p=paper;
  this.visited=new Uint32Array(paper.solid.length);
  this.queue=new Int32Array(512);
  this.serial=0;
 }
 cut(site,angle,rng,scale,power){
  const p=this.p,start=site.index;
  if(!p.solid[start])return null;
  // A worker’s jaw has the same reach on a postcard and
  // on a full sheet. Values are in desk coordinates, never page fractions.
  const size=scale*power;
  const depth=Math.min(1.40,(.89+rng()*.46)*size);
  const width=Math.min(1.36,(.89+rng()*.43)*size);
  const lean=(rng()-.5)*.36;
  const fx=Math.cos(angle),fy=Math.sin(angle),seed=rng()*6.28;
  const near=[],cells=[];
  const serial=++this.serial,queue=this.queue,stride=p.mw;
  let head=0,tail=0;
  const enqueue=k=>{
   if(!p.solid[k]||this.visited[k]===serial)return;
   this.visited[k]=serial;queue[tail++]=k
  };
  enqueue(start);
  while(head<tail){
   const k=queue[head++],x=k%stride,y=Math.floor(k/stride);
   const dx=(x+.5)*.5-site.x,dy=(y+.5)*.5-site.y;
   const u=dx*fx+dy*fy,v=dy*fx-dx*fy;
   const across=(v-lean*u)/width;
   const along=(u-.10*depth)/depth;
   // The grain correlates adjacent fibres but the last half-pixel frays independently.
   const tooth=.15*Math.sin(v*1.2+seed)+.08*Math.sin(u*1.73-v*2.4)+(rng()-.5)*.17;
   if(k!==start&&(cells.length>=12||along*along+across*across>1+tooth)){near.push(k);continue}
   cells.push(k);
   if(x>0)enqueue(k-1);
   if(x+1<stride)enqueue(k+1);
   enqueue(k-stride);enqueue(k+stride)
  }
  // Mark the gap before looking for islands. Dust that separates in
  // the same stroke travels with the curl instead of becoming another job.
  for(const k of cells)p.solid[k]=0;
  const loose=this.islands(near,cells);
  const bite=this.lift(cells);
  bite.lip=near;bite.loose=loose;
  return bite
 }
 islands(near,bite){
  const p=this.p,stride=p.mw,firstStamp=this.serial,queue=this.queue;
  const loose=[];
  let tail,stamp,connected;
  const visit=k=>{
   if(!p.solid[k]||this.visited[k]===stamp)return;
   if(this.visited[k]>firstStamp){connected=true;return}
   this.visited[k]=stamp;queue[tail++]=k
  };
  for(const first of near){
   if(this.visited[first]>firstStamp||!p.solid[first])continue;
   stamp=++this.serial;tail=0;connected=false;visit(first);
   let head=0;
   while(head<tail&&tail<360&&!connected){
    const k=queue[head++],x=k%stride;
    if(x>0)visit(k-1);
    if(x+1<stride)visit(k+1);
    visit(k-stride);visit(k+stride)
   }
   if(connected||head!==tail)continue;
   const cells=queue.subarray(0,tail);
   if(tail<=4&&bite.length+tail<=12){
    for(const k of cells){p.solid[k]=0;bite.push(k)}
   }else loose.push(this.lift(cells))
  }
  return loose
 }
 lift(cells){
  const p=this.p,stride=p.mw;
  let x0=stride,y0=p.mh,x1=0,y1=0,mx=0,my=0;
  for(const k of cells){
   const x=k%stride,y=Math.floor(k/stride);
   x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
   mx+=x;my+=y;p.solid[k]=0;p.colour[k]=0;p.fringe.remove(k);
   p.bin(x,y).delete(k);
   p.watch?.remove(k);
  }
  const w=x1-x0+1,h=y1-y0+1;
  for(const k of cells){
   const x=k%stride,y=Math.floor(k/stride);
   if(p.has(x-1,y))p.bin(x-1,y).add(k-1);
   if(p.has(x+1,y))p.bin(x+1,y).add(k+1);
   if(p.has(x,y-1))p.bin(x,y-1).add(k-stride);
   if(p.has(x,y+1))p.bin(x,y+1).add(k+stride)
  }
  // At high speed several strokes can complete between displayed frames.
  // Only rasterize fragments that are still visible when drawing.
  const pulp=new Uint32Array(cells.length);
  for(let i=0;i<cells.length;i++){
   const k=cells[i];pulp[i]=(Math.floor(k/stride)-y0)*w+(k%stride)-x0
  }
  for(let y=Math.max(0,y0-4)>>6;y<=(y1+18)>>6;y++)for(let x=Math.max(0,x0-4)>>6;x<=(x1+10)>>6;x++)p.regions.add(y*(p.nx+1)+x);
  p.gone+=cells.length;
  return {paper:p,image:null,w,h,pulp,x:x0*.5,y:y0*.5,cx:(mx/cells.length+.5)*.5,cy:(my/cells.length+.5)*.5,area:cells.length*.25}
 }
}
