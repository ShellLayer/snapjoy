const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { graphicsArgs } = require('../tools/test-graphics.cjs');
if (!process.env.CI) test.setTimeout(120000);

// Turn the same moving test camera from red to blue mid-shot. This lets us
// verify the saved pixels and timing without inspecting the app's scan buffer.
async function setup() {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-play-clean-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[path.resolve(__dirname,'..'),'--mute-audio','--use-fake-device-for-media-stream',...graphicsArgs],env});
  const page=await app.firstWindow();
  try {
    await page.locator('.effect-card').first().waitFor();
    await page.evaluate(()=>{
      const fixture=document.createElement('canvas');
      fixture.width=640;fixture.height=480;
      const c=fixture.getContext('2d');
      let color='#da3121';
      const paint=()=>{c.fillStyle=color;c.fillRect(0,0,640,480);};
      window.fillFixture=value=>{color=value;paint();};
      navigator.mediaDevices.getUserMedia=async()=>{
        const stream=fixture.captureStream(20);
        paint();setInterval(paint,50);
        return stream;
      };
    });
    await page.locator('#startCamera').click();
    await expect(page.locator('#cameraStatus')).toHaveText('正在取景');
    await page.locator('#timerSelect').selectOption('0');
    await page.locator('#sizeSelect').selectOption('640');
    return {app,page};
  } catch(error) {await close(app);throw error;}
}
async function close(app) {
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});
  await app.close();
}
async function choose(page,id) {
  await page.locator('#playButton').click();
  await page.locator('#playChoices [data-play="'+id+'"]').click();
}
async function saved(page,n,play) {
  await expect(page.locator('.recent-photo')).toHaveCount(n,{timeout:25000});
  const photo=await page.evaluate(async()=>(await window.booth.listPhotos()).photos[0]);
  expect(photo.play).toBe(play);
  return page.evaluate(async photo=>{
    const image=new Image();image.src=photo.url;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    const c=canvas.getContext('2d');c.drawImage(image,0,0);
    const pixels=c.getImageData(0,0,image.width,image.height).data;
    const color=(x,y)=>{
      const i=((Math.floor(y*image.height)*image.width)+Math.floor(x*image.width))*4;
      return pixels[i]>150 && pixels[i+2]<90?'red':pixels[i+2]>150 && pixels[i]<90?'blue':'other';
    };
    // Detect transparent gaps as well as progress lines, UI or guide pixels.
    let gaps=0;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]!==255||pixels[i+1]>105)gaps++;
    return {size:[image.width,image.height],gaps,sides:[color(.05,.5),color(.95,.5)],ends:[color(.5,.05),color(.5,.95)]};
  },photo);
}

test('scan combines different moments in all directions, omits guides and cancels cleanly',async()=>{
  const {app,page}=await setup();
  try{
    await choose(page,'scan');
    await page.locator('#scanTime').selectOption('2');
    await page.locator('#gridButton').click();
    await page.locator('#shutter').click();
    await expect(page.locator('#scanLine')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#playOverlay')).toBeHidden();
    await expect(page.locator('#shutter')).toBeEnabled();
    await expect(page.locator('.recent-photo')).toHaveCount(0);
    // On software-rendered runners a Playwright round trip can take nearly
    // the entire scan. Switch the source in the same event loop as the guide
    // and verify both the switch point and the actual saved pixels.
    await page.locator('#scanTime').selectOption(process.env.CI?'7':'2');
    let n=0;
    for (const direction of ['right','up','left','down']) {
      const horizontal=['right','left'].includes(direction);
      await page.locator('#aspectSelect').selectOption(horizontal?'16:9':'9:16');
      await page.locator('#scanDirection').selectOption(direction);
      await page.evaluate(()=>window.fillFixture('#da3121'));
      await expect.poll(()=>page.evaluate(()=>{
        const c=document.createElement('canvas').getContext('2d');
        c.drawImage(document.querySelector('#cameraVideo'),0,0,1,1);
        return c.getImageData(0,0,1,1).data[0];
      })).toBeGreaterThan(150);
      await page.evaluate(()=>{
        const progress=document.querySelector('#progressBar');
        window.fixtureSwitchedAt=null;
        const watcher=new MutationObserver(()=>{
          if (progress.value<25 || document.querySelector('#playProgress').hidden) return;
          watcher.disconnect();
          window.fixtureSwitchedAt=progress.value;
          window.fillFixture('#1840da');
        });
        watcher.observe(progress,{attributes:true,attributeFilter:['value']});
      });
      await page.locator('#shutter').click();
      const report=await saved(page,++n,'scan');
      const switchedAt=await page.evaluate(()=>window.fixtureSwitchedAt);
      expect(switchedAt).toBeGreaterThanOrEqual(25);
      expect(switchedAt).toBeLessThan(90);
      expect(report.gaps).toBe(0);
      expect(horizontal?report.sides:report.ends).toEqual(['right','down'].includes(direction)?['red','blue']:['blue','red']);
      expect(report.size).toEqual(horizontal?[640,360]:[270,480]);
    }
  }finally{await close(app);}
});

test('clone holds left exposure, supports a retake and keeps the right exposure free of guides',async()=>{
  const {app,page}=await setup();
  try{
    await choose(page,'clone');
    await page.locator('#shutter').click();
    await expect(page.locator('#undoPlay')).toBeVisible();
    await expect(page.locator('#aspectSelect')).toBeDisabled();
    await page.locator('#undoPlay').click();
    await expect(page.locator('#aspectSelect')).toBeEnabled();
    await page.locator('#shutter').click();
    await expect(page.locator('#playOverlay')).toBeVisible();
    await page.locator('.mode-button[data-mode="video"]').click();
    await page.locator('#keepPlay').click();
    await expect(page.locator('.recent-photo')).toHaveCount(0);
    await page.evaluate(()=>window.fillFixture('#1840da'));
    await expect.poll(()=>page.evaluate(()=>{
      const c=document.createElement('canvas').getContext('2d');
      c.drawImage(document.querySelector('#preview'),0,0,20,20);
      return c.getImageData(10,10,1,1).data[2];
    })).toBeGreaterThan(150);
    await page.locator('#shutter').click();
    const result=await saved(page,1,'clone');
    expect(result.sides).toEqual(['red','blue']);expect(result.gaps).toBe(0);
    await expect(page.locator('#undoPlay')).toBeHidden();
    await expect(page.locator('#mirrorButton')).toBeEnabled();
    await page.locator('.recent-photo').click();
    await expect(page.locator('#photoInfo')).toContainText('分身合影');
    await page.locator('[data-close="photoDialog"]').click();
    await page.locator('.mode-button[data-mode="single"]').click();
    await page.locator('#powerButton').click();
    await page.locator('#sizeSelect').selectOption('3840');
    await choose(page,'bounce');
    await expect(page.locator('#sizeSelect')).toHaveValue('640');
    await page.locator('.mode-button[data-mode="single"]').click();
    await expect(page.locator('#sizeSelect')).toHaveValue('3840');
  }finally{await close(app);}
});
