import {getDocument,PDFWorker} from './vendor/pdfjs/pdf.min.mjs';
import glyphs from './vendor/pdfjs/glyph-data.mjs';
import {readWord,typesetLegacy} from './word.js';
import {readPhoto} from './photo.js';
if(!Promise.withResolvers)Promise.withResolvers=function(){
 let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject};
};
const port=new Worker(new URL('./reader-worker.mjs',import.meta.url),{type:'module'});
// Resolve only after the worker and its bundled decoder have loaded. This lets
// the offline instructions tell visitors exactly when they can disconnect.
window.localReaderReady=new Promise(resolve=>{
 function onReady(event){
  if(event.data?.type!=='desk-reader-ready')return;
  port.removeEventListener('message',onReady);resolve(true)
 }
 port.addEventListener('message',onReady);
 port.addEventListener('error',()=>resolve(false),{once:true});
});
const worker=new PDFWorker({port});
function bytes(name){
 if(!Object.hasOwn(glyphs,name))throw new Error('Unavailable font resource');
 return Uint8Array.from(atob(glyphs[name]),ch=>ch.charCodeAt(0));
}
class Fonts{fetch({filename}){return bytes(filename)}}
class CMaps{fetch({name}){return {cMapData:bytes(name+'.bcmap'),isCompressed:true}}}
async function readPDF(data){
 const task=getDocument({data,worker,useWorkerFetch:false,useSystemFonts:true,isEvalSupported:false,disableAutoFetch:true,
  StandardFontDataFactory:Fonts,CMapReaderFactory:CMaps,enableXfa:false,maxImageSize:24_000_000});
 let pdf;
 try{pdf=await task.promise}catch(e){await task.destroy();if(e.name==='PasswordException')throw new Error('This PDF is locked. Open an unlocked copy.');throw e}
 return {pages:pdf.numPages,kind:'PDF',async page(number){
  const page=await pdf.getPage(number),base=page.getViewport({scale:1}),view=page.getViewport({scale:1440/Math.max(base.width,base.height)});
  const sheet=document.createElement('canvas');sheet.width=Math.max(1,Math.round(view.width));sheet.height=Math.max(1,Math.round(view.height));
  await page.render({canvasContext:sheet.getContext('2d'),viewport:view,intent:'print',background:'#fff',annotationMode:1}).promise;page.cleanup();return sheet
 },close:()=>task.destroy()}
}
async function readLegacy(bytes){
 if(!await window.localReaderReady)throw Error('This Word reader could not be loaded. Reload the desk and try again.');
 const channel=new MessageChannel();
 try{
  const text=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('This Word file took too long to open. Try a smaller copy or a PDF.')),20000);
   channel.port1.onmessage=({data})=>{
    clearTimeout(timeout);if(data.error)reject(Error(data.error));else resolve(data.text);
   };
   port.postMessage({type:'desk-read-doc',bytes},[bytes.buffer,channel.port2]);
  });
  return typesetLegacy(text)
 }finally{channel.port1.close()}
}
function localBytes(file,onProgress){
 if(!onProgress||typeof FileReader==='undefined')return file.arrayBuffer();
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onprogress=event=>{if(event.lengthComputable&&event.total)onProgress(event.loaded/event.total)};
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error);
  reader.readAsArrayBuffer(file)
 })
}
window.readLocal=async function(file,onProgress){
 const kind=file.name.split('.').pop().toLowerCase();
 const isPhoto=['jpg','jpeg','jfif','png','webp','gif'].includes(kind)||['image/jpeg','image/png','image/webp','image/gif'].includes(file.type);
 if(!isPhoto&&!['pdf','doc','docx'].includes(kind))throw new Error('Choose a PDF, Word (.doc or .docx), JPEG, PNG, WebP or GIF.');
 if(file.size>25*1024*1024)throw new Error('This desk fits files up to 25 MB. Try a smaller image or save just the page you want.');
 try{
  const data=new Uint8Array(await localBytes(file,onProgress));
  onProgress?.(null);
  if(isPhoto)return await readPhoto(data);
  if(kind==='doc')return await readLegacy(data);
  return kind==='pdf'?await readPDF(data):await readWord(data)
 }catch(e){
  if(/locked|^This |^Choose |^No /.test(e.message))throw e;
  throw new Error('This file could not be opened. Try saving a fresh PDF or .docx copy.')
 }
};
