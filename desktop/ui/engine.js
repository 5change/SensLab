// Desktop scoring and scenario generation. All angles are in degrees.
(function (root) {
  'use strict';
  const profiles = {
    valorant: { name: '无畏契约', en: 'VALORANT', yaw: 0.07, fov: 103, weights: [0.4, 0.4, 0.2] },
    cs2: { name: '反恐精英 2', en: 'CS2', yaw: 0.022, fov: 106.26, weights: [0.4, 0.4, 0.2] },
    apex: { name: 'Apex 英雄', en: 'APEX', yaw: 0.022, fov: 106.26, weights: [0.3, 0.25, 0.45] }
  };

  const tasks = [
    {id:'flick',name:'甩枪定位',tip:'快速转向目标，按左键击中红球',description:'大角度甩枪，允许补枪',radius:1.5},
    {id:'micro',name:'精准微调',tip:'小幅修正准星，按左键击中小球',description:'短距离小目标，允许补枪',radius:.70},
    {id:'track',name:'平滑跟枪',tip:'准星持续跟随红球，无需点击',description:'连续曲线，保持准星重合',radius:1.8,tracking:true},
    {id:'first',name:'水平首发',tip:'保持头线高度，左键单点，每个目标仅一枪',description:'同一高度，单发命中小目标',radius:.60,single:true},
    {id:'strafe',name:'横移点射',tip:'点射正在横移的红球，每个目标仅一枪',description:'预判移动目标的开枪时机',radius:.95,single:true},
    {id:'react',name:'变向跟枪',tip:'红球会突然反向，尽快跟上，无需点击',description:'不定时折返，测试重新跟准的速度',radius:1.6,tracking:true}
  ];
  const modes={
    quick:{name:'快速测试',seconds:6,items:3,groups:8,minutes:3,screen:1,final:1,adapt:2},
    standard:{name:'标准测试',seconds:7,items:6,groups:11,minutes:10,screen:1,final:2,adapt:3},
    precision:{name:'精密测试',seconds:9,items:6,groups:19,minutes:18,screen:2,final:3,adapt:4}
  };
  const stages=['范围初筛','区间细测','反序复测'];
  const weights= (game,n)=> n===3?profiles[game].weights:
    (game==='apex'?[.15,.12,.23,.08,.17,.25]:[.2,.22,.1,.22,.16,.1]);
  function plan(config) {
    const m=modes[config.mode], count=config.recheck?0:m.screen;
    const rounds=[];
    for(let i=0;i<count;i++)rounds.push({screen:true,name:i===0?'范围初筛':'初筛复测',seconds:count===2?6:m.seconds,count:5});
    for(let i=0;i<m.final;i++)rounds.push({screen:false,name:config.recheck?'独立复核 '+(i+1):i===0?'区间细测':m.final===2?'反序复测':'轮换复测 '+i,seconds:m.seconds,count:3});
    const total=rounds.reduce((s,b)=>s+b.count,0);
    const seconds=rounds.reduce((s,b)=>s+b.count*(m.adapt+1.25*m.items+b.seconds*m.items),0);
    return {rounds,total,items:m.items,screen:count,minutes:Math.round(seconds/60)};
  }
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const round = x => Math.round((x + Number.EPSILON) * 1000) / 1000;
  const mean = nums => nums.reduce((a,b) => a+b, 0) / nums.length;
  const distance = (game, dpi, sens) => 914.4 / (profiles[game].yaw * sens * dpi);
  function autoRange(game, dpi) {
    // Match the same physical range as VALORANT at 160 to 640 eDPI.
    return [160, 640].map(value => round(value * profiles.valorant.yaw / (profiles[game].yaw * dpi)));
  }
  function coarse(low, high) {
    return Array.from({ length: 5 }, (_, i) => round(low * Math.pow(high / low, i / 4)));
  }
  function refine(values, best) {
    const sorted = values.slice().sort((a,b) => a-b);
    const index = sorted.indexOf(best);
    const left = sorted[Math.max(0,index-1)], right = sorted[Math.min(index+1, sorted.length-1)];
    // Never exceed the selected limits, even if the strongest setting was an endpoint.
    if (index === 0 || index === sorted.length-1) {
      const direction = index === 0 ? 1 : -1;
      const span = Math.round((right-left)*1000);
      return [0,1,2].map(i => round(best + direction * Math.max(1,Math.round(span/3)) * i / 1000));
    }
    return [round(Math.sqrt(left*best)), best, round(Math.sqrt(right*best))];
  }
  function validate(config) {
    if (!profiles[config.game] || !modes[config.mode]) return '请重新选择游戏和测试模式。';
    if (!Number.isInteger(config.dpi) || config.dpi < 100 || config.dpi > 32000) return '鼠标 DPI 需要是 100 至 32000 之间的整数。';
    const {low, high} = config;
    if (!(low >= 0.001 && high <= 100 && low < high)) return '请输入 0.001 至 100 之间的数值，下限应小于上限。';
    const list = coarse(low, high);
    if (list.some((v,i) => i && Math.round((v-list[i-1])*1000)<2)) return '当前范围太窄，请扩大上下限以便区分候选值。';
    if (distance(config.game,config.dpi,high) < 4 || distance(config.game,config.dpi,low)>180)
      return '转一圈的距离需在 4 至 180 厘米之间，请核对 DPI 或使用自动范围。';
    return '';
  }
  function shuffle(values, rng = Math.random) {
    const result = values.slice();
    for (let i=result.length-1; i>0; --i) {
      const j = Math.floor(rng() * (i+1));
      [result[i],result[j]] = [result[j],result[i]];
    }
    return result;
  }
  // A reproducible sequence is reflected between candidates to balance difficulty.
  function random(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n,1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  // All candidates in a round share the target programme and the same starting side.
  // The next round uses a new seed, with the opposite lateral orientation.
  function clicks(seed,task,mirror) {
    const rng=random(seed+8191*task);
    let x=0,y=0;
    return ()=>{
      if(task===3){
        let next;
        do { next=36*rng()-18; } while(Math.abs(next-x)<4 || Math.abs(next-x)>26);
        x=next;
        return {x:x*mirror,y:0};
      }
      if(task===4) {
        const side=(x===0?rng()<.5:x<0)?1:-1;
        x=side*(6+10*rng());
        return {x:mirror*x,y:5*rng()-2.5,v:mirror*(rng()<.5?-1:1)*(9+9*rng())};
      }
      const d=task===0?13+13*rng():2.8+4.1*rng();
      const maxX=task===0?25:8, maxY=task===0?12:5;
      for(let i=0;i<64;i++){
        const a=rng()*Math.PI*2,nx=x+d*Math.cos(a),ny=y+d*Math.sin(a);
        if(Math.abs(nx)<=maxX && Math.abs(ny)<=maxY){x=nx;y=ny;return{x:mirror*x,y};}
      }
      x=x>0?-maxX*.6:maxX*.6; y=0;
      return {x:mirror*x,y};
    };
  }
  function strafe(start,t) {
    const x=start.x+start.v*t;
    return {x:22-Math.abs(((x+22)%88+88)%88-44),y:start.y};
  }
  function moving(t,stage,mirror) {
    const phase=stage*1.87;
    return {x:mirror*(14*Math.sin(1.47*t+phase)+4*Math.sin(2.89*t+phase*2)),
      y:4.6*Math.sin(1.9*t+phase)+1.3*Math.sin(3.86*t)};
  }
  function reversals(seed,mirror) {
    const rng=random(seed^0x2dd12859);
    let x=0,dir=mirror,time=0;
    const segments=[];
    while(time<25) {
      const next=dir*(5+10*rng()),length=Math.abs(next-x)/(23+16*rng());
      segments.push({x,next,time,length});
      x=next;time+=length;dir=-dir;
    }
    return t=>{
      const index=segments.findIndex(s=>t<s.time+s.length);
      const s=segments[index<0?segments.length-1:index];
      return {x:s.x+(s.next-s.x)*clamp((t-s.time)/s.length,0,1),
        y:2.8*Math.sin(2.5*t),segment:index,turn:s.time};
    };
  }
  function measure(task,a,seconds) {
    if (tasks[task].tracking) {
      const ratio=clamp(a.on/seconds,0,1);
      return {score:100*ratio,ratio,error:a.error/seconds,
        turns:a.turns||0,recovered:a.recovered||0,reacquire:a.recovered?a.reacquire/a.recovered:null};
    }
    const {hits,shots,acquire}=a,accuracy=shots?hits/shots:0;
    const first=a.first??shots, firstHits=a.firstHits??hits;
    const firstRate=first?firstHits/first:0;
    const speed=1-Math.exp(-hits/seconds/1.8);
    const score=100*speed*Math.sqrt(accuracy*.65+firstRate*.35);
    return {score,hits,shots,accuracy,ms:hits?acquire/hits:null,first,firstHits,
      firstMs:first && Number.isFinite(a.firstTime)?a.firstTime/first:null,firstError:first && Number.isFinite(a.firstError)?a.firstError/first:null,
      over:a.over||0,under:a.under||0};
  }
  function grade(game,parts) {
    const w=weights(game,parts.length);
    return parts.reduce((sum,p,i)=>sum+p.score*w[i],0);
  }
  function rank(results) {
    const sets=new Map();
    for(const r of results) {
      if(!sets.has(r.sens))sets.set(r.sens,[]);
      sets.get(r.sens).push(r);
    }
    return Array.from(sets,([sens,group])=>({
      sens,score:mean(group.map(r=>r.score)),
      parts:group[0].parts.map((_,i)=>mean(group.map(r=>r.parts[i].score))),
      scores:group.map(r=>r.score)
    })).sort((a,b)=>b.score-a.score || a.sens-b.sens);
  }
  function nextStage(results,rng=Math.random,config={mode:'standard'}) {
    const {screen}=plan(config);
    const stage=results.at(-1).stage+1;
    if(stage===screen) {
      const ranked=rank(results);
      const options=refine(ranked.map(r=>r.sens),ranked[0].sens);
      // Keep a second strong region if repeated screening is inconclusive.
      if(screen>1 && ranked[0].score-ranked[1].score<3 && !options.includes(ranked[1].sens)) {
        const other=ranked[1].sens;
        const neighbors=options.filter(x=>x!==ranked[0].sens);
        const nearest=neighbors.sort((a,b)=>Math.abs(a-other)-Math.abs(b-other))[0];
        options[options.indexOf(nearest)]=other;
      }
      const fine=shuffle(options,rng);
      if(fine[0]===results.at(-1).sens)fine.push(fine.shift());
      return fine;
    }
    const prev=results.filter(r=>r.stage===stage-1).map(r=>r.sens);
    if(stage<screen || modes[config.mode].final===2)return prev.reverse();
    return [...prev.slice(1),prev[0]];
  }
  function summarize(config,results) {
    const p=plan(config),finals=results.filter(r=>r.stage>=p.screen);
    const ranking=rank(finals), best=ranking[0], n=best.scores.length;
    let wins=0;
    for(let i=0;i<n;i++)if(ranking.slice(1).every(r=>r.scores[i]<best.scores[i]))wins++;
    for(const row of ranking) {
      const deltas=best.scores.map((v,i)=>v-row.scores[i]);
      row.gap=mean(deltas);
      // Round-to-round sample variation is descriptive, not a confidence interval.
      row.scatter=n>1?Math.sqrt(deltas.reduce((s,x)=>s+(x-row.gap)**2,0)/(n-1)):0;
      row.similar=row.gap<3 || row.gap<=row.scatter;
    }
    const alternatives=ranking.filter(r=>r.similar).map(r=>r.sens).sort((a,b)=>a-b);
    const gap=ranking[1].gap,edge=best.sens===config.low||best.sens===config.high;
    const weak=best.score<12 || ranking.some(r=>{
      const rows=finals.filter(x=>x.sens===r.sens);
      const hits=rows.reduce((s,x)=>s+x.parts.reduce((sum,part)=>sum+(part.hits||0),0),0);
      return hits<n*(best.parts.length===6?8:4);
    });
    const split=n>1 && wins<n,close=alternatives.length>1;
    const status=weak?'样本不足':close?'表现接近':split?'排名有波动':edge?'接近边界':
      n===1?'初步建议':n===2?'两轮一致':'三轮一致';
    return {best,ranking,gap,weak,close,split,edge,status,alternatives,wins,n};
  }
  const engine = { plan, weights, strafe, reversals, profiles, tasks, modes, stages, clamp, round, distance, autoRange, coarse, refine,
    validate, shuffle, clicks, moving, measure, grade, rank, nextStage, summarize };
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  else root.SensEngine = engine;
})(globalThis);
