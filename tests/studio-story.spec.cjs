const {test, expect, _electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {graphicsArgs}=require('../tools/test-graphics.cjs');
const root=path.resolve(__dirname,'..');
if (!process.env.CI) test.setTimeout(120000);

async function launch(dir) {
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--mute-audio','--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  try {
    const page=await app.firstWindow();
    await expect(page.locator('#demoCamera')).toBeVisible();
    await expect(page.locator('#shutter')).toBeDisabled();
    expect(await page.locator('#cameraVideo').evaluate(v=>v.srcObject===null)).toBe(true);
    // Install probes before the renderer initializes. Reduce motion so changing
    // the bear's expression can be distinguished from its idle animation.
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.addInitScript(()=>{
      const probe=window.studioProbe={requests:[],spoken:[],captured:[],cancelled:0};
      navigator.mediaDevices.getUserMedia=async constraints=>{
        probe.requests.push(constraints);
        throw new Error('The illustration should not request media');
      };
      const synth={
        getVoices:()=>[{localService:true,lang:'zh-CN',name:'Test Mandarin'}],
        speak(utterance){
          probe.spoken.push({text:utterance.text,voice:utterance.voice.name});
          utterance.onstart?.();
          if(!probe.holdSpeech)setTimeout(()=>utterance.onend?.(),80);
        },
        cancel(){probe.cancelled++;}
      };
      Object.defineProperty(window,'speechSynthesis',{value:synth});
      Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text;}}});
    });
    await page.reload();
    await expect(page.locator('.effect-card').first()).toBeVisible({timeout:30000});
    return {app,page};
  } catch(error){await app.close();throw error;}
}

async function noDevices(page) {
  expect(await page.evaluate(()=>({
    requests:window.studioProbe.requests,
    hasStream:!!document.querySelector('#cameraVideo').srcObject
  }))).toEqual({requests:[],hasStream:false});
}

async function enterDemo(page) {
  await page.locator('#demoCamera').click();
  await expect(page.locator('#demoPose')).toBeVisible();
  await expect(page.locator('#sourceBadge')).toContainText('小熊');
  await expect(page.locator('#shutter')).toBeEnabled();
  await page.locator('#sizeSelect').selectOption('640');
  await page.locator('#timerSelect').selectOption('0');
}

test('bear dress-up changes pose, anchors a sticker and saves a single photo without opening devices, even at 4K',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-bear-'));
  const {app,page}=await launch(dir);
  try {
    await noDevices(page);
    await enterDemo(page);
    await page.locator('#sizeSelect').selectOption('3840');
    await expect(page.locator('#demoPose')).toBeVisible();
    await noDevices(page);
    await page.locator('#sizeSelect').selectOption('640');
    const pose=()=>page.locator('#preview').evaluate(c=>c.toDataURL());
    const first=await pose();
    await page.locator('#demoPose').click();
    expect(await pose()===first).toBe(false);
    for(let i=0;i<3;i++)await page.locator('#demoPose').click();
    expect(await pose()===first).toBe(true);
    await page.locator('[data-panel="stickers"]').click();
    await page.locator('[data-sticker="pig"]').click();
    await expect(page.locator('#followFace')).toBeChecked();
    await expect(page.locator('#faceStatus')).toContainText('小熊');
    await page.locator('[data-panel="effects"]').click();
    const overlay=()=>page.locator('#decorationCanvas').evaluate(c=>c.toDataURL());
    const initialLayer=await overlay();
    await page.locator('#demoPose').click();
    expect(await overlay()===initialLayer,'the anchored sticker follows the tilted head').toBe(false);
    const composed=await page.evaluate(()=>{
      const preview=document.querySelector('#preview'),overlay=document.querySelector('#decorationCanvas');
      const frame=document.createElement('canvas');frame.width=preview.width;frame.height=preview.height;
      const c=frame.getContext('2d');c.drawImage(preview,0,0);c.drawImage(overlay,0,0);
      return frame.toDataURL();
    });
    await page.locator('#shutter').click();
    await expect(page.locator('.recent-photo')).toHaveCount(1);
    const photo=(await page.evaluate(()=>window.booth.listPhotos())).photos[0];
    expect(photo.stickers).toEqual(['小猪鼻子']);
    expect(photo.story).toBeUndefined();
    const bytes=await fs.readFile(path.join(dir,'photos',photo.id+'.png'));
    expect(bytes.equals(Buffer.from(composed.split(',')[1],'base64'))).toBe(true);
    await page.locator('.mode-button[data-mode="video"]').click();
    await expect(page.locator('#audioControl')).toBeHidden();
    await expect(page.locator('#cueControls')).toBeHidden();
    await noDevices(page);
  }finally{await app.close();}
});

test('guided four-shot capture speaks the poses, preserves all four frames, and album navigation respects filters',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-card-gallery-'));
  const {app,page}=await launch(dir);
  try {
    await enterDemo(page);
    await page.locator('#shutter').click();
    await expect(page.locator('.recent-photo')).toHaveCount(1);
    await page.locator('.mode-button[data-mode="strip"]').click();
    await page.locator('#storySelect').selectOption('space');
    await expect(page.locator('#timerSelect')).toHaveValue('3');
    await expect(page.locator('#timerSelect option[value="0"]')).toBeDisabled();
    await page.locator('#cueMode').selectOption('voice');
    await expect(page.locator('#cueControls')).toHaveAttribute('data-status','voice');
    const resolution=await page.locator('#resolutionLabel').textContent();
    await page.evaluate(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      const overlay=document.querySelector('#decorationCanvas');
      CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
        const result=draw.call(this,source,...args);
        if(source===overlay&&!this.canvas.id){
          window.studioProbe.captured.push({
            label:document.querySelector('#countdownLabel').textContent,
            pixels:this.getImageData(0,0,this.canvas.width,this.canvas.height)
          });
        }
        return result;
      };
    });
    await page.locator('#shutter').click();
    await expect(page.locator('#storySelect')).toBeDisabled();
    await expect(page.locator('#demoPose')).toBeDisabled();
    await expect(page.locator('.recent-photo')).toHaveCount(2,{timeout:60000});
    const story=(await page.evaluate(()=>window.booth.listPhotos())).photos[0];
    expect(story.story).toBe('space');expect(story.mode).toBe('strip');
    expect(resolution).toContain(story.width+' × '+story.height);
    const observations=await page.evaluate(async url=>{
      const {storyLayout}=await import('./story-cards.js');
      const {captured,spoken}=window.studioProbe;
      const im=new Image();im.src=url;await im.decode();
      const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
      const ctx=c.getContext('2d');ctx.drawImage(im,0,0);
      const equal=captured.map(({pixels},i)=>{
        const {width,height}=pixels;
        const {x,y}=storyLayout(width,height).cells[i];
        const actual=ctx.getImageData(x,y,width,height).data;
        return pixels.data.every((value,j)=>actual[j]===value);
      });
      const hashes=captured.map(({pixels})=>{
        let hash=2166136261;
        for(const v of pixels.data)hash=Math.imul(hash^v,16777619);
        return hash>>>0;
      });
      return {equal,hashes,labels:captured.map(s=>s.label),spoken};
    },story.url);
    const prompts=['举手敬个礼','双手做望远镜','张开双臂飞','挥手说再见'];
    expect(observations.equal).toEqual([true,true,true,true]);
    expect(new Set(observations.hashes).size).toBe(4);
    expect(observations.spoken.filter(x=>x.text.length>1).map(x=>x.text)).toEqual(prompts);
    expect(observations.spoken.every(x=>x.voice==='Test Mandarin')).toBe(true);
    prompts.forEach((prompt,i)=>expect(observations.labels[i]).toContain(prompt));
    await page.locator('.mode-button[data-mode="single"]').click();
    await expect(page.locator('#timerSelect')).toHaveValue('0');
    await page.locator('[data-effect="2"]').click();
    await page.locator('#shutter').click();
    await expect(page.locator('.recent-photo')).toHaveCount(3);
    await page.locator('#albumButton').click();
    await expect(page.locator('.album-photo')).toHaveCount(3);
    await page.locator('#albumFilters [data-media="video"]').click();
    await expect(page.locator('#albumEmpty')).toBeVisible();
    await page.locator('#albumFilters [data-media="strip"]').click();
    await expect(page.locator('.album-photo')).toHaveCount(1);
    await page.locator('.album-photo').click();
    await expect(page.locator('#photoInfo')).toContainText('星际旅行');
    await expect(page.locator('#previousPhoto')).toBeDisabled();
    await expect(page.locator('#nextPhoto')).toBeDisabled();
    await page.locator('[data-close="photoDialog"]').click();
    await page.locator('#albumFilters [data-media="single"]').click();
    await expect(page.locator('.album-photo')).toHaveCount(2);
    await page.locator('.album-photo').first().click();
    await expect(page.locator('#photoInfo')).toContainText('黑白故事');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#photoInfo')).toContainText('原片');
    await expect(page.locator('#nextPhoto')).toBeDisabled();
    await page.locator('#previousPhoto').click();
    await expect(page.locator('#photoInfo')).toContainText('黑白故事');
    await noDevices(page);
  }finally{await app.close();}
});

test('cancelling a story stops the active voice, keeps no partial photo, and restart restores choices without auto-starting',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-card-cancel-'));
  let {app,page}=await launch(dir);
  try {
    await enterDemo(page);
    await page.locator('.mode-button[data-mode="strip"]').click();
    await page.locator('#storySelect').selectOption('garden');
    await page.locator('#cueMode').selectOption('voice');
    await page.evaluate(()=>{window.studioProbe.holdSpeech=true;});
    await page.locator('#shutter').click();
    await expect(page.locator('#countdownLabel')).toContainText('双手托下巴');
    await page.keyboard.press('Escape');
    await expect(page.locator('#cancelCapture')).toBeHidden();
    await expect(page.locator('#shutter')).toBeEnabled();
    expect(await page.evaluate(()=>window.studioProbe.cancelled)).toBeGreaterThan(0);
    expect((await page.evaluate(()=>window.booth.listPhotos())).photos).toHaveLength(0);
    await noDevices(page);
    await app.close();({app,page}=await launch(dir));
    await expect(page.locator('#storySelect')).toHaveValue('garden');
    await expect(page.locator('#timerSelect')).toHaveValue('3');
    await expect(page.locator('#cueMode')).toHaveValue('voice');
    await expect(page.locator('#welcome')).toBeVisible();
    await expect(page.locator('#demoTools')).toBeHidden();
    await expect(page.locator('#shutter')).toBeDisabled();
    expect(await page.evaluate(()=>window.studioProbe.spoken)).toEqual([]);
    await page.locator('.mode-button[data-mode="single"]').click();
    await expect(page.locator('#timerSelect')).toHaveValue('0');
    await noDevices(page);
  }finally{await app.close();}
});
