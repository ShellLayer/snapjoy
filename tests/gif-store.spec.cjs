const {test,expect,_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'), os=require('node:os'), path=require('node:path');
const {graphicsArgs}=require('../tools/test-graphics.cjs');
const root=path.resolve(__dirname,'..');

async function launch(dir) {
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({
    args:[root,'--use-fake-device-for-media-stream','--mute-audio',...graphicsArgs],env,timeout:60000
  });
  try {
    const page=await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    return {app,page};
  } catch(error) {await app.close();throw error;}
}

test('GIFs decode in order with exact timing, survive restart, export as GIF and use the correct trash path',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-gif-store-'));
  let {app,page}=await launch(dir);
  try {
    const sample=await page.evaluate(async()=>{
      const {encodeGif}=await import('./gif-encoder.js');
      const frames=['#ff0000','#00ff00','#0000ff','#880088'].map(fill=>{
        const frame=document.createElement('canvas');frame.width=160;frame.height=120;
        const c=frame.getContext('2d');c.fillStyle=fill;c.fillRect(0,0,160,120);
        return frame;
      });
      const thumbnail=frames[0].toDataURL('image/jpeg',.85);
      const results=[];
      for(const [play,pingPong] of [['bounce',true],['stopmotion',false]]) {
        const data=await encodeGif(frames,{delayMs:120,pingPong});
        const item=await window.booth.saveGif({data,thumbnail,play,effect:'复古胶片',stickers:['猫咪'],frame:'相框'});
        const img=new Image();img.src=item.url;await img.decode();
        const stream=await (await fetch(item.url)).arrayBuffer();
        const decoder=new ImageDecoder({data:stream,type:'image/gif'});
        await decoder.tracks.ready;
        const track=decoder.tracks.selectedTrack;
        const c=document.createElement('canvas').getContext('2d');
        const colors=[],delays=[];
        for(let i=0;i<track.frameCount;i++) {
          const {image}=await decoder.decode({frameIndex:i});
          c.drawImage(image,0,0);
          colors.push(Array.from(c.getImageData(10,10,1,1).data).slice(0,3));
          delays.push(image.duration/1000);image.close();
        }
        const infinite=track.repetitionCount===Infinity;
        decoder.close();
        results.push({item,colors,delays,infinite,size:[img.naturalWidth,img.naturalHeight]});
      }
      const png=await window.booth.savePhoto({play:'clone',mode:'single',data:frames[1].toDataURL()});
      return {results,png};
    });
    const [bounce,stop]=sample.results;
    const rgba=[[255,0,0],[0,255,0],[0,0,255],[136,0,136]];
    expect(bounce.colors).toEqual([...rgba,rgba[2],rgba[1]]);
    expect(stop.colors).toEqual(rgba);
    for(const {item,delays,colors,size,infinite} of sample.results) {
      expect(infinite).toBe(true);
      expect(size).toEqual([160,120]);
      expect(item).toMatchObject({mode:'gif',kind:'gif',extension:'gif',width:160,height:120,frames:colors.length,
        duration:colors.length*.12,stickers:['猫咪'],effect:'复古胶片',frame:'相框'});
      expect(delays).toEqual(Array(colors.length).fill(120));
    }
    expect(sample.png.play).toBe('clone');
    await app.close();({app,page}=await launch(dir));
    const items=(await page.evaluate(()=>window.booth.listPhotos())).photos;
    expect(items.map(x=>x.play)).toEqual(['clone','stopmotion','bounce']);
    const item=items[2];
    await page.evaluate(async url=>{const img=new Image();img.src=url;await img.decode();},item.thumbnail);
    const target=path.join(dir,'export.gif');
    await app.evaluate(({dialog,shell},dest)=>{
      dialog.showSaveDialog=async(_w,options)=>{
        globalThis.gifExport=options;return {canceled:false,filePath:dest};
      };
      // Check the OS trash handoff without placing a test file in the actual trash.
      shell.trashItem=async file=>{globalThis.gifDeleted=file;};
    },target);
    expect(await page.evaluate(id=>window.booth.exportPhoto(id),item.id)).toBe(true);
    const options=await app.evaluate(()=>globalThis.gifExport);
    expect(options.defaultPath).toMatch(/\.gif$/);
    expect(options.filters[0].extensions).toEqual(['gif']);
    const original=path.join(dir,'photos',item.id+'.gif');
    expect(await fs.readFile(target)).toEqual(await fs.readFile(original));
    expect(await page.evaluate(id=>window.booth.deletePhoto(id),item.id)).toBe(true);
    expect(await app.evaluate(()=>globalThis.gifDeleted)).toBe(original);
    expect((await page.evaluate(()=>window.booth.listPhotos())).photos.map(p=>p.play)).toEqual(['clone','stopmotion']);
  } finally {await app.close();}
});

test('GIF validation rejects broken streams and cancellation leaves the source frames intact',async()=>{
  const {app,page}=await launch(await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-gif-validation-')));
  try {
    const result=await page.evaluate(async()=>{
      const {encodeGif}=await import('./gif-encoder.js');
      const frame=document.createElement('canvas'), small=document.createElement('canvas');
      small.width=120;
      const frames=[frame,frame,frame];
      const thumbnail=frame.toDataURL('image/jpeg',.85);
      const ctrl=new AbortController();
      const aborted=encodeGif(frames,{signal:ctrl.signal}).then(()=>false,e=>e.name==='AbortError');ctrl.abort();
      const valid=await encodeGif(frames);
      const large=valid.slice(0),corrupt=valid.slice(0);
      new DataView(large).setUint16(6,10000,true);
      new Uint8Array(corrupt)[0]=0;
      const save=(data,play='stopmotion',thumb=thumbnail)=>window.booth.saveGif({data,play,thumbnail:thumb});
      const rejected=[];
      for(const action of [
        ()=>encodeGif([frame]),()=>encodeGif([frame,small]),()=>encodeGif(Array(25).fill(frame)),()=>encodeGif(frames,{delayMs:0}),
        ()=>save(new ArrayBuffer(0)),()=>save(large),()=>save(corrupt),()=>save(valid.slice(0,-2)),
        ()=>save(valid,'invalid'),()=>save(valid,'bounce'),()=>save(valid,'stopmotion','bad')
      ]) {
        try {await action();rejected.push(false);} catch {rejected.push(true);}
      }
      return {aborted:await aborted,rejected,size:frame.width,items:(await window.booth.listPhotos()).photos};
    });
    expect(result.aborted).toBe(true);
    expect(result.rejected).toEqual(Array(11).fill(true));
    expect(result.items).toEqual([]);
    expect(result.size).toBe(300);
  } finally {await app.close();}
});
