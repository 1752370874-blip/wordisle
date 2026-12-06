'use strict';
const ProductFlow=(()=>{
  const help=new Map();let catalog=null,catalogSource=[],restoredNotice='';
  const pending=()=>!!session&&session.idx<session.words.length;
  function getCatalog(){const decks=allDecks();if(!catalog||decks.length!==catalogSource.length||decks.some((d,i)=>d!==catalogSource[i]?.deck||d.words!==catalogSource[i]?.words)){catalog=new Map();catalogSource=decks.map(d=>({deck:d,words:d.words}));for(const d of decks)for(const w of d.words){const key=d.id+'::'+w.w;catalog.set(key,{...w,deck:d.id,key});}}return catalog;}
  function restore(){if(!store.learningSession)return;const decoded=WordIsleCheckpoint.decode(store.learningSession,getCatalog());if(decoded){session=decoded;memoryFilter=decoded.filter;restoredNotice='上次的学习进度已保留，接着学就好。';}else{store.learningSession=null;restoredNotice='上次的临时进度暂不可恢复，已学记录会继续保留。';}}
  function capture(){if(pending()){const input=state.view==='study'?document.querySelector('#answer'):null;if(input&&!input.disabled)session.typed=input.value;store.learningSession=WordIsleCheckpoint.encode(session,session.typed,memoryFilter);}else store.learningSession=null;}
  function begin(){restoredNotice='';session.productId=crypto.randomUUID();session.startedAt=Date.now();capture();save();}
  function start(){restoredNotice='';if(pending()){go('study');return;}const words=buildQueue().slice(0,10);if(!words.length){go('wrong');return;}startSession(store.settings.practice,{words});}
  function pause(){const unfinished=pending();capture();go('home');save();if(unfinished)toast('这一轮已暂存，下次接着学');}
  function resetRound(){if(typeof clearAutoAdvance==='function')clearAutoAdvance();if(window.LiquidHarmonyFX?.cancelTransition)window.LiquidHarmonyFX.cancelTransition();if(typeof stopSpeak==='function')stopSpeak();const hadPending=pending();restoredNotice='';session=null;store.learningSession=null;save();return hadPending;}
  function saved(ok){const el=document.querySelector('#productSaveStatus');if(!el)return;el.textContent=ok?'进度已保存':'保存未完成，请稍后重试';el.classList.toggle('is-error',!ok);}
  function currentBook(){const ids=store.settings.deckIds||[];return ids.length===1?deckById(ids[0]):null;}
  function recentWords(){return memoryTrackedWords().filter(w=>(stOf(w.key)?.last||0)>0).sort((a,b)=>(stOf(b.key).last||0)-(stOf(a.key).last||0)).slice(0,10);}
  function readingMatch(words=recentWords()){
    const wanted=new Set(words.map(w=>norm(w.w)).filter(w=>/^[a-z][a-z'-]+$/.test(w)));if(!wanted.size)return null;
    let best=null;for(const article of allReadings()){if(!Array.isArray(article.paragraphs))continue;for(const paragraph of article.paragraphs){if(typeof paragraph!=='string')continue;const tokens=new Set((paragraph.toLowerCase().match(/[a-z]+(?:['’-][a-z]+)*/g)||[]));const matches=[...wanted].filter(w=>tokens.has(w));if(matches.length&&(!best||matches.length>best.matches.length))best={id:article.id,title:article.title,paragraph:paragraph.slice(0,350),matches};}}
    return best;
  }
  function readingHtml(words){const match=readingMatch(words);if(!match)return '<div class="product-reading"><div><span class="product-kicker">学以致用</span><h3>换个语境，记得更牢</h3><p>去读一小段英文，看看熟悉的词怎样被使用。</p></div><button class="btn" data-act="goto" data-view="readings">去阅读</button></div>';
    return '<div class="product-reading"><div><span class="product-kicker">从背词到读懂</span><h3>'+esc(match.title)+'</h3><p>这段文章里出现了 '+match.matches.slice(0,5).map(w=>'<b>'+esc(w)+'</b>').join('、')+'</p><blockquote>'+esc(match.paragraph)+(match.paragraph.length===350?'…':'')+'</blockquote></div><button class="btn" data-product-action="reading" data-reading-id="'+esc(match.id)+'">在文章里再遇见</button></div>';
  }
  const poeticSpecimens=[
    {w:'serendipity',p:'/ˌser.ənˈdɪp.ə.ti/',pos:'n.',m:'不期而遇的美好；意外发现珍宝的机缘',e:'Finding this quiet island of words felt like pure serendipity.'},
    {w:'luminous',p:'/ˈluː.mɪ.nəs/',pos:'adj.',m:'熠熠生辉的；明澈动人的',e:'Morning sunlight cast a luminous sheen across the harbor.'},
    {w:'eloquence',p:'/ˈel.ə.kwəns/',pos:'n.',m:'雄辩；优雅而富有感染力的表达',e:'Her quiet eloquence turned a complex idea into crystal clarity.'},
    {w:'ephemeral',p:'/ɪˈfem.ər.əl/',pos:'adj.',m:'朝生暮死的；转瞬即逝的',e:'Autumn twilight is brief and ephemeral, yet deeply memorable.'},
    {w:'halcyon',p:'/ˈhæl.si.ən/',pos:'adj.',m:'宁静祥和的；黄金般美好的',e:'We recalled those halcyon mornings spent reading by the sea.'},
    {w:'ethereal',p:'/ɪˈθɪə.ri.əl/',pos:'adj.',m:'轻盈空灵的；超凡脱俗的',e:'An ethereal mist drifted gently over the distant hills.'},
    {w:'lucid',p:'/ˈluː.sɪd/',pos:'adj.',m:'清晰明了的；透彻优雅的',e:'A single lucid sentence can illuminate an entire chapter.'},
    {w:'resilient',p:'/rɪˈzɪl.jənt/',pos:'adj.',m:'具韧性的；从容复原的',e:'Steady daily habits build a calm and resilient mind.'}
  ];
  let specimenStep=0;
  function heroSpecimen(){
    const q=buildQueue();
    const pool=[];
    if(pending()&&currentWord())pool.push({tag:'IN PROGRESS',item:currentWord()});
    for(const w of q.slice(0,5)){
      if(!pool.some(x=>x.item.w===w.w))pool.push({tag:'NEXT IN QUEUE',item:w});
    }
    const dayShift=(new Date().getDate()+new Date().getMonth())%poeticSpecimens.length;
    for(let i=0;i<poeticSpecimens.length;i++){
      const p=poeticSpecimens[(dayShift+i)%poeticSpecimens.length];
      if(!pool.some(x=>x.item.w===p.w))pool.push({tag:'DAILY LEXICON',item:p});
    }
    const chosen=pool[specimenStep%pool.length];
    const pick=chosen.item;
    const raw=String(pick.m||'').trim();
    const posMatch=raw.match(/^([a-z]+\.)\s*(.*)$/i);
    const ex=String(pick.e||'').trim();
    return {
      tag:chosen.tag,
      w:pick.w,
      p:pick.p||'',
      pos:posMatch?posMatch[1]:(pick.pos||''),
      m:posMatch?posMatch[2]:raw,
      e:ex.length>92?ex.slice(0,89)+'…':ex
    };
  }
  function home({due,avail,quota,today,dailyNew,practice,modes,quizReady}){
    const book=currentBook(),progress=book?bookProgress(book):null,name=AccountSession.profile?.displayName||'旅人',hasWork=due>0||avail>0&&quota>0,done=Math.min(dailyNew,today.new||0),pct=Math.round(done/dailyNew*100),active=pending();
    const spec=heroSpecimen();
    const message=active?'上次停留在第 '+Math.min(session.idx+1,session.words.length)+' / '+session.words.length+' 词，已完成记录均已妥善保留。':due?'今日建议先温习 '+due+' 个到期词汇，再循序开启新词。':hasWork?'日积月累，今日尚可研习 '+Math.min(avail,quota)+' 个新词。':'今日词汇计划已圆满达成，可阅读外刊或从容休憩。';
    return '<section class="product-today"><div class="product-today-copy"><span class="product-kicker">✦ '+esc(todayLabel())+' · '+esc(name)+'的词屿</span><h2>'+(active?'续接上次，从容精进。':hasWork?'静心研词，日有所进。':'今日所习，皆成底气。')+'</h2><p>'+message+'</p><div class="product-today-actions"><button class="btn primary product-main-action" data-product-action="'+(hasWork||active?'start':'reading-home')+'">'+(active?'继续本轮研修':hasWork?'开始今日研修':'阅读精选外刊')+youthIcon('arrow')+'</button><span>'+(active?'本轮进度已自动暂存':hasWork?'每组至多 10 词 · 到期复习优先':'遗忘曲线将自动安排下次复习')+'</span></div>'+(restoredNotice?'<small class="product-restore">'+esc(restoredNotice)+'</small>':'')+'</div><div class="product-today-art"><div class="lux-specimen"><div class="lux-specimen-head"><span>✦ '+esc(spec.tag)+'</span><span>WORDISLE</span></div><div class="lux-specimen-word">'+esc(spec.w)+'</div>'+(spec.p?'<div class="lux-specimen-phon">'+esc(spec.p)+'</div>':'')+'<div class="lux-specimen-meaning">'+(spec.pos?'<i>'+esc(spec.pos)+'</i>':'')+esc(spec.m)+'</div>'+(spec.e?'<div class="lux-specimen-quote">“'+esc(spec.e)+'”</div>':'')+'<div class="lux-specimen-foot"><button type="button" class="lux-specimen-next" data-product-action="next-specimen" title="切换下一张词签">换一词 ↻</button><button type="button" class="lux-specimen-speak" data-product-action="speak-specimen" data-word="'+esc(spec.w)+'">聆听发音</button></div></div></div></section>'+
      '<section class="product-overview" aria-label="今天的学习进度"><div class="product-goal"><div class="product-ring" style="--progress:'+pct+'%"><span>'+pct+'<small>%</small></span></div><div><span>今日新词</span><b>'+done+' <small>/ '+dailyNew+' 词</small></b></div></div><div><span>待复习</span><b>'+due+' <small>词</small></b></div><div><span>今日已复习</span><b>'+(today.review||0)+' <small>次</small></b></div><div><span>连续研修</span><b>'+streak()+' <small>天</small></b></div></section>'+
      '<section class="panel product-book"><div class="product-book-row"><span class="product-book-cover">'+youthIcon('decks')+'</span><div><span class="product-kicker">当前词书</span><h3>'+esc(book?book.name:'词书组合 · '+activeDeckList().length+' 本')+'</h3><p>'+(progress?'已学 '+progress.learned+' / '+book.words.length+' 词':'保留当前选定的词书范围')+' · '+esc(PRACTICE[practice].title)+'</p></div><button class="btn ghost small" data-product-action="plan">调整计划</button></div><details id="productPlan"><summary>词书与每日目标</summary>'+bookPlanHomeHtml()+'</details></section>'+
      StudyMethods.homePickerHtml(practice)+
      '<section class="product-practice"><div><span class="product-kicker">专项训练</span><h3>少而精进，直击记忆薄弱处</h3></div><div class="product-practice-grid"><button data-product-action="review"'+(!due?' disabled':'')+'>'+youthIcon('flag')+'<b>到期复习</b><span>'+(due?due+' 个词汇正值最佳回顾期':'当前暂无到期词汇')+'</span></button><button data-memory-action="weak"'+(!memoryWeakWords().length?' disabled':'')+'>'+youthIcon('bolt')+'<b>专项巩固</b><span>词义、拼写与听辨分项强化</span></button><button data-memory-action="loop">'+youthIcon('star')+'<b>'+youthWarmupCount()+' 词精炼循环</b><span>辨识、回想、独立拼写闭环</span></button></div></section>'+
      '<section class="panel product-context">'+readingHtml()+'</section>'+ExpressionPractice.html()+
      '<section class="product-tools"><div class="product-section-heading"><h3>随行语言工具</h3>'+(webMode?'':'<span>核心能力默认支持离线运行</span>')+'</div><div>'+(webMode?[['dict','词典查词','精准词义与音标，随时即查'],['readings','英文阅读','把学过的单词放回文章'],['textmap','文章词汇地图','用学习记录标记文章中的词']]:[['dict','词典查词','精准词义与音标，随时即查'],['listen','实时听译','中英双语实时转写与回顾'],['companion','AI 伴学','深度剖析难句、语境与搭配']]).map(([id,title,note])=>'<button data-act="goto" data-view="'+id+'">'+youthIcon(id)+'<b>'+title+'</b><span>'+note+'</span></button>').join('')+'</div></section>'+
      '<details class="panel product-extra"><summary>更多练习模式与个人节奏</summary><div class="seg">'+modes.map(([id,label])=>'<button data-act="practice" data-mode="'+id+'" class="'+(practice===id?'on':'')+'" aria-pressed="'+(practice===id)+'">'+label+'</button>').join('')+'</div><div class="btn-row"><button class="btn" data-product-action="start">按当前模式开始</button><button class="btn" data-act="quiz"'+(quizReady<3?' disabled':'')+'>今日小测'+(quizReady<3?' · 学满 3 词开启':'')+'</button><button class="btn ghost" data-act="goto" data-view="stats">学习记录</button></div><div class="product-mood">今日节奏 '+[['bright','高效推进'],['steady','从容节奏'],['rest','轻量温习']].map(([id,label])=>'<button class="btn small" data-youth-mood="'+id+'" aria-pressed="'+(youthMood()===id)+'">'+label+'</button>').join('')+'</div><div class="youth-week-days">'+youthWeek()+'</div></details>';
  }
  function studyTools(){const w=currentWord();if(!w)return '';const available=session.revealed||session.answered||session.choice?.answered;if(!available)return '<div class="product-study-tools"><span id="productSaveStatus" role="status">进度自动保存</span><button class="btn ghost small" data-product-action="focus">'+(store.settings.focusStudy===false?'专注学习':'显示导航')+'</button></div>';
    const result=help.get(w.key);return '<aside class="product-word-help"><div><span id="productSaveStatus" role="status">进度自动保存</span><button class="btn ghost small" data-product-action="focus">'+(store.settings.focusStudy===false?'专注学习':'显示导航')+'</button><button class="btn small" data-product-action="word-help"'+(result?.busy?' disabled':'')+'>'+youthIcon('companion')+(result?.busy?'正在整理词汇解析…':result?.text?'重新解析':'AI 词汇精讲')+'</button></div>'+(result?'<div class="product-help-answer" role="status">'+(result.busy?'<span class="product-loading-dot"></span> 正在结合词义与例句整理深度解析，首次启动可能稍候。':result.error?'<p class="is-error">'+esc(result.error)+'</p><button class="btn small" data-product-action="word-help">重试解析</button>':'<p>'+esc(result.text)+'</p><small>AI 精讲仅供辅助理解，请结合权威释义与例句核对。</small>')+'</div>':'')+'</aside>';
  }
  async function askWord(){const w=currentWord();if(!w||!(session.revealed||session.answered||session.choice?.answered)||help.get(w.key)?.busy)return;const item={busy:true,text:'',error:''};help.set(w.key,item);render();try{const reply=await window.wordIsle.localSource({kind:'explain',title:'单词学习：'+w.w,text:'Word: '+w.w+'\nMeaning: '+w.m+(w.e?'\nExample: '+w.e:'')+(w.t?'\nExample meaning: '+w.t:'')});if(!reply?.ok)throw Error(reply?.error||'讲解暂时不可用，请稍后重试');item.text=reply.text;}
    catch(e){item.error=e.message;}finally{item.busy=false;if(help.size>20)help.delete(help.keys().next().value);if(state.view==='study'&&currentWord()?.key===w.key)render();}}
  function summary(){const words=memoryUnique(session.memory?.words||session.words),objective=!!session.types||session.mode!=='card',next=words.reduce((time,w)=>Math.min(time,stOf(w.key)?.due||Infinity),Infinity),queue=buildQueue(),weakRemaining=session.memoryFocus?memoryWeakWords(memoryFilter).length:0,nextAction=session.memoryFocus?(weakRemaining?'data-memory-action="weak"':'data-product-action="finish"'):'data-product-action="'+(queue.length?'next-group':'finish')+'"',nextLabel=session.memoryFocus?(weakRemaining?'继续专项巩固 · '+weakRemaining+' 词':'完成本次巩固'):(queue.length?'继续下一组':'完成今天的学习');
    return '<section class="panel product-summary"><div class="product-finish-icon">'+youthIcon('flag')+'</div><span class="product-kicker">这一组，完成了</span><h2>又和 '+words.length+' 个词熟悉了一点。</h2><p>今天的努力已经保存，复习时间会自动为你安排。</p><div class="product-summary-stats"><div><b>'+session.newCount+'</b><span>新词</span></div><div><b>'+session.reviewCount+'</b><span>复习</span></div><div><b>'+(objective?(session.total?Math.round(session.correct/session.total*100)+'%':'—'):session.correct)+'</b><span>'+(objective?'独立练习正确率':'自评记起次数')+'</span></div></div><p class="product-next-review">下次复习：'+esc(next<=Date.now()?'现在可以复习':bookPlanDate(next))+'</p><div class="btn-row"><button class="btn primary" '+nextAction+'>'+nextLabel+'</button><button class="btn ghost" data-product-action="finish">先休息，回到首页</button></div><details><summary>看看刚才学过的词</summary><div class="product-recap">'+words.slice(0,20).map(w=>'<div><b>'+esc(w.w)+'</b><span>'+esc(w.m)+'</span></div>').join('')+'</div></details></section><section class="panel product-context">'+readingHtml(words)+'</section>';
  }
  function sync(){const focused=state.view==='study'&&!!currentWord()&&store.settings.focusStudy!==false;document.body.classList.toggle('product-focus',focused);const badge=document.querySelector('#accountBadge');if(badge&&AccountSession.profile){badge.textContent=AccountSession.profile.displayName+' 的空间';badge.title=AccountSession.profile.username+' · '+AccountSession.profile.id;}let bar=document.querySelector('#productReturn');if(!bar){bar=document.createElement('div');bar.id='productReturn';bar.className='product-return';document.querySelector('#view').before(bar);}bar.hidden=!pending()||['home','study'].includes(state.view);if(!bar.hidden)bar.innerHTML='<span>'+esc(currentWord().w)+' · 本轮学习还在这里</span><button class="btn small" data-product-action="start">返回学习</button>';
    if(state.view==='study'){capture();save();}if(document.querySelector('#nav button[data-nav="textmap"]')?.classList.contains('on'))document.querySelector('#productMoreNav').open=true;
  }
  document.addEventListener('click',e=>{const el=e.target.closest?.('[data-product-action]');if(!el||el.disabled)return;const act=el.dataset.productAction;
    if(act==='start')start();if(act==='plan'){document.querySelector('#productPlan').open=true;document.querySelector('#homeBook')?.focus();}
    if(act==='review'){if(pending()){start();toast('先继续刚才的一组，之后会安排到期复习');}else startSession('card',{words:buildQueue({dueOnly:true}).slice(0,10)});}
    if(act==='focus'){store.settings.focusStudy=store.settings.focusStudy===false;save();render();}
    if(act==='next-group'){session=null;store.learningSession=null;start();}
    if(act==='finish'){restoredNotice='';session=null;store.learningSession=null;save();go('home');}
    if(act==='reading')go('readings',{readingId:el.dataset.readingId});if(act==='reading-home')go('readings');if(act==='word-help')askWord();if(act==='speak-specimen'&&el.dataset.word&&typeof speak==='function')speak(el.dataset.word);if(act==='next-specimen'){specimenStep++;render();}
  });
  return {home,summary,studyTools,start,pause,resetRound,capture,restore,begin,sync,saved,pending,readingMatch};
})();

