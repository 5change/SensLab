(function () {
  'use strict';
  const E=window.SensEngine;
  const {tasks,profiles,modes,stages}=E;
  const {icon,tile}=window.Art;
  const $=id=>document.getElementById(id);
  const popup=$('popup');
  const arena=new window.Arena();
  const defaults={game:'valorant',dpi:1600,low:.1,high:.4,auto:true,mode:'standard',factor:1,calibrated:false};
  const colors=['#62ffcf','#ffffff','#61d5ff','#e9ff54'];
  const store=(key,value)=>{
    try {localStorage.setItem('senslab.v1.'+key,JSON.stringify(value));return true;}catch{return false;}
  };
  const read=(key,fallback)=>{
    try {return JSON.parse(localStorage.getItem('senslab.v1.'+key))??fallback;}catch{return fallback;}
  };
  const prefs={sound:true,fullscreen:true,color:colors[0],size:5,dot:false,apexFov:106.26,...read('prefs',{})};
  if(!colors.includes(prefs.color))prefs.color=colors[0];
  let settings={...defaults,...read('config',{})};
  if(E.validate(settings))settings={...defaults};
  let records=read('records',[]);
  if(!Array.isArray(records))records=[];
  records=records.filter(r=>{try {
    if(!Number.isFinite(r.date) || E.validate(r.config) || r.results.length!==E.plan(r.config).total)return false;
    E.summarize(r.config,r.results);
    return true;
  } catch {return false;}});
  let current=null, session=null, toastTimer=null, pendingFactor=1, practiceId=0, saved=true;
  document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
  $('practiceList').innerHTML=tasks.map((t,i)=>`<button class="practice" data-action="practice" data-id="${i}" aria-label="练习${t.name}">
    ${tile(i)}<span class="task-desc"><strong>${t.name}</strong><small>${t.description}</small></span><span class="play">${icon('play')}</span></button>`).join('');
  function notify(text) {
    clearTimeout(toastTimer);
    $('toast').textContent=text;$('toast').hidden=false;
    toastTimer=setTimeout(()=>$('toast').hidden=true,2700);
  }
  function page(id) {
    ['home','report','history'].forEach(k=>$(k).hidden=k!==id);
    $('homeTab').classList.toggle('active',id==='home');
    $('historyTab').classList.toggle('active',id==='history');
    window.scrollTo(0,0);
  }
  function modal(title,symbol,content,buttons='',locked=false) {
    popup.dataset.locked=String(locked);
    popup.innerHTML=`<div class="dialog-title"><h2 id="modalTitle">${icon(symbol)}${title}</h2>${locked?'':`<button class="smallbtn" data-action="close" aria-label="关闭">${icon('close')}</button>`}</div>
      <div class="dialog-body">${content}</div>${buttons?`<div class="actions end">${buttons}</div>`:''}`;
    if(!popup.open)popup.showModal();
    popup.scrollTop=0;
    popup.querySelector('.primary')?.focus({preventScroll:true});
  }
  const btn=(action,text,main=false,ico='')=>`<button class="${main?'primary':'secondary'}" data-action="${action}">${text}${ico?icon(ico):''}</button>`;
  const ok=btn('close','知道了',true);
  popup.addEventListener('cancel',e=>{if(popup.dataset.locked==='true')e.preventDefault();});
  popup.addEventListener('click',e=>{
    if(e.target!==popup || popup.dataset.locked==='true')return;
    const r=popup.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)popup.close();
  });
  function audioState() {
    const t=prefs.sound?'关闭音效':'开启音效';
    $('sound').innerHTML=icon(prefs.sound?'sound':'muted');$('sound').title=t;$('sound').setAttribute('aria-label',t);
  }
  function showConfig() {
    $('game').value=settings.game;
    $('dpi').value=settings.dpi;
    $('auto').checked=settings.auto;
    $('setup').elements.mode.value=settings.mode;
    $('low').value=settings.low.toFixed(3);$('high').value=settings.high.toFixed(3);
    update();
  }
  function update() {
    const dpi=Number($('dpi').value);
    if(dpi!==settings.dpi){settings.factor=1;settings.calibrated=false;}
    settings.game=$('game').value;settings.dpi=dpi;settings.auto=$('auto').checked;
    settings.mode=$('setup').elements.mode.value;
    $('badge').innerHTML=icon(settings.game==='valorant'?'focus':settings.game==='cs2'?'aim':'layers');
    if(settings.auto && dpi>=100 && dpi<=32000) {
      const [lo,hi]=E.autoRange(settings.game,dpi);
      $('low').value=lo.toFixed(3);$('high').value=hi.toFixed(3);
    }
    $('low').readOnly=$('high').readOnly=settings.auto;
    settings.low=E.round(Number($('low').value)); settings.high=E.round(Number($('high').value));

    const plan=E.plan(settings);
    $('groups').textContent=plan.total+' 组盲测';
    $('intro').textContent='通过'+(plan.items===6?'六':'三')+'项瞄准盲测，找到适合你的 FPS 灵敏度。';
    $('modeInfo').textContent={
      quick:'前 3 项 · 单轮初筛与细测，快速估计范围',
      standard:'全部 6 项 · 入围的 3 档反序复测，比较两轮均分',
      precision:'全部 6 项 · 两轮初筛，入围档位轮换顺序测 3 次'
    }[settings.mode];
    document.querySelectorAll('.practice').forEach((b,i)=>{
      b.classList.toggle('extra',i>=plan.items);
      b.title=i>=plan.items?'该项目在标准和精密测试中计分，点击可单独练习':'练习'+tasks[i].name;
    });

    $('time').textContent='约 '+modes[settings.mode].minutes+' 分钟';
    $('calibState').textContent=settings.calibrated?'已校准 · 系数 '+settings.factor.toFixed(3):'首次测试，建议先校准鼠标';
    $('error').hidden=true;
    if(!E.validate(settings))store('config',settings);
  }
  $('setup').addEventListener('input',e=>{
    if(e.target.id==='game')$('auto').checked=true;
    update();
  });
  ['low','high'].forEach(k=>{
    $(k).addEventListener('click',()=>{
      if($('auto').checked){$('auto').checked=false;update();}
      $(k).select();
    });
    $(k).addEventListener('blur',()=>{if(settings[k]>0)$(k).value=settings[k].toFixed(3);});
  });
  function valid() {
    update();
    const error=E.validate(settings);
    $('error').hidden=!error;$('error').textContent=error;
    if(error)$('error').scrollIntoView({block:'nearest'});
    return !error;
  }
  function config() {
    return {...settings, fov:settings.game==='apex'?prefs.apexFov:profiles[settings.game].fov};
  }
  function prefsDialog() {
    const toggle=(id,checked)=>`<label class="switch-label"><input id="${id}" type="checkbox" role="switch" aria-label="全屏测试" ${checked?'checked':''}><span></span></label>`;
    modal('偏好设置','settings',`
      <div class="pref-row">全屏测试${toggle('full',prefs.fullscreen)}</div>
      <div class="pref-row">准星颜色<div class="swatches">${colors.map((c,i)=>`<label><input type="radio" name="color" value="${c}" aria-label="${['薄荷绿','白色','天蓝色','亮黄色'][i]}" ${prefs.color===c?'checked':''}><span style="background:${c}"></span></label>`).join('')}</div></div>
      <div class="pref-row">准星形状<div class="line"><label><input name="shape" type="radio" value="cross" ${prefs.dot?'':'checked'}> 十字</label>　<label><input name="shape" type="radio" value="dot" ${prefs.dot?'checked':''}> 圆点</label></div></div>
      <div class="pref-row">准星大小<input id="size" aria-label="准星大小" type="range" min="3" max="10" value="${+prefs.size}"></div>
      <div class="sight-demo"><canvas width="96" height="48" id="demo"></canvas></div>
      ${settings.game==='apex'?`<label class="pref-row">Apex 水平视野（16:9）<span class="control"><input id="fov" type="number" min="70" max="130" step="0.01" value="${+prefs.apexFov}">°</span></label>`:''}
      <p>设置和历史成绩保存在程序旁的「用户数据」文件夹中。</p>`,btn('close','取消')+btn('save','保存设置',true));
    preview();
  }
  function getSight() {
    return {color:popup.querySelector('[name=color]:checked').value,dot:popup.querySelector('[name=shape]:checked').value==='dot',size:Number($('size').value)};
  }
  function preview() {
    const ctx=$('demo').getContext('2d');
    ctx.clearRect(0,0,96,48);
    arena.view.sight.call({ctx,w:96,h:48},getSight());
  }
  popup.addEventListener('input',()=>{if($('demo'))preview();});
  function guide() {
    modal('使用指南','book',`
      <h3>01　确认鼠标与游戏</h3><p>选择游戏，填入鼠标驱动里的 DPI。测试中保持同一档 DPI，建议先校准鼠标。仅测试常规腰射，不模拟开镜、后坐力或拉伸分辨率。</p>
      <h3>02　熟悉动作，再开始盲测</h3><p>先用单项练习热身。每组开头可以跟随红球适应新灵敏度，这段不计分。甩枪、微调可补枪，水平首发和横移点射每球只给一枪。两项跟枪都不用点击。按 Esc 可暂停，恢复后重做当前小项。</p>
      <h3>03　选择适合的测试</h3><p>快速模式只用前三项。标准模式测六项，入围三档反序复测。精密模式再加一轮反序初筛，入围三档轮换测试，保证每档都排过第一、第二、第三。阶段间可以休息。</p>
      <h3>04　核对推荐值</h3><p>报告会显示首发命中率、准星的偏差角度和各轮排名。前几档接近时，可以隔天从历史记录打开报告，复核原来的三档。保持鼠标、DPI 和坐姿一致。</p>
      <details><summary>游戏之间有什么区别？</summary><p>同样的游戏内数值，转动角度可能不同。无畏契约使用 0.07 的旋转系数、103° 水平视野。CS2 和 Apex 使用 0.022，16:9 水平视野预设为 106.26°。Apex 可在偏好设置调整视野。不同游戏的换算仅保持转一圈的移动距离相同。</p></details>
      <details><summary>如何计算得分？</summary><p>点击项目同时看每秒命中数、整体准确率和首发准确率。跟枪按准星停在球内的时间占比计分。无畏契约的六项权重依次为 20%、22%、10%、22%、16%、10%。不把初筛得分带进决赛。分差不足 3 分或不超过各轮分差的样本标准差时，标为接近。评分和阈值是本工具的设计，不能保证唯一最优值。</p></details>
      <details><summary>测量依据与隐私</summary><p>设计参考 NVIDIA 的 IEEE CoG 2022 灵敏度研究、2022 年 FPS 运动学研究和 2024 年昆士兰科技大学的复测研究。具体方法见项目说明。使用 Windows 原始鼠标输入，成绩只存本机。</p></details>`,ok);
  }
  function calib() {
    if(!Number.isInteger(settings.dpi) || settings.dpi<100 || settings.dpi>32000)return notify('请先填写有效的鼠标 DPI');
    modal('鼠标校准','ruler',`
      <p>用直尺或两个相距 <b>10 厘米</b> 的标记，核对鼠标实际移动量。当前为 ${settings.dpi} DPI。</p>
      <ol><li>点击下方按钮锁定鼠标，抬起鼠标放在起点。</li><li>水平向右平移 10 厘米，按实体尺确定终点。</li><li>保持鼠标静止，按 <kbd>空格</kbd> 完成。按 <kbd>Esc</kbd> 取消。</li></ol>
      <p>校准仅修正固定比例偏差，不能消除鼠标加速。${settings.calibrated?'当前系数 '+settings.factor.toFixed(3)+'。':''}</p>`,
      (settings.calibrated?btn('unCalib','清除校准'):btn('close','取消'))+btn('calibStart','开始校准',true,'arrow'));
  }
  function calibStart() {
    popup.close();
    arena.start({...config(),prefs,calibration:true},null,(reason,counts,raw)=>{
      if(reason==='pause')return notify('已退出校准');
      if(reason!=='calibrated')return modal('无法锁定鼠标','mouse','<p>请点击 SensLab 窗口，让它处于前台后再试。</p>',btn('close','关闭')+btn('calib','再试一次',true));
      const expected=settings.dpi*10/2.54;
      pendingFactor=expected/counts;
      if(counts<=0 || pendingFactor<.4 || pendingFactor>2.5) {
        return modal('请重新校准','ruler',`<p>检测到 ${counts} 个移动单位，与 ${settings.dpi} DPI 的理论值 ${Math.round(expected)} 差异过大。请核对 DPI，向右平移 10 厘米后按空格。</p>`,btn('close','取消')+btn('calib','重测',true));
      }
      modal('校准结果','ruler',`<p>检测到 ${counts} 个移动单位，理论值约 ${Math.round(expected)}。${raw?'已请求原始输入。':'未能确认原始输入，请留意系统加速。'}</p>
        <div class="highlight">建议校准系数 <b>${pendingFactor.toFixed(3)}</b></div>
        <p>${Math.abs(pendingFactor-1)>.08?'偏差较大，建议再次测量，确认 DPI 和距离无误。':'应用后，将用该系数修正鼠标转动角度。'}切换鼠标或设备后请重新校准。</p>`,
        btn('calib','重新测量')+btn('applyCalib','应用校准',true));
    });
  }

  let pending=null;
  function prep(recheck=false) {
    if(!recheck && !valid())return;
    let c=config();
    if(recheck) {
      const prev=E.summarize(current.config,current.results);
      const stored=current.config;
      c={...stored,mode:'precision',recheck:{values:prev.ranking.map(r=>r.sens),best:prev.best.sens,date:current.date}};
    }
    pending=c;
    const plan=E.plan(c),m=modes[c.mode];
    const sec=c.mode==='precision'&&!recheck?'初筛每项 6 秒，细测每项 9 秒':'每项 '+m.seconds+' 秒';
    modal(recheck?'复核入围三档':'准备开始','aim',`
      <div class="highlight">${profiles[c.game].name}　·　${c.dpi} DPI　·　${plan.total} 组　·　约 ${plan.minutes} 分钟</div>
      <p>${recheck?'沿用原报告的 DPI、视野和校准系数。原三档各测 3 次。':''}每组先适应 ${m.adapt} 秒，不计分。${sec}，请保持 DPI 不变。</p>
      <div class="instructions">${tasks.slice(0,plan.items).map((t,i)=>`<div>${tile(i)}<div><b>${t.name}</b><span>${t.tip}</span></div></div>`).join('')}</div>
      <p>开始后会锁定鼠标${prefs.fullscreen?'并进入全屏':''}。按 <kbd>Esc</kbd> 暂停，阶段之间可休息。</p>`,
      btn('close','返回')+btn('begin','开始盲测',true,'arrow'));
  }
  $('setup').addEventListener('submit',e=>{e.preventDefault();prep();});
  function practice(id,sens) {
    if(!valid())return;
    practiceId=id;
    const t=tasks[id];
    const value=sens??E.round(Math.sqrt(settings.low*settings.high));
    modal(t.name+'练习','focus',`
      <p>${t.tip}。练习 20 秒，成绩不计入正式测试。</p>
      <div class="practice-config">${tile(id)}<label>游戏内灵敏度<span class="control"><input aria-label="练习灵敏度" type="number" min="0.001" max="100" step=".001" value="${value.toFixed(3)}" id="practiceSens"></span></label></div>
      <p>${profiles[settings.game].name}　·　${settings.dpi} DPI　·　按 Esc 暂停</p>
      <p id="practiceError" class="error" hidden></p>`,btn('close','返回')+btn('practiceStart','开始练习',true,'arrow'));
  }
  function begin(practice=false) {
    const c=practice?config():pending;
    const value=practice?E.round(Number($('practiceSens').value)):0;
    if(practice && (value<.001 || value>100 || E.distance(c.game,c.dpi,value)<4 || E.distance(c.game,c.dpi,value)>180)) {
      $('practiceError').hidden=false;$('practiceError').textContent='请核对数值，转一圈的距离需在 4 至 180 厘米之间。';return;
    }
    session={config:c,plan:E.plan(c),practice,stage:0,index:0,task:practice?practiceId:0,parts:[],results:[],raw:true,seed:Math.floor(Math.random()*4294967296),
      sequence:practice?[value]:E.shuffle(c.recheck?.values??E.coarse(c.low,c.high))};
    run();
  }
  function spec() {
    const s=session;
    return {...s.config, prefs, practice:s.practice,task:s.task,stage:s.stage,group:s.results.length+1,groups:s.plan.total,items:s.plan.items,stageName:s.plan.rounds[s.stage].name,seconds:s.practice?20:s.plan.rounds[s.stage].seconds,
      sens:s.sequence[s.index],seed:s.seed+s.stage*12347,mirror:s.stage%2?-1:1};
  }
  function advance(part,raw) {
    const s=session;
    s.raw=s.raw && raw;
    s.parts.push(part);
    if(s.practice)return null;
    if(s.task+1<s.plan.items){s.task++;return spec();}
    s.results.push({stage:s.stage,sens:s.sequence[s.index],parts:s.parts,score:E.grade(s.config.game,s.parts)});
    s.index++;s.task=0;s.parts=[];
    return s.index<s.sequence.length?spec():null;
  }
  function run() {
    popup.close();
    arena.start(spec(),advance,finished);
  }
  function finished(reason) {
    const s=session;
    if(reason!=='complete') {
      const why={
        focus:'请先点击 SensLab 窗口，让它处于前台，再继续测试。',
        blocked:'鼠标没有成功锁定。请切回本程序，稍等片刻再试。',
        idle:'未检测到足够的鼠标移动或射击，请按说明完成本项。',
        lag:'检测到画面长时间停顿，本小项将重新计时。',
        pause:'已释放鼠标。继续后当前小项将重新计时。'
      };
      return modal(reason==='blocked'?'无法锁定鼠标':s.practice?'练习暂停':'测试暂停','mouse',`
        <p>${why[reason]}</p><div class="highlight">${s.practice?'单项练习':s.plan.rounds[s.stage].name+' · 第 '+(s.results.length+1)+' 组'}　/　${tasks[s.task].name}</div><p>${tasks[s.task].tip}。</p>`,
        btn('quit','退出')+btn('resume',reason==='blocked'?'重试':s.practice?'继续练习':'继续测试',true,'play'),true);
    }
    if(s.practice) {
      const p=s.parts[0],t=tasks[s.task];
      modal('练习完成','aim',`<p>${t.name}　·　${s.sequence[0].toFixed(3)}　·　20 秒</p>
        <div class="highlight">本次得分 <b>${p.score.toFixed(1)}</b> / 100</div>
        <p>${t.tracking?`准星在目标上停留了 ${(p.ratio*100).toFixed(1)}%，平均偏差 ${p.error.toFixed(2)}°。`:`命中 ${p.hits} / ${p.shots}，命中率 ${(p.accuracy*100).toFixed(1)}%${p.ms?'，平均耗时 '+Math.round(p.ms)+' ms':''}。`}</p>`,
        btn('again','再练一次')+btn('close','返回设置',true));
      return;
    }
    if(s.results.length===s.plan.total) {
      current={schema:2,seed:s.seed,config:s.config,results:s.results,raw:s.raw,date:Date.now()};
      records=[current,...records].slice(0,50);
      saved=store('records',records);
      session=null;
      showReport(current);
      return;
    }

    const old=s.plan.rounds[s.stage].name;
    s.sequence=E.nextStage(s.results,Math.random,s.config);
    s.index=0;s.stage++;
    const round=s.plan.rounds[s.stage];
    const note=round.screen?'再按相反顺序测试全部五档，用两轮平均分缩小范围。':
      s.stage===s.plan.screen?'现在比较初筛选出的三个档位。初筛分数不计入最终排名。':
      s.config.mode==='standard'?'以相反顺序复测刚才的三档。':'轮换三档的出场位置，比较不同轮次的表现。';
    modal(old+'完成','check',`
      <p>已完成 ${s.results.length} / ${s.plan.total} 组。放松一下手腕，准备好后再继续。</p>
      <div class="highlight">下一阶段　·　${round.name}　·　${round.count} 组</div>
      <p>${note}</p>`,btn('quit','退出测试')+btn('resume','继续测试',true,'arrow'),true);
  }
  function showReport(r) {
    current=r;
    $('report').innerHTML=window.Reports.report(r,saved);page('report');
  }
  function history() {
    $('history').innerHTML=window.Reports.history(records);page('history');
  }
  function repeat(narrow) {
    const c=current.config;
    settings={...c};delete settings.recheck;
    if(settings.game==='apex')prefs.apexFov=c.fov;
    if(narrow) {
      const best=E.summarize(c,current.results).best.sens;
      const lo=Math.ceil(E.distance(c.game,c.dpi,180)*1000)/1000;
      const hi=Math.floor(E.distance(c.game,c.dpi,4)*1000)/1000;
      settings.auto=false;settings.mode=c.mode==='precision'?'precision':'standard';
      settings.low=Math.max(lo,E.round(best*.82));settings.high=Math.min(hi,E.round(best*1.18));
      if(E.validate(settings)){settings.low=c.low;settings.high=c.high;}
    }
    page('home');showConfig();
    notify(narrow?'已填入建议复测区间，请确认后开始':'已恢复本次测试设置');
  }
  let deleteIndex=0;
  const actions={
    home:()=>page('home'),history, guide,close:()=>popup.close(),prefs:prefsDialog,
    sound:()=>{prefs.sound=!prefs.sound;audioState();store('prefs',prefs);if(prefs.sound)window.playFeedback();},
    reset:()=>{settings={...defaults};showConfig();notify('已恢复默认测试设置');},
    save:()=>{
      if($('fov')) {
        if(!$('fov').value || !$('fov').validity.valid) {
          $('fov').reportValidity();return;
        }
        prefs.apexFov=Number($('fov').value);
      }
      Object.assign(prefs,getSight(),{fullscreen:$('full').checked});
      store('prefs',prefs);popup.close();notify('偏好设置已保存');
    },
    dpiHelp:()=>modal('如何确认鼠标 DPI','mouse','<p>请在鼠标驱动中查看当前 DPI 档位并填入相同的整数。程序不会改动鼠标硬件的 DPI。Windows 指针速度与游戏内灵敏度都不等于 DPI。</p>',ok),
    rangeHelp:()=>modal('灵敏度范围','sliders',`<p>自动范围会根据游戏和 DPI 选择相同的物理转身距离，约为 20 至 82 厘米转一圈。当前以 ${settings.dpi} DPI 计算。</p><p>已知大致区间时，可以关闭自动范围，或直接点击上下限修改数值。范围内将先按等比例选取 5 档，细测不会超出此范围。</p>`,ok),
    calib,calibStart,unCalib:()=>{settings.factor=1;settings.calibrated=false;update();popup.close();notify('已清除校准');},
    applyCalib:()=>{settings.factor=pendingFactor;settings.calibrated=true;update();popup.close();notify('已应用校准');},
    practice:id=>practice(id),practiceStart:()=>begin(true),again:()=>practice(session.task,session.sequence[0]),
    begin:()=>begin(),resume:run,quit:()=>{
      if(session.practice || (!session.parts.length && !session.results.length)){actions.discard();return;}
      modal('确认退出测试？','info','<p>未完成的测试不会保存，退出会丢失本次进度。</p>',btn('discard','放弃本次')+btn('resume','继续测试',true),true);
    },
    discard:()=>{popup.close();session=null;},
    view:id=>showReport(records[id]),
    delete:id=>{deleteIndex=id;modal('删除这条记录？','trash','<p>本次测试的全部成绩将从本机移除，无法恢复。</p>',btn('close','取消')+btn('confirmDelete','确认删除',true));},
    confirmDelete:()=>{records.splice(deleteIndex,1);saved=store('records',records);popup.close();history();if(!saved)notify('暂时无法写入本地存储');},
    export:()=>window.Reports.download(current),
    copy:async()=>{
      const value=$('recommended').textContent;
      try{await navigator.clipboard.writeText(value);notify('已复制灵敏度 '+value);}
      catch{
        const range=document.createRange();range.selectNodeContents($('recommended'));
        getSelection().removeAllRanges();getSelection().addRange(range);
        notify('已选中，请按 Ctrl+C 复制');
      }
    },
    repeat:()=>repeat(false),narrow:()=>repeat(true),recheck:()=>prep(true)
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]');
    if(b && !arena.active)actions[b.dataset.action]?.(Number(b.dataset.id));
  });
  showConfig();audioState();
})();
