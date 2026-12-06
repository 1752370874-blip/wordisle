(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WordIsleCurve=api;})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  // 自适应 FSRS-4.5 间隔重复调度器（向后兼容旧版 curve v1/v2 字段与阶段图表）
  const days=[1,2,4,7,15,30,60];
  const minutes=days.map(day=>day*1440);
  const labels=days.map(day=>'约 '+day+' 天');
  const MIN=60000,DAY=86400000;
  const W=[0.4072,1.1829,3.1262,15.4722,7.2102,0.5316,1.0651,0.0234,1.616,0.1544,1.0824,1.9813,0.0953,0.2975,2.2042,0.2407,2.9466,0.5034,0.6567];
  const DECAY=-0.5,FACTOR=19/81,RETENTION=0.9,MAX_INTERVAL=180;

  function clamp(v,lo,hi){return Math.min(hi,Math.max(lo,v));}
  function retrievability(elapsedDays,stability){
    if(!(stability>0))return 0;
    return Math.pow(1+FACTOR*Math.max(0,elapsedDays)/stability,DECAY);
  }
  function intervalDays(stability,retention=RETENTION){
    const target=Number.isFinite(retention)?clamp(retention,0.8,0.97):RETENTION;
    const raw=(stability/FACTOR)*(Math.pow(target,1/DECAY)-1);
    return clamp(Math.round(raw*10)/10,1,MAX_INTERVAL);
  }
  function initDifficulty(rating){
    return clamp(W[4]-Math.exp(W[5]*(rating-1))+1,1,10);
  }
  function nextDifficulty(d,rating){
    const d0=initDifficulty(3);
    const next=d-W[6]*(rating-3);
    return clamp(W[7]*d0+(1-W[7])*next,1,10);
  }
  function recallStability(d,s,r,rating){
    const hardPenalty=rating===2?W[15]:1;
    const easyBonus=rating===4?W[16]:1;
    return Math.max(0.1,s*(1+Math.exp(W[8])*(11-d)*Math.pow(s,-W[9])*(Math.exp((1-r)*W[10])-1)*hardPenalty*easyBonus));
  }
  function forgetStability(d,s,r){
    return Math.max(0.1,W[11]*Math.pow(d,-W[12])*(Math.pow(s+1,W[13])-1)*Math.exp((1-r)*W[14]));
  }
  function stageFromInterval(intervalDays){
    if(!(intervalDays>0))return -1;
    let stage=-1;
    for(let i=0;i<days.length;i++)if(intervalDays>=days[i]*0.85)stage=i;
    if(intervalDays>=days[days.length-1]*1.5)return days.length;
    return stage;
  }
  function stageOf(st){
    if(!st||st.s==='new')return -1;
    if(st.fsrs&&Number.isFinite(st.fsrs.s))return stageFromInterval(Number(st.iv)||st.fsrs.s);
    if(st.curve?.version===2&&Number.isInteger(st.curve.stage)&&st.curve.stage>=-1&&st.curve.stage<=days.length)return st.curve.stage;
    if(st.curve?.version===1)return Math.min(days.length,Math.max(-1,(Number(st.curve.stage)||0)-3));
    if(st.s==='learning')return -1;
    return stageFromInterval(Math.max(0,Number(st.iv)||0));
  }
  function seedFsrs(st){
    if(st?.fsrs&&Number.isFinite(st.fsrs.s)&&Number.isFinite(st.fsrs.d))return st.fsrs;
    const prevIv=Math.max(0,Number(st?.iv)||0);
    if(!st||st.s==='new'||prevIv<=0)return null;
    const lapses=Math.max(0,Number(st.lapses)||0);
    const ease=Number(st.ease)||2.5;
    const d=clamp(5.5+(2.5-ease)*2.5+lapses*0.35,1,10);
    return {v:1,s:Math.max(0.5,prevIv),d,lastReview:Number(st.last)||0};
  }
  function plan(st,verdict,now=Date.now(),retention=RETENTION){
    st=st||{};
    const rating=verdict==='again'?1:verdict==='hard'?2:verdict==='easy'?4:3;
    const due=Number(st.due)||0;
    const existing=seedFsrs(st);
    // 提前练习只记录证据，既不跳级也不推迟已安排的到期时间
    const hold=(verdict==='good'||verdict==='easy')&&due>now&&st.s&&st.s!=='new'&&existing;
    if(hold){
      const iv=Number(st.iv)>0?Number(st.iv):Math.max(0,due-now)/DAY;
      const stage=stageFromInterval(iv);
      return {
        fsrs:existing,
        curve:{version:3,stage,anchor:st.curve?.anchor||now,lastAdvance:st.curve?.lastAdvance||st.last||now},
        due,iv,s:st.s||'learning'
      };
    }

    let s,d,next,interval;
    if(!existing){
      s=W[rating-1];
      d=initDifficulty(rating);
      if(rating===1){next=now+5*MIN;interval=5/1440;}
      else if(rating===2){next=now+10*MIN;interval=10/1440;}
      else{interval=intervalDays(s,retention);next=now+interval*DAY;}
    }else{
      const elapsed=Math.max(0,(now-(existing.lastReview||st.last||now))/DAY);
      const r=retrievability(elapsed,existing.s);
      d=nextDifficulty(existing.d,rating);
      if(rating===1){
        s=Math.min(existing.s,forgetStability(d,existing.s,r));
        next=now+5*MIN;interval=5/1440;
      }else if(rating===2){
        s=recallStability(d,existing.s,r,2);
        // 保持模糊词短期巩固习惯：10 分钟后回炉，同时保留 FSRS 难度与稳定性衰减
        next=now+10*MIN;interval=10/1440;
      }else{
        s=recallStability(d,existing.s,r,rating);
        interval=intervalDays(s,retention);
        next=now+interval*DAY;
      }
    }
    const stage=rating<=2?-1:stageFromInterval(interval);
    const state=rating<=2?'learning':interval>=30?'mastered':stage<1?'learning':'review';
    const fsrs={v:1,s:Math.round(s*1000)/1000,d:Math.round(d*1000)/1000,lastReview:now};
    const curve={version:3,stage,anchor:now,lastAdvance:now};
    return {fsrs,curve,due:next,iv:interval,s:state,...(rating<=2?{chopped:false}:{})};
  }
  return {days,minutes,labels,stageOf,plan,retrievability,intervalDays};
});
