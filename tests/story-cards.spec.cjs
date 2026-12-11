const {test,expect,_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {graphicsArgs}=require('../tools/test-graphics.cjs');
const root=path.resolve(__dirname,'..');

test('three story cards keep all four complete photographs at native size across five aspect ratios',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-story-cards-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  try{
    const page=await app.firstWindow();await page.waitForSelector('#startCamera');
    const result=await page.evaluate(async()=>{
      const {STORIES,makeStoryCard,storyLayout}=await import('./story-cards.js');
      const sizes=[[320,180],[320,240],[241,241],[240,320],[180,320]];
      const failures=[],headers=new Set();
      let matched=0;
      for(const [w,h] of sizes){
        const frames=Array.from({length:4},(_,i)=>{
          const f=document.createElement('canvas');f.width=w;f.height=h;
          const c=f.getContext('2d'),gradient=c.createLinearGradient(0,0,w,h);
          gradient.addColorStop(0,['#643239','#c11f56','#03ccae','#9f1823'][i]);
          gradient.addColorStop(1,'#273759');c.fillStyle=gradient;c.fillRect(0,0,w,h);
          // Corner and edge detail exposes even a one-pixel crop or overlaid sticker.
          c.fillStyle='#ffe609';c.fillRect(0,0,w,1);c.fillRect(0,h-1,w,1);
          c.fillStyle='#6d5570';c.fillRect(0,0,1,h);c.fillRect(w-1,0,1,h);
          c.fillStyle='#ddeecc';c.fillRect(i*17+5,i*21+5,14,21);
          return f;
        });
        for(const story of STORIES){
          const card=makeStoryCard(frames,story.id,new Date(2026,11,12));
          const c=card.getContext('2d'),{cells}=storyLayout(w,h);
          if(w===320&&h===180)headers.add(c.getImageData(1,1,1,1).data.toString());
          const {x:left,y:top}=cells[0],{x:right,y:bottom}=cells[3];
          if(!(left>0&&top>0&&left+w<right&&top+h<bottom&&
            right+w<card.width&&bottom+h<card.height&&cells[1].x===right&&cells[1].y===top&&
            cells[2].x===left&&cells[2].y===bottom))failures.push(story.id+' invalid layout');
          for(const [i,frame] of frames.entries()){
            const expected=frame.getContext('2d').getImageData(0,0,w,h).data;
            const actual=c.getImageData(cells[i].x,cells[i].y,w,h).data;
            if(expected.every((b,j)=>actual[j]===b))matched++;
            else failures.push([story.id,w,h,i].join(':'));
          }
        }
      }
      return {matched,failures,distinctPaperColors:headers.size};
    });
    expect(result.failures).toEqual([]);
    expect(result.distinctPaperColors).toBe(3);
    expect(result.matched).toBe(60);
  }finally{await app.close();}
});
