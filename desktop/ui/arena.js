(function () {
  'use strict';
  const E=window.SensEngine;
  const {tasks,profiles,modes,clamp,measure}=E;
  const $ = id => document.getElementById(id);
  const rad = Math.PI / 180;
  let context;
  function sound(freq=820, length=.045, volume=.045) {
    try {
      context ||= new AudioContext();
      if (context.state === 'suspended') context.resume();
      const osc=context.createOscillator(), gain=context.createGain(), t=context.currentTime;
      osc.type='sine';
      osc.frequency.setValueAtTime(freq,t);
      osc.frequency.exponentialRampToValueAtTime(freq*.72,t+length);
      gain.gain.setValueAtTime(volume,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      osc.connect(gain).connect(context.destination);
      osc.start(); osc.stop(t+length);
    } catch { /* Visual feedback is always available. */ }
  }

  // Draw a stationary, perspective-projected room. Angles are in degrees, +Y is up.
  class RangeView {
    constructor(canvas) {
      this.canvas=canvas;
      this.ctx=canvas.getContext('2d',{alpha:false});
      this.scenery=[];
      const line = (a,b,color,width=1) => this.scenery.push({ a,b,color,width });
      const rect = (x,y,w,h,z,color) => this.scenery.push({quad:[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],color});
      for (let i=-15;i<=15;i++) {
        const x=i*.245;
        line([x,-.5,.08],[x,-.5,1],'#455262',1);
        line([x,.56,.08],[x,.56,1],'#2b333d');
        rect(x,-.5,.245,.06,1,'#222c37');
        rect(x,-.44,.245,.007,1,'#8696a7');
        rect(x,-.433,.245,.933,1,i%2 ? '#36414e' : '#394451');
        rect(x,.5,.245,.06,1,'#242e3a');
        line([x,-.5,1],[x,.56,1],'#202b3790');
        if (i%3===1) rect(x+.018,.49,.198,.009,.999,'#b2c5d3');
        for (const y of [-.31,-.065,.18,.425]) {
          line([x,y,1],[x+.245,y,1],'#27333e99');
          line([x-.006,y,1],[x+.006,y,1],'#697885');
          line([x,y-.006,1],[x,y+.006,1],'#697885');
        }
        if (Math.abs(i)===3 || Math.abs(i)===6) {
          rect(x-.042,-.5,.084,1.06,.98,'#232c38');
          rect(x-.033,-.5,.066,1.06,.97,'#293543');
          rect(x-.004,-.36,.008,.78,.965,'#697987');
          rect(x-.004,-.325,.008,.24,.964,'#ff6157');
          rect(x-.004,.24,.008,.12,.964,'#ff6157');
          for(let j=0;j<4;j++)rect(x-.017,-.47+j*.022,.034,.01,.964,'#18212c');
        }
      }
      for(let i=1;i<=9;i++) {
        const z=i/10;
        line([-3,-.5,z],[3,-.5,z],'#43505f');
        line([-3,.56,z],[3,.56,z],'#303b46');
      }
      for(const side of [-1,1]) {
        for (const x of [.48,.5]) line([x*side,-.5,.1],[x*side,-.5,1],'#91a2b450',2);
        for(let j=0;j<10;j++) {
          const z=.32+.068*j;
          line([.74*side,-.5,z],[.74*side,-.5,z+.037],'#e35052',3);
        }
      }
    }
    resize(fov) {
      this.w=innerWidth; this.h=innerHeight;
      const dpr=Math.min(2,devicePixelRatio || 1);
      this.canvas.width=Math.round(this.w*dpr); this.canvas.height=Math.round(this.h*dpr);
      this.ctx.setTransform(dpr,0,0,dpr,0,0);
      this.focal=this.w/(2*Math.tan(fov*rad/2));
      const c=this.ctx;
      const shade=c.createRadialGradient(this.w/2,this.h*.43,0,this.w/2,this.h/2,Math.max(this.w,this.h)*.64);
      shade.addColorStop(0,'#879cb518'); shade.addColorStop(.64,'#07101e2a');shade.addColorStop(1,'#02060fd9');
      this.shade=shade;
    }
    project(x,y,z) {
      const side=x*this.cy-z*this.sy, forward=x*this.sy+z*this.cy;
      const up=y*this.cp-forward*this.sp;
      const k=this.focal/Math.max(.025, forward*this.cp+y*this.sp);
      return [this.w/2+side*k, this.h/2-up*k];
    }
    background(yaw,pitch) {
      const c=this.ctx,w=this.w,h=this.h;
      this.sy=Math.sin(yaw*rad);this.cy=Math.cos(yaw*rad);
      this.sp=Math.sin(pitch*rad);this.cp=Math.cos(pitch*rad);
      const horizon=clamp(h*.5+this.focal*Math.tan(pitch*rad),0,h);
      c.fillStyle='#1b232e'; c.fillRect(0,0,w,horizon);
      c.fillStyle='#283441'; c.fillRect(0,horizon,w,h-horizon);
      for (const s of this.scenery) {
        c.beginPath();
        if (s.quad) {
          for(const p of s.quad)c.lineTo(...this.project(...p));
          c.closePath();
          c.fillStyle=s.color;c.fill();
        } else {
          c.moveTo(...this.project(...s.a)); c.lineTo(...this.project(...s.b));
          c.strokeStyle=s.color;c.lineWidth=s.width;c.stroke();
        }
      }
      c.fillStyle=this.shade;c.fillRect(0,0,w,h);
    }
    ball(target,radius,held,fx) {
      const c=this.ctx, w=this.w, h=this.h;
      const t=target.x*rad, p=target.y*rad;
      const [x,y]=this.project(Math.sin(t)*Math.cos(p), Math.sin(p), Math.cos(t)*Math.cos(p));
      const r=Math.tan(radius*rad)*Math.hypot(this.focal,x-w/2,y-h/2);
      const dx=x-w/2,dy=y-h/2;
      if(Math.abs(dx)>w*.475 || Math.abs(dy)>h*.42) {
        const k=Math.min(w*.45/Math.abs(dx),h*.37/Math.abs(dy));
        c.save();c.translate(w/2+k*dx,h/2+k*dy);c.rotate(Math.atan2(dy,dx));
        c.fillStyle='#ff5963';c.beginPath();c.moveTo(14,0);c.lineTo(-3,-9);c.lineTo(-3,9);c.fill();c.restore();
      }
      if(x<-r || x>w+r || y<-r || y>h+r)return;
      const gradient=c.createRadialGradient(x-.32*r,y-.44*r,0,x,y,r);
      gradient.addColorStop(0,held?'#e2ffed':'#ffaba1');
      gradient.addColorStop(.42,held?'#43edb7':'#ff4752');
      gradient.addColorStop(1,held?'#00967d':'#c81530');
      c.fillStyle=gradient;
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
      c.strokeStyle=held?'#94ffe3':'#ff878a';c.lineWidth=1.2;c.stroke();
      if(fx) {
        c.beginPath();c.arc(x,y,r+4,0,Math.PI*2);
        c.strokeStyle=held?'#62ffc5b0':'#fff3';c.lineWidth=1.5;c.stroke();
      }
    }
    sight(prefs,fx) {
      const c=this.ctx;
      c.save();c.translate(this.w/2,this.h/2);
      if(fx && fx.age<.16) {
        const a=fx.age/.16;
        c.globalAlpha=1-a;
        c.strokeStyle=fx.hit?'white':'#ff6671';c.lineWidth=2;
        for(let i=0;i<4;i++) {
          const v=9+6*a;
          c.beginPath();c.moveTo(v,v);c.lineTo(v+5,v+5);c.stroke();c.rotate(Math.PI/2);
        }
        c.globalAlpha=1;
      }
      const size=prefs.size;
      if(prefs.dot) {
        c.fillStyle='#091019df';c.beginPath();c.arc(0,0,size/4+1.1,0,Math.PI*2);c.fill();
        c.fillStyle=prefs.color;c.beginPath();c.arc(0,0,size/4,0,Math.PI*2);c.fill();
      } else {
        for(let i=0;i<4;i++) {
          c.fillStyle='#08101cc9';c.fillRect(2,-2,size+2,4);
          c.fillStyle=prefs.color;c.fillRect(3,-1,size,2);
          c.rotate(Math.PI/2);
        }
      }
      c.restore();
    }
    calibrate(counts,dpi) {
      const c=this.ctx,w=this.w,h=this.h;
      c.fillStyle='#10141b'; c.fillRect(0,0,w,h);
      const max=Math.min(w*.7,700), fraction=counts*2.54/dpi/10;
      c.save();c.translate(w/2-max/2,h/2);
      for (let i=0;i<=100;i++) {
        c.fillStyle=i%10?'#4a5562':'#a8b4c5';
        c.fillRect(i*max/100,-8,1,i%10?9:17);
      }
      c.fillStyle='#ff4856';c.fillRect(0,21,max*clamp(fraction,0,1),5);
      c.textAlign='center';c.fillStyle='white';c.font='bold 30px "Microsoft YaHei",sans-serif';
      c.fillText('向右平移鼠标 10 厘米',max/2,-90);
      c.fillStyle='#b9c1ce';c.font='16px "Microsoft YaHei",sans-serif';
      c.fillText('用实体尺测量，到刻度后按空格确认',max/2,-48);
      c.font='18px Consolas,monospace';c.fillText(counts+' counts',max/2,72);
      c.restore();
    }
  }

  class Arena {
    constructor() {
      this.canvas=$('rangeCanvas');
      this.view=new RangeView(this.canvas);
      this.active=false;
      this.host=window.chrome.webview;
      this.host.addEventListener('message',({data})=>{
        if(!this.active)return;
        if(data==='ready' && !this.locked)this.begin();
        else if(data==='pause' || data==='blocked' || data==='focus')this.end(data);
        else if(this.locked && Array.isArray(data)) {
          this.move({movementX:data[0],movementY:data[1]});
          if(data[2])this.shoot();
        }
      });
      this.tick=this.tick.bind(this);
      document.addEventListener('keydown',e=>{
        if(!this.active)return;
        if(e.key==='Escape')this.end('pause');
        else if(e.code==='Space' && this.locked) {
          e.preventDefault();
          this.end(this.spec.calibration?'calibrated':'pause');
        }
      });
      this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
      window.addEventListener('blur',()=>{if(this.locked)this.end('pause');});
      document.addEventListener('visibilitychange',()=>{if(this.active && document.hidden)this.end('pause');});
      window.addEventListener('resize',()=>{ if(this.active)this.view.resize(this.spec.fov); });
    }
    start(spec,advance,finish) {
      this.spec=spec;this.advance=advance;this.finish=finish;

      this.active=true;this.locked=false;this.raw=true;this.counts=0;
      $('arena').hidden=false;
      document.body.classList.add('playing');
      this.view.resize(spec.fov);
      this.view.background(0,0);
      this.canvas.focus({preventScroll:true});
      if (spec.prefs.sound) sound(580,.03,.023);
      this.timeout=setTimeout(()=>{if(this.active && !this.locked)this.end('blocked');},7000);
      this.host.postMessage(spec.prefs.fullscreen && !spec.calibration?'full':'start');
    }
    begin() {
      clearTimeout(this.timeout);this.locked=true;
      this.view.resize(this.spec.fov);
      $('arena').classList.toggle('calibrating',!!this.spec.calibration);
      $('inputText').textContent='RAW INPUT';
      if(this.spec.calibration) {
        $('hint').textContent='先准备好尺子，按实际移动距离确认';
      } else this.reset(true);
      this.last=performance.now();
      this.frame=requestAnimationFrame(this.tick);
    }

    reset(first,afterWarmup=false) {
      const s=this.spec, t=tasks[s.task];
      this.yaw=0;this.pitch=0;this.elapsed=0;this.fx=null;
      this.adapting=!afterWarmup && !s.practice && s.task===0;
      this.wait=first && s.practice?2:1.25;
      this.phase=this.adapting?'adapt':'ready';
      this.stats={shots:0,hits:0,acquire:0,travel:0,on:0,error:0,first:0,firstHits:0,firstTime:0,firstError:0,
        over:0,under:0,turns:0,recovered:0,reacquire:0,frames:0,maxFrame:0};
      this.since=0;this.lastShot=-1;this.turn=null;this.streak=0;
      this.nextBall=E.clicks(s.seed,s.task,s.mirror);
      this.path=E.reversals(s.seed,s.mirror);
      this.spawn();
      this.step=profiles[s.game].yaw*s.sens*s.factor;
      $('stageText').textContent=s.practice?'单项练习':s.stageName+'  ·  '+(s.task+1)+' / '+s.items;
      $('taskText').textContent=this.adapting?'适应新灵敏度':t.name;
      $('groupsText').textContent=s.practice?'练习灵敏度':'第 '+s.group+' / '+s.groups+' 组';
      $('hint').textContent=this.adapting?'先跟随红球适应手感，此时不计分':t.tip;
      $('inputText').textContent='RAW INPUT'+(s.factor!==1?' · 已校准':'');
      $('count').textContent='';
      this.updateScore();
      this.lastNumber=null;
      this.updateTime();
    }
    spawn() {
      this.first=true;this.startX=this.yaw;this.startY=this.pitch;
      this.base=this.nextBall();
      this.target=this.spec.task===2?E.moving(0,this.spec.stage,this.spec.mirror):
        this.spec.task===5?this.path(0):this.base;
    }
    updateTime() {
      const length=this.adapting?modes[this.spec.mode].adapt:this.spec.seconds;
      $('timerText').textContent=(Math.max(0,Math.ceil((length-this.elapsed)*10))/10).toFixed(1);
      $('progressValue').style.transform='scaleX('+Math.max(0,1-this.elapsed/length)+')';
    }
    updateScore() {
      const {spec:s, stats:a}=this;
      $('scoreText').textContent=this.adapting?'不计分':s.practice?s.sens.toFixed(3):tasks[s.task].tracking?
        '跟枪 '+(this.elapsed?Math.round(a.on/this.elapsed*100):0)+'%':'命中 '+a.hits+' / '+a.shots;
    }
    move(e) {
      if(!this.locked)return;
      if(this.spec.calibration){this.counts+=e.movementX;return;}
      if(this.phase==='ready')return;
      const dx=e.movementX*this.step,dy=e.movementY*this.step;
      this.stats.travel+=Math.hypot(dx,dy);
      this.yaw=clamp(this.yaw+dx,-54,54);
      this.pitch=clamp(this.pitch-dy,-29,29);
    }
    error() {
      const a=(this.target.y-this.pitch)*rad/2,b=(this.target.x-this.yaw)*rad/2;
      const h=Math.sin(a)**2+Math.cos(this.pitch*rad)*Math.cos(this.target.y*rad)*Math.sin(b)**2;
      return 2*Math.asin(Math.sqrt(clamp(h,0,1)))/rad;
    }
    shoot() {
      if(!this.locked || this.spec.calibration || this.phase!=='play' || tasks[this.spec.task].tracking)return;
      const s=this.spec,t=tasks[s.task],a=this.stats;
      const time=this.elapsed+Math.max(0,performance.now()-this.last)/1000;
      if(time>=s.seconds || time-this.since<.06 || time-this.lastShot<.06)return;
      this.lastShot=time;
      const err=this.error(),hit=err<=t.radius;
      a.shots++;
      if(this.first) {
        a.first++;
        if(hit)a.firstHits++;
        a.firstError+=err;
        a.firstTime+=1000*(time-this.since);
        if(!hit && s.task!==4) {
          const dx=this.target.x-this.startX,dy=this.target.y-this.startY;
          const projection=((this.yaw-this.target.x)*dx+(this.pitch-this.target.y)*dy)/Math.max(.01,Math.hypot(dx,dy));
          if(projection>t.radius)a.over++;
          if(projection< -t.radius)a.under++;
        }
        this.first=false;
      }
      this.fx={hit,age:0};
      if(hit) {a.hits++;a.acquire+=1000*(time-this.since);}
      if(hit || t.single) {this.since=time;this.spawn();}
      if(s.prefs.sound)sound(hit?1060:185,hit?.058:.035);
      this.updateScore();
    }
    follow(step) {
      const a=this.stats,s=this.spec;
      if(s.task===5) {
        const next=this.path(this.elapsed);
        if(next.segment!==this.target.segment) {
          this.turn=next.turn;this.streak=0;a.turns++;
        }
        this.target=next;
      } else this.target=E.moving(this.elapsed,s.stage,s.mirror);
      const err=this.error(),hit=err<=tasks[s.task].radius;
      a.on+=hit?step:0;
      a.error+=step*err;
      if(this.turn!=null){
        this.streak=hit?this.streak+step:0;
        if(this.streak>=.08) {
          a.recovered++;
          a.reacquire+=Math.max(0,this.elapsed-this.turn-this.streak)*1000;
          this.turn=null;
        }
      }
      this.updateScore();
    }
    tick(now) {
      if(!this.locked)return;
      const dt=Math.max(0,(now-this.last)/1000);
      this.last=now;
      const s=this.spec;
      if(s.calibration) this.view.calibrate(this.counts,s.dpi);
      else {
        if(dt>.20 && this.phase==='play')return this.end('lag');
        if(this.adapting) {
          this.elapsed+=dt;
          this.target=E.moving(this.elapsed,0,s.mirror);
          this.updateTime();
          if(this.elapsed>=modes[s.mode].adapt)this.reset(false,true);
        } else if(this.phase==='ready') {
          this.wait-=dt;
          const n=Math.ceil(this.wait);
          if(this.lastNumber!==n) {
            $('count').textContent=n>0?n:'';
            this.lastNumber=n;
            if(s.prefs.sound)sound(n>0?430:850,.065,.04);
          }
          if(this.wait<=0)this.phase='play';
        } else {
          const step=Math.min(s.seconds-this.elapsed,dt);
          this.elapsed+=step;
          this.stats.frames++;this.stats.maxFrame=Math.max(this.stats.maxFrame,step*1000);
          if(this.fx)this.fx.age+=dt;
          if(tasks[s.task].tracking)this.follow(step);
          if(s.task===4)this.target=E.strafe(this.base,Math.max(0,this.elapsed-this.since));
          this.updateTime();
          if(this.elapsed>=s.seconds-1e-8) {
            if(this.stats.travel<2 || (!tasks[s.task].tracking && !this.stats.shots))return this.end('idle');
            const part=measure(s.task,this.stats,s.seconds);
            Object.assign(part,{seconds:s.seconds,fps:Math.round(this.stats.frames/s.seconds),maxFrame:this.stats.maxFrame});
            const next=this.advance(part,true);
            if(!next)return this.end('complete');
            this.spec=next;
            this.reset(false);
          }
        }
        this.view.background(this.yaw,this.pitch);
        if(this.phase!=='ready') {
          const t=this.adapting?tasks[2]:tasks[this.spec.task];
          this.view.ball(this.target,t.radius,t.tracking && this.error()<=t.radius,t.tracking);
          this.view.sight(s.prefs,this.fx);
        }
      }
      this.frame=requestAnimationFrame(this.tick);
    }
    end(reason) {
      if(!this.active)return;
      this.active=false;this.locked=false;
      if(this.host)this.host.postMessage('release');
      clearTimeout(this.timeout);cancelAnimationFrame(this.frame);
      $('arena').hidden=true;
      document.body.classList.remove('playing');
      if(this.spec.prefs.sound && reason==='complete')sound(650,.18);
      this.finish(reason,this.counts,this.raw);
    }
  }
  window.Arena=Arena;
  window.playFeedback=sound;
})();
