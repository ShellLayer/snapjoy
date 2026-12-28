const {test,expect,_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {graphicsArgs}=require('../tools/test-graphics.cjs');
const root=path.resolve(__dirname,'..');
if (!process.env.CI) test.setTimeout(120000);

async function launch(dir){
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  try{
    const page=await app.firstWindow();
    await expect(page.locator('#favoriteFilter')).toBeVisible({timeout:30000});
    await expect(page.locator('.effect-card').first()).toBeVisible();
    return {app,page};
  }catch(error){await app.close();throw error;}
}
const preferences=page=>page.evaluate(()=>localStorage.getItem('lumi:settings'));

async function fixedCamera(page){
  // A deterministic, asymmetric source distinguishes mirrored, tiled and color
  // effects without requesting a real camera or changing the user's library.
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;
      const c=canvas.getContext('2d'),gradient=c.createLinearGradient(0,0,640,480);
      gradient.addColorStop(0,'#e99a42');gradient.addColorStop(.48,'#418b9d');gradient.addColorStop(1,'#742c87');
      c.fillStyle=gradient;c.fillRect(0,0,640,480);
      c.fillStyle='#f9f0da';c.fillRect(72,65,133,91);
      c.fillStyle='#152f40';c.beginPath();c.arc(426,303,93,0,Math.PI*2);c.fill();
      c.strokeStyle='#f9d047';c.lineWidth=9;c.beginPath();c.moveTo(15,425);c.lineTo(615,62);c.stroke();
      return canvas.captureStream(0);
    };
  });
  await page.locator('#startCamera').click();
  await expect(page.locator('#cameraStatus')).toHaveText('正在取景');
  await page.locator('#aspectSelect').selectOption('4:3');
  await page.locator('#sizeSelect').selectOption('640');
  await page.locator('#timerSelect').selectOption('0');
}

async function observeCaptures(page){
  await page.evaluate(()=>{
    const probe=window.discoveryProbe={shots:[],output:null};
    const preview=document.querySelector('#preview'),overlay=document.querySelector('#decorationCanvas');
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    const encode=HTMLCanvasElement.prototype.toDataURL;
    const pending=new WeakMap();
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
      const result=draw.call(this,source,...args);
      // captureFrame copies preview and then its decoration layer onto a new
      // canvas. Thumbnails use their own renderer, so they cannot match this.
      if(source===preview&&!this.canvas.id){
        pending.set(this.canvas,{name:document.querySelector('#activeEffectBadge').textContent,time:performance.now()});
      }else if(source===overlay&&pending.has(this.canvas)){
        const shot=pending.get(this.canvas);pending.delete(this.canvas);
        shot.png=encode.call(this.canvas,'image/png');
        shot.width=this.canvas.width;shot.height=this.canvas.height;
        const pixels=this.getImageData(0,0,shot.width,shot.height).data;let hash=2166136261;
        for(const value of pixels)hash=Math.imul(hash^value,16777619);
        shot.hash=hash>>>0;probe.shots.push(shot);
      }
      return result;
    };
    HTMLCanvasElement.prototype.toDataURL=function(...args){
      const result=encode.apply(this,args);
      if(!this.id&&this.height>this.width*2&&probe.shots.length===4)probe.output=result;
      return result;
    };
  });
}

async function assertSavedStrip(page,dir,photo){
  const bytes=await fs.readFile(path.join(dir,'photos',photo.id+'.png'));
  const encoded=await page.evaluate(()=>window.discoveryProbe.output);
  expect(typeof encoded).toBe('string');
  expect(bytes.equals(Buffer.from(encoded.split(',')[1],'base64')),'saved PNG must be the captured strip, including after retry').toBe(true);
  const result=await page.evaluate(async data=>{
    const load=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});
    const image=await load(data),shots=window.discoveryProbe.shots;
    const output=document.createElement('canvas');output.width=image.width;output.height=image.height;
    const c=output.getContext('2d');c.drawImage(image,0,0);
    const {width,height}=shots[0],border=Math.max(20,Math.round(width*.035));
    const equal=[];
    for(let i=0;i<shots.length;i++){
      const source=await load(shots[i].png),canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const context=canvas.getContext('2d');context.drawImage(source,0,0);
      const expected=context.getImageData(0,0,width,height).data;
      const actual=c.getImageData(border,border+i*(height+border),width,height).data;
      equal.push(expected.every((value,j)=>value===actual[j]));
    }
    return {equal,names:shots.map(s=>s.name),hashes:shots.map(s=>s.hash),times:shots.map(s=>s.time),width:image.width,height:image.height};
  },'data:image/png;base64,'+bytes.toString('base64'));
  expect(result.equal).toEqual([true,true,true,true]);
  expect(new Set(result.names).size).toBe(4);
  expect(new Set(result.hashes).size,'four distinct effects should produce four distinct captured frames').toBe(4);
  expect(photo.effect).toBe(result.names.join('·'));
  expect(photo.mode).toBe('strip');
  expect([photo.width,photo.height]).toEqual([result.width,result.height]);
  return result;
}

test('favorites combine with search and category; random excludes the current effect and favorites survive restart',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-discovery-favorites-'));
  let {app,page}=await launch(dir);
  try{
    for(const id of [1,2]){
      await page.locator('[data-effect="'+id+'"]').click();
      await page.locator('#favoriteEffect').click();
      await expect(page.locator('#favoriteEffect')).toHaveAttribute('aria-pressed','true');
    }
    await expect(page.locator('#favoriteFilter')).toHaveText('★ 收藏 2');
    await page.locator('#favoriteFilter').click();
    await expect(page.locator('.effect-card')).toHaveCount(2);
    await page.locator('[data-category="style"]').click();
    await page.locator('#catalogSearch').fill('Vintage');
    await expect(page.locator('.effect-card')).toHaveCount(1);
    await expect(page.locator('.effect-card')).toHaveAttribute('data-effect','1');
    await page.locator('#surpriseEffect').click();
    await expect(page.locator('#activeEffectBadge')).toHaveText('复古胶片');
    await expect(page.locator('#surpriseEffect')).toBeDisabled();
    await page.locator('#catalogSearch').clear();
    for(const id of [2,1,2]){
      await page.locator('#surpriseEffect').click();
      await expect(page.locator('.effect-card[aria-pressed="true"]')).toHaveAttribute('data-effect',String(id));
    }
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lumi:favorite-effects:v1')))).toEqual([1,2]);
    await app.close();({app,page}=await launch(dir));
    await expect(page.locator('#activeEffectBadge')).toHaveText('黑白故事');
    await expect(page.locator('#favoriteEffect')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('#favoriteFilter')).toHaveText('★ 收藏 2');
    await page.locator('#favoriteFilter').click();
    expect(await page.locator('.effect-card').evaluateAll(cards=>cards.map(c=>Number(c.dataset.effect)))).toEqual([1,2]);
    await page.locator('#favoriteEffect').click();
    await expect(page.locator('.effect-card')).toHaveCount(1);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lumi:favorite-effects:v1')))).toEqual([1]);
  }finally{await app.close();}
});

test('surprise strip captures four actual distinct effects, saves their exact frames and restores unchanged preferences',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-discovery-strip-'));
  const {app,page}=await launch(dir);
  try{
    await fixedCamera(page);
    await page.locator('[data-effect="3"]').click();
    // Zero intensity is a valid preference. An explicit surprise capture must
    // still show four looks, then return to that exact preference.
    await page.locator('#intensity').fill('0');
    await page.locator('[data-mode="strip"].mode-button').click();
    await page.locator('#stripShuffle').check();
    const original=await preferences(page);
    await observeCaptures(page);
    await page.locator('#shutter').click();
    await expect(page.locator('#stripShuffle')).toBeDisabled();
    await expect(page.locator('#albumButton')).toBeDisabled();
    await expect(page.locator('#intensityValue')).toHaveText('75%');
    await expect(page.locator('.recent-photo')).toHaveCount(1,{timeout:30000});
    await expect(page.locator('#shutter')).toBeEnabled();
    await expect(page.locator('#activeEffectBadge')).toHaveText('日落时分');
    await expect(page.locator('#intensity')).toHaveValue('0');
    expect(await preferences(page)).toBe(original);
    const photos=(await page.evaluate(()=>window.booth.listPhotos())).photos;
    expect(photos).toHaveLength(1);
    const result=await assertSavedStrip(page,dir,photos[0]);
    // Even timer=0 leaves time to see each surprise before its real shutter.
    for(let i=1;i<result.times.length;i++)expect(result.times[i]-result.times[i-1]).toBeGreaterThanOrEqual(950);
  }finally{await app.close();}
});

test('cancel discards an incomplete strip; failed save restores the effect and retries the identical completed photo',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-discovery-retry-'));
  const photosDir=path.join(dir,'photos'),heldDir=path.join(dir,'photos-held-for-test');
  const {app,page}=await launch(dir);let held=false,blocked=false;
  try{
    await fixedCamera(page);
    await page.locator('[data-effect="1"]').click();
    await page.locator('[data-mode="strip"].mode-button').click();
    await page.locator('#stripShuffle').check();
    await page.locator('#timerSelect').selectOption('3');
    const beforeCancel=await preferences(page);
    await observeCaptures(page);
    await page.locator('#shutter').click();
    await expect(page.locator('#countdownLabel')).toContainText('第 2 / 4 张',{timeout:15000});
    await page.keyboard.press('Escape');
    await expect(page.locator('#cancelCapture')).toBeHidden();
    await expect(page.locator('#shutter')).toBeEnabled();
    await expect(page.locator('.recent-photo')).toHaveCount(0);
    expect((await page.evaluate(()=>window.booth.listPhotos())).photos).toHaveLength(0);
    expect(await page.evaluate(()=>window.discoveryProbe.shots.length)).toBe(1);
    await expect(page.locator('#activeEffectBadge')).toHaveText('复古胶片');
    expect(await preferences(page)).toBe(beforeCancel);

    await page.locator('#timerSelect').selectOption('0');
    const beforeFailure=await preferences(page);
    await page.evaluate(()=>{window.discoveryProbe.shots.length=0;window.discoveryProbe.output=null;});
    // The entire fault is contained in this test's fresh LUMI_TEST_DATA folder.
    // A regular file at photos blocks directory creation without touching IPC.
    await fs.mkdir(photosDir,{recursive:true});await fs.rename(photosDir,heldDir);held=true;
    await fs.writeFile(photosDir,'intentional test-only save failure',{flag:'wx'});blocked=true;
    await page.locator('#shutter').click();
    await expect(page.locator('#toastRetry')).toBeVisible({timeout:30000});
    await expect(page.locator('#toastText')).toContainText('保存未成功');
    await expect(page.locator('#activeEffectBadge')).toHaveText('复古胶片');
    await expect(page.locator('#shutter')).toBeDisabled();
    await expect(page.locator('#cancelCapture')).toBeHidden();
    await expect(page.locator('.recent-photo')).toHaveCount(0);
    expect(await preferences(page)).toBe(beforeFailure);
    expect(await page.evaluate(()=>window.discoveryProbe.shots.length)).toBe(4);

    await fs.unlink(photosDir);blocked=false;await fs.rename(heldDir,photosDir);held=false;
    await page.locator('#toastRetry').click();
    await expect(page.locator('.recent-photo')).toHaveCount(1,{timeout:30000});
    await expect(page.locator('#shutter')).toBeEnabled();
    await expect(page.locator('#toastRetry')).toBeHidden();
    const photos=(await page.evaluate(()=>window.booth.listPhotos())).photos;
    expect(photos).toHaveLength(1);
    await assertSavedStrip(page,dir,photos[0]);
    expect(await page.evaluate(()=>window.discoveryProbe.shots.length),'retry must not trigger another shutter').toBe(4);
    expect(await preferences(page)).toBe(beforeFailure);
  }finally{
    if(blocked)await fs.unlink(photosDir);
    if(held)await fs.rename(heldDir,photosDir);
    await app.close();
  }
});
