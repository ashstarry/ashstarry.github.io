import {encodeFrames} from './film-encode.js';
const lastPosition=55;
export class Film{
 constructor(scene){this.width=scene.small?320:440;this.height=Math.round(this.width*scene.H/scene.W);this.frames=[]}
 capture(world,progress,caption,final=false){
  const pos=Math.round(progress*lastPosition);if(pos<=this.frames.at(-1)?.pos){if(!final)return;this.frames.pop()}
  const image=document.createElement('canvas');image.width=this.width;image.height=this.height;
  const c=image.getContext('2d',{alpha:false});
  const scale=Math.min(this.width/world.width,this.height/world.height);
  const w=world.width*scale,h=world.height*scale;
  c.fillStyle='#513b2b';c.fillRect(0,0,this.width,this.height);
  c.drawImage(world,(this.width-w)/2,(this.height-h)/2,w,h);
  this.frames.push({pos,caption,image})
 }
 async encode(){
  if(typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'&&typeof Worker!=='undefined'){
   let worker;const images=[];
   try{
    worker=new Worker(new URL('./film-worker.js',import.meta.url),{type:'module'});
    for(const frame of this.frames)images.push(await createImageBitmap(frame.image));
    const result=new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data.blob);worker.onerror=reject});
    worker.postMessage({frames:this.frames.map(({pos,caption},i)=>({pos,caption,image:images[i]})),width:this.width,height:this.height},images);
    return await result
   }catch{/* A browser without worker canvas support can use the same encoder in short batches. */}
   finally{worker?.terminate();for(const image of images)image.close()}
  }
  const c=document.createElement('canvas');return encodeFrames(this.frames,this.width,this.height,c)
 }
}
