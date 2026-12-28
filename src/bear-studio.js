import { cropRect } from './capture-settings.js';

// A local drawing surface doubles as a camera source. Anchors come from the
// illustration itself, so trying on a mask never needs a camera or face model.
export function createBearStudio() {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1200;
  const c = canvas.getContext('2d', {alpha:false});
  c.scale(2, 2);
  const ink = '#442e31';
  function oval(x,y,rx,ry,color,angle=0) {
    c.fillStyle=color;
    c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,Math.PI*2); c.fill();
  }
  function path(d,color,line=0) {
    const shape = new Path2D(d);
    if(line) { c.strokeStyle=color; c.lineWidth=line; c.lineCap='round'; c.stroke(shape); }
    else { c.fillStyle=color; c.fill(shape); }
  }
  function flower(x,y,r,color) {
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      oval(x+Math.cos(a)*r,y+Math.sin(a)*r,r*.7,r*.53,color,a);
    }
    oval(x,y,r*.58,r*.58,'#ffc052');
  }
  const sky=c.createLinearGradient(0,0,0,540);
  sky.addColorStop(0,'#8bd3d1'); sky.addColorStop(.8,'#fff0c9');
  c.fillStyle=sky; c.fillRect(0,0,800,600);
  oval(626,145,57,57,'#ffda75');
  for(const [x,y,s] of [[105,179,1],[263,106,.7],[666,210,1.1],[493,54,.66]]){
    c.save();c.translate(x,y);c.scale(s,s);
    path('M-68 12 Q-75 -8 -42 -11 C-44 -42 14 -52 26 -19 Q55 -30 60 -7 Q84 -5 73 12Z','#fff9e9');
    c.restore();
  }
  path('M0 313 Q145 196 331 348 Q510 188 800 289V600H0Z','#9dc99a');
  path('M0 350 Q200 459 392 346 T800 349V600H0Z','#6daa87');
  for(const [x,y,r] of [[59,360,40],[148,345,26],[714,363,33],[761,350,20],[550,350,20]]) {
    oval(x,y,r,r*1.65,'#4a8c74');
    path('M'+x+' '+y+'v65','#3d755e',5);
  }
  path('M0 434 Q168 362 395 421 T800 389V600H0Z','#4e9071');
  for(const [x,y,r] of [[36,452,7],[72,491,10],[101,481,5],[134,429,5],[190,463,7],
    [224,517,5],[154,538,10],[185,549,6],[22,576,12],[82,561,5],[282,462,4],
    [584,481,7],[602,461,4],[646,526,11],[658,435,5],[697,474,8],[735,446,5],
    [767,492,11],[724,533,6],[763,572,4],[609,566,8],[529,437,5]]) {
    oval(x+5,y+r*2,r*.9,r*.34,'#a3c574',-.53);
    flower(x,y,r,['#fff9e4','#ffd2ac','#fc9279'][(x+y)%3]);
  }
  const scenery=document.createElement('canvas');
  scenery.width=canvas.width; scenery.height=canvas.height;
  scenery.getContext('2d').drawImage(canvas,0,0);
  const names=['微笑','眨眼','惊喜','大笑'];
  let pose=0, lastTime=-1, previousAspect, lastPose, lastMirror, lastSide, lastSway, face;
  function draw(time,aspect,mirror,shot,side=0,sway=0) {
    const expression=(pose+(shot??0))%4;
    const t=Math.floor(time*18)/18;
    if(t===lastTime && expression===lastPose && aspect===previousAspect && mirror===lastMirror && side===lastSide && sway===lastSway)return face;
    lastSway=sway;
    lastSide=side;
    lastTime=t;lastPose=expression;previousAspect=aspect;lastMirror=mirror;
    const crop=cropRect(800,600,aspect);
    const scale=Math.min(1,crop.width/(side?840:435),crop.height/405);
    const cx=400+side*(mirror?-1:1)*crop.width*.25+(Math.sin(t*1.4)*10+sway*67)*scale;
    const cy=302+Math.sin(t*2.3)*5*scale+(side ? Math.max(0,crop.height*.5-290*scale) : 0);
    const tilt=(expression===1?-.12:0)+Math.sin(t*1.65)*.047+sway*.25;
    c.drawImage(scenery,0,0,800,600);
    c.save();c.translate(cx,cy);c.scale(scale,scale);
    oval(0,257,155,173,'#e86f4d');
    c.save();
    c.clip(new Path2D('M-155 257a155 173 0 1 0 310 0a155 173 0 1 0 -310 0'));
    for(let y=130;y<460;y+=36)path('M-175 '+y+'q168 48 350 0','#fff2cf',15);
    c.restore();
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      const wave=sign===1 && expression!==0;
      c.translate(wave?157:133,wave?74:212);
      c.rotate(wave ? .36+.16*Math.sin(t*5) : -.5);
      oval(0,48,42,91,'#b26740');oval(0,30,42,84,'#d89158');
      if(wave){
        oval(0,-2,22,16,'#874836');
        for(const x of [-21,0,21])oval(x,-28+Math.abs(x)*.3,7,8,'#874836');
      }
      c.restore();
    }
    c.rotate(tilt);
    for(const sign of [-1,1]){
      oval(sign*88,-75,45,45,'#b16444');
      oval(sign*88,-76,38,38,'#d78a54');oval(sign*88,-77,25,25,'#864836');
    }
    oval(0,8,132,117,'#ac5f3f');
    const fur=c.createRadialGradient(-36,-78,12,0,0,159);
    fur.addColorStop(0,'#f7bc77');fur.addColorStop(1,'#ce7647');
    oval(0,3,131,116,fur);
    for(const x of [-14,2,17])oval(x,-104,8,19,'#efb06e',-.6);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      oval(81,27,23,12,'#f28a73',-.07);
      path('M37 -27q10 -8 20 -3','#995030',5);
      const closed=expression===3 || (sign===1 && expression===1) || (t>0 && t%3.8<.12);
      if(closed)path('M34 3q12 -16 25 0',ink,6);
      else {
        oval(47,0,expression===2?14:10,expression===2?18:14,ink);
        oval(44,-6,3.6,4,'#fff9df');
      }
      c.restore();
    }
    oval(0,42,57,43,'#ffe1b1');
    if(expression===2) oval(0,55,11,13,ink);
    else if(expression===3){
      path('M-24 45Q0 51 24 45Q19 74 0 73Q-18 73 -24 45',ink);
      oval(0,65,12,6,'#fa9481');
    } else path('M-22 48Q-9 62 0 45Q9 62 22 48M0 45V30',ink,4);
    path('M-18 23Q-17 14 0 15Q18 14 18 23Q18 33 0 37Q-18 33 -18 23',ink);
    oval(-6,21,5,2.5,'#a9735e',-.2);
    c.restore();
    const anchor=dy=>({
      x:.5+(mirror?-1:1)*(cx-400-Math.sin(tilt)*dy*scale)/crop.width,
      y:(cy-crop.y+Math.cos(tilt)*dy*scale)/crop.height
    });
    const eyes=anchor(0),width=233*scale/crop.width,height=205*scale/crop.height;
    face={eyes,nose:anchor(26),mouth:anchor(53),x:eyes.x-width/2,y:eyes.y-height*.43,
      width,height,eyeDistance:94*scale/crop.width,rotation:tilt*(mirror?-1:1)};
    return face;
  }
  return {canvas,draw,next(){pose=(pose+1)%names.length;return names[pose];}};
}
