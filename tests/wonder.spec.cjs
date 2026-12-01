const {test,expect,_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {graphicsArgs}=require('../tools/test-graphics.cjs');
const root=path.resolve(__dirname,'..');
test.setTimeout(process.env.CI?180000:120000);
async function launch(dir){
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  try{const page=await app.firstWindow();await expect(page.locator('.effect-card')).toHaveCount(138,{timeout:30000});return {app,page};}
  catch(error){await app.close();throw error;}
}
async function fixedCamera(page,live=false){
  await page.evaluate(live=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const c=canvas.getContext('2d');
      const draw=()=>{c.fillStyle='#a8a8a8';c.fillRect(0,0,640,480);};draw();
      const stream=canvas.captureStream(live?12:0);
      if(live){const timer=setInterval(draw,80),track=stream.getVideoTracks()[0],stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);stop();};}
      return stream;
    };
  },live);
  await page.locator('#startCamera').click();await expect(page.locator('#cameraStatus')).toHaveText('正在取景');
  await page.locator('#sizeSelect').selectOption('640');await page.locator('#timerSelect').selectOption('0');
}
async function moveFocus(page,x,y){
  const box=await page.locator('#decorationCanvas').boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();
  await page.mouse.move(box.x+box.width*x,box.y+box.height*y,{steps:8});await page.mouse.up();
}

test('36 creative shaders work across five crops, animate, respond to pointer position and return to neutral',async()=>{
  const {app,page}=await launch(await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-wonder-shaders-')));
  try{
    const result=await page.evaluate(async()=>{
      const {EffectRenderer,EFFECTS,createSample}=await import('./effects.js');const {EffectClock}=await import('./effect-clock.js');
      const renderer=new EffectRenderer(document.createElement('canvas'));renderer.upload(createSample());
      const failures=[],hashes=new Set(),fresh=EFFECTS.filter(e=>e.id>=84 && e.id<=119);let neutral=0;
      const pixels=(id,strength,time,w,h,focus)=>{renderer.draw(id,strength,false,w,h,time,focus);const bytes=new Uint8Array(w*h*4);renderer.gl.readPixels(0,0,w,h,renderer.gl.RGBA,renderer.gl.UNSIGNED_BYTE,bytes);return bytes;};
      const different=(a,b)=>a.some((v,i)=>v!==b[i]);
      for(const [w,h] of [[128,72],[96,72],[80,80],[72,96],[72,128]]){
        const original=pixels(0,1,0,w,h);
        for(const def of fresh){
          if(!different(original,pixels(def.id,0,2.3,w,h,{x:.27,y:.71})))neutral++;
          const output=pixels(def.id,1,2.3,w,h);
          if(!different(output,original))failures.push(def.name+' is unchanged');
          if(w===96){let hash=2166136261;for(const v of output)hash=Math.imul(hash^v,16777619);hashes.add(hash>>>0);}
        }
      }
      for(const def of fresh.filter(e=>e.animated))if(!different(pixels(def.id,1,.2,96,72),pixels(def.id,1,2.3,96,72)))failures.push(def.name+' does not animate');
      for(const def of fresh.filter(e=>e.interactive))if(!different(pixels(def.id,1,1.7,96,72,{x:.2,y:.3}),pixels(def.id,1,1.7,96,72,{x:.8,y:.7})))failures.push(def.name+' does not follow pointer');
      const flat=document.createElement('canvas');flat.width=160;flat.height=90;flat.getContext('2d').fillStyle='#888';flat.getContext('2d').fillRect(0,0,160,90);renderer.upload(flat);
      const focus=pixels(114,1,0,160,90,{x:.25,y:.2});
      const light=(x,y)=>focus[((89-Math.round(y*89))*160+Math.round(x*159))*4];
      const clock=new EffectClock();clock.sample(100);clock.sample(1100);clock.configure(2,false,1600);const atSpeedChange=clock.elapsed;
      const fast=clock.sample(2100);clock.configure(2,true,2100);const frozen=clock.sample(202100);clock.configure(.5,false,202100);const resumed=clock.sample(203100);
      return {count:fresh.length,neutral,hashes:hashes.size,failures,error:renderer.gl.getError(),top:light(.25,.2),bottom:light(.25,.8),atSpeedChange,fast,frozen,resumed};
    });
    expect(result.count).toBe(36);expect(result.neutral).toBe(180);expect(result.hashes).toBe(36);expect(result.failures).toEqual([]);expect(result.error).toBe(0);
    expect(result.top-result.bottom).toBeGreaterThan(70);expect(result.atSpeedChange).toBe(1.5);expect(result.fast).toBe(2.5);expect(result.frozen).toBe(2.5);expect(result.resumed).toBe(3);
  }finally{await app.close();}
});

test('creative filters, freeze, speed and pointer work; exact PNG and settings persist without stealing sticker drags',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-wonder-photo-'));let {app,page}=await launch(dir);
  try{
    const lastThumb=page.locator('[data-effect="119"] canvas');await lastThumb.scrollIntoViewIfNeeded();
    await expect.poll(()=>lastThumb.evaluate(c=>c.getContext('2d').getImageData(0,0,1,1).data[3])).toBe(255);
    await page.locator('[data-category="new"]').click();await expect(page.locator('.effect-card')).toHaveCount(54);
    await page.locator('#catalogSearch').fill('纸艺');expect(await page.locator('.effect-card').count()).toBeGreaterThan(3);await page.locator('#catalogSearch').clear();
    await page.locator('[data-category="scene"]').click();await expect(page.locator('.effect-card')).toHaveCount(18);
    await page.locator('[data-category="animated"]').click();await expect(page.locator('.effect-card')).toHaveCount(41);
    await expect(page.locator('#lookSelect option')).toHaveCount(53);
    // Every new template must resolve its actual assets, not silently lose a prop.
    for(let i=40;i<52;i++){
      await page.locator('#lookSelect').selectOption(String(i));
      const valid=await page.evaluate(async()=>{const {STICKERS,FRAMES}=await import('./stickers.js');const scene=JSON.parse(localStorage.getItem('lumi:scene:v1'));return scene.nodes.length>0&&scene.nodes.every(n=>STICKERS.some(s=>s.id===n.stickerId))&&FRAMES.some(f=>f.id===scene.frame);});expect(valid).toBe(true);
    }
    await page.locator('#resetLook').click();await page.locator('[data-category="interactive"]').click();await expect(page.locator('.effect-card')).toHaveCount(12);
    await page.getByRole('button',{name:'星环指挥家',exact:true}).click();await fixedCamera(page);
    if(await page.locator('#freezeEffect').getAttribute('aria-pressed')!=='true')await page.locator('#freezeEffect').click();
    await moveFocus(page,.24,.31);await page.locator('#motionSpeed').selectOption('1.5');
    const savedSettings=await page.evaluate(()=>JSON.parse(localStorage.getItem('lumi:settings')));
    expect(savedSettings.focus.x).toBeCloseTo(.24,2);expect(savedSettings.focus.y).toBeCloseTo(.31,2);expect(savedSettings.freeze).toBe(true);
    const expected=await page.locator('#preview').evaluate(c=>c.toDataURL('image/png'));
    await page.locator('#shutter').click();await expect(page.locator('.recent-photo')).toHaveCount(1);
    const photo=(await page.evaluate(()=>window.booth.listPhotos())).photos[0];expect(photo.effect).toBe('星环指挥家');
    const bytes=await fs.readFile(path.join(dir,'photos',photo.id+'.png'));
    expect(bytes.equals(Buffer.from(expected.split(',')[1],'base64')),'frozen animation and pointer position should be captured exactly').toBe(true);
    await page.locator('[data-panel="stickers"]').click();await page.locator('[data-sticker="bunny"]').click();await page.locator('#followFace').uncheck();
    const node=await page.evaluate(()=>JSON.parse(localStorage.getItem('lumi:scene:v1')).nodes[0]);
    await page.locator('[data-panel="effects"]').click();const box=await page.locator('#decorationCanvas').boundingBox();
    await page.mouse.click(box.x+box.width*node.x,box.y+box.height*node.y);await expect(page.locator('#stickerSettings')).toBeVisible();
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lumi:settings')).focus)).toEqual(savedSettings.focus);
    await app.close();({app,page}=await launch(dir));
    await expect(page.locator('#activeEffectBadge')).toHaveText('星环指挥家');await expect(page.locator('#motionSpeed')).toHaveValue('1.5');await expect(page.locator('#freezeEffect')).toHaveAttribute('aria-pressed','true');
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lumi:settings')).focus)).toEqual(savedSettings.focus);
    await page.locator('#resetEffectFocus').click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lumi:settings')).focus)).toEqual({x:.5,y:.5});
  }finally{await app.close();}
});

test('pointer-controlled spotlight movement is encoded into the actual recorded video',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-wonder-video-'));const {app,page}=await launch(dir);
  try{
    await fixedCamera(page,true);await page.locator('[data-category="interactive"]').click();await page.getByRole('button',{name:'聚光小舞台',exact:true}).click();
    await page.locator('#intensity').fill('100');await moveFocus(page,.25,.3);await page.locator('[data-mode="video"].mode-button').click();
    await page.evaluate(()=>{const start=MediaRecorder.prototype.start;MediaRecorder.prototype.start=function(...args){this.addEventListener('dataavailable',event=>window.wonderVideoBytes=(window.wonderVideoBytes||0)+event.data.size);return start.apply(this,args);};});
    await page.locator('#shutter').click();await expect(page.locator('#recordingState')).toHaveText('录制中');
    await page.waitForFunction(()=>window.wonderVideoBytes>0&&Number(document.querySelector('#recordingTime').textContent.split(':')[1])>=2,null,{timeout:30000});
    await moveFocus(page,.75,.7);
    const movedAt=await page.locator('#recordingTime').evaluate(e=>e.textContent.split(':').reduce((t,n)=>t*60+Number(n),0));
    await page.waitForFunction(n=>document.querySelector('#recordingTime').textContent.split(':').reduce((t,v)=>t*60+Number(v),0)>=n+3,movedAt,{timeout:15000});
    await page.locator('#shutter').click();await expect(page.locator('.recent-photo')).toHaveCount(1,{timeout:30000});
    const item=(await page.evaluate(()=>window.booth.listPhotos())).photos[0];expect(item.effect).toBe('聚光小舞台');expect(item.kind).toBe('video');
    await page.locator('.recent-photo').click();await page.waitForFunction(()=>document.querySelector('#fullVideo').readyState>=2);
    const frames=await page.locator('#fullVideo').evaluate(async video=>{
      video.pause();const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;const c=canvas.getContext('2d');
      const read=async time=>{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Seek timed out')),10000);video.addEventListener('seeked',()=>{clearTimeout(timer);resolve();},{once:true});video.currentTime=time;});c.drawImage(video,0,0);return [.25,.75].map((x,i)=>Array.from(c.getImageData(Math.round(x*canvas.width),Math.round((i===0?.3:.7)*canvas.height),1,1).data).slice(0,3).reduce((a,b)=>a+b)/3);};
      return {first:await read(.5),last:await read(video.duration-.3),width:video.videoWidth,height:video.videoHeight};
    });
    expect([frames.width,frames.height]).toEqual([640,360]);expect(frames.first[0]-frames.first[1]).toBeGreaterThan(70);expect(frames.last[1]-frames.last[0]).toBeGreaterThan(70);
    expect((await fs.stat(path.join(dir,'photos',item.id+'.'+item.extension))).size).toBeGreaterThan(2000);
  }finally{await app.close();}
});
