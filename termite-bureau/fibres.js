// Fibres stay attached to a particular piece of surviving pulp. When that
// sample is eaten, invalidate both the root and the free end of its strand.
export class FrayedEdge {
 constructor(paper){this.paper=paper;this.roots=new Map();this.byTile=new Map()}
 tile(x,y){return Math.max(0,Math.floor(y/32))*(this.paper.nx+1)+Math.max(0,Math.floor(x/32))}
 mark(strand){
  const p=this.paper;
  for(const x of [strand.x-3,strand.x+3])for(const y of [strand.y-3,strand.y+3])p.regions.add(this.tile(x,y))
 }
 remove(index){
  const strand=this.roots.get(index);if(!strand)return;
  this.mark(strand);this.roots.delete(index);
  const tile=this.tile(strand.x,strand.y),group=this.byTile.get(tile);group.delete(strand);
  if(!group.size)this.byTile.delete(tile)
 }
 expose(lip){
  // A thin, newly unprinted rim and a dimmer inner fold interrupt the
  // jagged raster boundary. Tint only the surviving half-pixel samples.
  const p=this.paper,data=p.material.data;
  for(const i of lip){
   if(!p.solid[i])continue;
   const x=i%p.mw,y=Math.floor(i/p.mw);
   const ox=Number(!p.has(x+1,y))-Number(!p.has(x-1,y));
   const oy=Number(!p.has(x,y+1))-Number(!p.has(x,y-1));
   if(!ox&&!oy)continue;
   let seed=Math.imul(i+19,0x9e3779b1)>>>0;
   seed=(seed^(seed>>>15))>>>0;
   const u=x*.5,v=y*.5;
   if(p.has(x-ox,y-oy)){
    const inner=4*(i-ox-oy*p.mw);
    data[inner]=data[inner]*.875+13;data[inner+1]=data[inner+1]*.875+9;data[inner+2]=data[inner+2]*.875+5
   }
   if(seed%5){
    const edge=4*i;
    data[edge]=data[edge]*.44+143;data[edge+1]=data[edge+1]*.44+138;data[edge+2]=data[edge+2]*.44+124
   }
   if(seed%11===0&&!this.roots.has(i)){
    this.snag({index:i,x:u+.25,y:v+.25,angle:Math.atan2(oy,ox)},seed)
   }
  }
 }
 snag(root,seed){
  const p=this.paper;
  const deviation=(((seed>>>7)&255)/255-.5)*.70,angle=root.angle+deviation;
  const length=.64+((seed>>>17)&255)/255*1.86;
  root.dx=Math.cos(angle)*length;root.dy=Math.sin(angle)*length;
  if(p.onPaper(root.x+root.dx*.7,root.y+root.dy*.7))return;
  root.curl=((seed>>>24)/255-.5)*.54;
  this.roots.set(root.index,root);const tile=this.tile(root.x,root.y);
  let group=this.byTile.get(tile);if(!group){group=new Set();this.byTile.set(tile,group)}
  group.add(root);this.mark(root)
 }
 draw(c){
  const p=this.paper;if(!this.roots.size)return;
  let groups=this.byTile.values();
  if(!p.fullRedraw){
   const visible=new Set(),cols=p.nx+1;
   for(const tile of p.regions){
    const x=tile%cols,y=Math.floor(tile/cols);
    for(let j=Math.max(0,y-1);j<=y+1;j++)for(let i=Math.max(0,x-1);i<=Math.min(cols-1,x+1);i++){
     const group=this.byTile.get(j*cols+i);if(group)visible.add(group)
    }
   }
   groups=visible
  }
  c.save();c.lineWidth=.27;c.lineCap='round';
  c.beginPath();
  for(const group of groups){
   for(const s of group){
    c.moveTo(s.x,s.y);
    c.quadraticCurveTo(s.x+s.dx*.52-s.dy*s.curl,s.y+s.dy*.52+s.dx*s.curl,s.x+s.dx,s.y+s.dy)
   }
  }
  c.save();c.translate(.26,.52);c.strokeStyle='rgba(65,34,21,.46)';c.stroke();c.restore();
  c.strokeStyle='rgba(247,235,208,.94)';c.stroke()
  c.restore()
 }
}
