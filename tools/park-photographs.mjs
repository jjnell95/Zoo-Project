// CHROMIUM_PATH=... node tools/park-photographs.mjs HTML OUT PARK [x y spans rotations lights]
// Uses a held camera and the live renderer, with the clock stopped on the
// supplied tick. Repeat on the other build with the identical camera list.
import {launch,harness} from './release-browser.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [path,out,file,x='29',y='32',spans='40,19,8',rotations='0,1,2,3',lights='day']=process.argv.slice(2);
const raw=readFileSync(file,'utf8'),sha=data=>createHash('sha256').update(data).digest('hex');
const browser=await launch();
try{
  const width=Number(process.env.WIDTH)||1080,height=Number(process.env.HEIGHT)||600;
  const quality=process.env.QUALITY||'high';
  const {page,finish}=await harness({browser,path,out,width,height,prefs:{quality}});
  const init=await page.evaluate(async({code,quality})=>{
    const g=window.menagerie,v=g.view;
    const frame=v.frame.bind(v);v.frame=()=>{};
    const set=g.setSpeed;g.setSpeed=()=>set(0);
    const result=await g.importCode(code);if(!result.ok)throw Error(result.reason);
    set(0);
    const detail=quality==='high'?v.hold(0):null;
    v.gl.debug.checkShaderErrors=true;
    const s=g.sim.state;
    window.takeShot=async(x,y,zoom,rot,light)=>{
      const gl=v.gl,canvas=gl.domElement;
      v.light(light,true);v.showGrid(false);v.setOverlay('none');v.select(null);v.follow(null);
      v.focus(x,y,zoom);
      for(let count=0;count<4&&rot!==v.center().rot;count++)v.rotate(1);
      // Let the scene settle, keeping precisely the same interval and tick.
      for(let n=0;n<3;n++)frame(.09,1,false);
      let source=canvas, stats=v.parkStats?.();
      if(stats?.direct){
        // The input canvas can be transparent in Crowds. Let the motion
        // worker present the requested view, then turn its rows upright.
        const seen=stats.draws,until=performance.now()+3500;
        while(stats.draws===seen){
          if(performance.now()>until)throw Error('No new park picture');
          await new Promise(requestAnimationFrame);
          if(stats.draws===seen)frame(.09,1,false);
        }
        stats=v.parkStats?.();
        const pixels=document.querySelector('.park-pixels');
        if(stats?.direct&&pixels&&!pixels.hidden){
          source=document.createElement('canvas');
          source.width=pixels.width;source.height=pixels.height;
          const c=source.getContext('2d');
          c.translate(0,pixels.height);c.scale(1,-1);c.drawImage(pixels,0,0);
        }
      }
      const info={camera:v.center(),light,tick:s.tick,size:[source.width,source.height],
        calls:gl.info.render.calls,triangles:stats?.triangles??gl.info.render.triangles};
      const image=source.toDataURL('image/webp',.91);
      return {...info,image,error:gl.getContext().getError()};
    };
    return {tick:s.tick,name:s.zooName,animals:s.animals.length,staff:s.staff.length,
      guests:s.guests.reduce((n,g)=>n+g.members.length*(g.visit?.parties??1),0),members:s.guests.reduce((n,g)=>n+g.members.length,0),groups:s.guests.length,detail};
  },{code:raw,quality});
  const report={build:sha(readFileSync(path)),input:sha(raw),width,height,quality,...init,frames:[]};
  console.log(init.name,init.tick,init.guests);
  for(const rot of rotations.split(',').map(Number))for(const zoom of spans.split(',').map(Number))for(const light of lights.split(',')){
    const name=light+'-'+rot+'-'+zoom+'.webp';
    const {image,...frame}=await page.evaluate(args=>window.takeShot(...args),[+x,+y,zoom,rot,light]);
    assert.equal(frame.error,0);assert.equal(frame.tick,init.tick);
    assert.equal(frame.camera.rot,rot);
    assert.ok(image.startsWith('data:image/webp;base64,'));
    const data=Buffer.from(image.split(',')[1],'base64');
    assert(data.length>5000);
    writeFileSync(join(out,name),data);
    console.log(name,frame.camera,data.length);
    report.frames.push({name,sha256:sha(data),...frame});
    writeFileSync(join(out,'photos.json'),JSON.stringify(report,null,2));
  }
  await finish();
}finally{await browser.close();}
