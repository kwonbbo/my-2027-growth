// 저장소: Supabase 표 ↔ 앱 화면. 기록은 이 기기에 먼저 담고, 연결되면 차례로 올립니다.
{
const URL_='https://exrcvnonzprqdgcbbyhp.supabase.co',KEY='sb_publishable_OZU63QhwdQre-qbBrOtPJQ_unG0_vT7';
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}};
const ms=t=>t?Date.parse(t):0,ts=n=>new Date(n>0?n:Date.now()).toISOString();
// 앱에서 쓰는 이름 → [표, 기본 키, 행→앱, 앱→행]
const T={
  habits:['growth_habits','id',r=>({goal:r.goal,name:r.name,from:r.from_date,until:r.until_date,order:r.sort}),d=>({goal:d.goal,name:d.name,from_date:d.from||null,until_date:d.until||null,sort:d.order||0})],
  done:['growth_done','id',r=>({date:r.date,goal:r.goal,text:r.text,lesson:r.lesson,at:ms(r.recorded_at)}),d=>({date:d.date,goal:d.goal,text:d.text,lesson:d.lesson||'',recorded_at:ts(d.at)})],
  miles:['growth_milestones','id',r=>({q:r.quarter,goal:r.goal,text:r.text,done:r.done,doneAt:r.done_date,order:r.sort}),d=>({quarter:d.q,goal:d.goal,text:d.text,done:!!d.done,done_date:d.doneAt||null,sort:d.order||0})],
  kpts:['growth_reviews','id',r=>({type:r.type,period:r.period,date:r.date,keep:r.keep,problem:r.problem,try:r.try,at:ms(r.recorded_at)}),d=>({type:d.type,period:d.period,date:d.date,keep:d.keep||'',problem:d.problem||'',try:d.try||'',recorded_at:ts(d.at)})],
  logs:['growth_habit_logs','date,habit_id',()=>true,()=>({})],
  app:['growth_settings','',r=>r.data,d=>({data:d})]
};
const idOf=(c,r)=>c==='logs'?r.date+'/'+r.habit_id:c==='app'?'settings':r.id;
const keyOf=(c,id)=>c==='logs'?{date:id.slice(0,10),habit_id:id.slice(11)}:c==='app'?{}:{id};
const blank=()=>Object.fromEntries(Object.keys(T).map(c=>[c,{}]));

const sb=window.supabase.createClient(URL_,KEY);
const store=window.store={data:blank(),ready:false,user:null,savedAt:0,pending:new Map(),onChange(){},onStatus(){},onAuth(){}};
let uid=null,chan=null,busy=false,retry=0,timer=0,loading=false,again=false;
const P=()=>'growth27.pending.'+uid,C=()=>'growth27.cache.'+uid;
const keep=()=>ls.set(P(),[...store.pending]);
let ct;const cache=()=>{clearTimeout(ct);ct=setTimeout(()=>uid&&store.ready&&ls.set(C(),store.data),300)};
const put=(c,id,v)=>{if(v==null)delete store.data[c][id];else store.data[c][id]=v};
const overlay=()=>{for(const[p,v]of store.pending){const i=p.indexOf('/');put(p.slice(0,i),p.slice(i+1),v)}};
const isNet=e=>!e.code||/fetch|network|timeout/i.test(e.message||'');

async function all(c){
  const[t,key]=T[c],out=[];
  for(let from=0;;from+=1000){
    let q=sb.from(t).select('*').eq('user_id',uid);for(const k of key.split(',').filter(Boolean))q=q.order(k);
    const{data,error}=await q.range(from,from+999);if(error)throw error;
    out.push(...data);if(data.length<1000)return out;
  }
}
// 서버 기록 전체를 다시 읽습니다. 처음 열 때, 앱으로 돌아올 때, 실시간 연결이 다시 붙을 때.
store.load=async()=>{
  if(!uid)return;if(loading){again=true;return}loading=true;const me=uid;
  try{
    do{again=false;
      const rows=await Promise.all(Object.keys(T).map(async c=>[c,await all(c)]));
      if(me!==uid)return;if(again)continue;
      const d=blank();for(const[c,l]of rows)for(const r of l)d[c][idOf(c,r)]=T[c][2](r);
      store.data=d;overlay();store.ready=true;store.online=true;cache();store.onChange();
    }while(again);
    store.pending.size?flush():store.onStatus('ok');
  }catch(e){store.online=false;store.onStatus(isNet(e)?'offline':'fail',e)}
  finally{loading=false}
};
store.save=(c,id,v)=>{if(!store.ready)return false;put(c,id,v);store.pending.set(c+'/'+id,v??null);keep();cache();flush();return true};

async function flush(){
  if(busy||!uid||!store.pending.size)return;busy=true;clearTimeout(timer);store.onStatus('saving');
  const me=uid;let bad=null;
  for(const[p,v]of[...store.pending]){
    if(store.pending.get(p)!==v)continue;
    const i=p.indexOf('/'),c=p.slice(0,i),id=p.slice(i+1),[t,key,,row]=T[c],k=keyOf(c,id);
    let error;try{({error}=v===null?await sb.from(t).delete().match({user_id:me,...k}):await sb.from(t).upsert({user_id:me,...k,...row(v)},{onConflict:['user_id',key].filter(Boolean).join(',')}))}catch(e){error=e}
    if(me!==uid){busy=false;return}
    if(!error){if(store.pending.get(p)===v)store.pending.delete(p);keep();store.savedAt=Date.now();retry=0}
    else{bad=error;if(isNet(error))break}
  }
  busy=false;
  if(bad){store.onStatus(isNet(bad)?'wait':'fail',bad);timer=setTimeout(flush,Math.min(60000,4000*2**retry++))}
  else if(store.pending.size)flush();else store.onStatus('ok');
}

// 다른 기기에서 바뀐 한 줄이 도착하면 그 줄만 바꿉니다.
function listen(){
  chan?.unsubscribe();chan=sb.channel('growth-'+uid);
  for(const c of Object.keys(T))chan.on('postgres_changes',{event:'*',schema:'public',table:T[c][0]},e=>{
    const r=e.eventType==='DELETE'?e.old:e.new;if(r.user_id!==uid)return;if(loading)again=true;
    put(c,idOf(c,r),e.eventType==='DELETE'?null:T[c][2](r));overlay();cache();store.onChange();
  });
  let first=true;chan.subscribe(s=>{if(s==='SUBSCRIBED'){if(!first)store.load();first=false}});
}
function enter(u){
  if(u?.id===uid)return;
  uid=u?.id||null;store.user=u||null;store.data=blank();store.ready=false;store.pending=new Map();chan?.unsubscribe();chan=null;
  if(uid){
    store.pending=new Map(ls.get(P())||[]);
    const c=ls.get(C());if(c){store.data={...blank(),...c};overlay();store.ready=true} // 지난번 기록부터 바로 보여주기
    store.onAuth(true);store.onChange();store.onStatus('busy');listen();store.load();
  }else store.onAuth(false);
}
store.login=async(email,password)=>{const{error}=await sb.auth.signInWithPassword({email:email.trim(),password});if(error)throw error};
store.logout=async()=>{const a=P(),b=C();clearTimeout(ct);await sb.auth.signOut({scope:'local'});ls.del(a);ls.del(b);enter(null)};
store.start=()=>{
  sb.auth.onAuthStateChange((ev,s)=>setTimeout(()=>{if(ev==='SIGNED_OUT'||ev==='INITIAL_SESSION'||s)enter(s?.user)},0));
  addEventListener('online',()=>{flush();store.load()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){flush();store.load()}});
};
}
