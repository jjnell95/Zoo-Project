// Diagnostic only. A synchronous read per batch isolates slow passes,
// so these times are *not* a frame-rate measurement. See attendance-check.
import {launch,harness} from './release-browser.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const browser=await launch(),file=process.argv[4]||'crowd-500';
try{
  const {page,finish,out}=await harness({browser});
  page.on('console',m=>{if(m.text().startsWith('cost ')||m.type()==='error')console.log(m.text().slice(0,1700));});
  const report=await page.evaluate(async ({code,captures})=>{
    const g=window.menagerie,v=g.view,r=v.gl,gl=r.getContext(),buf=new Uint8Array(4);
    r.debug.checkShaderErrors=true;
    const draw=v.frame.bind(v);v.frame=()=>{};
    const load=await g.importCode(code);if(!load.ok)throw Error(load.reason);
    g.setSpeed(0);
    const state=g.sim.state;
    const all=[],frames=[],surfaces=[],pictures=[];
    const sync=()=>r.getRenderTarget()?.samples?gl.finish():gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
    const drawScene=r.render.bind(r),old=new Map();
    r.render=(root,camera)=>{
      if(camera.layers.mask===2){
        root.traverseVisible(o=>{
          if(o.layers.mask!==2||!o.isMesh)return;
          const geo=o.geometry;
          const pack=[geo.id,geo.attributes.position?.version??0,o.userData.edits??0,o.count||0,o.instanceMatrix?.version??0,geo.attributes.aInst?.version??0].join('/');
          const before=old.get(o.id);
          if(before&&pack!==before)surfaces.push({n,obj:o.id,material:o.material?.id,name:o.name||o.parent?.name,kind:o.type,before,pack,attributes:Object.keys(geo.attributes).join(',')});
          old.set(o.id,pack);
        });
      }
      return drawScene(root,camera);
    };
    const prev=r.renderBufferDirect.bind(r);
    let n=0,trace=false;
    r.renderBufferDirect=(camera,scene,geo,material,obj,group)=>{
      if(!trace)return prev(camera,scene,geo,material,obj,group);
      const t=performance.now(),before=r.info.render.triangles;
      prev(camera,scene,geo,material,obj,group);
      sync();
      const attr=Object.keys(geo.attributes).join(','),uni=Object.keys(material.uniforms||{}).slice(0,8).join(',');
      const row={n,layer:camera.layers.mask,target:r.getRenderTarget()?.width??0,ms:Math.round(10*(performance.now()-t))/10,tris:r.info.render.triangles-before,
        name:obj.name||material.name||'',mat:material.id,id:obj.id,attr,uni,kind:obj.type,
        count:obj.count,batch:!!obj.isBatchedMesh,stationary:obj.userData.stationary,shader:material.vertexShader?.slice(0,110)};
      all.push(row);
    };
    const now=()=>performance.now();
    sync();
    for(n=0;n<20;n++){
      trace=n===10||n===15||n===17;
      const t=now();
      g.sim.step();
      const t1=now();draw(.1,1,false);
      const t2=now();sync();
      const end=now();
      if(captures.includes(n)) pictures.push([n,r.domElement.toDataURL('image/png').split(',')[1]]);
      frames.push({n,trace,ms:Math.round(end-t),submit:Math.round(t2-t1),tick:Math.round(t1-t),
        calls:r.info.render.calls,tris:r.info.render.triangles});
      console.log('cost '+JSON.stringify(frames.at(-1)));
    }
    return {frames,all,surfaces,pictures,tick:state.tick,settings:gl.getContextAttributes(),error:gl.getError()};
  },{code:readFileSync(join(out,file+'.zoo.txt'),'utf8'),captures:process.env.CAPTURES?.split(',').map(Number)??[]});
  const name=process.argv[5]||join(out,'cost.json');
  for(const [i,image] of report.pictures)writeFileSync(name+'-'+i+'.png',Buffer.from(image,'base64'));
  delete report.pictures;
  console.log('GL status',report.error);
  writeFileSync(name,JSON.stringify(report,null,2));
  console.log('Hot draws',report.all.sort((a,b)=>b.ms-a.ms).slice(0,12).map(d=>[d.n,d.ms,d.name,d.tris,d.attr.slice(0,50)]));
  await finish();
}finally{await browser.close();}
