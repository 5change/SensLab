(function () {
  'use strict';
  const {icon}=window.Art;
  const {profiles,modes,stages,distance,summarize}=window.SensEngine;
  const pct=r=>(100*r).toFixed(1)+'%';
  const formatDate=date=>new Date(date).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});

  const E=window.SensEngine;
  const mode=c=>c.recheck?'独立复核':modes[c.mode].name;
  function rowMarkup(row,p) {
    const cells=row.parts.map((v,i)=>E.tasks[i].tracking?`<td>${pct(v.ratio)}</td>`:
      `<td>${v.hits}/${v.shots} <small>· ${v.ms?Math.round(v.ms):'—'}</small></td>`).join('');
    return `<tr><td>${p.rounds[row.stage].name}</td><td>${row.sens.toFixed(3)}</td>${cells}<td>${row.score.toFixed(1)}</td></tr>`;
  }
  function advice(r,c,raw) {
    let note='';
    if(r.weak)note='部分档位命中数偏少，暂时不能可靠判断。建议练习后再测。';
    else if(r.close)note=`表现接近的档位有 ${r.alternatives.map(n=>n.toFixed(3)).join('、')}。差距较小或轮间波动较大，建议隔天复核。`;
    else note=`第一名领先 ${r.gap.toFixed(1)} 分。保持 ${c.dpi} DPI，在游戏靶场验证常规灵敏度。`;
    if(r.n>1)note+=` 该档在 ${r.n} 轮中独占第一 ${r.wins} 次。`;
    if(r.edge)note+=` 得分最高的档位在${r.best.sens===c.low?'下限，可向下':'上限，可向上'}扩展范围。`;
    if(c.mode==='quick')note+=' 快速模式不含复测，建议精密测试确认。';
    if(!raw)note+=' 原始输入状态未知，请核对实际转身距离。';
    return note;
  }
  function metrics(c,results,r,plan) {
    if(!results[0].parts[0].first)return '<p class="muted footnote">这是早期版本的三项记录，保留了原始分数。</p>';
    const prior=c.recheck;
    const check=prior?`<p class="insight">上次最高分档位 <b>${prior.best.toFixed(3)}</b>，本次 <b>${r.best.sens.toFixed(3)}</b>。${prior.best===r.best.sens?'两次最高分档位一致。':'两次结果不同，请优先考虑两次都稳定的档位。'}本次排名不混入旧分数。</p>`:'';
    const cards=r.ranking.map(row=>{
      const rounds=results.filter(x=>x.stage>=plan.screen && x.sens===row.sens);
      const parts=rounds.flatMap(x=>x.parts);
      const clicks=parts.filter(a=>a.first!=null);
      const sum=key=>clicks.reduce((s,x)=>s+x[key],0);
      const avg=key=>clicks.reduce((s,x)=>s+x[key]*x.first,0)/sum('first');
      const smooth=rounds.reduce((s,x)=>s+x.parts[2].error,0)/rounds.length;
      const turns=parts.filter(x=>x.turns>0);
      const count=turns.reduce((s,x)=>s+x.recovered,0);
      const total=turns.reduce((s,x)=>s+x.turns,0);
      const ms=turns.reduce((s,x)=>s+x.recovered*x.reacquire,0)/Math.max(1,count);
      return `<div><b>${row.sens.toFixed(3)}</b>
        <p>各轮得分　${row.scores.map(v=>v.toFixed(1)).join(' / ')}</p>
        <p>首发命中　${pct(sum('firstHits')/sum('first'))}（${sum('firstHits')}/${sum('first')}）</p>
        <p>首发用时　${Math.round(avg('firstMs'))} ms</p>
        <p>首发偏差　${avg('firstError').toFixed(2)}°</p>
        <p>甩过 / 未到　${sum('over')} / ${sum('under')} 次</p>
        <p>平滑跟枪偏差　${smooth.toFixed(2)}°</p>
        ${turns.length?`<p>变向后跟准　${count}/${total}${count?' · '+Math.round(ms)+' ms':''}</p>`:''}
      </div>`;
    }).join('');
    return `${check}<h3>动作表现</h3><div class="finalists">${cards}</div>
    <p class="muted footnote">首发用时从目标出现算到第一次开火，包含反应和移动。甩过与未到仅统计静止目标沿移动方向超出半径的首发失误。${r.best.parts.length>3?'变向后连续跟准 80 ms 算一次成功，用时只统计成功的折返。':''}</p>`;
  }
  function report(record, saved=true) {
    const {config:c,results,date,raw}=record;
    const r=summarize(c,results);
    const {best,ranking}=r;
    const p=profiles[c.game], sens=best.sens;
    const plan=E.plan(c),items=E.tasks.slice(0,best.parts.length);
    const headers=items.map(t=>'<th>'+t.name+'</th>').join('');
    const weight=E.weights(c.game,items.length).map(w=>Math.round(100*w)+'%').join(' / ');
    const scores=ranking.map((row,i)=>`<tr class="${i===0?'best':''}">
      <td>${row.sens.toFixed(3)}</td>${row.parts.map(v=>`<td>${v.toFixed(1)}</td>`).join('')}
      <td><span class="meter"><i style="width:${row.score.toFixed(2)}%"></i></span><b>${row.score.toFixed(1)}</b></td>
    </tr>`).join('');
    const others=Object.entries(profiles).filter(([k])=>k!==c.game).map(([,v])=>`<span>${v.name} <b>${(sens*p.yaw/v.yaw).toFixed(3)}</b></span>`).join('');
    return `<div class="page-title"><button class="subtle" data-action="home">${icon('back')}返回设置</button>
      <div class="actions"><button class="subtle" data-action="history">${icon('history')}历史记录</button>
      <button class="subtle" data-action="export">${icon('download')}导出 CSV</button></div></div>
      <section class="panel summary">
        <div class="eyebrow"><span class="slashes"></span>TEST REPORT</div>
        <div class="line result-meta">${p.name} &nbsp; / &nbsp; ${mode(c)} &nbsp; / &nbsp; ${formatDate(date)}</div>
        <div class="stats"><div><span>${r.weak||r.close?'最高分档位':'建议灵敏度'}</span><div class="line"><strong id="recommended">${sens.toFixed(3)}</strong>
        <button data-action="copy" class="smallbtn" title="复制灵敏度" aria-label="复制灵敏度">${icon('copy')}</button></div></div>
        <div><span>鼠标 DPI</span><b>${c.dpi}</b></div><div><span>eDPI</span><b>${+Number(sens*c.dpi).toFixed(2)}</b></div>
        <div><span>厘米 / 360°</span><b>${distance(c.game,c.dpi,sens).toFixed(1)}</b></div>
        <div><span>综合得分</span><b>${best.score.toFixed(1)}</b></div></div>
        <div class="advice"><b>${r.status}</b>${advice(r,c,raw)}</div>
        ${saved?'':'<p class="error">无法在本地保存，离开前请先导出成绩。</p>'}
      </section>
      <section class="panel detail">
<div class="heading"><h2>${icon('chart')}入围档位对比</h2><span class="muted">${r.n>1?r.n+' 轮均分':'细测得分'} · 满分 100</span></div>
        <div class="table-wrap"><table class="score-detail"><thead><tr><th>灵敏度</th>${headers}<th>综合</th></tr></thead><tbody>${scores}</tbody></table></div>
        <p class="muted footnote">各项权重依次为 ${weight}。${c.recheck?'':'初筛不计入最终排名。'}</p>
        ${metrics(c,results,r,plan)}
        <details><summary>查看全部 ${results.length} 组成绩</summary>
          <div class="table-wrap"><table class="score-detail"><thead><tr><th>阶段</th><th>灵敏度</th>${headers}<th>综合</th></tr></thead>
          <tbody>${results.map(x=>rowMarkup(x,plan)).join('')}</tbody></table></div>
          <p class="muted">点击项目显示命中数 / 射击数及命中平均耗时（毫秒），跟枪显示准星在目标内的时间比例。校准系数 ${c.factor.toFixed(3)}，水平视野 ${c.fov}°。</p>
        </details>
        <details><summary>换算到其他游戏</summary><div class="conversion">${others}</div>
        <p class="muted">保持相同 DPI 和转一圈的鼠标距离。视野与开镜设置会影响实际手感。</p></details>
      </section>
      <div class="actions end"><button class="secondary" data-action="repeat">${icon('reset')}按原设置重测</button><button class="secondary" data-action="narrow">缩小范围再测</button><button class="primary" data-action="recheck">复核入围三档${icon('arrow')}</button></div>`;
  }
  function history(records) {
    const rows=records.map((record,i)=>{
      const {config:c,date,results}=record, r=summarize(c,results);
      return `<article class="record">
        <button data-action="view" data-id="${i}">
        <span class="rec-icon">${icon('aim')}</span>
        <span><strong>${profiles[c.game].name}</strong><small>${formatDate(date)}</small></span>
        <span>${mode(c)}<small>${c.dpi} DPI</small></span>
        <span><strong>${r.best.sens.toFixed(3)}</strong><small>${r.status}</small></span>
        <span>${r.best.score.toFixed(1)} 分<small>综合得分</small></span>${icon('chevron')}</button>
        <button class="smallbtn" title="删除记录" aria-label="删除记录" data-action="delete" data-id="${i}">${icon('trash')}</button></article>`;
    }).join('');
    return `<div class="page-title"><h2>${icon('history')}历史记录</h2><span class="muted">本机保存最近 50 次测试</span></div>
    <div class="panel records">${rows||`<div class="empty">${icon('history')}<h2>还没有测试记录</h2><p>完成一次灵敏度测试后，可以在这里回看每组成绩。</p><button class="primary" data-action="home">去测试${icon('arrow')}</button></div>`}</div>`;
  }
function download({config:c,date,results,raw,seed}) {
    const plan=E.plan(c),r=summarize(c,results),n=r.best.parts.length;
    const lines=[['时间','游戏','模式','DPI','校准系数','原始输入','水平视野','种子','组号','阶段','灵敏度','eDPI','cm/360','项目','秒','权重','射击','命中','准确率','命中平均ms','首发数','首发命中','首发用时ms','首发角误差','静止靶甩过','静止靶未到','跟枪占比','跟枪平均角误差','变向次数','成功跟准','跟准用时ms','平均FPS','最长帧ms','项目分','综合分','最终排名','最终均分']];
    results.forEach((row,i)=>{
      const rank=r.ranking.findIndex(x=>x.sens===row.sens),final=row.stage>=plan.screen;
      row.parts.forEach((a,k)=>{
        const click=a.shots!=null;
        const fixed=v=>Number.isFinite(v)?v.toFixed(3):'';
        lines.push([new Date(date).toISOString(),profiles[c.game].name,mode(c),c.dpi,c.factor,raw?'是':'否',c.fov,seed,i+1,plan.rounds[row.stage].name,row.sens,
          fixed(c.dpi*row.sens),fixed(distance(c.game,c.dpi,row.sens)),E.tasks[k].name,a.seconds,E.weights(c.game,n)[k],a.shots,a.hits,click?pct(a.accuracy):'',fixed(a.ms),
          a.first,a.firstHits,fixed(a.firstMs),fixed(a.firstError),k===4?'':a.over,k===4?'':a.under,click?'':pct(a.ratio),fixed(a.error),a.turns,a.recovered,fixed(a.reacquire),
          a.fps,fixed(a.maxFrame),fixed(a.score),fixed(row.score),final?rank+1:'',final?fixed(r.ranking[rank].score):'']);
      });
    });
      const uri=URL.createObjectURL(new Blob(['\ufeff'+lines.map(line=>line.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=uri;a.download='SensLab-'+c.game+'-'+date+'.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(uri),30000);
  }
  window.Reports={report,history,download};
})();
