import {canvas,clamp} from './paper.js';

const TAU=Math.PI*2;
// At the maximum loupe zoom a desk unit covers roughly six backing pixels.
const density=6;
function sprite(left,top,width,height){
 const image=canvas(width*density,height*density),ink=image.getContext('2d');
 ink.scale(density,density);ink.translate(-left,-top);
 return {image,ink,left,top,width,height}
}
function draw(c,part){c.drawImage(part.image,part.left,part.top,part.width,part.height)}
function oval(c,x,y,rx,ry,ink,angle=0){
 c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fillStyle=ink;c.fill()
}
function gradient(c,x1,y1,x2,y2,stops){
 const g=c.createLinearGradient(x1,y1,x2,y2);
 for(const [at,color] of stops)g.addColorStop(at,color);
 return g
}
function line(c,width,color){
 c.lineWidth=width;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.stroke()
}

const abdomens=[],frontBodies=[],legFrames=[],forelegFrames=[],feelerFrames=[],jawFrames=[];
function abdomen(kind){
 if(abdomens[kind])return abdomens[kind];
 const part=sprite(-10,-4,12,8),c=part.ink;
 c.scale(1+[0,.025,-.025,.01][kind],1+[0,-.035,.035,.015][kind]);
 // The paired cerci project just past the tapered last segment.
 for(const side of [-1,1]){
  c.beginPath();c.moveTo(-8.05,.60*side);c.quadraticCurveTo(-8.9,1.02*side,-9.20,.98*side);
  line(c,.22,'#ad946866')
 }
 c.beginPath();c.moveTo(.40,-1.20);
 c.bezierCurveTo(-.95,-1.75,-1.96,-2.47,-3.90,-2.60);
 c.bezierCurveTo(-6.20,-2.71,-8.78,-1.80,-8.88,-.15);
 c.bezierCurveTo(-9.01,1.30,-7.23,2.43,-5.23,2.66);
 c.bezierCurveTo(-2.90,2.93,-.85,2.12,.32,1.22);c.closePath();
 c.fillStyle=gradient(c,-4,-2.74,-3.40,2.86,[
  [0,'rgba(181,171,145,.80)'],[.13,'rgba(241,235,211,.96)'],
  [.36,'rgba(247,241,217,.89)'],[.65,'rgba(232,221,194,.81)'],
  [.86,'rgba(204,192,163,.88)'],[1,'rgba(146,131,105,.82)']
 ]);c.fill();c.save();c.clip();
 // A faint, uneven digestive tract shows through the cuticle.
 const gut=c.createRadialGradient(-4.9,.33,.08,-4.9,.33,2.9);
 gut.addColorStop(0,'rgba(125,113,87,.34)');gut.addColorStop(.64,'rgba(151,133,100,.22)');gut.addColorStop(1,'rgba(145,125,100,0)');
 c.save();c.translate(-.10,0);c.scale(1,.58);oval(c,-4.9,.33,3.15,2.25,gut,-.06);c.restore();
 for(const [x,w] of [[-7.68,1.32],[-6.74,2.10],[-5.64,2.44],[-4.46,2.53],[-3.23,2.46],[-2.05,2.22],[-1.03,1.79]]){
  c.beginPath();c.moveTo(x+.22,-w);c.bezierCurveTo(x-.35,-w*.43,x-.47,w*.48,x+.13,w);
  line(c,.11,'rgba(135,120,92,.37)');
  c.beginPath();c.moveTo(x+.14,-w+.10);c.quadraticCurveTo(x-.30,-w*.37,x-.10,.15);
  line(c,.15,'rgba(255,251,230,.61)');
  oval(c,x+.21,w-.28,.10,.07,'rgba(124,116,88,.51)')
 }
 c.restore();abdomens[kind]=part;return part
}

function thoraxAndHead(kind){
 if(frontBodies[kind])return frontBodies[kind];
 const part=sprite(-3,-3,11,6),c=part.ink;
 const joint=gradient(c,0,-1.85,.35,1.9,[[0,'#c4b38e'],[.19,'#e6dbc0'],[.42,'#eae1c9'],[.7,'#cbbfa3'],[1,'#a69675']]);
 for(const [x,w,h] of [[-1.15,1.13,1.43],[.05,1.20,1.54],[1.25,1.21,1.68]]){
  oval(c,x,0,w,h,joint);c.beginPath();c.moveTo(x-.48,-h*.86);c.quadraticCurveTo(x-.75,-.24,x-.64,h*.66);
  line(c,.12,'rgba(155,133,100,.54)')
 }
 // Pale, broad worker head with a short clypeus; no compound eyes.
 c.beginPath();c.moveTo(2.04,-.92);
 c.bezierCurveTo(1.98,-1.83,3.03,-2.20,4.14,-2.14);
 c.bezierCurveTo(5.34,-2.05,6.29,-1.74,6.50,-.82);
 c.bezierCurveTo(6.70,-.40,6.63,.58,6.43,.99);
 c.bezierCurveTo(5.98,1.73,5.08,2.09,3.91,2.14);
 c.bezierCurveTo(2.78,2.14,2.01,1.61,2.03,.91);c.closePath();
 c.fillStyle=gradient(c,3.65,-2.32,4.7,2.44,[[0,'#bbaa81'],[.17,kind%2?'#e9d6a7':'#eddeb5'],
  [.40,'#eee0b7'],[.70,kind%2?'#d6bf8e':'#d8c499'],[1,'#ae9469']]);c.fill();
 c.beginPath();c.moveTo(5.68,-1.17);c.bezierCurveTo(6.04,-.60,6.07,.55,5.79,1.10);line(c,.13,'#a8997588');
 c.beginPath();c.moveTo(2.98,-.68);c.quadraticCurveTo(3.47,-1.52,4.67,-1.29);line(c,.20,'#fff4d679');
 oval(c,6.40,.01,.51,.51,'#c9b58ecf');frontBodies[kind]=part;return part
}

const gaitFrames=48;
// Midpoints of the three tarsal tracks. Adjacent legs take turns with those
// across the body. During stance, foot displacement cancels body travel.
const roots=[1.57,.05,-1.39],tracks=[4.30,-.03,-4.63],breadth=[3.52,4.28,3.65];
const stance=.60,cycleDistance=TAU/.86;
function leg(c,k,side,phase,walking,groom=0){
 const u=(phase+(k+(side<0?1:0))%2*.5)%1,support=u<stance;
 const t=support?u/stance:(u-stance)/(1-stance),lift=support?0:Math.sin(t*Math.PI)*walking;
 const span=cycleDistance*stance;
 const travel=support?span*(.5-t):span*(t*t*(3-2*t)-.5);
 const hip=roots[k],footX=tracks[k]+travel,footY=breadth[k]-.53*lift;
 const endX=footX*(1-groom)+6.56*groom,endY=footY*(1-groom)+2.48*groom;
 const kneeX=hip+(endX-hip)*.42+(1-k)*.37+.19;
 const kneeY=2.38+.17*(k===1)+.24*lift-.33*groom;
 const ankleX=endX-(.63-.34*k),ankleY=endY-.31;
 c.beginPath();c.moveTo(hip,side*.70);c.quadraticCurveTo(hip+.10,side*1.09,kneeX,kneeY*side);
 line(c,.48,'#c9ad7feb');
 c.beginPath();c.moveTo(kneeX,kneeY*side);c.quadraticCurveTo(kneeX*.32+ankleX*.68,side*(ankleY+.12),ankleX,side*ankleY);
 line(c,.31,'#c4a477e6');
 c.beginPath();c.moveTo(ankleX,side*ankleY);c.quadraticCurveTo(endX-.23,side*(endY+.06),endX,endY*side);
 line(c,.22,'#9f815deb');
 if(support&&!groom){oval(c,endX,endY*side,.18,.105,'rgba(96,72,52,.36)')}
}
function walkingLegs(i,moving){
 const key=i+moving*gaitFrames;if(legFrames[key])return legFrames[key];
 const part=sprite(-9,-5,18,10);
 for(const side of [-1,1])for(let k=1;k<3;k++)leg(part.ink,k,side,i/gaitFrames,moving);
 legFrames[key]=part;return part
}
function foreleg(i,moving){
 const key=i+moving*gaitFrames;if(forelegFrames[key])return forelegFrames[key];
 const part=sprite(0,0,8,5);leg(part.ink,0,1,i/gaitFrames,moving);
 forelegFrames[key]=part;return part
}
function feeler(index){
 if(feelerFrames[index])return feelerFrames[index];
 const part=sprite(4,0,9,7),c=part.ink;
 const pressure=index/36,reach=clamp(pressure,0,1),fold=clamp((pressure-1)/.70,0,1);
 const x0=5.28,y0=1.46,x1=6.80,y1=1.71+.68*reach;
 const x2=8.94-.52*reach+.32*fold,y2=2.26+3.43*reach;
 const x3=11.76-3.14*reach-2.10*fold,y3=2.91+2.41*reach-2.80*fold;
 c.beginPath();c.moveTo(x0,y0);c.bezierCurveTo(x1,y1,x2,y2,x3,y3);line(c,.16,'#bba177f2');
 oval(c,x0,y0,.28,.21,'#a38a62');
 for(let j=1;j<=12;j++){
  const t=j/12,v=1-t;
  const x=v*v*v*x0+3*v*v*t*x1+3*v*t*t*x2+t*t*t*x3;
  const y=v*v*v*y0+3*v*v*t*y1+3*v*t*t*y2+t*t*t*y3;
  const dx=v*v*(x1-x0)+2*v*t*(x2-x1)+t*t*(x3-x2);
  const dy=v*v*(y1-y0)+2*v*t*(y2-y1)+t*t*(y3-y2);
  oval(c,x,y,.20-.065*t,.14-.045*t,'rgba(171,143,99,.95)',Math.atan2(dy,dx))
 }
 feelerFrames[index]=part;return part
}
function jaws(index){
 if(jawFrames[index])return jawFrames[index];
 const part=sprite(5,-2,4,4),c=part.ink,opening=index/20;
 for(const side of [-1,1]){
  c.save();c.scale(1,side);c.beginPath();c.moveTo(5.99,.72);
  c.quadraticCurveTo(6.59,.95+opening*.30,6.97,.56+opening*.60);
  c.quadraticCurveTo(7.25,.34+opening*.66,7.40,.76*opening);
  c.quadraticCurveTo(7.11,.07+opening*.72,6.88,.20+opening*.57);
  c.lineTo(6.91,.10+opening*.50);c.quadraticCurveTo(6.55,.37,6.10,.34);
  c.closePath();c.fillStyle=gradient(c,6.06,0,7.40,0,[[0,'#d4ba88'],[.48,'#ae8957'],[1,'#705338']]);c.fill();c.restore()
 }
 jawFrames[index]=part;return part
}
const idlePose={};
export function drawWorker(c,stride,bend,phase,gap,pose=idlePose){
 const kind=Math.abs(pose.variant||0)%4,side=kind%2?-1:1,groom=clamp(pose.groom||0,0,1);
 const gait=pose.gait??Math.asin(clamp(stride,-1,1));
 const frame=((Math.round(gait/TAU*gaitFrames)%gaitFrames)+gaitFrames)%gaitFrames;
 const moving=(pose.walking??1)>.20?1:0;draw(c,walkingLegs(frame,moving));
 for(let s=-1;s<=1;s+=2){
  const frontFrame=(frame+(s<0?gaitFrames/2:0))%gaitFrames;
  c.save();c.scale(1,s);
  if(groom>0&&s===side)leg(c,0,1,frontFrame/gaitFrames,moving,groom);
  else draw(c,foreleg(frontFrame,moving));
  c.restore()
 }
 c.save();c.rotate(bend);draw(c,abdomen(kind));c.restore();draw(c,jaws(Math.round(clamp(gap,0,1)*20)));draw(c,thoraxAndHead(kind));
 for(let s=-1;s<=1;s+=2){
  const probe=.19+.12*Math.sin(phase*1.34+s*1.26+kind*.63)+.055*Math.sin(phase*2.80-s*.41);
  const touch=s<0?(pose.feelLeft||0):(pose.feelRight||0);
  const brushed=s===side?groom:0;
  const pressure=clamp(probe+.85*touch,0,1)*(1-brushed)+1.70*brushed;
  c.save();c.scale(1,s);draw(c,feeler(Math.round(pressure*36)));c.restore()
 }
}
