import {unzipSync,strFromU8} from './vendor/fflate.mjs';
const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const nodes=(element,name)=>Array.from(element.getElementsByTagNameNS('*',name));
const attr=(element,name)=>element?.getAttributeNS(word,name)||element?.getAttribute('w:'+name);
function xml(bytes){const doc=new DOMParser().parseFromString(strFromU8(bytes),'application/xml');if(doc.querySelector('parsererror'))throw Error('Invalid Word document');return doc}
export async function readWord(bytes){
 // Read plain OOXML content only. External relationships, fields and macros cannot run.
 let tooLarge=false;
 const files=unzipSync(bytes,{filter(entry){
  if(!['word/document.xml','word/styles.xml'].includes(entry.name))return false;
  if(entry.originalSize>4*1024*1024){tooLarge=true;return false}return true
 }});
 if(tooLarge)throw new Error('This Word document is too large to typeset here. Save the page as a PDF.');
 if(!files['word/document.xml'])throw Error('Invalid Word document');
 const doc=xml(files['word/document.xml']),body=nodes(doc,'body')[0],styleMap=new Map();
 if(files['word/styles.xml'])for(const s of nodes(xml(files['word/styles.xml']),'style'))styleMap.set(attr(s,'styleId'),s);
 return typeset(body,styleMap)
}

// The legacy reader supplies plain body text. Text nodes keep document content
// inert and let both Word formats use the same pagination and canvas renderer.
export function typesetLegacy(text){
 const doc=document.implementation.createDocument(word,'w:body'),body=doc.documentElement;
 function child(parent,tag){
  const el=doc.createElementNS(word,'w:'+tag);parent.appendChild(el);return el
 }
 const lines=text.split(/\r\n|[\r\n]/);
 if(lines.length>20000)throw Error('This Word document is too long to typeset here. Save a few pages as a PDF.');
 for(const line of lines){
  const r=child(child(body,'p'),'r');
  for(const part of line.split(/([\f\v])/)){
   if(part==='\f'||part==='\v'){
    const br=child(r,'br');if(part==='\f')br.setAttributeNS(word,'w:type','page');
   }else if(part)child(r,'t').textContent=part
  }
 }
 return typeset(body,new Map())
}
function typeset(body,styleMap){
 const sect=nodes(body,'sectPr')[0],size=sect&&nodes(sect,'pgSz')[0];
 const w=Math.min(1200,Math.max(300,Number(attr(size,'w'))/20||612)),h=Math.min(1450,Math.max(360,Number(attr(size,'h'))/20||792));
 const margin=Math.min(w*.1,60),width=w-margin*2,pages=[[]],ctx=document.createElement('canvas').getContext('2d');let y=margin,chars=0;
 function newPage(){if(pages.at(-1).length)pages.push([]);y=margin;if(pages.length>400)throw new Error('This Word document is too long to typeset here. Save a few pages as a PDF.')}
 function font(size,bold,italic){return (italic?'italic ':'')+(bold?'bold ':'')+size+'px Georgia,serif'}
 function paragraph(p){
  const pr=nodes(p,'pPr')[0],styleId=pr&&attr(nodes(pr,'pStyle')[0],'val'),st=styleMap.get(styleId);
  const title=/title|heading/i.test(styleId||''),defaultSize=st&&Number(attr(nodes(st,'sz')[0],'val'))/2;
  const align=pr&&attr(nodes(pr,'jc')[0],'val'),indent=nodes(p,'numPr').length?14:0;
  let line=[],lineW=0,lineH=0;
  function flush(blank=false){
   if(!line.length&&!blank)return;
   const leading=Math.max(15,lineH*1.35);if(y+leading>h-margin)newPage();
   const x=align==='center'?(w-lineW)/2:align==='right'?w-margin-lineW:margin+indent;
   pages.at(-1).push({x,y:y+leading*.77,runs:line});y+=leading;line=[];lineW=0;lineH=0
  }
  if(pr&&nodes(pr,'pageBreakBefore').length)newPage();
  let first=true;
  for(const run of nodes(p,'r')){
   const rp=nodes(run,'rPr')[0],sz=Math.min(62,Math.max(7,(rp&&Number(attr(nodes(rp,'sz')[0],'val'))/2)||defaultSize||(title?22:11.5)));
   const f=font(sz,title||!!(rp&&nodes(rp,'b').length),!!(rp&&nodes(rp,'i').length));ctx.font=f;
   for(const n of run.children){
    if(n.localName==='br'||n.localName==='cr'){flush(true);if(attr(n,'type')==='page')newPage();continue}
    if(n.localName!=='t'&&n.localName!=='tab')continue;
    let content=n.localName==='tab'?'    ':n.textContent;if(first&&indent)content='• '+content;first=false;
    chars+=content.trim().length;
    for(let part of content.split(/(\s+)/u).filter(Boolean)){
     let wide=ctx.measureText(part).width;
     if(line.length&&lineW+wide>width-indent)flush();
     if(!line.length&&!part.trim())continue;
     if(wide>width-indent){
      let chunk='';for(const letter of part){if(chunk&&ctx.measureText(chunk+letter).width>width-indent){const len=ctx.measureText(chunk).width;line.push({s:chunk,f,w:len});lineH=sz;lineW=len;flush();chunk=''}chunk+=letter}part=chunk;wide=ctx.measureText(part).width
     }
     line.push({s:part,f,w:wide});lineW+=wide;lineH=Math.max(lineH,sz)
    }
   }
  }
  flush(first);y+=4
 }
 // Paragraph order includes table cells. Pages flow to fit the local paper.
 for(const p of nodes(body,'p'))paragraph(p);
 if(!chars)throw new Error('No typed text was found in this Word file. Save it as a PDF to feed images or scans.');
 if(!pages.at(-1).length&&pages.length>1)pages.pop();
 return {kind:'Word',pages:pages.length,async page(number){
  const sheet=document.createElement('canvas'),scale=1440/Math.max(w,h);sheet.width=Math.round(w*scale);sheet.height=Math.round(h*scale);
  const c=sheet.getContext('2d');c.scale(scale,scale);c.fillStyle='white';c.fillRect(0,0,w,h);c.fillStyle='#17191b';
  for(const line of pages[number-1]){let x=line.x;for(const run of line.runs){c.font=run.f;c.fillText(run.s,x,line.y);x+=run.w}}
  return sheet
 },close(){pages.length=0}}
}
