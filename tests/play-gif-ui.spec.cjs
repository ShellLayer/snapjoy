const {test,expect,_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {graphicsArgs}=require('../tools/test-graphics.cjs');
const root=path.resolve(__dirname,'..');
if (!process.env.CI) test.setTimeout(120000);

async function launch(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-gif-ui-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream','--mute-audio',...graphicsArgs],env,timeout:60000});
  try {
    const page=await app.firstWindow();
    await page.locator('.effect-card').first().waitFor();
    await page.evaluate(()=>{
      window.gifRequests=0;
      navigator.mediaDevices.getUserMedia=async()=>{window.gifRequests++;throw new Error('Unexpected device request');};
    });
    await page.locator('#demoCamera').click();
    await page.locator('#aspectSelect').selectOption('4:3');
    await page.locator('#sizeSelect').selectOption('640');
    await page.locator('#timerSelect').selectOption('0');
    return {dir,app,page};
  } catch(error){await close(app);throw error;}
}

async function close(app) {
  // A failing assertion can leave an unsaved draft. Never open a native
  // discard prompt while cleaning up an isolated, hidden test window.
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});
  await app.close();
}

async function choose(page,id){
  await page.locator('#playButton').click();
  await page.locator('#playChoices [data-play="'+id+'"]').click();
  await expect(page.locator('#playOptions')).toHaveAttribute('data-play',id);
}
const library=page=>page.evaluate(async()=>(await window.booth.listPhotos()).photos);
const snap=async(page,n)=>{
  await page.locator('#shutter').click();
  await expect(page.locator('#frameList canvas')).toHaveCount(n);
};

// Decode the saved GIF itself. This catches repeated/reordered frames and
// timing errors that a static contact sheet or a file signature would miss.
async function decode(page,url){
  return page.evaluate(async src=>{
    const data=await (await fetch(src)).arrayBuffer();
    const decoder=new ImageDecoder({type:'image/gif',data});
    await decoder.tracks.ready;
    const {frameCount,repetitionCount}=decoder.tracks.selectedTrack;
    const hashes=[],delays=[],widths=[],heights=[],means=[];
    const canvas=document.createElement('canvas');
    const c=canvas.getContext('2d',{willReadFrequently:true});
    for(let i=0;i<frameCount;i++){
      const {image}=await decoder.decode({frameIndex:i});
      canvas.width=image.displayWidth;canvas.height=image.displayHeight;
      widths.push(canvas.width);heights.push(canvas.height);
      c.drawImage(image,0,0);delays.push(image.duration/1000);image.close();
      const pixels=c.getImageData(0,0,canvas.width,canvas.height).data;
      let hash=2166136261,color=0;
      for(let j=0;j<pixels.length;j+=4) {
        hash=Math.imul(hash^pixels[j],16777619);
        hash=Math.imul(hash^pixels[j+1],16777619);
        hash=Math.imul(hash^pixels[j+2],16777619);
        color+=Math.abs(pixels[j]-pixels[j+1])+Math.abs(pixels[j+1]-pixels[j+2]);
      }
      hashes.push(hash>>>0);
      means.push(color/(canvas.width*canvas.height));
    }
    decoder.close();
    return {hashes,delays,widths,heights,means,loop:repetitionCount===Infinity};
  },url);
}

test('bounce cancels without output, encodes both directions and plays in a GIF-only album',async()=>{
  const {app,page}=await launch();
  try{
    await page.locator('#shutter').click();
    await expect(page.locator('.recent-photo')).toHaveCount(1);
    await choose(page,'bounce');
    await page.locator('#bounceSpeed').selectOption('60');
    await page.locator('#shutter').click();
    await expect(page.locator('#playProgress')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#playProgress')).toBeHidden();
    await expect(page.locator('#shutter')).toBeEnabled();
    expect(await library(page)).toHaveLength(1);
    await page.locator('#shutter').click();
    await expect(page.locator('.recent-photo')).toHaveCount(2,{timeout:60000});
    const [bounce]=await library(page);
    expect(bounce).toMatchObject({kind:'gif',mode:'gif',play:'bounce',width:640,height:480,frames:30,duration:1.8});
    const gif=await decode(page,bounce.url);
    expect(gif.loop).toBe(true);
    expect(gif.delays).toEqual(Array(30).fill(60));
    expect(gif.widths).toEqual(Array(30).fill(640));expect(gif.heights).toEqual(Array(30).fill(480));
    expect(new Set(gif.hashes.slice(0,16)).size).toBeGreaterThanOrEqual(4);
    expect(gif.hashes.slice(16)).toEqual(gif.hashes.slice(1,15).reverse());
    await choose(page,'stopmotion');
    await snap(page,1);await page.locator('#demoPose').click();await snap(page,2);
    await page.locator('#saveAnimation').click();
    await expect(page.locator('.recent-photo')).toHaveCount(3,{timeout:30000});
    const [stop]=await library(page);
    await page.locator('#albumButton').click();
    await page.locator('#albumFilters [data-media="single"]').click();
    await expect(page.locator('.album-photo')).toHaveCount(1);
    await page.locator('#albumFilters [data-media="gif"]').click();
    await expect(page.locator('.album-photo')).toHaveCount(2);
    await page.locator('.album-photo').first().click();
    await expect(page.locator('#fullPhoto')).toHaveAttribute('src',stop.url);
    await page.locator('#fullPhoto').evaluate(el=>el.decode());
    await expect(page.locator('#previousPhoto')).toBeDisabled();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#fullPhoto')).toHaveAttribute('src',bounce.url);
    await page.locator('#fullPhoto').evaluate(el=>el.decode());
    await expect(page.locator('#nextPhoto')).toBeDisabled();
    await page.locator('#previousPhoto').click();
    await expect(page.locator('#fullPhoto')).toHaveAttribute('src',stop.url);
    expect(await page.evaluate(()=>window.gifRequests)).toBe(0);
  } finally {await close(app);}
});

test('stop-motion retains drafts, previews at a new speed, and retries a failed GIF save without ghost overlays',async()=>{
  const {app,page,dir}=await launch();
  try{
    await choose(page,'stopmotion');
    const frames=page.locator('#frameList canvas');
    await snap(page,1);
    await expect(page.locator('#saveAnimation')).toBeDisabled();
    await expect(page.locator('#playOverlay')).toBeVisible();
    const opacity=await page.locator('#playOverlay').evaluate(el=>Number(getComputedStyle(el).opacity));
    expect(opacity).toBeGreaterThan(0);expect(opacity).toBeLessThan(1);
    await page.locator('#onionSkin').uncheck();await expect(page.locator('#playOverlay')).toBeHidden();
    await page.locator('#onionSkin').check();
    await page.locator('.mode-button[data-mode="single"]').click();
    await expect(page.locator('#discardPlay')).toBeVisible();
    await page.locator('#keepPlay').click();
    await expect(frames).toHaveCount(1);
    await page.locator('#clearFrames').click();await page.locator('#confirmDiscard').click();
    await expect(frames).toHaveCount(0);
    await expect(page.locator('#playOverlay')).toBeHidden();
    await snap(page,1);await page.locator('#demoPose').click();await snap(page,2);
    await page.locator('#undoFrame').click();await expect(frames).toHaveCount(1);
    await snap(page,2);
    await page.locator('[data-effect="2"]').click();await page.locator('#intensity').fill('100');
    await page.locator('#demoPose').click();await snap(page,3);
    const thumbnails=()=>frames.evaluateAll(list=>list.map(c=>c.toDataURL()));
    const before=await thumbnails();
    await frames.nth(1).click();
    await expect(page.locator('#undoFrame')).toHaveText('取消重拍');
    await expect(page.locator('#saveAnimation')).toBeDisabled();
    await page.locator('#undoFrame').click();
    expect(await thumbnails()).toEqual(before);
    await frames.nth(1).press('Enter');
    await expect(frames.nth(1)).toHaveAttribute('aria-pressed','true');
    await page.locator('#demoPose').click();
    await snap(page,3);
    await expect(frames.nth(1)).toHaveAttribute('aria-pressed','false');
    const after=await thumbnails();
    expect(after[0]===before[0] && after[1]!==before[1] && after[2]===before[2]).toBe(true);
    await page.locator('#frameDelay').selectOption('500');
    await page.locator('#previewFrames').click();await expect(page.locator('#shutter')).toBeDisabled();
    await expect(page.locator('#frameList canvas.playing')).toHaveCount(1);
    await page.evaluate(()=>{
      window.previewedFrames=[];
      const list=document.querySelector('#frameList');
      const monitor=new MutationObserver(()=>{
        const current=[...list.children].findIndex(el=>el.classList.contains('playing'));
        if(current>=0)window.previewedFrames.push(current);
        if(new Set(window.previewedFrames).size===3)monitor.disconnect();
      });
      monitor.observe(list,{subtree:true,attributes:true,attributeFilter:['class']});
    });
    await page.locator('#frameDelay').selectOption('170');
    await expect.poll(()=>page.evaluate(()=>[...new Set(window.previewedFrames)].sort())).toEqual([0,1,2]);
    await page.locator('#demoPose').click();
    await expect(page.locator('#previewFrames')).toHaveText('试播');
    await expect(page.locator('#shutter')).toBeEnabled();
    await expect(page.locator('#frameList canvas.playing')).toHaveCount(0);
    // Fail only the filesystem step. A retry must not re-encode or re-capture.
    await page.evaluate(()=>{
      window.gifEncodes=0;
      const post=Worker.prototype.postMessage;
      Worker.prototype.postMessage=function(...args){
        if(args[0]?.images)window.gifEncodes++;
        return post.apply(this,args);
      };
    });
    const photos=path.join(dir,'photos');
    await fs.writeFile(photos,'temporary test-only write failure',{flag:'wx'});
    await page.locator('#saveAnimation').press('Space');
    await expect(page.locator('#toastRetry')).toBeVisible({timeout:30000});
    await expect(page.locator('.recent-photo')).toHaveCount(0);
    await expect(page.locator('#shutter')).toBeDisabled();
    await fs.unlink(photos);
    await page.locator('#toastRetry').click();
    await expect(page.locator('.recent-photo')).toHaveCount(1,{timeout:30000});
    await expect(page.locator('#toastRetry')).toBeHidden();
    await expect(frames).toHaveCount(0);
    const [item]=await library(page);
    expect(item).toMatchObject({play:'stopmotion',kind:'gif',frames:3,duration:.51});
    const gif=await decode(page,item.url);
    expect(gif.delays).toEqual([170,170,170]);
    expect(new Set(gif.hashes).size).toBe(3);
    // The previous colored pose must not bleed into grayscale captures.
    expect(gif.means[0]).toBeGreaterThan(15);
    expect(gif.means[1]).toBeLessThan(3);expect(gif.means[2]).toBeLessThan(3);
    expect(await page.evaluate(()=>[window.gifRequests,window.gifEncodes])).toEqual([0,1]);
    await snap(page,1);
    await page.locator('.mode-button[data-mode="single"]').click();
    await page.locator('#confirmDiscard').click();
    await expect(page.locator('#playOptions')).toBeHidden();
    await expect(page.locator('#aspectSelect')).toBeEnabled();
    expect(await library(page)).toHaveLength(1);
  } finally {await close(app);}
});
