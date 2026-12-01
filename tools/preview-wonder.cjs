const {_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {graphicsArgs}=require('./test-graphics.cjs');
const root=path.resolve(__dirname,'..'),config=require('../package.json');
(async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-wonder-preview-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  const out=path.join(root,'docs',config.version);await fs.mkdir(out,{recursive:true});
  try{
    const page=await app.firstWindow();await page.waitForSelector('.effect-card');
    const sheets=await page.evaluate(async()=>{
      const {EffectRenderer,EFFECTS,createSample}=await import('./effects.js');
      const renderer=new EffectRenderer(document.createElement('canvas'));renderer.upload(createSample());
      const groups=[['动态奇境',84,96],['创意工坊',96,108],['镜头游戏与触点魔法',108,120]],result=[];
      for(const [title,first,last] of groups){
        const canvas=document.createElement('canvas');canvas.width=1152;canvas.height=844;const x=canvas.getContext('2d');
        x.fillStyle='#f5f0e8';x.fillRect(0,0,canvas.width,canvas.height);x.fillStyle='#4d5d50';x.font='bold 30px "Microsoft YaHei"';
        x.fillText('SnapJoy · '+title,26,45);x.font='14px "Microsoft YaHei"';x.fillStyle='#928677';x.fillText('使用内置插画演示 · 实拍时替换为摄像头画面 · 可调强度、拍照和录像',26,76);
        EFFECTS.filter(e=>e.id>=first&&e.id<last).forEach((def,i)=>{
          const px=26+i%4*281,py=103+Math.floor(i/4)*244;
          renderer.draw(def.id,1,false,256,192,3.2,def.id===118?{x:.4,y:.3}:{x:.57,y:.46});x.drawImage(renderer.canvas,px,py);
          x.fillStyle='#52604f';x.font='bold 16px "Microsoft YaHei"';x.fillText(def.name,px,py+218);
          x.fillStyle='#a18b70';x.font='11px "Microsoft YaHei"';x.textAlign='right';x.fillText(def.interactive?'拖动互动':def.animated?'动态':'艺术',px+256,py+218);x.textAlign='left';
        });
        result.push({name:title+'.png',data:canvas.toDataURL('image/png')});
      }
      return result;
    });
    for(const {name,data} of sheets)await fs.writeFile(path.join(out,name),Buffer.from(data.split(',')[1],'base64'));
    await page.evaluate(async()=>{
      const {createSample}=await import('./effects.js'),source=createSample();
      navigator.mediaDevices.getUserMedia=async()=>{
        const canvas=document.createElement('canvas');canvas.width=960;canvas.height=720;const x=canvas.getContext('2d');
        x.drawImage(source,0,0,960,720);return canvas.captureStream(0);
      };
    });
    await page.locator('#startCamera').click();await page.waitForFunction(()=>document.querySelector('#cameraStatus').textContent==='正在取景');
    await page.locator('[data-category="interactive"]').click();await page.getByRole('button',{name:'星环指挥家',exact:true}).click();
    await page.locator('#intensity').fill('100');await page.locator('#motionSpeed').selectOption('1.5');
    await page.evaluate(()=>{document.querySelector('#cameraStatus span').textContent='内置插画 · 创意特效演示';});
    await page.screenshot({path:path.join(out,'互动摄影棚.png')});
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1040,760));
    await page.screenshot({path:path.join(out,'紧凑窗口.png')});
    console.log('Saved three effect sheets and two UI previews to '+out);
  }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
