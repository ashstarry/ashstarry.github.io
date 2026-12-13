// Keep the photographed curl and edge fibres in proportion on different page sizes.
// For a portrait sheet the scan is transposed, so the light still comes from the upper left.
export function drawStock(ctx,scan){
 const {width,height}=ctx.canvas,portrait=height>width;
 const along=Math.max(width,height),across=Math.min(width,height);
 const edge=Math.min(100,Math.floor(scan.width/3),Math.floor(scan.height/3));
 const corner=Math.floor(edge*Math.min(along/scan.width,across/scan.height));
 const sx=[0,edge,scan.width-edge,scan.width],sy=[0,edge,scan.height-edge,scan.height];
 const dx=[0,corner,along-corner,along],dy=[0,corner,across-corner,across];
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 if(portrait)ctx.transform(0,1,1,0,0,0);
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){
  const w=dx[i+1]-dx[i],h=dy[j+1]-dy[j];
  if(w&&h)ctx.drawImage(scan,sx[i],sy[j],sx[i+1]-sx[i],sy[j+1]-sy[j],dx[i],dy[j],w,h)
 }
 ctx.restore();return corner
}

// Bake one matte print at opening time. The bite mask, loupe and GIF then use the same pixels.
export function printOnStock(stock,source,corner){
 const {width,height,data}=stock,portrait=height>width;
 const along=Math.max(width,height),across=Math.min(width,height);
 const inkCanvas=document.createElement('canvas');inkCanvas.width=width;inkCanvas.height=height;
 const ctx=inkCanvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
 // Only correspondence needs a printing margin. The paper already has
 // the aspect ratio of the decoded photograph, up to pixel rounding.
 const fullBleed=source.fullBleed===true;
 const scale=.958*Math.min(width/source.width,height/source.height);
 const w=fullBleed?width:source.width*scale,h=fullBleed?height:source.height*scale;
 ctx.imageSmoothingQuality='high';ctx.drawImage(source,(width-w)/2,(height-h)/2,w,h);
 const ink=ctx.getImageData(0,0,width,height).data;

 // The narrow highlight and broader shadow share the centre crease of the stock scan.
 const light=new Float32Array(along),lift=new Float32Array(along);
 const radius=Math.max(1,across*.008);
 for(let u=0;u<along;u++){
  const d=(u-along*.5)/radius;
  light[u]=8*Math.exp(-((d-.62)**2)/1.8)-10*Math.exp(-((d+1.35)**2)/6);
  lift[u]=Math.min(1.65,across*.0028)*Math.exp(-(d*d)/8)
 }
 const stride=portrait?4:width*4;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;if(!data[i+3])continue;
  const u=portrait?y:x,v=portrait?x:y;
  const displacement=Math.min(across-1-v,lift[u]),whole=Math.floor(displacement);
  const j=i+whole*stride,k=v+whole+1<across?j+stride:j,weight=displacement-whole;
  const tone=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
  // The turned-up tip is the unprinted reverse of the sheet.
  const front=x>=width-corner&&y>=height-corner?Math.max(0,Math.min(1,(tone-202)/15)):1;
  const relief=tone-224,shade=light[u]+.42*relief;
  // Matte ink still reflects some grazing light from the ridges and fibres, even in black areas.
  const reflected=Math.max(5,Math.min(46,24+relief*1.15+light[u]*.85));
  for(let c=0;c<3;c++){
   const pigment=ink[j+c]+(ink[k+c]-ink[j+c])*weight;
   if(fullBleed){
    // Keep the luminance of the crease and the curled tip, without a
    // cream border, a white reverse-side patch or a tint on pale photos.
    const ridge=Math.max(-36,Math.min(25,light[u]+.68*relief));
    data[i+c]=pigment+ridge*(.52+.48*pigment/255);
    continue
   }
   const coverage=front*(1-pigment/255);
   data[i+c]=(data[i+c]+shade)*(1-coverage)+reflected*coverage
  }
 }

 // Watch only the known ink of the sample brief. No text is extracted
 // from a personal document or photograph.
 if(!source.words)return null;
 const stamps=new Map(),queue=[];
 for(const word of source.words){
  const x0=Math.round((width-w)*.5+word.x*scale),x1=x0+Math.round(word.w*scale);
  const y0=Math.round((height-h)*.5+word.y*scale),y1=y0+Math.round(word.h*scale);
  const stamp={line:word.line,total:0,left:0};
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const k=y*width+x;
   if(data[k*4+3]>99&&data[k*4+1]<145){stamps.set(k,stamp);stamp.total++}
  }
  stamp.left=stamp.total
 }
 return {queue,remove(k){
  const stamp=stamps.get(k);
  if(stamp&&--stamp.left===Math.floor(stamp.total*.12))queue.push(stamp.line)
 }}
}
