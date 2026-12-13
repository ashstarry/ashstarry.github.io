import {encodeFrames} from './film-encode.js';
self.onmessage=async({data:{frames,width,height}})=>{
 try{const blob=await encodeFrames(frames,width,height,new OffscreenCanvas(width,height));self.postMessage({blob})}
 catch(e){self.postMessage({error:e.message})}
};
