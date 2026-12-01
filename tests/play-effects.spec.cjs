const {test,expect,_electron:electron}=require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {graphicsArgs}=require('../tools/test-graphics.cjs');
const root=path.resolve(__dirname,'..');
test.setTimeout(process.env.CI?180000:120000);

test('18 play effects render across five crops, preserve neutral strength and follow their motion and pointer controls',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'snapjoy-play-shaders-'));
  const env={...process.env,LUMI_TEST:'1',LUMI_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const app=await electron.launch({args:[root,'--use-fake-device-for-media-stream',...graphicsArgs],env,timeout:60000});
  try{
    const page=await app.firstWindow();await expect(page.locator('.effect-card')).toHaveCount(138,{timeout:30000});
    const result=await page.evaluate(async()=>{
      const {EffectRenderer,EFFECTS,createSample}=await import('./effects.js');
      const effects=EFFECTS.filter(effect=>effect.id>=120&&effect.id<=137);
      const renderer=new EffectRenderer(document.createElement('canvas'));renderer.upload(createSample());
      const failures=[],hashes=new Set();let neutral=0;
      const pixels=(id,strength,time,w,h,focus)=>{
        renderer.draw(id,strength,false,w,h,time,focus);
        const bytes=new Uint8Array(w*h*4);renderer.gl.readPixels(0,0,w,h,renderer.gl.RGBA,renderer.gl.UNSIGNED_BYTE,bytes);return bytes;
      };
      const difference=(a,b)=>{let count=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])count++;return count;};
      for(const [w,h] of [[128,72],[96,72],[80,80],[72,96],[72,128]]){
        const original=pixels(0,1,0,w,h);
        for(const effect of effects){
          if(difference(original,pixels(effect.id,0,2.3,w,h,{x:.27,y:.71}))===0)neutral++;
          const output=pixels(effect.id,1,2.3,w,h);
          if(difference(original,output)<20)failures.push(`${effect.name}: insufficient visible effect at ${w} x ${h}`);
          if(w===96){let hash=2166136261;for(const value of output)hash=Math.imul(hash^value,16777619);hashes.add(hash>>>0);}
        }
      }
      for(const effect of effects){
        const changed=difference(pixels(effect.id,1,.2,96,72),pixels(effect.id,1,2.3,96,72));
        if(effect.animated&&changed<10)failures.push(`${effect.name}: animation did not move`);
        if(!effect.animated&&changed!==0)failures.push(`${effect.name}: an unlabelled animation moved`);
      }
      for(const effect of effects.filter(effect=>effect.interactive)){
        const first=pixels(effect.id,1,1.7,96,72,{x:.2,y:.3}),last=pixels(effect.id,1,1.7,96,72,{x:.8,y:.7});
        if(difference(first,last)<30)failures.push(`${effect.name}: pointer did not move the effect`);
        // Pointer interaction remains valid at the edge of a portrait crop.
        for(const focus of [{x:0,y:0},{x:1,y:1}])pixels(effect.id,1,1.7,72,128,focus);
      }
      return {count:effects.length,neutral,hashes:hashes.size,failures,error:renderer.gl.getError(),
        ids:effects.map(effect=>effect.id),animated:effects.filter(effect=>effect.animated).length,
        interactive:effects.filter(effect=>effect.interactive).length,
        groups:['scene','art','interactive'].map(category=>effects.filter(effect=>effect.category===category).length),
        contiguous:EFFECTS.every((effect,index)=>effect.id===index),names:new Set(EFFECTS.map(effect=>effect.name)).size,total:EFFECTS.length};
    });
    expect(result.count).toBe(18);expect(result.ids).toEqual(Array.from({length:18},(_,index)=>120+index));
    expect(result.neutral).toBe(90);expect(result.hashes).toBe(18);expect(result.failures).toEqual([]);expect(result.error).toBe(0);
    expect(result.animated).toBe(10);expect(result.interactive).toBe(6);expect(result.groups).toEqual([6,6,6]);
    expect(result.contiguous).toBe(true);expect(result.names).toBe(result.total);
  }finally{await app.close();}
});
