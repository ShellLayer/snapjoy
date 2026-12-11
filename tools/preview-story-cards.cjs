const {_electron: electron}=require('@playwright/test');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {graphicsArgs}=require('./test-graphics.cjs');
const root=path.resolve(__dirname,'..'),config=require('../package.json');

(async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-story-preview-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  try{
    const page=await app.firstWindow();await page.waitForSelector('#startCamera');
    const images=await page.evaluate(async()=>{
      const {STORIES,makeStoryCard}=await import('./story-cards.js');
      const {EffectRenderer,createSample}=await import('./effects.js');
      const renderer=new EffectRenderer(document.createElement('canvas'));
      renderer.upload(createSample());
      const effects={space:[84,122,123,85],garden:[121,87,120,95],comic:[127,132,98,125]};
      const sample=(id,width,height)=>{
        const shot=document.createElement('canvas');shot.width=width;shot.height=height;
        renderer.draw(id,.93,false,width,height,3.1,{x:.42,y:.34});
        shot.getContext('2d').drawImage(renderer.canvas,0,0);
        return shot;
      };
      const make=(story,w,h)=>makeStoryCard(effects[story.id].map(id=>sample(id,w,h)),story.id,new Date(2026,11,12));
      const sheet=document.createElement('canvas');sheet.width=1776;sheet.height=670;
      const c=sheet.getContext('2d');c.imageSmoothingQuality='high';
      c.fillStyle='#eae8e0';c.fillRect(0,0,sheet.width,sheet.height);
      c.fillStyle='#24413c';c.font='bold 34px "Microsoft YaHei", sans-serif';c.fillText('四格故事',30,54);
      c.fillStyle='#576e65';c.font='21px "Microsoft YaHei", sans-serif';
      c.fillText('同一幅内置插画，搭配不同特效与三套故事卡纸',201,52);
      STORIES.forEach((s,i)=>{
        const card=make(s,504,378),w=556;
        c.drawImage(card,30+i*(w+24),83,w,Math.round(card.height*w/card.width));
      });
      const variations=document.createElement('canvas');variations.width=1200;variations.height=1050;
      const v=variations.getContext('2d');v.imageSmoothingQuality='high';
      v.fillStyle='#eae8e0';v.fillRect(0,0,variations.width,variations.height);
      const sizes=[[512,288],[384,288],[351,351],[243,324],[180,320]];
      sizes.forEach(([w,h],i)=>{
        const card=make(STORIES[i%3],w,h);
        const ratio=Math.min(368/card.width,490/card.height);
        v.drawImage(card,24+(i%3)*390,20+Math.floor(i/3)*514,card.width*ratio,card.height*ratio);
      });
      return {main:sheet.toDataURL(),variations:variations.toDataURL()};
    });
    const out=path.join(root,'docs',config.version,'四格故事一览.png');
    await fs.mkdir(path.dirname(out),{recursive:true});
    await fs.writeFile(out,Buffer.from(images.main.split(',')[1],'base64'));
    await fs.mkdir(path.join(root,'.local','story-art'),{recursive:true});
    await fs.writeFile(path.join(root,'.local','story-art','aspects.png'),Buffer.from(images.variations.split(',')[1],'base64'));
    console.log(out);
  }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
