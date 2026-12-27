'use strict';
(async function testHost(){
  const {chromium}=require('playwright-core');
  const assert=require('node:assert/strict');
  const browser=await chromium.connectOverCDP('http://127.0.0.1:39615',{timeout:8000});
  try {
    const page=browser.contexts()[0].pages()[0];
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text());});
    await page.bringToFront();
    console.log('EXE',page.url(),await page.title(),await page.evaluate(()=>[!!window.SensEngine,document.body.innerText.slice(0,150)]));
    assert.equal(page.url(),'https://app.senslab.invalid/index.html');
    const click=key=>page.click('[data-action="'+key+'"]');
    const modal=()=>page.textContent('#modalTitle');
    const capture=name=>page.screenshot({path:'.work/'+name+'.png'});
    await capture('desktop-home');
    assert.equal(await page.locator('.practice').count(),6);
    assert.equal(await page.inputValue('#dpi'),'1600');
    assert.equal(await page.inputValue('#game'),'valorant');
    assert.equal(await page.evaluate(()=>localStorage.getItem('senslab.v1.records')),null);
    await click('sound');
    await page.evaluate(()=>{
      const original=Arena.prototype.start;
      Arena.prototype.start=function(...args){window.a=this;return original.apply(this,args);};
    });
    const locked=()=>page.waitForFunction(()=>window.a?.locked);
    await page.click('#start');await click('begin');await locked();
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(()=>a.phase),'adapt');
    await capture('desktop-range');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.getElementById('popup').open);
    assert.equal(await modal(),'测试暂停');
    await click('quit');
    console.log('Full screen, raw registration, pause and release OK');
    await click('prefs');await page.click('#popup .switch-label');await click('save');
    await click('calib');await click('calibStart');await locked();
    await page.evaluate(()=>a.move({movementX:6300,movementY:0}));
    await page.keyboard.press('Space');await click('applyCalib');
    assert.match(await page.textContent('#calibState'),/已校准/);
    await click('reset');
    await page.evaluate(()=>{
      window.simulate=(idle=false)=>{
        const a=window.a, live=a.view;
        cancelAnimationFrame(a.frame);
        a.view={background(){},ball(){},sight(){},resize(){}};
        let frame=0;
        try {
          while(a.locked && ++frame<12000) {
            a.tick(a.last+50);
            cancelAnimationFrame(a.frame);
            if(!a.locked || a.phase!=='play'||idle)continue;
            const lag=6+Math.round(60*Math.abs(Math.log(a.spec.sens/.2)));
            const tracking=SensEngine.tasks[a.spec.task].tracking;
            if(tracking || frame%lag===0) {
              a.move({movementX:Math.round((a.target.x-a.yaw)/a.step),movementY:Math.round((a.pitch-a.target.y)/a.step)});
              if(!tracking)a.shoot();
            }
          }
          if(frame>=12000)throw Error('Loop timed out');
        } finally {a.view=live;}
        return frame;
      };
    });
    for (let i=0;i<6;i++) {
      await page.locator('.practice').nth(i).click();await click('practiceStart');await locked();
      if(i===0){
        await page.evaluate(()=>simulate(true));
        assert.equal(await modal(),'练习暂停');
        await click('resume');await locked();
      }
      await page.evaluate(()=>simulate());
      assert.equal(await modal(),'练习完成');
      await click('close');
    }
    console.log('Calibration, all six individual exercises and idle pause OK');
    for(const [key,count,rounds,items] of [['quick',8,2,3],['standard',11,3,6],['precision',19,5,6],['recheck',9,3,6]]) {
      if(key==='recheck')await click('recheck');
      else {
        await page.click('input[value="'+key+'"]+span');await page.click('#start');
      }
      if(key==='precision')await capture('desktop-prepare');
      await click('begin');
      for(let step=0;step<rounds;step++) {
        if(step)await click('resume');
        await locked();
        await page.evaluate(()=>simulate());
        if(step<rounds-1)assert.match(await modal(),/完成/);
      }
      assert.equal(await page.textContent('#recommended'),'0.200');
      assert.equal(await page.locator('#report details tr').count(),count+1);
      assert.equal(await page.locator('#report .score-detail').first().locator('th').count(),items+2);
      assert.doesNotMatch(await page.innerText('#report'),/NaN|undefined/);
      const csv=await page.evaluate(async()=>{
        let blob;
        const previous=URL.createObjectURL,anchor=HTMLAnchorElement.prototype.click;
        try{
          URL.createObjectURL=file=>{blob=file;return previous.call(URL,file);};
          HTMLAnchorElement.prototype.click=()=>{};
          document.querySelector('[data-action=export]').click();
          return await blob.text();
        } finally { URL.createObjectURL=previous; HTMLAnchorElement.prototype.click=anchor; }
      });
      assert.equal(csv.trim().split('\n').length,count*items+1);
      if(key==='precision') {
        await page.waitForFunction(()=>document.getElementById('toast').hidden);
        await capture('desktop-report');
      }
      if(key!=='precision')await page.click('#homeTab');
      console.log(key,count,items,'report and CSV data OK');
    }
    await page.reload();await page.click('#historyTab');
    assert.equal(await page.locator('.record').count(),4);
    await page.locator('[data-action=view]').first().click();
    assert.equal(await page.textContent('#recommended'),'0.200');
    await click('narrow');assert.equal(await page.inputValue('#low'),'0.164');
    assert.deepEqual(errors,[]);
    console.log('Reload, persisted history, recheck and narrowing OK');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
