// Exercise Windows' native minimize/restore behaviour in an invisible test
// window, using only a synthetic source and a private, temporary photo library.
const { _electron:electron,expect }=require('@playwright/test');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {graphicsArgs}=require('./test-graphics.cjs');
const config=require('../package.json');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-visibility-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream','--mute-audio',...graphicsArgs],env});
  try{
    const page=await app.firstWindow();
    await page.locator('.effect-card').first().waitFor();
    await app.evaluate(({BrowserWindow})=>{
      const w=BrowserWindow.getAllWindows()[0];
      w.setSkipTaskbar(true);
      w.setOpacity(0);
      w.webContents.setBackgroundThrottling(true);
      w.showInactive();
    });
    await page.evaluate(()=>{
      window.requests=0;
      window.backgroundEvents=0;
      window.booth.onBackground(()=>window.backgroundEvents++);
      navigator.mediaDevices.getUserMedia=async()=>{window.requests++;throw new Error('unexpected device request');};
      const start=MediaRecorder.prototype.start;
      MediaRecorder.prototype.start=function(...args){
        this.addEventListener('dataavailable',e=>{if(e.data.size)window.encoded=true;});
        return start.apply(this,args);
      };
    });
    const minimize=async()=>{
      await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].minimize());
      await expect.poll(()=>app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isMinimized()),{timeout:8000}).toBe(true);
    };
    const restore=async()=>{
      await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].restore());
      await page.waitForFunction(()=>!document.hidden,null,{polling:150,timeout:8000});
    };
    await page.locator('#demoCamera').click();
    await page.locator('#sizeSelect').selectOption('640');
    await page.locator('[data-effect="1"]').click();
    await page.locator('#intensity').fill('0');
    await page.locator('.mode-button[data-mode="strip"]').click();
    await page.locator('#stripShuffle').check();
    await page.locator('#storySelect').selectOption('comic');
    await page.locator('#shutter').click();
    await page.locator('#countdownOverlay').waitFor();
    await expect(page.locator('#intensityValue')).toHaveText('75%');
    await expect(page.locator('#albumButton')).toBeDisabled();
    await minimize();
    await restore();
    await page.locator('#countdownOverlay').waitFor({state:'hidden'});
    await expect(page.locator('#intensity')).toHaveValue('0');
    await expect(page.locator('.recent-photo')).toHaveCount(0);
    await page.locator('.mode-button[data-mode="video"]').click();
    await page.locator('#shutter').click();
    await page.waitForFunction(()=>window.encoded,null,{timeout:45000});
    await expect(page.locator('#helpButton')).toBeDisabled();
    await minimize();
    await expect.poll(()=>page.evaluate(()=>document.querySelector('#recordingState').textContent)).toBe('已暂停');
    await restore();
    await expect(page.locator('#recordingState')).toHaveText('已暂停');
    await page.locator('#pauseRecording').click();
    await expect(page.locator('#recordingState')).toHaveText('录制中');
    await page.locator('#demoPose').click();
    await page.locator('#shutter').click();
    await expect(page.locator('.recent-photo')).toHaveCount(1,{timeout:35000});
    await page.locator('#albumButton').click();
    await page.locator('[data-media="video"]').click();
    await page.locator('.album-photo').click();
    await page.waitForFunction(()=>document.querySelector('#fullVideo').readyState>=2);
    const report=await page.evaluate(async()=>{
      const {photos}=await window.booth.listPhotos();
      const video=document.querySelector('#fullVideo');
      return {nativeBackgroundEvents:window.backgroundEvents,mediaRequests:window.requests,count:photos.length,
        audio:photos[0].audio,decodedSize:[video.videoWidth,video.videoHeight],format:photos[0].extension};
    });
    expect(report.mediaRequests).toBe(0);
    expect(report.nativeBackgroundEvents).toBeGreaterThanOrEqual(2);
    expect(report.count).toBe(1);
    expect(report.audio).toBe(false);
    expect(report.decodedSize).toEqual([640,360]);
    report.minimizeCancelledPhoto=true;
    report.minimizePausedVideo=true;
    report.resumeWasManual=true;
    report.temporaryIntensityRestored=true;
    const dest=path.join(root,'docs',config.version);
    await fs.mkdir(dest,{recursive:true});
    await fs.writeFile(path.join(dest,'windows-visibility.json'),JSON.stringify(report,null,2)+'\n');
    console.log(report);
  } finally {
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});
    await app.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
