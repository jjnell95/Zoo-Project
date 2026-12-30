// Responsive UI checks with the park still visible. Chrome's layout at
// 200% on a 1280x720 display uses 640x360 CSS pixels at deviceScaleFactor 2.
// Mobile pinch is a different operation and is measured separately below.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {harness,launch,atDoubleZoom} from './release-browser.mjs';
const problems=[];
async function exercise({browser,context,width,height,density,large,touch=false}){
    const id=(context?'zoom-':'layout-')+width+'-'+(large?'large':'normal');
    const api=await harness({browser,context,width,height,density,touch,prefs:{size:large?'large':'normal'}});
    const {page,btn,frame,press,load}=api;
    // In a zoomed native window the convenience screenshot uses a CSS-sized
    // crop. Capture the entire physical viewport, including the bottom row.
    const client=context&&await context.newCDPSession(page);
    const shot=async name=>{
      if(!client)return api.shot(name);
      const {cssVisualViewport:css,visualViewport:view}=await client.send('Page.getLayoutMetrics');
      assert.equal(css.zoom,2);
      const {data}=await client.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      const bytes=Buffer.from(data,'base64');
      assert.equal(bytes.readUInt32BE(16),view.clientWidth);
      assert.equal(bytes.readUInt32BE(20),view.clientHeight);
      writeFileSync(join(api.out,name+'.png'),bytes);
      console.log('Captured',name,view.clientWidth,view.clientHeight);
    };
    const expect=(condition,message)=>{ if(!condition){console.log(id,message);problems.push([id,message]);} };
    const audit=async (root,name)=>{
      const report=await root.evaluate(n=>{
        const all=[n,...n.querySelectorAll('.cq-choices,.cq-row,.grid,.det,.cp-card,.cq-foot,.cp-actions,.modal-body,.adopt-info,.tc-b')].filter(x=>x.offsetWidth>0);
        return all.filter(x=>x.scrollWidth-x.clientWidth>3).map(x=>[x.className,x.clientWidth,x.scrollWidth]);
      });
      expect(!report.length,[name,report]);
    };
    const reach=async (el,name)=>{
      await el.scrollIntoViewIfNeeded();
      const hit=await el.evaluate(n=>{
        const box=n.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;
        return n.contains(document.elementFromPoint(x,y)) || [n.textContent,box.toJSON(),document.elementFromPoint(x,y)?.className];
      });
      expect(hit===true,[name,hit]);
    };
    try {
      await load(process.argv[4]||'src/content/southern-skies.zoo.txt');
      expect(await page.evaluate(()=>window.innerWidth*devicePixelRatio)===width*density,'incorrect device width');
      if(context){
        const m=await page.evaluate(()=>({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,pinch:visualViewport.scale}));
        console.log('Browser zoom',m);
        assert(m.w===640&&m.dpr===2&&m.pinch===1,'Expected native 200% zoom, with no pinch or density emulation');
      }
      const modal=page.getByRole('dialog'), panel=page.locator('.panel:not(.list)'), search=page.locator('.panel .find input');
      await press('/');await search.fill('penguin');
      const penguin=panel.locator('[data-key="a:penguin"]');
      await audit(panel,'search');await reach(penguin,'animal');await shot(id+'-catalog');
      await btn('More filters').click();await audit(modal,'filters');
      await reach(btn('Close',modal),'close');await reach(btn('Apply',modal),'apply');
      await shot(id+'-filters');
      if(touch) {
        const client=await page.context().newCDPSession(page);
        // Dispatch both contacts. A synthesized pinch command can be
        // acknowledged on a desktop Chromium build without touching the page.
        for(let r=20;r<=148;r+=5){
          await client.send('Input.dispatchTouchEvent',{type:r===20?'touchStart':'touchMove',
            touchPoints:[{id:1,x:170,y:410-r},{id:2,x:170,y:410+r}]});
          await frame();
          if(await page.evaluate(()=>visualViewport.scale>=2))break;
        }
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await frame(2);
        const zoom=await page.evaluate(()=>visualViewport.scale);
        console.log('Pinch scale',zoom);expect(zoom>=1.9,'pinch did not reach 2x zoom');await shot(id+'-pinch');
        await client.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
      }
      await btn('Apply',modal).click();await penguin.click();
      const current=await panel.isVisible()?panel:page.locator('.toolcard');
      await audit(current,'animal selected');
      const compare=btn('Compare',current);
      await reach(compare,'compare');await shot(id+'-pick');await compare.click();
      for(const id of ['elephant','dolphin','lion'])await page.getByLabel('Add species').selectOption(id);
      await audit(modal,'compare');await reach(btn('Back to catalog',modal),'return');
      await shot(id+'-compare');await btn('Back to catalog',modal).click();
      await press('Escape');if(await panel.isVisible())await press('Escape');
      await press('F1');await frame();await audit(modal,'help');await reach(btn('Close',modal),'close help');
      await btn('Close',modal).click();await press('Shift+L');
      await audit(modal,'habitat designer');await reach(btn('Place habitat',modal),'place habitat');
      await reach(btn('Close',modal),'cancel habitat');
      await shot(id+'-designer');await btn('Close',modal).click();
      console.log(id,'complete');
    } catch(e) {
      console.error(id,e.message.slice(0,500));
      await shot(id+'-error'); problems.push(id);
    }
    await api.finish();
}
if(process.env.NATIVE_ZOOM){
  // Separate profiles keep the large interface test independent of defaults.
  for(const large of [false,true])await atDoubleZoom(context=>exercise({context,width:640,density:2,large}));
}else{
  const browser=await launch();
  try{
    for (const [width,height,density,large,touch] of [[1280,720,1,false,false],[1366,768,1,true,false],[1920,1080,1,false,false],[640,360,2,false,false],[683,384,2,true,false],[390,844,1,true,true]])
      await exercise({browser,width,height,density,large,touch});
  }finally{await browser.close();}
}
assert.deepEqual(problems,[]);
