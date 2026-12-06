'use strict';
// Reading records belong to the encrypted account store. No reader text is uploaded here.
const ReadingClub=(()=>{
  const sourceKey=r=>r.id.startsWith('news-')?(r.sourceId||'nasa'):r.license==='user-provided'?'clips':r.license==='original'?'original':'classics';
  const sourceLabels={all:'全部来源',original:'词屿原创',classics:'经典节选',...Object.fromEntries(WordIsleSourceCatalog.sources.map(s=>[s.id,s.name])),clips:'个人剪藏'};
  const publicationFormatter=new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short',hourCycle:'h23'});
  const sortOptions={newest:'最新发布',oldest:'最早发布'};
  const levels={all:'全部难度',easy:'轻松读',medium:'进阶读',hard:'挑战读'};
  let tab='discover',query='',category='全部',sourceFilter='all',visible=24,selected=null,restoring=false,scrollTimer=0,importDialog=null;
  const pending=new Map(),overrides=new Map(),fullJobs=new Map();
  const translationsInFlight=new WeakMap();
  let translationBatch=null,translationTail=Promise.resolve();
  const remote=r=>r?.id?.startsWith('news-');
  const full=r=>WordIsleReading.isFull(r);
  const capable=r=>!remote(r)||!!WordIsleSourceCatalog.get(r.sourceId)?.fullText;
  function data(){return store.reading||(store.reading=WordIsleReading.blank());}
  function articleRecord(r){if(remote(r)&&!full(r)){return data().articles[r.id]||(data().articles[r.id]={fingerprint:'',para:0,bookmark:false,lastAt:'',completedAt:'',answers:{},notes:{},translations:{},savedWords:[],detachedNotes:[]});}return WordIsleReading.record(data(),r);}
  function all(){const map=new Map();for(const a of Object.values(data().articles))if(a.snapshot)map.set(a.snapshot.id,remote(a.snapshot)&&!full(a.snapshot)?WordIsleReading.linkOnly(a.snapshot):a.snapshot);for(const r of (state.news||[]).concat(window.READINGS||[],data().clips)){const old=map.get(r.id);if(!old||(!full(old)&&full(r)))map.set(r.id,r);else if(remote(r)&&!full(old))map.set(r.id,{...old,...r,sourceIds:[...new Set([...(old.sourceIds||[old.sourceId]),...(r.sourceIds||[r.sourceId])].filter(Boolean))]});else if(remote(r)){const sameText=full(old)&&full(r)&&old.paragraphs.length===r.paragraphs.length&&old.paragraphs.every((p,i)=>p===r.paragraphs[i]);const translation=sameText&&r.translation?.some(Boolean)?r.translation:old.translation;map.set(r.id,{...old,translation,date:WordIsleReading.publicationTime(r)!==null?r.date:old.date});}}return [...map.values()];}
  function info(r){if(remote(r)&&!full(r))return capable(r)?'点击获取完整正文':'正文待获取';const n=wordCountOf(r);return n+' 词 · 约 '+Math.max(1,Math.ceil(n/140))+' 分钟';}
  function license(r){return r.license==='original'?'词屿原创 · 外刊风格':r.license==='user-provided'?'个人剪藏':r.id.startsWith('news-')?(r.source||'官方来源')+' · '+(full(r)?'正文全文':capable(r)?'正文待获取':'正文待获取'):'经典原文节选';}
  function aButton(action,label,extra='',style=''){return '<button class="btn '+style+'" data-reading-action="'+action+'" '+extra+'>'+label+'</button>';}
  function publicationLabel(r){
    const time=WordIsleReading.publicationTime(r);
    if(time===null)return remote(r)?'<span class="club-published">未注明发布时间</span>':'';
    const date=new Date(time);
    return '<time class="club-published" datetime="'+date.toISOString()+'">发布于 '+publicationFormatter.format(date)+'</time>';
  }
  function card(r){const a=data().articles[r.id],progress=a?.completedAt?'已读':a?.lastAt?'上次读到第 '+(a.para+1)+' 段':'未读';return '<article class="reading-card club-card"><div class="rc-top"><span class="badge">'+esc(r.category||'阅读')+'</span><span class="club-level">'+(full(r)?'已保存全文':remote(r)?(r.fullError?'正文暂未获取':'待保存正文'):levels[WordIsleReading.level(r)])+'</span></div><h3>'+esc(r.title)+'</h3>'+(full(r)||!remote(r)?'<p>'+esc(r.paragraphs?.[0]?.slice(0,135)||'')+'…</p>':'<p class="fulltext-card-note">'+esc(r.fullError||'提取英文正文并保存到词屿，使用同一个精读页面阅读。')+'</p>')+'<div class="club-meta">'+info(r)+'</div><div class="club-source">'+esc(license(r))+publicationLabel(r)+'</div><footer>'+aButton('open',a?.lastAt&&full(r)?'继续阅读':full(r)||!remote(r)?'开始阅读':'获取正文并阅读','data-id="'+esc(r.id)+'"','small primary')+'<span>'+progress+'</span></footer>'+(!full(r)&&a?.notes&&Object.keys(a.notes).length?'<details class="news-provenance"><summary>保留的个人笔记</summary>'+Object.entries(a.notes).map(([i,note])=>'<p>原第 '+(Number(i)+1)+' 段：'+esc(note)+'</p>').join('')+'</details>':'')+'</article>';}
  function calendar(){const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=dayKey(d),n=(data().days[key]||[]).length;days.push('<div class="club-calendar-day '+(n?'done ':'')+(i===0?'today':'')+'"><span>'+['日','一','二','三','四','五','六'][d.getDay()]+'</span><b>'+d.getDate()+'</b><small>'+(n?n+' 篇':'·')+'</small></div>');}const count=(data().days[dayKey()]||[]).length;return '<section class="panel club-calendar"><div><span class="club-kicker">READ AT YOUR PACE</span><h3>这一周，读过的都在</h3><p>今日完成 '+count+' / '+data().prefs.goal+' 篇 · 读完后点“我读完了”记录。</p><label>每日阅读小目标 <select id="readingGoal">'+[1,2,3].map(n=>'<option value="'+n+'"'+(n===data().prefs.goal?' selected':'')+'>'+n+' 篇</option>').join('')+'</select></label></div><div class="club-calendar-days">'+days.join('')+'</div></section>';}
  function library(){selected=null;translationBatch=null;overrides.clear();const items=all(),last=items.find(r=>r.id===data().lastId),saved=items.filter(r=>data().articles[r.id]?.bookmark).length;
    let list=items.filter(r=>(sourceFilter==='all'||sourceKey(r)===sourceFilter||(r.sourceIds||[]).includes(sourceFilter))&&(category==='全部'||r.category===category)&&(data().prefs.level==='all'||WordIsleReading.level(r)===data().prefs.level)&&(!query||(r.title+' '+r.category+' '+r.paragraphs.join(' ')).toLowerCase().includes(query.toLowerCase())));
    if(tab==='full')list=list.filter(r=>!remote(r)||full(r));if(tab==='external')list=list.filter(r=>remote(r)&&!full(r));if(tab==='saved')list=list.filter(r=>data().articles[r.id]?.bookmark);if(tab==='done')list=list.filter(r=>data().articles[r.id]?.completedAt);if(tab==='clips')list=list.filter(r=>r.license==='user-provided');
    list=WordIsleReading.sortByPublication(list,data().prefs.sort);
    const recommended=items.filter(r=>wordCountOf(r)>=100&&!data().articles[r.id]?.completedAt&&(data().prefs.level==='all'||WordIsleReading.level(r)===data().prefs.level));const featured=last&&capable(last)&&!data().articles[last.id]?.completedAt?last:recommended[new Date().getDate()%Math.max(1,recommended.length)]||items[0];
    const hero=sourceFilter==='all'&&featured?'<section class="club-hero"><div><span class="club-kicker">WORDISLE READING CLUB</span><h2>读一点世界，<br>也读懂一点英语。</h2><p>先读原文，遇到生词点一下；卡住时，再看看翻译。</p></div><div class="club-featured"><span>'+((last?.id===featured.id&&data().articles[featured.id]?.lastAt)?'接着上次读':'今天读这一篇')+' · '+info(featured)+'</span><h3>'+esc(featured.title)+'</h3>'+aButton('open','继续这段好奇心 '+youthIcon('arrow'),'data-id="'+esc(featured.id)+'"','primary')+'</div></section>':'';
    const cats=[...new Set(items.map(r=>r.category||'阅读'))];
    return hero+(webMode?'':ReadingNews.panel())+'<section class="panel club-discovery"><div class="club-library-head"><div><h3>你的随身英文书架</h3><p>难度为内容参考标签，可按自己的感受调整。</p></div>'+((sourceFilter==='all'||WordIsleSourceCatalog.get(sourceFilter))?aButton('download-bodies',sourceFilter==='all'?'保存全部正文':'保存本栏正文','','small'):'')+aButton('import','＋ 添加我的文章','','small ghost')+'</div><div class="club-tabs" role="group" aria-label="阅读书架">'+[['discover','全部文章'],['full','站内全文'],['external','待获取正文'],['saved','收藏 '+saved],['done','已读'],['clips','我的剪藏']].map(([id,label])=>'<button data-reading-tab="'+id+'" aria-pressed="'+(tab===id)+'" class="'+(tab===id?'on':'')+'">'+label+'</button>').join('')+'</div><div class="club-filters"><label class="club-search"><span class="sr-only">搜索文章</span><input id="readingSearch" type="search" placeholder="搜索标题、话题或正文" value="'+esc(query)+'"></label><label><span class="sr-only">难度</span><select id="readingLevel">'+Object.entries(levels).map(([id,label])=>'<option value="'+id+'"'+(data().prefs.level===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label><label><span class="sr-only">话题</span><select id="readingCategory">'+['全部',...cats].map(c=>'<option'+(category===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label><label><span class="sr-only">来源</span><select id="readingSource">'+Object.entries(sourceLabels).map(([id,label])=>'<option value="'+id+'"'+(sourceFilter===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label></div><div class="club-result-count">'+list.length+' 篇 · '+(webMode?'选一篇开始阅读':'正文保存成功后可离线精读')+' '+'<div class="club-list-controls"><label for="readingSort">排序 <select id="readingSort">'+Object.entries(sortOptions).map(([id,label])=>'<option value="'+id+'"'+(data().prefs.sort===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+aButton('clear-filters','重置筛选','','small ghost')+'</div></div></section>'+(list.length?'<div class="reading-grid club-grid">'+list.slice(0,visible).map(card).join('')+'</div>'+(list.length>visible?'<div class="news-load-more">'+aButton('more','再看 24 篇 · 已展示 '+Math.min(visible,list.length)+' / '+list.length)+'</div>':''):'<section class="panel club-empty"><h3>这里还空着，慢慢来。</h3><p>试试其他难度或话题，也可以清除筛选。</p>'+aButton('clear-filters','查看全部文章')+'</section>')+calendar()+'<details class="panel club-more"><summary>更多媒体入口</summary><p>在系统浏览器中打开原站；完整内容由原站提供。</p><div class="link-grid">'+MEDIA_LINKS.map(m=>'<a class="media-link" href="'+esc(m.url)+'" target="_blank" rel="noopener"><b>'+esc(m.name)+'</b><span>'+esc(m.tone)+'</span></a>').join('')+'</div></details>';
  }
  function questionHtml(r,a){if(!r.questions?.length)return '';let count=0,right=0;const qs=r.questions.map((q,qi)=>{const picked=a.answers[qi],answered=Number.isInteger(picked);if(answered){count++;if(picked===q.answer)right++;}return '<div class="rd-q"><h4>'+(qi+1)+'. '+esc(q.q)+'</h4><div class="opts">'+q.options.map((o,i)=>'<button class="opt '+(answered?(i===q.answer?'right':i===picked?'wrong':'dim'):'')+'" data-reading-answer="'+qi+'" data-i="'+i+'"'+(answered?' disabled':'')+'><span class="opt-idx">'+String.fromCharCode(65+i)+'</span><span>'+esc(o)+'</span></button>').join('')+'</div>'+(answered?'<p class="feedback '+(picked===q.answer?'ok':'no')+'">'+(picked===q.answer?'读懂了这一点！':'正确答案：'+String.fromCharCode(65+q.answer))+(q.explain?' · '+esc(q.explain):'')+'</p>':'')+'</div>';}).join('');return '<details class="panel club-questions" id="readingQuestions" open><summary>读后小测 · '+count+' / '+r.questions.length+' 题</summary><p>先独立想一想，再回原文找依据。'+(count?'本次答对 '+right+' / '+count+' 题。':'')+'</p>'+qs+(count===r.questions.length?aButton('retry-quiz','再想一次','','small ghost'):'')+'</details>';}
  function paragraph(r,a,p,i){const key=r.id+':'+i,job=pending.get(key),note=a.notes[i]||'';
    return '<div class="rd-para club-paragraph fulltext-block-'+(r.blocks?.[i]?.type||'paragraph')+'" id="readingPara'+i+'" data-reading-para="'+i+'"><div class="club-para-number">'+String(i+1).padStart(2,'0')+'</div><p class="rd-en">'+wordWrap(p,r.vocab)+'</p>'+'<div data-reading-translation>'+translationHtml(r,a,i)+'</div>'+'<div class="rd-tools club-para-tools">'+aButton('speak','听这段','data-i="'+i+'"','small ghost')+(translatedText(r,a,i)||canTranslate(r,i)?aButton('translate',translationLabel(r,a,i),'data-i="'+i+'"'+(translationsInFlight.get(a)?.has(i)?' disabled':''),'small ghost'):'')+aButton('explain','小屿讲解','data-i="'+i+'"'+(job?.busy?' disabled':''),'small ghost')+'</div>'+(job?.error?'<p class="club-error" role="status">'+esc(job.error)+'</p>':'')+(job?.explanation?'<aside class="club-explanation"><b>小屿的讲解 · 本地 AI</b><p>'+esc(job.explanation)+'</p><small>仅参考本段，可能有误，请对照原文。</small></aside>':'')+'<details class="club-note" id="readingNote'+i+'"'+(note?' open':'')+'><summary>我的段落笔记'+(note?' · 已保存':'')+'</summary><textarea id="readingNoteInput'+i+'" data-reading-note="'+i+'" maxlength="1200" rows="3" placeholder="记一句理解，或写下还想弄清的问题…">'+esc(note)+'</textarea><small>'+(webMode?'自动保存到当前浏览器':'自动保存到当前账号')+'；清空文字可删除。</small></details></div>';}
  function savedVocabHtml(r,a){const featured=new Set((r.vocab||[]).map(w=>w.w.toLowerCase()));return (deckById('reading-words')?.words||[]).filter(w=>a.savedWords.includes(w.w.toLowerCase())&&!featured.has(w.w.toLowerCase())).map(w=>'<div class="club-vocab-item"><button class="rd-w club-word" data-w="'+esc(w.w)+'">'+esc(w.w)+'</button><span>'+esc(w.m)+'</span><small>已收藏</small></div>').join('');}
  function provenance(r){if(!r.id.startsWith('news-'))return '';const channels=(r.sourceIds||[r.sourceId]).map(id=>WordIsleSourceCatalog.get(id)?.name).filter(Boolean);return '<details class="news-provenance" id="readingProvenance"><summary>来源与使用信息</summary><p>'+esc(r.source||'')+(channels.length?' · '+esc(channels.join(' / ')):'')+'</p>'+(r.copyright?'<p>'+esc(r.copyright)+'</p>':'')+(r.fetchedAt?'<p>获取于 '+esc(formatNewsTime(r.fetchedAt))+'</p>':'')+'<p>正文保留发布方提供的英文内容；AI 译文、讲解和个人笔记另行标注。</p></details>';}
  function updateBanner(r){const latest=(state.news||[]).find(x=>x.id===r.id);return latest&&(latest.title!==r.title||WordIsleReading.fingerprint(latest)!==WordIsleReading.fingerprint(r))?'<div class="news-reader-update"><p>这篇文章有新版。你正在读的版本和笔记已保留。</p>'+aButton('latest','查看更新版本','','small')+'</div>':'';}
  async function loadFull(id,force=false){const item=all().find(r=>r.id===id);if(!item||!remote(item)||fullJobs.get(id)?.busy)return;const job={busy:true,error:''};fullJobs.set(id,job);const wasFull=full(item);if(!wasFull&&state.readingId===id)render();try{const reply=await window.wordIsle.newsFullText({id,force});if(!reply?.ok||!full(reply.article))throw Error(reply?.error||'没有取得完整正文，请稍后重试。');const index=state.news.findIndex(r=>r.id===id);if(index>=0)state.news[index]=reply.article;else state.news.push(reply.article);job.warning=reply.warning||'';}catch(e){job.error=e.message||'正文暂时无法获取，请稍后重试。';}finally{job.busy=false;if(state.view==='readings'&&state.readingId===id&&(!wasFull||force))render();}}
  function fullPage(r){const job=fullJobs.get(r.id);if(capable(r)&&!job)setTimeout(()=>loadFull(r.id),0);return '<section class="panel fulltext-loading">'+aButton('back','← 返回书架','','small ghost')+'<span class="club-kicker">TEXT READER</span><h2>'+esc(r.title)+'</h2><p>'+esc(r.source||'')+'</p><div role="status">'+(job?.error?'<p class="club-error">'+esc(job.error)+'</p>':'<p>正在提取并保存完整正文…</p><p class="muted">完成后直接进入词屿精读页面，保留原文段落。</p>')+'</div><div class="btn-row">'+(job?.error?aButton('full-retry','重试获取正文','','primary')+aButton('import','粘贴已有正文','','small'):'')+'</div></section>';}
  function article(r){if(remote(r)&&!full(r))return fullPage(r);if(!window.SEARCH_DICT&&!state.dictLoading)setTimeout(ensureDict,0);const a=articleRecord(r),prefs=data().prefs;if(reader.readingId!==r.id||!reader.chunks.length)readerBuild(r);const sourceUrl=WordIsleReading.url(r.sourceUrl);const vocab=(r.vocab||[]).map((w,i)=>'<div class="club-vocab-item"><button class="rd-w club-word" data-w="'+esc(w.w)+'" data-reading-word="'+esc(w.w)+'">'+esc(w.w)+'</button><span>'+esc(w.m)+'</span>'+aButton('add-vocab',a.savedWords.includes(w.w.toLowerCase())?'已加入':'＋ 生词','data-i="'+i+'"','small ghost')+'</div>').join('');
    return '<div class="club-reader theme-'+prefs.theme+'" style="--reading-font:'+prefs.font+'px"><div class="club-reader-nav">'+aButton('back','← 书架','','small ghost')+'<span class="club-reading-position" id="readingPosition">第 '+(a.para+1)+' / '+r.paragraphs.length+' 段</span>'+aButton('bookmark',a.bookmark?'♥ 已收藏':'♡ 收藏','','small')+'</div><section class="panel club-article-head"><div class="rc-top"><span class="badge">'+esc(r.category||'阅读')+'</span><span class="club-level">'+levels[WordIsleReading.level(r)]+' · '+esc(r.level||'自选')+'</span><span>'+info(r)+'</span></div><h2>'+esc(r.title)+'</h2><p>'+esc(license(r))+(r.license==='original'||r.id.startsWith('news-')?'':' · '+esc(r.source||''))+(r.author?' · '+esc(r.author):'')+(r.date?' · '+esc(formatNewsTime(r.date)):'')+(sourceUrl?' · <a href="'+esc(sourceUrl)+'" target="_blank" rel="noopener">来源 ↗</a>':'')+'</p>'+(r.subtitle?'<p class="fulltext-subtitle">'+esc(r.subtitle)+'</p>':'')+(full(r)?'<p class="fulltext-verified">正文全文 · '+r.paragraphs.length+' 段 · 已核对正文完整性</p>':'')+provenance(r)+updateBanner(r)+'<div class="club-reading-actions">'+'<div class="club-mode" role="group" aria-label="阅读模式">'+aButton('original','原文优先','aria-pressed="'+!prefs.bilingual+'"',prefs.bilingual?'small':'small primary')+aButton('bilingual','双语对照','aria-pressed="'+prefs.bilingual+'"',prefs.bilingual?'small primary':'small')+'</div>'+'<details class="club-reader-options" id="readingDisplay"><summary>阅读设置</summary><div><label>字号 <input id="readingFont" type="range" min="17" max="25" step="1" value="'+prefs.font+'"></label><label>背景 <select id="readingTheme">'+[['paper','暖纸'],['white','清爽'],['night','夜读']].map(([v,l])=>'<option value="'+v+'"'+(prefs.theme===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label><label>朗读速度 <select id="readingRate">'+[.75,1,1.25].map(v=>'<option value="'+v+'"'+(prefs.rate===v?' selected':'')+'>'+v+'×</option>').join('')+'</select></label></div>'+(r.license==='user-provided'?aButton('remove-clip','移除这篇剪藏','','small ghost'):'')+'</details></div><small>点词查义 · 段落笔记自动保存</small><p id="readingBilingualStatus" role="status"></p>'+aButton('retry-bilingual','重试翻译','hidden','small')+'</section><section class="panel reader-panel club-player"><div class="reader-bar"><button class="btn small primary reader-play" data-act="reader-toggle">▶ 朗读全文</button><input type="range" id="readerRange" class="reader-range" min="0" max="'+reader.total+'" value="'+reader.pos+'" step="1" aria-label="朗读进度"><span class="reader-info" id="readerInfo">'+readerLabel()+'</span><button class="btn small ghost" data-act="reader-stop">停止</button></div><p class="club-tts-note">'+(webMode?'使用浏览器提供的英语合成语音。':'使用设置中的英语合成语音；离线可选系统语音，当前非真人录音。')+'</p></section><section class="panel club-prose">'+r.paragraphs.map((p,i)=>paragraph(r,a,p,i)).join('')+'</section>'+(remote(r)&&WordIsleSourceCatalog.get(r.sourceId)?.footer?'<p class="news-provenance">Reprinted with permission of <a href="https://news.mit.edu/" target="_blank" rel="noopener">MIT News</a></p>':'')+(vocab||a.savedWords.length?'<details class="panel club-vocabulary" id="readingVocabulary"><summary>本篇词汇 · '+new Set([...(r.vocab||[]).map(w=>w.w.toLowerCase()),...a.savedWords]).size+' 个</summary>'+vocab+savedVocabHtml(r,a)+(a.savedWords.length?aButton('practice-words','复习本篇收藏的生词 · '+a.savedWords.length+' 个','','small primary'):'')+'</details>':'')+questionHtml(r,a)+(a.detachedNotes?.length?'<details class="panel club-vocabulary"><summary>旧版本笔记 · '+a.detachedNotes.length+' 条</summary><p>文章内容更新后保留的笔记，原段落编号仅供回顾。</p>'+a.detachedNotes.map(n=>'<p>原第 '+(n.paragraph+1)+' 段：'+esc(n.note)+'</p>').join('')+'</details>':'')+'<section class="panel club-finish"><span class="club-finish-star">✦</span><div><h3>'+(a.completedAt?'这一篇，已经留下了。':'读完这一篇，给自己一个小小肯定。')+'</h3><p>不要求每个词都认识。把读懂的意思，留成自己的积累。</p></div>'+aButton('complete',(data().days[dayKey()]||[]).includes(r.id)?'今日已读 ✓':a.completedAt?'记录今天重读':'我读完了',(data().days[dayKey()]||[]).includes(r.id)?'disabled':'','primary')+'</section></div>';
  }
  function open(id,download=false){const r=all().find(x=>x.id===id);if(!r)return;leaving();readerStop(false);reader.readingId=null;reader.chunks=[];const a=articleRecord(r);a.lastAt=new Date().toISOString();data().lastId=id;state.readingId=id;state.readingAnswers=a.answers;state.showZh=data().prefs.bilingual;selected=null;save();render();if(!webMode&&remote(r)&&capable(r))loadFull(id);}
  function capture(persist=false){if(restoring||state.view!=='readings'||!state.readingId||selected!==state.readingId)return;const r=currentReading();if(!r)return;const paras=[...document.querySelectorAll('[data-reading-para]')];if(!paras.length)return;if(remote(r)&&!full(r))return;let i=0;for(const p of paras){if(p.getBoundingClientRect().top<=innerHeight*.4)i=Number(p.dataset.readingPara);else break;}const a=articleRecord(r);if(a.para!==i){a.para=i;a.lastAt=new Date().toISOString();if(persist)save();}const label=document.querySelector('#readingPosition');if(label)label.textContent='第 '+(i+1)+' / '+r.paragraphs.length+' 段';}
  function leaving(){capture(false);selected=null;translationBatch=null;overrides.clear();save();}
  function sync(){if(state.view!=='readings'||!state.readingId){selected=null;return;}const r=currentReading();if(!r||remote(r)&&!full(r))return;const a=articleRecord(r);state.readingAnswers=a.answers;data().lastId=r.id;startBilingual(r,a);if(selected===r.id)return;selected=r.id;a.lastAt=new Date().toISOString();save();if(a.para>0){restoring=true;requestAnimationFrame(()=>{document.getElementById('readingPara'+a.para)?.scrollIntoView({block:'start',behavior:'instant'});setTimeout(()=>{restoring=false;},120);});}}
  function translatedText(r,a,i){
    const saved=a.translations[i];
    return r.translation?.[i]?.trim() || (saved?.original===r.paragraphs[i] ? saved.zh.trim() : '');
  }

  function translationVisible(i){
    return overrides.get(i) ?? data().prefs.bilingual;
  }

  function translationHtml(r,a,i){
    const zh=translatedText(r,a,i);
    if(!zh||!translationVisible(i))return '';
    const label=r.translation?.[i]?.trim()?'参考译文':(a.translations[i]?.source||'本地译文')+' · 请核对原文';
    return '<div class="club-translation"><span>'+esc(label)+'</span><p class="rd-zh">'+esc(zh)+'</p></div>';
  }

  function canTranslate(r,i){
    return !!window.wordIsle?.localSource && r.blocks?.[i]?.type!=='code' && /[a-z]/i.test(r.paragraphs[i]);
  }

  function translationLabel(r,a,i){
    if(translatedText(r,a,i))return translationVisible(i)?'收起译文':'看译文';
    return translationsInFlight.get(a)?.has(i)?'正在翻译…':'翻译本段';
  }

  function isReading(r,a){
    return state.view==='readings' && state.readingId===r.id && data().articles[r.id]===a;
  }

  function updateTranslation(r,a,i){
    if(!isReading(r,a))return;
    const paragraph=document.getElementById('readingPara'+i);
    const slot=paragraph?.querySelector('[data-reading-translation]');
    if(slot)slot.innerHTML=translationHtml(r,a,i);
    const button=paragraph?.querySelector('[data-reading-action="translate"]');
    if(button){
      button.textContent=translationLabel(r,a,i);
      button.disabled=translationsInFlight.get(a)?.has(i) || false;
    }
  }

  function updateBilingualStatus(r,a){
    if(!isReading(r,a))return;
    const status=document.getElementById('readingBilingualStatus');
    if(!status)return;
    const ready=r.paragraphs.filter((_,i)=>translatedText(r,a,i)).length;
    const total=r.paragraphs.filter((_,i)=>translatedText(r,a,i)||canTranslate(r,i)).length;
    const mode=data().prefs.bilingual;
    const batch=translationBatch?.record===a?translationBatch:null;
    const error=mode?batch?.error:'';
    status.textContent=!mode?'只显示英文，仍可单独展开某段译文。'
      : error?'自动翻译暂停：'+error
      : !window.wordIsle?.localSource
        ? (ready?'已显示 '+ready+' 段现有译文。':'这篇文章暂无译文。')+' 自动翻译可在桌面版使用。'
        : batch?.running
          ? '正在用本地模型逐段翻译（'+ready+' / '+total+'），译文完成后会自动显示。'
          : '已有 '+ready+' / '+total+' 段译文。';
    const retry=document.querySelector('[data-reading-action="retry-bilingual"]');
    if(retry)retry.hidden=!error;
  }

  function requestTranslation(r,a,i,shouldStart){
    let jobs=translationsInFlight.get(a);
    if(!jobs){jobs=new Map();translationsInFlight.set(a,jobs);}
    if(jobs.has(i))return jobs.get(i);
    const work=translationTail.then(async()=>{
      if(!shouldStart())return;
      const reply=await window.wordIsle.localSource({kind:'translate',title:r.title,text:r.paragraphs[i],style:'natural'});
      const zh=reply?.text?.trim();
      if(!reply?.ok||!zh)throw Error(reply?.error||'未能生成译文，请重试');
      if(data().articles[r.id]!==a)return;
      a.translations[i]={zh:zh.slice(0,9000),source:'本地 AI 译文',original:r.paragraphs[i]};
      save();
    }).finally(()=>{
      jobs.delete(i);
      updateTranslation(r,a,i);
    });
    jobs.set(i,work);
    translationTail=work.catch(()=>{});
    updateTranslation(r,a,i);
    return work;
  }

  function startBilingual(r,a){
    if(!data().prefs.bilingual||!window.wordIsle?.localSource||translationBatch?.record===a){
      updateBilingualStatus(r,a);
      return;
    }
    const batch={record:a,running:true,error:''};
    translationBatch=batch;
    const active=()=>translationBatch===batch && isReading(r,a) && data().prefs.bilingual;
    const start=a.para;
    const translateRemaining=async()=>{
      try{
        for(let offset=0;offset<r.paragraphs.length&&active();offset++){
          const i=(start+offset)%r.paragraphs.length;
          if(translatedText(r,a,i)||!canTranslate(r,i))continue;
          await requestTranslation(r,a,i,active);
          if(!active())break;
          if(!translatedText(r,a,i))await requestTranslation(r,a,i,active);
          if(active())updateBilingualStatus(r,a);
        }
      }catch(error){batch.error=error.message||'本地翻译暂不可用';}
      finally{
        batch.running=false;
        if(active())updateBilingualStatus(r,a);
      }
    };
    updateBilingualStatus(r,a);
    void translateRemaining();
  }

  function setReadingMode(bilingual){
    if(data().prefs.bilingual===bilingual)return;
    data().prefs.bilingual=bilingual;
    state.showZh=bilingual;
    translationBatch=null;
    overrides.clear();
    save();
    render();
  }

  async function toggleParagraph(r,a,i){
    if(translatedText(r,a,i)){
      overrides.set(i,!translationVisible(i));
      updateTranslation(r,a,i);
      return;
    }
    if(!canTranslate(r,i))return;
    overrides.set(i,true);
    try{await requestTranslation(r,a,i,()=>isReading(r,a));}
    catch(error){if(isReading(r,a))toast(error.message||'本地翻译暂不可用');}
    updateBilingualStatus(r,a);
  }

  async function explain(r,i){
    if(!r.paragraphs[i]||!window.wordIsle?.localSource)return;
    const key=r.id+':'+i;
    if(pending.get(key)?.busy)return;
    const job={busy:true,error:'',explanation:pending.get(key)?.explanation||''};
    pending.set(key,job);
    render();
    try{
      const reply=await window.wordIsle.localSource({kind:'explain',title:r.title,text:r.paragraphs[i],question:'请用简洁中文解释本段主旨、一个难句及两个关键词，只根据本段，不补充未出现的事实。',style:'natural'});
      if(!reply?.ok||!reply.text)throw Error(reply?.error||'暂时没能生成，请稍后再试');
      job.explanation=reply.text.slice(0,6500);
    }catch(error){job.error=error.message||'本地模型暂时不可用';}
    finally{
      job.busy=false;
      if(state.view==='readings'&&state.readingId===r.id)render();
    }
  }
  function rememberWord(entry){const r=currentReading();if(!r||!entry?.w)return;const a=articleRecord(r),word=entry.w.toLowerCase();if(!a.savedWords.includes(word))a.savedWords.push(word);save();}
  function addVocab(r,i){const v=r.vocab?.[i];if(!v)return;const a=articleRecord(r),p=r.paragraphs.find(p=>p.toLowerCase().includes(v.w.toLowerCase()))||'';addToReadingDeck({...v,e:p.slice(0,800),t:''});rememberWord(v);render();}
  function showImport(){if(importDialog)return;const d=importDialog=document.createElement('dialog');d.className='club-import';d.setAttribute('aria-labelledby','readingImportTitle');d.innerHTML='<form id="readingImportForm"><header><h2 id="readingImportTitle">把自己的文章放进书架</h2><button class="btn small ghost" type="button" data-reading-action="close-import">关闭</button></header><p>粘贴有权使用的英文材料，在词屿中查词、笔记与朗读。'+(webMode?'内容保存在当前浏览器。':'内容保存在当前账号内。')+'</p><label>文章标题<input name="title" maxlength="140" required></label><label>原文链接（可选）<input name="url" type="url" placeholder="https://…"></label><label>参考难度<select name="level"><option>CET-4</option><option>CET-6</option><option>TOEFL</option></select></label><label>英文正文<textarea name="text" rows="9" maxlength="30000" required placeholder="用空行分隔段落…"></textarea></label><p id="readingImportError" role="alert"></p><button class="btn primary" type="submit">保存并开始阅读</button></form>';document.body.appendChild(d);d.addEventListener('cancel',()=>{importDialog=null;d.remove();});d.showModal();d.querySelector('[name=title]').focus();}
  function closeImport(){importDialog?.close();importDialog?.remove();importDialog=null;}
  document.addEventListener('submit',e=>{if(e.target.id!=='readingImportForm')return;e.preventDefault();const f=new FormData(e.target),body=String(f.get('text')||'').trim(),error=e.target.querySelector('#readingImportError');if(data().clips.length>=30){error.textContent='最多保存 30 篇个人剪藏。';return;}if(!/[a-zA-Z]{3}/.test(body)){error.textContent='请输入要阅读的英文正文。';return;}const link=String(f.get('url')||'').trim();if(link&&!WordIsleReading.url(link)){error.textContent='请使用有效的 HTTP 或 HTTPS 原文链接。';return;}let paragraphs=body.split(/\n\s*\n/).map(p=>p.replace(/\s+/g,' ').trim()).filter(Boolean);if(paragraphs.length>80||paragraphs.some(p=>p.length>5000)){error.textContent='每篇最多 80 段，每段最多 5000 字符；请用空行分段。';return;}const r=WordIsleReading.clip({id:'clip-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),title:String(f.get('title')||'').trim(),source:'我的剪藏',category:'剪藏',level:String(f.get('level')),license:'user-provided',sourceUrl:link,paragraphs});data().clips.push(r);save();closeImport();open(r.id);});
  document.addEventListener('click',e=>{const jump=e.target.closest?.('[data-reading-source-jump]');if(jump){sourceFilter=jump.dataset.readingSourceJump;category='全部';query='';tab='discover';data().prefs.level='all';visible=24;save();render();document.querySelector('.club-discovery')?.scrollIntoView({block:'start',behavior:'smooth'});return;}const t=e.target.closest?.('[data-reading-tab]');if(t){tab=t.dataset.readingTab;visible=24;render();return;}const answer=e.target.closest?.('[data-reading-answer]');if(answer){const r=currentReading(),qi=Number(answer.dataset.readingAnswer),i=Number(answer.dataset.i),q=r?.questions?.[qi];if(!q||!q.options[i])return;const a=articleRecord(r);if(a.answers[qi]!==undefined)return;a.answers[qi]=i;stopSpeak();FeedbackSound.play(i===q.answer?'correct':'wrong');state.readingAnswers=a.answers;save();render();return;}const b=e.target.closest?.('[data-reading-action]');if(!b)return;const act=b.dataset.readingAction,r=currentReading(),i=Number(b.dataset.i);if(act==='download-bodies'){ReadingNews.download(sourceFilter);return;}if(act==='more'){visible+=24;render();return;}if(act==='open'){open(b.dataset.id);return;}if(act==='open-offline'){open(b.dataset.id,true);return;}if(act==='import'){showImport();return;}if(act==='close-import'){closeImport();return;}if(act==='clear-filters'){tab='discover';query='';category='全部';sourceFilter='all';visible=24;data().prefs.level='all';save();render();return;}if(act==='news'){loadNews(true);return;}if(!r)return;const a=articleRecord(r);if(act==='full-retry'){loadFull(r.id,true);return;}if(act==='back'){leaving();readerStop(false);state.readingId=null;render();}if(act==='latest'){const latest=(state.news||[]).find(x=>x.id===r.id);if(!latest)return;if(!window.confirm('切换到新版？阅读位置和旧译文将重新记录；收藏和生词保留，原笔记收进旧版本笔记。'))return;readerStop(false);reader.readingId=null;reader.chunks=[];const revised=WordIsleReading.record(data(),latest);state.readingAnswers=revised.answers;selected=null;save();render();return;}if(act==='bookmark'){a.bookmark=!a.bookmark;save();render();}if(act==='original'||act==='bilingual')setReadingMode(act==='bilingual');if(act==='retry-bilingual'){translationBatch=null;startBilingual(r,a);}if(act==='speak'){if(reader.readingId!==r.id)readerBuild(r);readerStartAt(readerParaStart(i),true);}if(act==='translate')toggleParagraph(r,a,i);if(act==='explain')explain(r,i);if(act==='add-vocab')addVocab(r,i);if(act==='practice-words'){const d=deckById('reading-words');const deck=d?poolWords([d]).filter(w=>a.savedWords.includes(w.w.toLowerCase())).slice(0,20):[];if(!deck.length){toast('本篇还没有可练习的生词，先点词收藏吧。');return;}capture(false);readerStop(false);startSession(deck.length>=4?'choice':'card',{words:deck});}if(act==='remove-clip'){if(!window.confirm('移除这篇剪藏及其笔记、译文和阅读记录？此操作无法撤销。'))return;data().clips=data().clips.filter(x=>x.id!==r.id);delete data().articles[r.id];for(const day of Object.keys(data().days))data().days[day]=data().days[day].filter(id=>id!==r.id);if(data().lastId===r.id)data().lastId='';readerStop(false);state.readingId=null;selected=null;save();render();return;}if(act==='retry-quiz'){a.answers={};state.readingAnswers=a.answers;save();render();}if(act==='complete'){WordIsleReading.complete(data(),r,dayKey(),new Date().toISOString());save();render();toast('这一篇已记录。读过的每一点，都算数。');}});
  document.addEventListener('input',e=>{if(e.target.id==='readingSearch'){query=e.target.value.slice(0,150);visible=24;render();}if(e.target.hasAttribute?.('data-reading-note')){const r=currentReading();if(!r)return;const a=articleRecord(r),i=e.target.dataset.readingNote,value=e.target.value.slice(0,1200);if(value.trim())a.notes[i]=value;else delete a.notes[i];save();}if(e.target.id==='readingFont'){data().prefs.font=clamp(Number(e.target.value),17,25);document.querySelector('.club-reader')?.style.setProperty('--reading-font',data().prefs.font+'px');save();}});
  document.addEventListener('change',e=>{const id=e.target.id;if(id==='readingSource'){sourceFilter=e.target.value;category='全部';data().prefs.level='all';tab='discover';visible=24;save();render();}if(id==='readingLevel'){visible=24;data().prefs.level=e.target.value;save();render();}if(id==='readingSort'&&Object.hasOwn(sortOptions,e.target.value)){data().prefs.sort=e.target.value;visible=24;save();render();}if(id==='readingCategory'){category=e.target.value;visible=24;render();}if(id==='readingGoal'){data().prefs.goal=clamp(Number(e.target.value),1,3);save();}if(id==='readingTheme'){data().prefs.theme=e.target.value;save();render();}if(id==='readingRate'){data().prefs.rate=Number(e.target.value);readerStop(true);save();render();}});
  document.addEventListener('keydown',e=>{if(importDialog?.open)e.stopImmediatePropagation();},true);
  window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>capture(true),180);},{passive:true});
  function dictionaryReady(){document.querySelectorAll('.club-reader .rd-w').forEach(el=>el.classList.toggle('miss',!lookupWord(el.dataset.w||el.textContent)));}
  return {library,article,all,open,loadFull,capture,leaving,sync,rememberWord,dictionaryReady,get rate(){return data().prefs.rate;}};
})();
