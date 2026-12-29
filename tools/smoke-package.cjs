const { _electron: electron } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const root = path.resolve(__dirname, '..');
const config = require('../package.json');
const { graphicsArgs, packageArch } = require('./test-graphics.cjs');
const releaseDir = path.join(root, config.build.directories.output);
const isMac = process.platform === 'darwin';
const executablePath = isMac
  ? path.join(releaseDir,packageArch === 'arm64' ? 'mac-arm64' : 'mac','拾光相机.app','Contents','MacOS','拾光相机')
  : path.join(releaseDir,'win-unpacked','拾光相机.exe');
(async () => {
  const userData = await fs.mkdtemp(path.join(os.tmpdir(), 'lumi-package-'));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({
    executablePath,
    args: ['--user-data-dir='+userData,'--use-fake-device-for-media-stream',...graphicsArgs],
    env, timeout:process.env.CI ? 90000 : 30000
  });
  try {
    const page = await app.firstWindow();
    await page.waitForSelector('.effect-card',{timeout:process.env.CI?60000:30000});
    const initial = await page.evaluate(() => ({
      title:document.title, effects:document.querySelectorAll('.effect-card').length,
      cameraOff:document.querySelector('#cameraVideo').srcObject===null,
      isolated:typeof require==='undefined' && typeof process==='undefined',
      windowAPI:typeof window.booth?.savePhoto==='function' && typeof window.booth?.beginVideo==='function',
      aspects:document.querySelector('#aspectSelect').options.length,
      microphoneOff:!document.querySelector('#recordAudio').checked
    }));
    if(initial.title!=='拾光相机 · SnapJoy' || initial.effects!==138 || !initial.cameraOff || !initial.isolated || !initial.windowAPI) throw new Error(JSON.stringify(initial));
    await fs.mkdir(path.join(root,'docs',config.version),{recursive:true});
    if (process.argv.includes('--launch-only')) {
      const info=await app.evaluate(({app})=>({version:app.getVersion(),arch:process.arch,packaged:app.isPackaged}));
      if(!info.packaged || info.arch!==packageArch || info.version!==config.version)throw new Error(JSON.stringify(info));
      await page.locator('#startCamera').click({timeout:90000});
      await page.waitForFunction(()=>document.querySelector('#cameraVideo').readyState>=2 && !document.querySelector('#shutter').disabled,null,{timeout:90000});
      const camera=await page.locator('#cameraVideo').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,audioTracks:v.srcObject.getAudioTracks().length}));
      if(!camera.width || !camera.height || camera.audioTracks)throw new Error('Unexpected camera state');
      await page.locator('#powerButton').click({timeout:90000});
      const result={passed:true,scope:'launch and simulated preview',platform:process.platform,...info,...initial,camera,checkedAt:new Date().toISOString()};
      await fs.writeFile(path.join(root,'docs',config.version,'launch-'+process.platform+'-'+packageArch+'.json'),JSON.stringify(result,null,2)+'\n');
      console.log(JSON.stringify(result));
      return;
    }
    await page.locator('#demoCamera').click();
    await page.locator('#demoPose').click();
    await page.locator('.mode-button[data-mode="strip"]').click();
    await page.locator('#previewStories').click();
    await page.locator('#storyCards [data-story="garden"]').click();
    const studio=await page.evaluate(()=>({
      noCamera:document.querySelector('#cameraVideo').srcObject===null,
      bear:document.querySelector('#sourceBadge').textContent.includes('小熊'),
      stories:document.querySelectorAll('#storyCards canvas').length,
      selected:document.querySelector('#storySelect').value,
      cues:document.querySelector('#cueMode').value,
      artwork:getComputedStyle(document.querySelector('#welcome'),'::after').backgroundImage.includes('studio-art.svg')
    }));
    if(!studio.noCamera||!studio.bear||studio.stories!==3||studio.selected!=='garden'||studio.cues!=='off'||!studio.artwork)throw new Error(JSON.stringify(studio));
    initial.studio=studio;
    await page.locator('#storySelect').selectOption('');
    await page.locator('#playButton').click();
    const play=await page.evaluate(async()=>{
      const art=[...document.querySelectorAll('#playChoices img')];
      await Promise.all(art.map(img=>img.decode()));
      const {encodeGif}=await import('./gif-encoder.js');
      const frames=['#ffb720','#469963','#ff6243'].map(fill=>{
        const canvas=document.createElement('canvas');
        canvas.width=64;canvas.height=48;
        const c=canvas.getContext('2d');c.fillStyle=fill;c.fillRect(0,0,64,48);
        return canvas;
      });
      const data=await encodeGif(frames,{delayMs:100,pingPong:true});
      const decoder=new ImageDecoder({data,type:'image/gif'});
      await decoder.tracks.ready;
      const frameCount=decoder.tracks.selectedTrack.frameCount;
      const {image}=await decoder.decode({frameIndex:frameCount-1});
      image.close();decoder.close();
      return {illustrations:art.length,frameCount,gifAPI:typeof window.booth.saveGif==='function'};
    });
    if(play.illustrations!==4 || play.frameCount!==4 || !play.gifAPI)throw new Error(JSON.stringify(play));
    initial.play=play;
    await page.locator('#playChoices [data-play="stopmotion"]').click();
    await page.locator('#shutter').click();
    await page.locator('#frameList canvas').first().waitFor();
    await page.locator('#undoFrame').click();
    await page.locator('.mode-button[data-mode="single"]').click();
    await page.locator('#powerButton').click();
    await page.locator('[data-category="new"]').click();
    const newEffects=await page.locator('.effect-card').count();
    if(newEffects!==54)throw new Error('Creative effect catalog missing in package');
    // Capture only the catalog so a production photo library never enters test screenshots.
    await page.locator('.effects-panel').screenshot({path:path.join(root,'docs',config.version,'打包版特效面板.png')});
    await page.locator('#startCamera').click();
    await page.waitForFunction(()=>document.querySelector('#cameraStatus').textContent.includes('正在取景'));
    const camera=await page.locator('#cameraVideo').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,audioTracks:v.srcObject.getAudioTracks().length}));
    await page.locator('[data-category="interactive"]').click();
    const interactiveEffects=await page.locator('.effect-card').count();
    if(interactiveEffects!==12)throw new Error('Interactive effect catalog missing in package');
    await page.getByRole('button',{name:'星环指挥家',exact:true}).click();
    await page.locator('#motionSpeed').selectOption('1.5');
    if(await page.locator('#freezeEffect').getAttribute('aria-pressed')!=='true')await page.locator('#freezeEffect').click();
    const creativeControls={newEffects,interactiveEffects,speed:await page.locator('#motionSpeed').inputValue(),frozen:await page.locator('#freezeEffect').getAttribute('aria-pressed')==='true',focusReset:await page.locator('#resetEffectFocus').isVisible()};
    if(!creativeControls.frozen||!creativeControls.focusReset)throw new Error('Creative controls missing in package');
    await page.locator('.effects-panel').screenshot({path:path.join(root,'docs',config.version,'打包版互动面板.png')});
    await page.locator('[data-effect="134"]').click();
    await page.locator('#favoriteEffect').click();await page.locator('#favoriteFilter').click();
    const favoriteCount=await page.locator('.effect-card').count();
    if(favoriteCount!==1 || !(await page.locator('#surpriseEffect').isDisabled()))throw new Error('Packaged favorites filter failed');
    await page.locator('#favoriteFilter').click();await page.locator('#surpriseEffect').click();
    const randomChanged=(await page.locator('#activeEffectBadge').textContent())!=='霓虹取景框';
    await page.locator('[data-mode="strip"].mode-button').click();await page.locator('#stripShuffle').check();
    const shuffleAvailable=await page.locator('#stripShuffle').isChecked();
    if(!randomChanged||!shuffleAvailable)throw new Error('Packaged discovery controls failed');
    Object.assign(creativeControls,{favoriteCount,randomChanged,shuffleAvailable,studioStylesheet:await page.locator('link[href="studio-refresh.css"]').count()===1});
    await page.locator('[data-mode="single"].mode-button').click();
    await page.locator('[data-panel="stickers"]').click();
    const stickers=await page.locator('.sticker-card').count();
    if(stickers!==152)throw new Error('Sticker catalog missing in package');
    await page.locator('[data-sticker-category="masks"]').click();
    const masks=await page.locator('.sticker-card').count(),looks=(await page.locator('#lookSelect option').count())-1;
    if(masks!==32||looks!==52)throw new Error('Packaged masks or themed looks are missing');
    await page.getByRole('button',{name:'添加赤狐面具',exact:true}).click();
    await page.waitForFunction(()=>/正在寻找人脸|正在跟随主要人脸|跟随暂不可用/.test(document.querySelector('#faceStatus').textContent),null,{timeout:65000});
    const trackingStatus=await page.locator('#faceStatus').textContent();
    if(trackingStatus.includes('不可用'))throw new Error('Packaged face tracker failed to load: '+await page.locator('#faceStatus').getAttribute('title'));
    await page.locator('[data-panel="frames"]').click();
    const frames=await page.locator('.frame-card').count()-1;
    if(frames!==24)throw new Error('Frame catalog missing in package');
    let recordedVideo=null;
    if(process.env.CI){
      // The runner's Pictures directory is ephemeral; never record into a local
      // user's library when this verification script is run on their computer.
      await page.locator('#resetLook').click();
      await page.locator('#sizeSelect').selectOption('640');
      await page.locator('[data-mode="video"].mode-button').click();
      await page.evaluate(()=>{
        const start=MediaRecorder.prototype.start;window.packageVideoBytes=0;
        MediaRecorder.prototype.start=function(...args){this.addEventListener('dataavailable',event=>{window.packageVideoBytes+=event.data.size;});return start.apply(this,args);};
      });
      await page.locator('#shutter').click();
      await page.waitForFunction(()=>document.querySelector('#recordingState').textContent==='录制中');
      await page.waitForFunction(()=>Number(document.querySelector('#recordingTime').textContent.split(':')[1])>=2);
      await page.waitForFunction(()=>window.packageVideoBytes>0,null,{timeout:45000});
      await page.locator('#shutter').click();
      await page.waitForFunction(()=>document.querySelector('#recordingHud').hidden,null,{timeout:45000});
      const items=await page.evaluate(()=>window.booth.listPhotos());
      recordedVideo=items.photos.find(p=>p.kind==='video');
      if(!recordedVideo||recordedVideo.bytes<1000||recordedVideo.audio)throw new Error('Packaged video did not save correctly');
      await page.locator('[data-photo-id="'+recordedVideo.id+'"]').click();
      await page.waitForFunction(()=>document.querySelector('#fullVideo').readyState>=2,null,{timeout:30000});
      const seek=await page.locator('#fullVideo').evaluate(async video=>{
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(new Error('Packaged video could not seek')),15000);
          video.addEventListener('seeked',()=>{clearTimeout(timer);resolve();},{once:true});
          video.currentTime=.5;
        });
        return video.currentTime;
      });
      if(Math.abs(seek-.5)>.01)throw new Error('Packaged video seek returned to the beginning');
      await page.locator('[data-close="photoDialog"]').click();
      recordedVideo={width:recordedVideo.width,height:recordedVideo.height,format:recordedVideo.extension,bytes:recordedVideo.bytes,playable:true,seekable:true};
    }
    await page.locator('#powerButton').click();
    const packaged=await app.evaluate(({app})=>app.isPackaged);
    const appVersion=await app.evaluate(({app})=>app.getVersion());
    if(appVersion!==config.version)throw new Error('Packaged version does not match package.json');
    const appArch=await app.evaluate(()=>process.arch);
    if(appArch!==packageArch)throw new Error('Packaged architecture differs from the requested target');
    const result={passed:true,version:config.version,platform:process.platform,arch:appArch,testHostArch:process.arch,translated:isMac&&process.arch==='arm64'&&appArch==='x64',packaged,...initial,camera,stickers,masks,looks,frames,creativeControls,trackingStatus,recordedVideo,testSource:'simulated camera; short silent video only on ephemeral CI runner',checkedAt:new Date().toISOString()};
    await fs.writeFile(path.join(root,'docs',config.version,`package-verification-${process.platform}-${packageArch}.json`),JSON.stringify(result,null,2));
    console.log(JSON.stringify(result,null,2));
  } finally { await app.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
