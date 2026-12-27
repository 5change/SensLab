'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../desktop/ui/engine.js');
const base = {game:'valorant',dpi:1600,low:.1,high:.4,mode:'standard'};
const row = (stage,sens,score) => ({stage,sens,score,parts:[0,1,2].map(()=>({score,hits:10}))});
test('1600 DPI, 0.2 VALORANT sensitivity is roughly 40.82 cm per turn',()=>{
  assert.ok(Math.abs(E.distance('valorant',1600,.2)-40.82143)<.001);
  assert.deepEqual(E.autoRange('valorant',1600),[.1,.4]);
  assert.deepEqual(E.autoRange('valorant',800),[.2,.8]);
  assert.equal(E.distance('valorant',800,.4),E.distance('valorant',1600,.2));
  assert.equal(E.round(.2*E.profiles.valorant.yaw/E.profiles.cs2.yaw),.636);
});
test('all presets give comparable physical ranges over common DPI values',()=>{
  for(const game of Object.keys(E.profiles)) {
    for(const dpi of [100,400,800,1600,3200,6400,16000,32000]) {
      const [low,high]=E.autoRange(game,dpi);
      assert.equal(E.validate({...base,game,dpi,low,high}),'');
      assert.ok(Math.abs(E.distance(game,dpi,high)-20.41)<.6);
    }
    assert.equal(E.profiles[game].weights.reduce((x,y)=>x+y),1);
  }
});
test('invalid inputs cannot produce unusable candidate lists',()=>{
  for(const invalid of [{dpi:0},{dpi:123.45},{dpi:Infinity},{low:0},{low:-1},{high:.1},{high:.101},{high:Infinity},{low:NaN},{game:'unknown'}])
    assert.ok(E.validate({...base,...invalid}));
  assert.deepEqual(E.coarse(.1,.4),[.1,.141,.2,.283,.4]);
});
test('refinement always includes the winner and three unique bounded values',()=>{
  for (const list of [E.coarse(.1,.4),E.coarse(.005,.02),E.coarse(.109,.119),E.coarse(.5,2)]) {
    for (const best of list) {
      const fine=E.refine(list,best);
      assert.equal(new Set(fine).size,3);
      assert.ok(fine.every(x=>x>=list[0]&&x<=list.at(-1)));
      assert.ok(fine.includes(best));
    }
  }
});
test('click scoring rewards hits, penalizes misses, handles zero shots, tracking uses time',()=>{
  const run=(hits,shots)=>E.measure(0,{hits,shots,acquire:1000},6);
  assert.equal(run(0,0).score,0);
  assert.equal(run(0,9).ms,null);
  assert.ok(run(4,4).score>run(4,10).score);
  assert.ok(run(5,5).score>run(4,4).score);
  assert.equal(run(4,4).ms,250);
  assert.equal(E.measure(2,{on:3,error:9},6).score,50);
  assert.equal(E.grade('valorant',[{score:100},{score:50},{score:0}]),60);
});
test('standard retest reverses stage 2, discards screening advantage, and averages repeats',()=>{
  const initial=E.coarse(.1,.4).map(s=>row(0,s,s===.2?100:40));
  const fine=E.nextStage(initial,()=>.3);
  assert.ok(fine.includes(.2));
  const second=fine.map(s=>row(1,s,s===.2?55:60));
  const last=E.nextStage([...initial,...second]);
  assert.deepEqual(last,fine.slice().reverse());
  const third=last.map(s=>row(2,s,s===.2?50:s<.2?65:58));
  const result=E.summarize(base,[...initial,...second,...third]);
  assert.equal(result.best.sens,Math.min(...fine));
  assert.equal(result.best.score,62.5);
  assert.equal(result.ranking.find(r=>r.sens===.2).score,52.5);
});
test('ties and lack of evidence are visible in the report',()=>{
  const quick={...base,mode:'quick'};
  const items=[row(1,.1,70),row(1,.12,69),row(1,.14,20)];
  const r=E.summarize(quick,items);
  assert.ok(r.edge && r.close && !r.weak);
  assert.ok(E.summarize(quick,items.map(v=>({...v,score:0}))).weak);
});
test('mirrored tasks have equal target distances and stay within view',()=>{
  for(let t=0;t<2;t++) {
    const a=E.clicks(1337,t,1),b=E.clicks(1337,t,-1);
    for(let i=0;i<1000;i++){
      const x=a(),y=b();
      assert.equal(x.x,-y.x);assert.equal(x.y,y.y);
      assert.ok(Math.abs(x.x)<=25 && Math.abs(x.y)<=12);
    }
  }
  for(let i=0;i<120;i++)assert.equal(E.moving(i/10,1,1).x,-E.moving(i/10,1,-1).x);
});

test('precision mode counterbalances screening and each final presentation position',()=>{
  const config={...base,mode:'precision'};
  const plan=E.plan(config),rows=[];
  let list=E.coarse(.1,.4);
  for(let i=0;i<plan.rounds.length;i++){
    for (const v of list)rows.push(row(i,v,Math.abs(v-.2)<.001?90:60));
    if(i<plan.rounds.length-1)list=E.nextStage(rows,()=>.15,config);
  }
  assert.equal(rows.length,19);
  assert.equal(plan.minutes,18);
  assert.deepEqual(rows.slice(5,10).map(r=>r.sens),E.coarse(.1,.4).reverse());
  const final=rows.slice(10);
  for(const x of [0,1,2])assert.equal(new Set(final.filter((_,i)=>i%3===x).map(r=>r.sens)).size,3);
  const report=E.summarize(config,rows);
  assert.equal(report.best.sens,.2);
  assert.equal(report.n,3);assert.equal(report.wins,3);
});
test('rechecking tests the identical three settings with no screening data',()=>{
  const values=[.168,.2,.238];
  const c={...base,mode:'precision',recheck:{values}};
  const p=E.plan(c);
  assert.equal(p.total,9);assert.equal(p.screen,0);
  const rows=[];
  let block=values;
  for(let i=0;i<3;i++) {
    block.forEach(v=>rows.push(row(i,v,v===.238?80:60)));
    block=E.nextStage(rows,Math.random,c);
  }
  assert.equal(E.summarize(c,rows).best.sens,.238);
  assert.deepEqual(block,values);
});
test('paired variation flags a small or unreliable lead without hiding the runner up',()=>{
  const c={...base,mode:'precision',recheck:{values:[.1,.2,.3]}};
  const rows=[0,1,2].flatMap(i=>[row(i,.1,[80,55,72][i]),row(i,.2,63),row(i,.3,40)]);
  const summary=E.summarize(c,rows);
  assert.equal(summary.best.score,69);
  assert.deepEqual(summary.alternatives,[.1,.2]);
  assert.ok(summary.close && summary.split && summary.wins===2);
});
test('all six tasks use angular targets within the visible field, including unpredictable reversals',()=>{
  const mirrors=[E.reversals(75,1),E.reversals(75,-1)];
  let n=0;
  for(let i=0;i<2000;i++){
    const t=i/100,pt=mirrors[0](t);
    assert.ok(Math.abs(pt.x+mirrors[1](t).x)<1e-10);
    assert.ok(Math.abs(pt.x)<=15.01 && pt.segment>=n);
    n=pt.segment;
    assert.ok(Math.abs(E.strafe({x:11,v:-17,y:0},t).x)<=22);
  }
  assert.ok(n>10);
  const next=E.clicks(5,3,1);
  let prev=0;
  for(let i=0;i<200;i++){
    const point=next();assert.equal(point.y,0);
    const dist=Math.abs(prev-point.x);assert.ok(dist>=4 && dist<=26);
    prev=point.x;
  }
});
test('first shot performance matters and tracking is time weighted',()=>{
  for(const game of Object.keys(E.profiles))assert.ok(Math.abs(E.weights(game,6).reduce((s,x)=>s+x,0)-1)<1e-8);
  const a={shots:10,hits:7,first:7,firstHits:7,acquire:3200,firstTime:3000,firstError:4};
  assert.ok(E.measure(0,a,7).score>E.measure(0,{...a,firstHits:4},7).score);
  const track=E.measure(5,{on:4.5,error:9,turns:7,recovered:6,reacquire:600},9);
  assert.equal(track.score,50);assert.equal(track.reacquire,100);
});

