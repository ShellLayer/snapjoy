// The prompts guide the shoot. The shorter captions tell the story on the print.
export const STORIES = [
  {
    id:'space', name:'星际旅行',
    prompts:['举手敬个礼','双手做望远镜','张开双臂飞','挥手说再见'],
    captions:['集合，准备出发','发现新星球','飞过银河','下次太空见'],
    subtitle:'SPACE TRIP', paper:'#162547', ink:'#ffedc4', accent:'#ffac67', panel:'#273b62'
  },
  {
    id:'garden', name:'花园日记',
    prompts:['双手托下巴','歪头闻闻花','手指变兔耳','双手比个心'],
    captions:['小小花苞','闻到花香啦','兔子来做客','送你一朵爱心'],
    subtitle:'GARDEN DIARY', paper:'#f9f0d9', ink:'#284f3f', accent:'#a93c2b', panel:'#fffdf2'
  },
  {
    id:'comic', name:'漫画主角',
    prompts:['摆个酷表情','睁大眼睛','扮个小鬼脸','笑着比个耶'],
    captions:['主角登场','有新发现','古怪超能力','耶，任务完成'],
    subtitle:'COMIC CLUB', paper:'#ffda50', ink:'#1c2139', accent:'#b7203d', panel:'#fffdf4'
  }
];

// Integer coordinates keep every source pixel intact, including odd frame sizes.
export function storyLayout(w,h) {
  const unit=w/450, px=n=>Math.round(unit*n);
  const margin=px(38), gap=px(24), top=px(140), caption=px(54);
  return {
    unit, width:w*2+margin*2+gap, height:top+2*(h+caption)+gap+px(68),
    cells:Array.from({length:4},(_,i)=>({
      x:margin+(i%2)*(w+gap), y:top+Math.floor(i/2)*(h+caption+gap)
    }))
  };
}

const tau=Math.PI*2;
const fontFamily='"Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
function shape(c,path,fill,line,width=2) {
  const p=typeof path==='string'?new Path2D(path):path;
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(p);}
}
function oval(c,x,y,rx,ry,fill,angle=0,line,width) {
  const p=new Path2D();p.ellipse(x,y,rx,ry,angle,0,tau);shape(c,p,fill,line,width);
}
function box(c,x,y,w,h,r,fill,line,width) {
  const p=new Path2D();p.roundRect(x,y,w,h,r);shape(c,p,fill,line,width);
}
function label(c,text,x,y,size,fill,align='left',weight=700) {
  c.fillStyle=fill;c.font=weight+' '+size+'px '+fontFamily;
  c.textAlign=align;c.textBaseline='middle';c.fillText(text,x,y);
}
function glint(c,x,y,r,fill) {
  c.save();c.translate(x,y);c.scale(r/10,r/10);
  shape(c,'M0 -12 Q1 -1 10 0 Q1 1 0 12 Q-1 1 -10 0 Q-1 -1 0 -12',fill);
  c.restore();
}
function orbit(c,path,color) {
  c.save();c.setLineDash([4,7]);shape(c,path,null,color,2);c.restore();
}
function spaceHeader(c) {
  orbit(c,'M378 93 Q555 12 668 70 T937 42','#76b7cd');
  for(const [x,y,r] of [[370,42,6],[480,86,11],[602,32,5],[695,98,8],[830,31,9],[949,84,11]])glint(c,x,y,r,'#ffdf8a');
  // Ringed planet, with the near edge of the ring crossing its surface.
  c.save();c.translate(753,64);c.rotate(-.36);
  oval(c,0,0,62,15,null,0,'#93e7db',7);
  oval(c,0,0,37,37,'#80c6f2');
  shape(c,'M-35 -12 C-25 -21 9 -14 33 -17 M-25 24 Q-3 13 23 25',null,'#448ac8',7);
  shape(c,'M-62 0 C-62 20 62 20 62 0',null,'#93e7db',7);
  c.restore();
  // A little rocket at the end of the flight path.
  c.save();c.translate(905,57);c.rotate(.83);
  shape(c,'M-10 23 Q-13 44 0 60 Q13 44 10 23','#ff7a56');
  shape(c,'M-6 24 Q-7 39 0 47 Q7 39 6 24','#ffde82');
  shape(c,'M-15 0 Q-35 13 -30 35 L-10 24 H10 L30 35 Q35 13 15 0','#ff7a56');
  shape(c,'M0 -48 Q-27 -22 -13 26 H13 Q27 -22 0 -48','#fff3d8');
  shape(c,'M0 -48 Q-9 -39 -14 -24 H14 Q9 -39 0 -48','#ff7859');
  oval(c,0,-6,10,10,'#45638d',0,'#94e1e7',4);
  oval(c,-3,-9,2,2,'white');c.restore();
}
function flower(c,x,y,r,petals,center) {
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    oval(c,x+.55*r*Math.cos(a),y+.55*r*Math.sin(a),.5*r,.265*r,petals,a);
  }
  oval(c,x,y,.35*r,.35*r,center);
}
function gardenHeader(c) {
  orbit(c,'M389 72 C442 -8 513 127 604 68 C661 29 588 9 606 58 Q617 95 700 62','#a88a56');
  c.save();c.translate(722,64);c.rotate(-.28);
  oval(c,-7,-16,10,16,'#fffef3',-.55,'#568b75',2);
  oval(c,7,-16,10,16,'#fffef3',.55,'#568b75',2);
  oval(c,0,1,25,16,'#ffc24e',0,'#363b2d',2.8);
  shape(c,'M-12 -11 Q-16 0 -12 13 M0 -13 Q-4 0 0 15',null,'#363b2d',5);
  oval(c,14,-1,2,2,'#363b2d');oval(c,14,6,3,2,'#f17255');c.restore();
  shape(c,'M861 118 Q865 89 831 52 M871 118 Q875 74 906 58 M871 118 Q849 99 804 99',null,'#347655',4);
  for(const [x,y,angle] of [[816,96,.32],[832,76,.54],[895,96,-.5],[892,80,-.7],[861,77,-1.24]])oval(c,x,y,22,8,'#589464',angle);
  flower(c,824,48,31,'#e87455','#ffcb52');
  flower(c,916,52,34,'#fffefe','#ffb934');
  flower(c,866,86,20,'#e9a4aa','#ffec98');
  glint(c,775,32,8,'#efa546');glint(c,960,83,7,'#efa546');
}
function comicHeader(c,ink) {
  for(let row=0;row<6;row++)for(let col=0;col<12;col++){
    oval(c,398+col*15+(row%2)*7,25+row*14,3,3,'#f1a63e');
  }
  shape(c,'M425 55 L592 66 M509 99 L585 79 M531 29 L605 56',null,ink,4);
  c.save();c.translate(747,66);c.rotate(-.08);
  const burst='M-138 -34 L-74 -30 L-80 -50 L-18 -36 L15 -54 L46 -34 L110 -43 L91 -26 L152 -12 L112 6 L147 33 L73 27 L83 46 L18 33 L-18 49 L-36 32 L-116 41 L-97 21 L-158 18 L-116 -4 Z';
  c.translate(5,6);shape(c,burst,ink);c.translate(-5,-6);
  shape(c,burst,'#f75a57',ink,4);
  label(c,'WOW!',0,5,54,ink,'center',900);label(c,'WOW!',-3,1,54,'#fffdf3','center',900);
  c.restore();
  shape(c,'M936 24 L974 19 L949 53 L969 50 L921 105 L934 66 L916 69 Z','#6bdeef',ink,4);
}
function background(c,s,w,h) {
  c.fillStyle=s.paper;c.fillRect(0,0,w,h);
  if(s.id==='space'){
    for(let y=144;y<h-62;y+=54){
      for(const x of [14,w-14])glint(c,x,y,3+Math.cos(y)*1.3,'#8eb8db');
    }
    spaceHeader(c);
  }else if(s.id==='garden'){
    for(let y=138;y<h-62;y+=40){
      for(const x of [13,w-13])oval(c,x,y,4,9,'#9ebb8a',Math.sin(y)*.6);
    }
    gardenHeader(c);
  }else{
    comicHeader(c,s.ink);
    for(let y=141;y<h-65;y+=19){
      for(const x of [12,w-12])oval(c,x,y,3.2,3.2,'#ec9e36');
    }
  }
  c.save();c.translate(36,67);
  if(s.id==='comic'){
    c.rotate(-.055);label(c,s.name,3,15,56,'#ff6a60');
  }
  label(c,s.name,0,10,56,s.ink);
  label(c,s.subtitle,3,-34,16,s.accent,'left',800);
  c.restore();
}
function panel(c,s,index,w,h) {
  const comic=s.id==='comic',garden=s.id==='garden',r=comic?0:11;
  if(comic)box(c,0,-1,w+12,h+60,r,s.ink);
  box(c,-6,-6,w+12,h+60,r,s.panel,comic?s.ink:garden?'#acd1a3':'#5a78a4',comic?4:2);
  const cy=h+27;
  if(comic){
    box(c,9,cy-17,47,34,0,'#73dfeb',s.ink,2.5);
    label(c,'0'+(index+1),32,cy,20,s.ink,'center',900);
  }else{
    oval(c,27,cy,16,16,garden?'#e6efcf':'#7de1d7');
    label(c,String(index+1),27,cy,19,garden?s.ink:s.paper,'center',800);
  }
  label(c,s.captions[index],comic?70:57,cy,22,s.ink);
  if(garden)flower(c,w-24,cy,14,['#f49c84','#f4bd48','#eca3be','#f08560'][index],'#fffad8');
  else if(comic)shape(c,`M${w-46} ${cy+11} l10 -22 M${w-33} ${cy+11} l10 -22 M${w-20} ${cy+11} l10 -22`,null,s.accent,5);
  else glint(c,w-21,cy,12,s.accent);
}

export function makeStoryCard(frames,storyId,date=new Date()) {
  const story=STORIES.find(s=>s.id===storyId);
  if(!story||frames.length!==4)throw new Error('请选择故事主题，并拍满四张照片。');
  const {width:w,height:h}=frames[0];
  if(!w||!h||frames.some(f=>f.width!==w||f.height!==h))throw new Error('连拍画面尺寸发生变化，请重新拍摄。');
  const layout=storyLayout(w,h),u=layout.unit;
  const canvas=document.createElement('canvas');
  canvas.width=layout.width;canvas.height=layout.height;
  const c=canvas.getContext('2d');
  c.save();c.scale(u,u);c.lineJoin='round';c.lineCap='round';
  const width=canvas.width/u,height=canvas.height/u;
  background(c,story,width,height);
  layout.cells.forEach(({x,y},i)=>{
    c.save();c.translate(x/u,y/u);panel(c,story,i,w/u,h/u);c.restore();
  });
  const stamp=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join(' . ');
  label(c,'SNAPJOY',34,height-32,18,story.ink);
  label(c,stamp,width-34,height-32,18,story.ink,'right',600);
  if(story.id==='garden')flower(c,width/2,height-32,13,'#eb8b74','#ffdb74');
  else if(story.id==='space')glint(c,width/2,height-32,12,story.accent);
  else shape(c,`M${width/2-19} ${height-38} h38 m-38 12 h38`,null,story.ink,4);
  c.restore();
  // Draw originals last, with no crop, filtering, or typography over the photos.
  frames.forEach((frame,i)=>c.drawImage(frame,layout.cells[i].x,layout.cells[i].y));
  return canvas;
}
