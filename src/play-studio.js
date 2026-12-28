import { encodeGif } from './gif-encoder.js';

const $ = id => document.getElementById(id);
export const PLAYS = [
  {id:'bounce', name:'回旋动图', format:'GIF', tip:'挥挥手，动作会来回播放', detail:'按一次快门，拍下约 1.5 秒的动作，再倒着放回来。'},
  {id:'stopmotion', name:'定格动画', format:'GIF', tip:'移动一次玩具，拍一帧', detail:'对着上张的淡影摆好下一幕。拍 2 到 24 帧，调速试播。'},
  {id:'scan', name:'时空扫描', format:'PNG', tip:'跟着亮线慢慢移动，试试拉长手臂', detail:'扫描线经过的地方会定住。转转头，或跟着它移动。'},
  {id:'clone', name:'分身合影', format:'PNG', tip:'先站到左边，拍下第一个你', detail:'固定镜头，先拍左边再拍右边。换套造型，和自己合影。'}
];
export const findPlay = id => PLAYS.find(p=>p.id===id);
const limit = 24;

// Only the source canvases are sampled. Guides, progress, previous-frame
// ghosts and the divider are separate viewfinder elements.
export function copyBand(context, sources, direction, from, to) {
  const {width:w,height:h} = context.canvas;
  const horizontal = direction==='left' || direction==='right';
  const size = horizontal ? w : h;
  const a = Math.round(size*from), b = Math.round(size*to);
  if (a>=b) return;
  const start = direction==='up' || direction==='left' ? size-b : a;
  const region = horizontal ? [start,0,b-a,h] : [0,start,w,b-a];
  for(const source of sources) context.drawImage(source,...region,...region);
}

function canvasOf(w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas;
}

export class PlayStudio {
  constructor({refresh,changeMode,finish}) {
    this.refresh=refresh;
    this.frames=[];
    this.retake=-1;
    this.layer=$('playOverlay');
    this.ctx=this.layer.getContext('2d');
    for (const play of PLAYS) {
      const card=document.createElement('button');
      card.dataset.play=play.id;
      card.setAttribute('aria-label',play.name);
      const art=new Image();
      art.src='play-art/'+play.id+'.svg';
      art.alt='';
      const copy=document.createElement('span');
      const name=document.createElement('strong');
      name.textContent=play.name;
      const format=document.createElement('b');
      format.textContent=play.format;
      const description=document.createElement('span');
      description.textContent=play.detail;
      copy.append(name,format,description);
      card.append(art,copy);
      card.addEventListener('click',()=>{
        $('playDialog').close();
        if(this.mode===play.id)return;
        this.confirmLeave(()=>changeMode('play',play.id));
      });
      $('playChoices').append(card);
    }
    $('changePlay').addEventListener('click',()=>this.open());
    $('undoPlay').addEventListener('click',()=>this.clear());
    $('undoFrame').addEventListener('click',()=>{
      this.stopPreview();
      if (this.retake!==-1) {this.selectFrame(-1);return;}
      this.frames.pop();
      this.rebuildTimeline();
      refresh();
    });
    $('clearFrames').addEventListener('click',()=>this.confirmLeave(()=>refresh()));
    $('confirmDiscard').addEventListener('click',()=>{
      const action=this.afterDiscard;
      $('discardPlay').close();
      this.clear();
      action?.();
    });
    $('onionSkin').addEventListener('change',()=>this.drawGuide());
    $('previewFrames').addEventListener('click',()=>{
      if (this.playing) this.stopPreview();
      else this.previewFrames();
      refresh();
    });
    $('frameDelay').addEventListener('change',()=>{
      if (this.playing) this.previewFrames();
    });
    $('saveAnimation').addEventListener('click',finish);
  }
  get hasDraft() { return this.frames.length>0; }
  get isGif() { return this.mode==='stopmotion' || this.mode==='bounce'; }
  get first() { return this.frames[0]?.image; }
  get half() { return this.mode==='clone' ? (this.hasDraft ? 1 : -1) : 0; }
  open() {
    this.stopPreview();
    this.refresh();
    for(const b of $('playChoices').children)b.setAttribute('aria-pressed',String(b.dataset.play===this.mode));
    $('playDialog').showModal();
  }
  confirmLeave(action) {
    this.stopPreview();
    if(!this.hasDraft) { action();return; }
    this.afterDiscard=action;
    $('discardDetail').textContent=this.mode==='clone' ? '左边的照片尚未合成，放弃后需重新拍摄。' :
      '还有 '+this.frames.length+' 帧没有保存。放弃后需从第一帧重新拍摄。';
    this.refresh();
    $('discardPlay').showModal();
  }
  clear() {
    this.stopPreview();
    this.frames=[];
    this.retake=-1;
    this.rebuildTimeline();
    this.refresh();
  }
  selectFrame(index) {
    if (this.playing || this.locked) return;
    this.retake=this.retake===index ? -1 : index;
    for(const [i,thumb] of Array.from($('frameList').children).entries())
      thumb.setAttribute('aria-pressed',String(i===this.retake));
    this.refresh();
  }
  rebuildTimeline() {
    const list=$('frameList');
    list.replaceChildren();
    if (this.mode!=='stopmotion')return;
    this.frames.forEach(({image},i)=>{
      const thumb=canvasOf(72,54);
      const k=Math.min(72/image.width,54/image.height);
      const w=image.width*k,h=image.height*k;
      thumb.getContext('2d').drawImage(image,(72-w)/2,(54-h)/2,w,h);
      thumb.title='重拍第 '+(i+1)+' 帧';
      thumb.tabIndex=0;
      thumb.setAttribute('role','button');
      thumb.setAttribute('aria-label',thumb.title);
      thumb.setAttribute('aria-pressed',String(i===this.retake));
      thumb.addEventListener('click',()=>this.selectFrame(i));
      thumb.addEventListener('keydown',event=>{
        if (event.code==='Space' || event.key==='Enter') {
          event.preventDefault();event.stopPropagation();
          if(!event.repeat)this.selectFrame(i);
        }
      });
      list.append(thumb);
    });
    list.scrollLeft=list.scrollWidth;
  }
  drawGuide() {
    if (this.scanning || this.playing) return;
    const clone=this.mode==='clone';
    const onion=this.mode==='stopmotion' && $('onionSkin').checked;
    this.layer.hidden=!this.hasDraft || (!clone && !onion);
    if(this.layer.hidden)return;
    const frame=this.frames.at(this.retake).image;
    this.layer.width=frame.width; this.layer.height=frame.height;
    this.layer.style.opacity=clone?'1':'.32';
    if (clone) copyBand(this.ctx,[frame],'right',0,.5);
    else this.ctx.drawImage(frame,0,0);
  }
  previewFrames() {
    this.stopPreview();
    if(this.frames.length<2)return;
    let index=0;
    this.layer.width=this.first.width;this.layer.height=this.first.height;
    this.layer.hidden=false;this.layer.style.opacity='1';
    const show=()=>{
      this.ctx.drawImage(this.frames[index].image,0,0);
      const thumbs=$('frameList').children;
      for(let i=0;i<thumbs.length;i++)thumbs[i].classList.toggle('playing',i===index);
      index=(index+1)%this.frames.length;
    };
    show();
    this.playing=setInterval(show,Number($('frameDelay').value));
  }
  stopPreview() {
    if(!this.playing)return;
    clearInterval(this.playing);
    this.playing=null;
    $('frameList').querySelector('.playing')?.classList.remove('playing');
    this.drawGuide();
  }
  update({mode,busy,running,pending}) {
    this.locked=busy;
    this.mode=mode;
    const play=findPlay(mode);
    $('playOptions').hidden=!play;
    $('playLayer').hidden=!play || !running;
    if(!play)return;
    const stop=mode==='stopmotion',clone=mode==='clone',n=this.frames.length;
    if($('playOptions').dataset.play!==mode){
      $('playOptions').dataset.play=mode;
      $('playIcon').src='play-art/'+mode+'.svg';
      $('playTitle').textContent=play.name;
    }
    $('playGuide').textContent=clone && n ? '左边已定住，到右边再拍一次' :
      stop && this.playing ? '正在试播' : stop && this.retake>=0 ? '重拍第 '+(this.retake+1)+' 帧' :
      stop && n>=limit ? '已满 24 帧，点帧可重拍' : stop && n ? '点下方任一帧可重拍' : play.tip;
    $('scanControls').hidden=mode!=='scan';
    $('bounceSpeed').hidden=mode!=='bounce';
    $('stopControls').hidden=!stop;
    $('timeline').hidden=!stop || !n;
    $('frameCount').textContent=n+' / 24 帧';
    $('previewFrames').textContent=this.playing?'停播':'试播';
    $('undoFrame').textContent=this.retake>=0?'取消重拍':'撤回一帧';
    $('onionLabel').textContent=this.retake>=0?'原画面':'上一帧';
    $('undoPlay').hidden=!clone || !n;
    $('splitGuide').hidden=!clone;
    $('splitGuide').dataset.step=n?'right':'left';
    for(const el of $('playOptions').querySelectorAll('button, input, select'))el.disabled=busy;
    $('saveAnimation').disabled=busy || pending || n<2 || this.retake>=0;
    $('previewFrames').disabled=busy || n<2 || !running || this.retake>=0;
    for(const thumb of $('frameList').children) {
      thumb.tabIndex=busy||this.playing?-1:0;
      thumb.setAttribute('aria-disabled',String(busy||!!this.playing));
    }
    $('onionSkin').disabled=busy || !!this.playing;
    const full=n>=limit && this.retake<0;
    if (stop && (full || this.playing))$('shutter').disabled=true;
    const action=clone ? n?'拍右边':'拍左边' : stop?(this.retake>=0?'替换这一帧':'拍一帧'):mode==='bounce'?'拍回旋动图':'开始扫描';
    $('shutter').setAttribute('aria-label',action);
    $('shutter').title=action+'（空格键）';
    $('shutterHint').textContent=busy?'正在创作…':this.playing?'试播中 · Esc 返回':stop && full?'请保存 GIF':action;
    if (this.hasDraft) {
      $('aspectSelect').disabled=true;
      $('mirrorButton').disabled=true;
      $('sizeSelect').disabled=true;
    }
    if (this.isGif) {
      $('sizeSelect').disabled=true;
      $('sizeSelect').value='640';
      $('sizeSelect').title='GIF 动图最长边 640 像素';
    }
    if (stop) $('timerSelect').closest('label').hidden=true;
    this.drawGuide();
  }
  progress(label,ratio) {
    $('playProgress').hidden=false;
    $('progressLabel').textContent=label;
    if(ratio==null)$('progressBar').removeAttribute('value');
    else $('progressBar').value=100*ratio;
  }
  endTask() {
    this.scanning=false;
    $('scanLine').hidden=true;
    $('playProgress').hidden=true;
    this.drawGuide();
  }
  async scan({task,sources,wait,check,render}) {
    const direction=$('scanDirection').value, duration=Number($('scanTime').value)*1000;
    this.scanning=true;
    this.layer.width=sources[0].width;this.layer.height=sources[0].height;
    this.layer.style.opacity='1';this.layer.hidden=false;
    const line=$('scanLine');
    line.hidden=false;
    line.classList.toggle('vertical',direction==='left'||direction==='right');
    const start=performance.now();
    let through=0;
    while(through<1) {
      check();
      const next=Math.min(1,(performance.now()-start)/duration);
      task.sway=Math.sin(next*4*Math.PI);
      render();
      copyBand(this.ctx,sources,direction,through,next);
      through=next;
      const progress=direction==='up'||direction==='left'?1-next:next;
      line.style.setProperty('--position',100*progress+'%');
      this.progress('扫描中 · '+Math.round(100*next)+'%',next);
      if (through<1) await wait(24);
    }
    return this.layer;
  }
  async gif(frames,signal) {
    const bounce=this.mode==='bounce';
    const delayMs=Number($(bounce?'bounceSpeed':'frameDelay').value);
    this.progress('正在生成动图…');
    const data=await encodeGif(frames,{delayMs,pingPong:bounce,signal});
    return {kind:'gif',data,play:this.mode,thumbnail:frames[0].toDataURL('image/jpeg',.85)};
  }
  async take({task,finish,metadata,countdown,wait,check,render,sources,snapshot,flash}) {
    const id=this.mode;
    if (id==='stopmotion') {
      if (!finish) {
        if((this.frames.length>=limit && this.retake<0) || this.playing)return;
        const frame={image:snapshot(),meta:metadata()};
        if(this.retake>=0) {
          this.frames[this.retake]=frame;
          this.retake=-1;
        } else this.frames.push(frame);
        this.rebuildTimeline();
        return;
      }
      if(this.frames.length<2)return;
      const gif=await this.gif(this.frames.map(f=>f.image),task.controller.signal);
      return {...this.combinedMetadata(),...gif};
    }
    await countdown($('playGuide').textContent);
    check();
    if(id==='bounce'){
      const frames=[];
      const start=performance.now();
      for(let i=0;i<16;i++){
        task.shot=Math.floor(i/4);
        frames.push(snapshot(false));
        this.progress('动起来 · '+(i+1)+' / 16',(i+1)/16);
        if(i<15)await wait(Math.max(1,start+100*(i+1)-performance.now()));
        check();
      }
      flash();
      return {...metadata(),...await this.gif(frames,task.controller.signal)};
    }
    let output;
    if (id==='scan') {
      output=await this.scan({task,sources,wait,check,render});
      flash();
    } else {
      const shot=snapshot();
      if(!this.hasDraft) {
        this.frames.push({image:shot,meta:metadata()});
        return;
      }
      output=shot;
      copyBand(output.getContext('2d'),[this.first],'right',0,.5);
    }
    return {...this.combinedMetadata(metadata()),data:output.toDataURL('image/png'),play:id,mode:'single'};
  }
  combinedMetadata(last) {
    const items=this.frames.map(f=>f.meta);
    if (last) items.push(last);
    const join=key=>[...new Set(items.map(i=>i[key]).filter(Boolean))].join(' · ');
    const names=join('effect');
    return {effect:names.length>40?'多种特效':names,frame:join('frame'),stickers:[...new Set(items.flatMap(i=>i.stickers))]};
  }
}
