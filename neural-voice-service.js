'use strict';
const path=require('node:path'),fs=require('node:fs'),{Worker}=require('node:worker_threads');
const {findModelDirectory,pocketFiles}=require('./model-paths');
function createNeuralVoice(root){
 let worker=null,sequence=0,idle,retire=false,retirement=null,waiters=[];
 const tasks=new Map(),inflight=new Set(),cache=new Map();let queue=[];
 function pump(){if(!worker||inflight.size||!queue.length)return;const job=queue.shift();if(!tasks.has(job.id)){pump();return;}inflight.add(job.id);worker.postMessage(job);}
 function notifyDrained(){if(worker||retirement||inflight.size)return;for(const resolve of waiters.splice(0))resolve();}
 function retireWhenSafe(){if(!retire||inflight.size||!worker){notifyDrained();return;}const old=worker;worker=null;retire=false;retirement=old.terminate().catch(()=>{}).finally(()=>{retirement=null;notifyDrained();});}
 function scheduleIdle(){clearTimeout(idle);idle=setTimeout(stop,180000);idle.unref?.();}
 // 仅取消当前等待中的播报请求，保留已预热的 Worker 与音频缓存，避免打断一次就重载 109MB 模型
 function cancel(){
  for(const task of tasks.values()){clearTimeout(task.timer);task.resolve({ok:false,code:'canceled',error:'已停止语音'});}
  tasks.clear();queue=[];
  if(worker&&!inflight.size)scheduleIdle();
 }
 // Resolve canceled callers immediately; native inference must finish before its
 // worker is retired, because force-terminating native code can crash Windows.
 function stop(){clearTimeout(idle);retire=true;cache.clear();for(const task of tasks.values()){clearTimeout(task.timer);task.resolve({ok:false,code:'canceled',error:'已停止语音'});}tasks.clear();queue=[];retireWhenSafe();}
 function request(action,input={}){if(retirement)return retirement.then(()=>request(action,input));if(action==='speak'&&(!input||typeof input.text!=='string'||!input.text.trim()||input.text.length>800))return Promise.resolve({ok:false,code:'input',error:'请朗读 800 字符以内的英文'});const voice=input.voice==='alba'?'alba':Number(input.voice),speed=Number(input.speed),text=String(input.text||'').trim();if(action==='speak'&&(![3,9,11,21,'alba'].includes(voice)||!Number.isFinite(speed)||speed<0.5||speed>2))return Promise.resolve({ok:false,code:'input',error:'语音设置无效'});const cacheKey=action==='speak'?voice+'|'+speed+'|'+text:'';if(cacheKey&&cache.has(cacheKey)){const saved=cache.get(cacheKey);cache.delete(cacheKey);cache.set(cacheKey,saved);return Promise.resolve({...saved,cached:true});}return new Promise(resolve=>{clearTimeout(idle);retire=false;if(!worker){const kokoro=['model.int8.onnx','voices.bin','tokens.txt','lexicon-us-en.txt'].every(file=>fs.existsSync(path.join(root,'models','kokoro-english',file)));const pocket=voice==='alba'&&findModelDirectory(root,pocketFiles,'pocket-english');if(!kokoro&&!pocket){resolve({ok:false,code:'missing',error:'自然语音文件不完整'});return;}worker=new Worker(path.join(root,'neural-voice-worker.js'));const current=worker;current.on('message',reply=>{inflight.delete(reply.id);const task=tasks.get(reply.id);if(task){tasks.delete(reply.id);clearTimeout(task.timer);if(task.cacheKey&&reply.ok){cache.set(task.cacheKey,reply);while(cache.size>24)cache.delete(cache.keys().next().value);}task.resolve(reply);}if(retire){retireWhenSafe();return;}pump();if(!tasks.size&&!inflight.size)scheduleIdle();});const fail=()=>{if(worker!==current)return;worker=null;inflight.clear();queue=[];for(const task of tasks.values()){clearTimeout(task.timer);task.resolve({ok:false,code:'engine',error:'自然语音暂时不可用'});}tasks.clear();notifyDrained();};current.on('error',fail);current.on('exit',code=>{if(code!==0)fail();});current.unref();}const id=++sequence,timer=setTimeout(()=>{const t=tasks.get(id);if(t){tasks.delete(id);t.resolve({ok:false,code:'timeout',error:'自然语音生成超时'});}},60000);tasks.set(id,{resolve,timer,cacheKey});queue.push({id,action,text,voice,speed});pump();});}
 async function stopAndWait(){stop();if(!worker&&!retirement&&!inflight.size)return;await new Promise(resolve=>waiters.push(resolve));}
 return {warm:voice=>request('warm',{voice}),speak:input=>request('speak',input),cancel,stop,stopAndWait};
}
module.exports={createNeuralVoice};
