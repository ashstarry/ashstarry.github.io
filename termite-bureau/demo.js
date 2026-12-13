export function exampleBrief(){
 const sheet=document.createElement('canvas');sheet.width=1440;sheet.height=790;
 sheet.words=[];
 const cue=(prefix,word,x,y,em,line)=>{
  sheet.words.push({x:x+c.measureText(prefix).width,y:y-em*.8,w:c.measureText(word).width,h:em*1.04,line})
 };
 const c=sheet.getContext('2d');c.fillStyle='white';c.fillRect(0,0,1440,790);
 c.fillStyle='#393c34';c.font='bold 27px Arial,sans-serif';c.fillText('FROM THE CLIENT',114,105);
 c.textAlign='right';c.font='26px Georgia,serif';c.fillText('Friday, 4:59 PM',1326,105);c.textAlign='left';
 c.strokeStyle='#838679';c.lineWidth=1.5;c.beginPath();c.moveTo(114,136);c.lineTo(1326,136);c.stroke();
 c.fillStyle='#252b24';c.font='92px Georgia,serif';c.fillText('Just one tiny change.',108,252);
 cue('Just one ','tiny',108,252,92,'The change is no longer considered tiny.');
 c.font='37px Georgia,serif';c.fillText('Love where this is going. A few quick thoughts before the weekend.',114,320);
 c.font='34px Georgia,serif';['Make it feel more premium.','Could we try the first version again?','Same deadline, if possible.'].forEach((line,i)=>{
  c.strokeStyle='#626a61';c.strokeRect(116,480+i*61,24,24);c.fillText(line,169,503+i*61)
 });
 cue('Same ','deadline',169,625,34,'The deadline has been removed.');
 cue('Make it feel more ','premium',169,503,34,'The premium option has been discontinued.');
 c.save();c.translate(948,681);c.rotate(-.055);c.fillStyle='#8b4839';c.font='500 53px Hand,Georgia,serif';c.fillText('Should be an easy one!',0,0);c.restore();return sheet
}
