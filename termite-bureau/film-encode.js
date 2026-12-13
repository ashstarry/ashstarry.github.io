import {GIFEncoder,quantize} from './vendor/gifenc.mjs';
export async function encodeFrames(frames,width,height,sheet){
 sheet.width=width;sheet.height=height+65;const c=sheet.getContext('2d',{willReadFrequently:true});
 const cache=new Int16Array(32768).fill(-1),out=GIFEncoder(),at=pos=>Math.round(pos*885/55);let palette;
 for(let n=0;n<frames.length;n++){
  const frame=frames[n];c.fillStyle='#f5f1e5';c.fillRect(0,0,width,sheet.height);
  c.fillStyle='#3b392e';c.font='21px Georgia,serif';c.textAlign='left';c.fillText('Termite Bureau',12,23);
  c.font='italic 12px Georgia,serif';c.textAlign='right';c.fillText('Field recording',width-12,22);
  c.drawImage(frame.image,0,31,width,height);c.textAlign='left';c.font='italic 14px Georgia,serif';c.fillText(frame.caption,12,sheet.height-11,width-24);
  const rgba=c.getImageData(0,0,width,sheet.height).data;palette??=quantize(rgba,192,{format:'rgb565'});
  const indices=new Uint8Array(width*sheet.height);
  for(let i=0,j=0;i<rgba.length;i+=4,j++){
   const r=rgba[i],g=rgba[i+1],b=rgba[i+2],key=(r>>3)<<10|(g>>3)<<5|b>>3;
   let index=cache[key];if(index<0){let best=Infinity;
    for(let k=0;k<palette.length;k++){const t=palette[k],d=(t[0]-r)**2+(t[1]-g)**2+(t[2]-b)**2;if(d<best){best=d;index=k}}
    cache[key]=index
   }indices[j]=index
  }
  const end=n+1<frames.length?at(frames[n+1].pos):1000;
  out.writeFrame(indices,width,sheet.height,{palette:n===0?palette:undefined,delay:(end-at(frame.pos))*10,repeat:0});
  await new Promise(resolve=>setTimeout(resolve,0))
 }
 out.finish();return new Blob([out.bytes()],{type:'image/gif'})
}
