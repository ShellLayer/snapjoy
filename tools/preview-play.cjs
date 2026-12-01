const {_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {graphicsArgs}=require('./test-graphics.cjs');
const root=path.resolve(__dirname,'..'),config=require('../package.json');
(async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-play-preview-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  try{
    const page=await app.firstWindow();await page.waitForSelector('.effect-card');
    const data=await page.evaluate(async()=>{
      const {EffectRenderer,EFFECTS,createSample}=await import('./effects.js');
      const renderer=new EffectRenderer(document.createElement('canvas'));renderer.upload(createSample());
      const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1980;const x=canvas.getContext('2d');
      x.fillStyle='#f4f1eb';x.fillRect(0,0,canvas.width,canvas.height);
      x.fillStyle='#24413c';x.font='bold 34px "Microsoft YaHei"';x.fillText('SnapJoy · 18 种全新镜头玩法',28,52);
      x.fillStyle='#64756d';x.font='16px "Microsoft YaHei"';x.fillText('内置插画演示 · 强度 100% · 动态定格 3.2 秒 · 实拍时替换为摄像头画面',28,87);
      const titles=['01  动态游乐场','02  艺术镜头','03  拖动互动'];
      EFFECTS.filter(effect=>effect.id>=120&&effect.id<=137).forEach((effect,i)=>{
        const group=Math.floor(i/6),local=i%6,top=122+group*612;
        if(local===0){x.fillStyle='#24413c';x.font='bold 21px "Microsoft YaHei"';x.fillText(titles[group],28,top);}
        const px=28+(local%3)*344,py=top+22+Math.floor(local/3)*284;
        renderer.draw(effect.id,1,false,324,243,3.2,{x:.5,y:.46});
        x.fillStyle='#fff';x.fillRect(px-3,py-3,330,278);x.drawImage(renderer.canvas,px,py);
        x.fillStyle='#294a43';x.font='bold 16px "Microsoft YaHei"';x.fillText(effect.name,px+8,py+265);
        x.fillStyle='#847962';x.textAlign='right';x.font='12px "Microsoft YaHei"';x.fillText(effect.interactive?(effect.animated?'拖动 · 动态':'拖动'):effect.animated?'动态':'艺术',px+316,py+264);x.textAlign='left';
      });
      return canvas.toDataURL('image/png');
    });
    const out=path.join(root,'docs',config.version,'新增特效一览.png');await fs.mkdir(path.dirname(out),{recursive:true});
    await fs.writeFile(out,Buffer.from(data.split(',')[1],'base64'));console.log(out);
  }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
