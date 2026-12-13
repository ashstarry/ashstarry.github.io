import {Scene,crest,MIN_WORKERS,MAX_WORKERS,DEFAULT_WORKERS} from './scene.js';
import {exampleBrief} from './demo.js';
import {Film} from './film.js';
import {PaperSound} from './sound.js';
const $=id=>document.getElementById(id);
const icons={lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',paper:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8m-8 4h6"/>',link:'<path d="m9 15 6-6m-5 4-2 2a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m0 10a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 0 0-5-5l-2 2"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
 pen:'<path d="m4 20 4-1 12-12-3-3L5 16zM14 7l3 3"/>',lens:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6m-3-3v6"/>',
 wave:'<path d="M2 11v2m4-5v8m4-11v14m4-12v10m4-7v4m4-3v2"/>',play:'<path d="m7 4 12 8-12 8z" fill="currentColor" stroke="none"/>',
 pause:'<path stroke-width="3" d="M8 5v14m8-14v14"/>',film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 4l3 5m4-5 3 5"/>',
 tray:'<path d="M12 3v10m-4-4 4 4 4-4M4 14v5h16v-5"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>'};
function icon(el,name){el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-i]').forEach(el=>icon(el,el.dataset.i));crest($('crest'));$('icon').href=$('crest').toDataURL();
const presets=[['Client feedback','Just one tiny change.\nIt should only take a minute.'],['Inbox','Circling back on my email\nabout the last email.'],['To myself','Whatever I didn’t finish today\ncan wait until tomorrow.']];
const speeds=[.25,1,3,8,32];let speed=speeds.indexOf(3),phase='idle',scene,film,materials,activeText=presets[0][1],lastDraw=0,toastTimer,encoding=false,blob=null,fileUrl='';
let currentFile=null,pageNumber=1,activePrint=null,loading=false,viewFrames=0,captionTime=0,accum=0;
let paperKind='demo',loadedName='',workerTarget=DEFAULT_WORKERS;
const sound=new PaperSound(),world=$('world'),ctx=world.getContext('2d',{alpha:false}),small=matchMedia('(max-width:680px)');
function notify(text){clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;toastTimer=setTimeout(()=>{$('toast').hidden=true},2600)}
function imageAt(src){return new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=src})}
function phrase(text){
 const known=['one tiny change','circling back','tomorrow','quick question','just a minute','urgent','deadline','quick fix','just'];
 const found=known.find(w=>text.toLowerCase().includes(w));if(found)return found;
 const part=text.match(/[\p{L}\p{N}][\p{L}\p{N}’' -]{0,22}/u)?.[0]?.trim();return part||'this note'
}
let quoted='',line='',until=0;
function narration(){
 if(phase==='idle')return 'The paper lies still. The workers are just off the desk.';
 if(phase==='paused')return 'A moment of stillness.';
 if(phase==='done')return 'No further action is required.';
 const p=scene.progress;
 if(scene.activeTime<until)return line;
 const news=scene.paper.watch?.queue.shift();
 if(news){line=news;until=scene.activeTime+6.5;return line}
 if(p===0)return 'The workers approach from all sides.';
 if(p<.035)return 'A pair of jaws finds the edge.';
 if(p<.13)return 'A pale thread gives way. The walnut shows through.';
 if(p<.26&&paperKind==='demo')return 'The client has requested a small change.';
 if(p<.38&&paperKind==='image')return 'A strip of colour comes away with the fibres.';
 if(p<.38&&paperKind==='document')return 'The margins are under review.';
 if(p<.38&&paperKind==='note')return 'The colony has its own timetable for “'+quoted+'”.';
 if(p<.41)return 'The workers widen the opening, one pull at a time.';
 if(p<.59)return paperKind==='demo'?'The scope of the change has expanded.':'The edges now outnumber the corners.';
 if(p<.76)return scene.carried?'A few workers have taken their work home.':'The remaining paper offers little resistance.';
 if(p<.94)return 'The sheet is becoming a series of small islands.';
 return 'A few loose ends remain.'
}
function caption(){const s=narration();if($('narration').textContent!==s)$('narration').textContent=s;return s}
function controls(){
 const data={idle:['Let them in','At rest'],running:['Pause','Feeding'],paused:['Resume','Paused'],done:['Choose another file',scene?.returning?'Returning':'At rest']}[phase];
 $('runText').textContent=data[0];$('status').textContent=loading?'Opening…':data[1];icon($('run').firstElementChild,phase==='running'?'pause':'play');
 const busy=!scene||loading||encoding;
 for(const id of ['run','write','choose','dropCue','pace'])$(id).disabled=busy;
 $('fewer').disabled=busy||phase==='done'||workerTarget<=MIN_WORKERS;
 $('more').disabled=busy||phase==='done'||workerTarget>=MAX_WORKERS;
 $('workerCount').textContent=String(workerTarget);
 $('export').disabled=busy||phase!=='done';
 $('pages').hidden=!currentFile||currentFile.pages<=1;
 $('pageNumber').textContent=currentFile?'Page '+pageNumber+' of '+currentFile.pages:'';
 $('prevPage').disabled=loading||encoding||phase==='running'||pageNumber<=1;
 $('nextPage').disabled=loading||encoding||phase==='running'||!currentFile||pageNumber>=currentFile.pages;
 $('export').title=phase==='done'?'Save a ten-second time-lapse':'Available after the sheet is gone';$('paperStatus').textContent=loading?'Opening on this device…':encoding?'Preparing your time-lapse…':currentFile?loadedName+(currentFile.kind==='Word'?' · Reflowed text':''):paperKind==='demo'?'On the desk · Sample brief':'On the desk · Personal note';
 syncDropHint();caption()
}
function fitDesk(){
 if(!scene)return;
 const width=desk.clientWidth,height=desk.clientHeight;
 if(width<1||height<1)return;
 scene.fitDesk(width,height);
 const resolution=Math.min(devicePixelRatio||1,2,1800/width,1500/height);
 const w=Math.max(1,Math.round(width*resolution)),h=Math.max(1,Math.round(height*resolution));
 if(world.width!==w||world.height!==h){world.width=w;world.height=h}
 scene.render(ctx,0)
}
function prepare(text,print=null){
 activeText=text;activePrint=print;quoted=phrase(text);line='';until=0;scene=new Scene(text,small.matches,materials,print,workerTarget);accum=0;viewFrames=0;
 world.setAttribute('aria-label',paperKind==='image'?'Your image printed on a sheet of paper on the walnut desk.':paperKind==='document'?'Your document, page '+pageNumber+', on the walnut desk.':'A sheet of paper on the walnut desk.');
 sound.level(false);$('film').removeAttribute('src');$('save').removeAttribute('href');
 fitDesk();
 phase='idle';film=null;blob=null;if(fileUrl)URL.revokeObjectURL(fileUrl);fileUrl='';showSpeed();
 $('loupe').setAttribute('aria-pressed','false');scene.render(ctx);world.setAttribute('data-ready','');controls();
}
async function startAudio(){if(sound.enabled){const ok=await sound.unlock();if(ok){sound.level(phase==='running'&&!document.hidden)}else{sound.setEnabled(false);soundUI();notify('Sound is unavailable on this device.')}}}
$('run').onclick=()=>{
 if(encoding||!scene)return;
 if(phase==='done'){$('documentFile').click();return}
 if(phase==='running'){phase='paused';sound.level(false);controls();return}
 if(phase==='idle'){film=new Film(scene);film.capture(world,0,narration());scene.begin()}
 phase='running';lastDraw=performance.now();startAudio();controls()
};
function settleSheet(){
 if(sound.enabled&&sound.ctx&&!document.hidden){sound.level(true);sound.paperSettle()}
}
function soundUI(){icon($('sound').firstElementChild,sound.enabled?'sound':'mute');$('soundText').textContent=sound.enabled?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',sound.enabled)}
$('sound').onclick=()=>{sound.setEnabled(!sound.enabled);soundUI();if(sound.enabled)startAudio()};
function changeWorkers(delta){
 workerTarget=Math.min(MAX_WORKERS,Math.max(MIN_WORKERS,workerTarget+delta));
 scene.setWorkerCount(workerTarget);controls()
}
$('fewer').onclick=()=>changeWorkers(-8);
$('more').onclick=()=>changeWorkers(8);
function showSpeed(){
 const rate=speeds[speed];
 $('paceText').textContent=rate===.25?'¼×':rate+'×';
 $('pace').setAttribute('aria-label','Change speed, currently '+rate+'×');
 $('pace').title='Change speed · ¼×, 1×, 3×, 8×, 32× · Shift-click for slower'
}
$('pace').onclick=e=>{speed=(speed+(e.shiftKey?-1:1)+speeds.length)%speeds.length;accum=0;showSpeed()};
$('loupe').onclick=()=>{if(!scene)return;scene.wantZoom=!scene.wantZoom;scene.focus=null;viewFrames=150;$('loupe').setAttribute('aria-pressed',scene.wantZoom);syncDropHint()};
world.addEventListener('click',e=>{if(!scene?.wantZoom)return;viewFrames=150;const bounds=world.getBoundingClientRect();scene.pointAt((e.clientX-bounds.left)*scene.W/bounds.width,(e.clientY-bounds.top)*scene.H/bounds.height)});
function onContact(type,point,pos){
 sound.event(type,point,scene.W,scene.follow,scene.wantZoom,{
  height:scene.H,zoom:scene.zoom,tracked:!scene.focus&&scene.tracked?.pos===pos,remaining:1-scene.progress
 })
}
function tick(now){
 const delta=Math.max(0,(now-lastDraw)/1000);lastDraw=now;
 const elapsed=Math.min(delta,.09);
 if(scene&&!document.hidden){
  const running=phase==='running',returning=phase==='done'&&!loading&&scene.returning;
  if(running||returning){
   const rate=speeds[speed],fixed=rate>8?1/30:1/60;
   // Allow a larger batch on displays with infrequent animation frames.
   // Retain fixed contact steps, and keep catch-up work within a frame budget.
   const span=rate>1?.24:.10;
   accum=Math.min(accum+Math.min(delta,span)*rate,Math.max(fixed*2,rate*span));
   const deadline=performance.now()+Math.max(8,Math.min(rate>8?30:15,delta*540));
   while(accum>=fixed){scene.step(fixed,running?onContact:undefined);accum-=fixed;if((running&&scene.done)||(rate>1&&performance.now()>deadline))break}
   if(running&&scene.done){
    phase='done';scene.endTime=scene.activeTime;
    scene.wantZoom=false;scene.focus=null;viewFrames=130;
    $('loupe').setAttribute('aria-pressed','false');
    // Let the final one-shot finish its own envelope.
    controls()
   }
   if(returning&&!scene.returning)controls();
   scene.render(ctx,elapsed,Math.min(1,accum/fixed));
   if(now>=captionTime){captionTime=now+250;caption()}
   if(running)film.capture(world,scene.progress*.965+.035*Math.min(1,scene.activeTime/3),narration(),scene.done)
  }else if(!loading&&((phase==='done'&&scene.debris.length)||viewFrames>0)){
   if(phase==='done')scene.step(Math.min(.05,elapsed));
   scene.render(ctx,elapsed);if(viewFrames>0)viewFrames--
  }
 }
 requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',()=>{lastDraw=performance.now();sound.level(!document.hidden&&phase==='running')});
function dialog(id){const d=$(id);if(!d.open)d.showModal()}
$('privacy').onclick=async()=>{
 dialog('privacyDialog');
 try{
  await Promise.all([readReady(),deskAssets]);
  const ready=await reader.contentWindow.localReaderReady;
  $('offlineReady').textContent=ready?'The local reader is ready. You can disconnect now.':'The reader could not finish loading. Reconnect and reload the desk to try again.';
 }catch{$('offlineReady').textContent='The reader could not finish loading. Reconnect and reload the desk to try again.'}
};
function openWriter(){if(phase==='running'){phase='paused';sound.level(false);controls()}$('feed').value=paperKind==='note'?activeText:'';count();dialog('writer')}
$('write').onclick=openWriter;$('guide').onclick=()=>dialog('guideDialog');
function count(){$('count').textContent=$('feed').value.length+' / 240';$('lay').disabled=!$('feed').value.trim()}
for(const [name,txt] of presets){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{$('feed').value=txt;count()};$('choices').append(b)}
$('feed').oninput=count;$('lay').onclick=()=>{const text=$('feed').value.trim();if(!text)return;$('writer').close();const old=currentFile;currentFile=null;old?.close();paperKind='note';loadedName='';pageNumber=1;prepare(text);settleSheet()};
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
$('export').onclick=async()=>{if(!film||encoding)return;encoding=true;controls();
 try{if(!blob){blob=await film.encode();fileUrl=URL.createObjectURL(blob)}$('film').src=fileUrl;$('save').href=fileUrl;dialog('result')}
 catch{notify('Couldn’t finish the export. You can try again.')}finally{encoding=false;controls()}};
$('send').onclick=async()=>{
 if(!blob)return;
 try{
  const file=new File([blob],'termite-bureau.gif',{type:'image/gif'});
  if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'Leave it on paper'});
  else $('save').click();
 }catch(e){if(e.name!=='AbortError')notify('Save the GIF to share it.')}
};
$('invite').onclick=async()=>{const url=new URL('./',location.href).href;try{if(navigator.share)await navigator.share({title:'Termite Bureau — Leave it on paper',url});else{await navigator.clipboard.writeText(url);notify('Desk link copied. Your document stays private.')}}catch(e){if(e.name!=='AbortError'){$('url').value=url;dialog('inviteDialog');$('url').select()}}};
small.addEventListener('change',()=>{if(materials&&phase==='idle')prepare(activeText,activePrint)});
const picker=$('documentFile'),desk=$('table'),reader=$('reader');
if(typeof ResizeObserver==='function')new ResizeObserver(fitDesk).observe(desk);
else window.addEventListener('resize',fitDesk);
function fileError(message){$('fileError').firstElementChild.textContent=message;$('fileError').hidden=false}
$('fileError').querySelector('button').onclick=()=>{$('fileError').hidden=true};
async function readReady(){
 if(reader.contentWindow?.readLocal)return reader.contentWindow.readLocal;
 return new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{clearInterval(poll);reject(Error('The local reader has not loaded. Reload the desk and try again.'))},10000);
  const poll=setInterval(()=>{if(reader.contentWindow?.readLocal){clearTimeout(timeout);clearInterval(poll);resolve(reader.contentWindow.readLocal)}},60)
 })
}
const progressLine=$('readProgress');let progressTimer;
function readProgress(fraction){
 progressLine.hidden=false;progressLine.toggleAttribute('data-decoding',fraction===null);
 if(fraction===null){
  progressLine.removeAttribute('aria-valuenow');progressLine.setAttribute('aria-valuetext','Preparing the page on this device');
 }else{
  progressLine.removeAttribute('aria-valuetext');progressLine.setAttribute('aria-valuenow',Math.round(fraction*100));
  progressLine.style.setProperty('--read',fraction)
 }
}
async function layFile(file,number=1){
 if(!scene||loading||encoding||(!file&&!currentFile))return;
 const previousPhase=phase,previous=currentFile;let next=previous;
 loading=true;$('fileError').hidden=true;clearTimeout(progressTimer);
 desk.setAttribute('aria-busy','true');readProgress(file?0:null);
 if(phase==='running'){phase='paused';sound.level(false)}controls();
 try{
  if(file){const read=await readReady();next=await read(file,readProgress)}
  const sheet=await next.page(number);
  currentFile=next;pageNumber=number;if(file)loadedName=file.name;paperKind=next.kind==='Image'?'image':'document';
  prepare(paperKind==='image'?'Photographic print':'Printed document',sheet);settleSheet();if(previous&&previous!==next)await previous.close();
  readProgress(1);progressTimer=setTimeout(()=>{progressLine.hidden=true},180);
 }catch(e){
  progressLine.hidden=true;
  if(next&&next!==previous)await next.close();phase=previousPhase;if(phase==='running'){lastDraw=performance.now();sound.level(true)}
  fileError(e.message||'This file could not be opened. Try a different page or file.')
 }finally{loading=false;desk.removeAttribute('aria-busy');controls()}
}
$('choose').onclick=$('dropCue').onclick=()=>picker.click();
picker.onchange=()=>{const file=picker.files[0];picker.value='';if(file)layFile(file)};
$('prevPage').onclick=()=>layFile(null,pageNumber-1);$('nextPage').onclick=()=>layFile(null,pageNumber+1);
const dropHint=$('dropHint'),dropLabel=$('dropLabel'),dropFrame=desk.closest('figure');
const touch=matchMedia('(hover: none) and (pointer: coarse)');
let dragDepth=0,dragOver=null;
function syncDropHint(){
 const sample=phase==='idle'&&paperKind==='demo',idle=sample||(phase==='done'&&!scene?.returning);
 dropHint.toggleAttribute('data-sample',sample);
 dropHint.hidden=loading||encoding||(dragOver===null&&(!idle||scene?.wantZoom));
 if(dragOver===null)delete dropHint.dataset.over;else dropHint.dataset.over=String(dragOver);
 const label=dragOver===true?'Release to open':dragOver===false?'Drop a file on the desk':touch.matches?'Tap to choose a file':'Drop a file here';
 if(dropLabel.textContent!==label)dropLabel.textContent=label
}
touch.addEventListener('change',syncDropHint);
function hasFiles(transfer){
 return transfer&&(Array.from(transfer.types||[]).includes('Files')||
  Array.from(transfer.items||[]).some(item=>item.kind==='file')||transfer.files?.length>0)
}
function overDesk(event){
 const path=event.composedPath();
 return path.includes(dropFrame)||path.includes($('choose'))
}
function endDrag(){dragDepth=0;dragOver=null;syncDropHint()}
function showDropTarget(event){
 event.preventDefault();
 const modal=document.querySelector('dialog[open]');
 const allowed=overDesk(event)&&!modal&&!loading&&!encoding;
 event.dataTransfer.dropEffect=allowed?'copy':'none';
 if(modal||loading||encoding){dropHint.hidden=true;return}
 if(dragOver!==allowed){dragOver=allowed;syncDropHint()}
}
window.addEventListener('dragenter',event=>{
 if(hasFiles(event.dataTransfer)){dragDepth++;showDropTarget(event)}
});
window.addEventListener('dragover',event=>{if(hasFiles(event.dataTransfer))showDropTarget(event)});
window.addEventListener('dragleave',()=>{
 if(dragDepth>0)dragDepth--;if(!dragDepth)endDrag()
});
window.addEventListener('dragend',endDrag);
window.addEventListener('blur',endDrag);
window.addEventListener('keydown',event=>{if(event.key==='Escape')endDrag()});
window.addEventListener('drop',async event=>{
 const transfer=event.dataTransfer;
 if(!hasFiles(transfer))return;
 event.preventDefault();endDrag();
 if(!overDesk(event)||document.querySelector('dialog[open]'))return;
 if(loading||encoding){fileError('The desk is busy. Drop your file again in a moment.');return}
 if(transfer.files.length!==1){fileError('Drop one file at a time.');return}
 const item=transfer.items?.[0];
 if(item?.webkitGetAsEntry?.()?.isDirectory){fileError('Drop a file from the folder onto the desk.');return}
 // The browser releases the drag data store as soon as the event returns.
 const file=transfer.files[0];
 await deskReady;await layFile(file);
});
const deskAssets=Promise.all([imageAt('media/walnut.webp'),imageAt('media/sheet.webp'),document.fonts.load('500 40px Hand','Just one tiny change'),document.fonts.load('30px Instrument','Termite Bureau')]);
const deskReady=deskAssets.then(([wood,paper])=>{
 materials={wood,paper};prepare('Just one tiny change.',exampleBrief());lastDraw=performance.now();requestAnimationFrame(tick);
});
await deskReady;
