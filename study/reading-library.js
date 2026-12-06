'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WordIsleReading=api;})(globalThis,()=>{
  const Catalog=typeof module==='object'&&module.exports?require('./reading-source-catalog'):globalThis.WordIsleSourceCatalog;
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x),text=(x,n)=>typeof x==='string'?x.slice(0,n):'',integer=(x,min,max,fallback)=>Number.isInteger(x)&&x>=min&&x<=max?x:fallback;
  const date=x=>/^\d{4}-\d{2}-\d{2}$/.test(x),safeKey=x=>typeof x==='string'&&x.length>0&&x.length<=100&&!['__proto__','constructor','prototype'].includes(x);
  function url(x){try{const u=new URL(x);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch(_){return '';}}
  function blank(){return {v:1,prefs:{level:'all',sort:'newest',font:20,theme:'paper',goal:1,bilingual:false,rate:1,...Catalog.preferences()},articles:{},days:{},clips:[],lastId:''};}
  function publicationTime(article){
    if(typeof article?.date!=='string'||!article.date.trim())return null;
    const time=Date.parse(article.date);
    return Number.isFinite(time)?time:null;
  }
  function sortByPublication(articles,order){
    const direction=order==='oldest'?1:-1;
    return articles.map(article=>({article,time:publicationTime(article)})).sort((a,b)=>{
      if(a.time===null)return b.time===null?0:1;
      if(b.time===null)return -1;
      return direction*(a.time-b.time);
    }).map(item=>item.article);
  }
  function isFull(x){return !!(x?.contentKind==='full-article'&&Catalog.get(x.sourceId)?.fullText&&x.fulltext?.complete===true&&x.fulltext.version===1&&Array.isArray(x.paragraphs)&&x.paragraphs.length>0&&x.paragraphs.length<=400&&x.paragraphs.every(p=>typeof p==='string'&&p.length<=5000)&&x.fulltext.paragraphs===x.paragraphs.length&&x.fulltext.characters===x.paragraphs.join('\n\n').length&&x.fulltext.characters<=200000);}
  function linkOnly(x){return {...x,paragraphs:[],blocks:[],fulltext:null,contentKind:'article-link',fullState:Catalog.get(x.sourceId)?.fullText?'pending':'external'};}
  function clip(x){if(!object(x)||!safeKey(x.id)||!Array.isArray(x.paragraphs))return null;const full=isFull(x);if(x.contentKind==='full-article'&&!full)return null;const paragraphs=full?x.paragraphs.slice():x.paragraphs.slice(0,80).map(p=>text(p,5000)).filter(Boolean);if(!paragraphs.length||(!full&&paragraphs.join('').length>40000))return null;return {id:x.id,title:text(x.title,500)||'未命名阅读',category:text(x.category,20)||'剪藏',level:text(x.level,20)||'自选',source:text(x.source,80)||'我的剪藏',license:x.id.startsWith('news-')&&['public-domain','public-source'].includes(x.license)?x.license:'user-provided',sourceId:Catalog.get(x.sourceId)?x.sourceId:'',sourceIds:Catalog.filterIds(x.sourceIds||[x.sourceId]),author:text(x.author,180),copyright:text(x.copyright,200),provider:text(x.provider,40),contentKind:full?'full-article':x.id.startsWith('news-')?'article-link':'user-text',subtitle:full?text(x.subtitle,1500):'',blocks:full?(x.blocks||[]).map((b,i)=>({type:['heading','list','quote','code','table'].includes(b?.type)?b.type:'paragraph',text:paragraphs[i]})):[],fulltext:full?x.fulltext:null,fetchedAt:text(x.fetchedAt,40),sourceUrl:url(x.sourceUrl),date:text(x.date,50),paragraphs,translation:full&&Array.isArray(x.translation)?paragraphs.map((_,i)=>text(x.translation[i],9000)):[],vocab:[],questions:[]};}
  function validate(x){const out=blank();if(!object(x))return out;const p=object(x.prefs)?x.prefs:{};out.prefs={level:['all','easy','medium','hard'].includes(p.level)?p.level:'all',sort:p.sort==='oldest'?'oldest':'newest',font:integer(p.font,17,25,20),theme:['paper','white','night'].includes(p.theme)?p.theme:'paper',goal:integer(p.goal,1,3,1),bilingual:p.bilingual===true,rate:[.75,1,1.25].includes(p.rate)?p.rate:1,...Catalog.preferences(p)};out.lastId=safeKey(x.lastId)?x.lastId:'';
    if(object(x.articles))for(const [id,a] of Object.entries(x.articles).slice(-400)){if(!safeKey(id)||!object(a))continue;const v={fingerprint:text(a.fingerprint,40),para:integer(a.para,0,399,0),bookmark:a.bookmark===true,lastAt:text(a.lastAt,40),completedAt:text(a.completedAt,40),answers:{},notes:{},translations:{},savedWords:[]};
      for(const [key,target] of [['answers',v.answers],['notes',v.notes],['translations',v.translations]])if(object(a[key]))for(const [i,value] of Object.entries(a[key]).slice(0,400)){if(!/^\d{1,3}$/.test(i)||Number(i)>399)continue;if(key==='answers'&&Number.isInteger(value)&&value>=0&&value<10)target[i]=value;if(key==='notes'&&typeof value==='string')target[i]=value.slice(0,1200);if(key==='translations'&&object(value)&&typeof value.zh==='string')target[i]={zh:value.zh.slice(0,9000),source:text(value.source,30)||'AI 译文',original:text(value.original,5000)};}
      v.savedWords=Array.isArray(a.savedWords)?a.savedWords.filter(w=>typeof w==='string').slice(0,200).map(w=>w.slice(0,80)):[];v.detachedNotes=Array.isArray(a.detachedNotes)?a.detachedNotes.filter(object).slice(-400).map(n=>({paragraph:integer(n.paragraph,0,399,0),note:text(n.note,1200)})).filter(n=>n.note):[];const snapshot=clip(a.snapshot);if(snapshot&&snapshot.id===id)v.snapshot=snapshot;out.articles[id]=v;}
    if(object(x.days))for(const [d,ids] of Object.entries(x.days).slice(-400))if(date(d)&&Array.isArray(ids))out.days[d]=[...new Set(ids.filter(safeKey))].slice(0,100);
    out.clips=Array.isArray(x.clips)?x.clips.slice(0,30).map(clip).filter(Boolean):[];return out;}
  function fingerprint(r){let h=2166136261;for(const c of JSON.stringify([r.paragraphs||[],r.questions||[]]))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h.toString(16);}
  function level(r){const l=String(r.level||'');return /CET-4|入门|初中|高中/i.test(l)?'easy':/GRE|TOEFL|挑战|C1|C2/i.test(l)?'hard':'medium';}
  function record(data,r){let a=data.articles[r.id];const key=fingerprint(r);if(!a||a.fingerprint!==key){const detachedNotes=[...(a?.detachedNotes||[]),...Object.entries(a?.notes||{}).map(([paragraph,note])=>({paragraph:Number(paragraph),note}))].slice(-400);a={fingerprint:key,para:0,bookmark:!!a?.bookmark,lastAt:'',completedAt:'',answers:{},notes:{},detachedNotes,translations:{},savedWords:a?.savedWords||[]};data.articles[r.id]=a;}a.para=Math.min(a.para,Math.max(0,r.paragraphs.length-1));if(r.id.startsWith('news-'))a.snapshot=clip(r);return a;}
  function complete(data,r,day,now){const a=record(data,r);a.completedAt=a.completedAt||now;const ids=data.days[day]||(data.days[day]=[]);if(!ids.includes(r.id))ids.push(r.id);return a;}
  function resetProgress(input){const out=validate(input);out.days={};out.lastId='';for(const a of Object.values(out.articles)){a.para=0;a.lastAt='';a.completedAt='';a.answers={};}return out;}
  return {blank,validate,clip,url,isFull,linkOnly,fingerprint,level,record,complete,resetProgress,publicationTime,sortByPublication};
});
