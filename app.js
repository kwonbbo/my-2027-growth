{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const two=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`;
const day=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
const isDay=s=>/^\d{4}-\d\d-\d\d$/.test(s);
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};

const AREAS=[{id:'health',icon:'🏃',name:'건강/운동',color:'health'},{id:'smoke',icon:'🚭',name:'금연',color:'smoke'},{id:'english',icon:'🗣️',name:'외국어/영어',color:'english'},{id:'reading',icon:'📚',name:'독서',color:'reading'}];
const COLORS={health:'초록',smoke:'하늘',english:'보라',reading:'노랑',rose:'분홍',teal:'청록'};
const areas=()=>conf().areas;                       // 숨긴 영역까지 전부
const area=id=>areas().find(a=>a.id===id)||{icon:'▫️',name:'기타',color:''};
const label=a=>`${a.icon} ${a.name}`.trim();
const SKINS={amoled:'AMOLED 미드나잇',blue:'블루 섀도우',paper:'페이퍼 다이어리',sage:'세이지 그린'};
const MODS={habits:'① 데일리 루틴',done:'② Done 성장 일지',roadmap:'③ 12주 마일스톤',kpt:'④ KPT 회고'};
const QS={Q1:'1~3월 · 습관 씨앗 심기',Q2:'4~6월 · 궤도 올리기',Q3:'7~9월 · 슬럼프 돌파',Q4:'10~12월 · 결실 수확'};
// 건강 변화: WHO, Health benefits of smoking cessation
const QUIT=[[.5,'12시간: 혈중 일산화탄소가 정상 수준으로'],[14,'2주~: 혈액순환과 폐 기능이 좋아지는 시기 시작'],[30,'1개월~: 기침과 숨참이 줄어드는 시기 시작'],[100,'금연 100일'],[365,'1년: 관상동맥질환 위험이 흡연자의 약 절반으로']];
const VERSION='v1.00';const NEWS='실시간 연동, 로그인, 설정 탭에서 루틴·목표·영역 관리';

/* ---------- 저장소 연결 (store.js) ---------- */
let S={habits:{},logs:{},done:{},miles:{},kpts:{},app:{}},ready=false,status='busy';
const conf=()=>{const a=S.app.settings||{};return{skin:'amoled',quit:true,...a,areas:a.areas?.length?a.areas:AREAS,mods:{habits:true,done:true,roadmap:true,kpt:true,...a.mods},smoke:{start:'',cigs:null,price:4500,...a.smoke}}};
store.onChange=()=>{
  const logs={};for(const k in store.data.logs)(logs[k.slice(0,10)]??={})[k.slice(11)]=true;
  S={...store.data,logs};ready=store.ready;paint();
};
function save(c,id,data){
  if(!store.save(c,id,data)){toast('아직 기록을 불러오는 중이에요. 잠시 후 다시 눌러 주세요.');return false}
  store.onChange();return true;
}
function setStatus(s){
  status=s;const n=store.pending.size,T={busy:['불러오는 중','busy'],saving:['저장 중','busy'],ok:['저장됨','ok'],wait:['저장 대기','bad'],offline:[ready?'오프라인':'연결 안 됨','bad'],fail:['저장 안 됨','bad']}[s];
  $('pill').textContent=T[0];$('pill').dataset.s=T[1];
  $('saveInfo').textContent={busy:'기록을 불러오고 있어요.',saving:'저장하고 있어요.',ok:'폰과 PC가 실시간으로 연동되고 있어요.'+(store.savedAt?' 마지막 저장 '+new Date(store.savedAt).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}):''),wait:`아직 올리지 못한 기록이 ${n}건 있어요. 인터넷이 연결되면 자동으로 올려요.`,offline:'인터넷에 연결되지 않았어요. 지금 적는 기록은 이 기기에 담아 두었다가 연결되면 올려요.',fail:n?`저장하지 못한 기록이 ${n}건 있어요. '파일로 백업'을 눌러 보관해 두세요.`:'기록을 불러오지 못했어요.'}[s];
}
store.onStatus=(s,e)=>{if(e)console.warn('growth',e.code||'',e.message||e);setStatus(s);if(s==='ok')offerOld()};
store.onAuth=on=>{$('login').hidden=on;$('app').hidden=!on;$('who').textContent=store.user?.email||'';if(!on){document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelectorAll('#app form').forEach(f=>f.reset());last={}}};
$('login').onsubmit=async e=>{e.preventDefault();const b=$('loginBtn');b.disabled=true;$('loginErr').textContent='';
  try{await store.login($('email').value,$('pw').value);$('pw').value=''}
  catch(x){$('loginErr').textContent=x.code==='invalid_credentials'?'이메일이나 비밀번호가 맞지 않아요.':x.status===429?'시도가 너무 많아요. 잠시 후 다시 해 주세요.':'로그인하지 못했어요. 인터넷 연결을 확인해 주세요.'}
  b.disabled=false};

/* ---------- 계산 ---------- */
const byAt=o=>(a,b)=>(a[1].order??0)-(b[1].order??0)||(a[0]<b[0]?-1:1);
const all=c=>Object.entries(S[c]);
const ticks=ds=>S.logs[ds]||{};
const habitsOn=ds=>all('habits').filter(([id,h])=>ticks(ds)[id]||!h.until||ds<h.until).sort(byAt());
function rate(ds){const t=ticks(ds),l=habitsOn(ds).filter(([id,h])=>t[id]||!h.from||h.from<=ds),n=l.filter(([id])=>t[id]).length;return{n,all:l.length,pct:l.length?Math.round(n/l.length*100):0}}
function streak(id){let n=0;for(let i=0;i<400;i++){if(ticks(day(-i))[id])n++;else if(i)break}return n}
const dones=()=>all('done').sort((a,b)=>b[1].date.localeCompare(a[1].date)||(b[1].at||0)-(a[1].at||0));
const quarter=()=>'Q'+(Math.floor(new Date().getMonth()/3)+1);
function autoPeriod(type){const d=new Date(),m=`${d.getFullYear()}년 ${d.getMonth()+1}월`;if(type==='월간')return m;const f=(new Date(d.getFullYear(),d.getMonth(),1).getDay()+6)%7;return`${m} ${Math.ceil((d.getDate()+f)/7)}주차`}

/* ---------- 화면 ---------- */
let tab='home',picked=day(),known=day(),cal=picked.slice(0,7),q=quarter(),goal='all',shown=40;
let last={};const put=(id,h)=>{if(last[id]!==h)$(id).innerHTML=last[id]=h};
const tag=g=>{const a=area(g);return`<span class="tag ${COLORS[a.color]?a.color:''}">${esc(label(a))}</span>`};
const empty=t=>`<div class="empty">${t}</div>`;
const wait=t=>empty(ready?t:'기록을 불러오는 중이에요.');
function habitRows(ds,edit){return habitsOn(ds).map(([id,h])=>{const on=!!ticks(ds)[id],s=streak(id);return`<div class="row ${on?'on':''}"><button class="tick" data-act="tick" data-id="${esc(id)}" data-d="${ds}" aria-pressed="${on}"><i>✓</i><span><b>${esc(h.name)}</b><span class="meta">${tag(h.goal)}${s?`<span>🔥 ${s}일 연속</span>`:''}</span></span></button>${edit?`<button class="edit" data-act="edit" data-c="habits" data-id="${esc(id)}">수정</button>`:''}</div>`}).join('')||wait('아직 루틴이 없어요. 루틴 탭에서 작은 습관 하나를 추가해 보세요.')}
const doneCard=([id,d])=>`<div class="entry"><div class="meta"><span>${tag(d.goal)} ${esc(d.date)}</span><button class="edit" data-act="edit" data-c="done" data-id="${esc(id)}">수정</button></div><p>${esc(d.text)}</p>${d.lesson?`<p class="why">💡 ${esc(d.lesson)}</p>`:''}</div>`;

function paintHome(){
  const t=day(),r=rate(t),ms=all('miles'),md=ms.filter(m=>m[1].done).length,dl=dones(),c=conf(),m=c.mods;
  put('stats',[['habits','오늘 루틴','health',r.pct+'%',`${r.n} / ${r.all} 완료`],['done','해낸 일','reading',dl.length+'건',`오늘 +${dl.filter(d=>d[1].date===t).length}건`],['roadmap','연간 마일스톤','english',(ms.length?Math.round(md/ms.length*100):0)+'%',`${md} / ${ms.length} 단계`],['kpt','KPT 회고','smoke',all('kpts').length+'편','주말에 한 편씩']].filter(x=>m[x[0]]).map(x=>`<button class="stat" data-tab="${x[0]}"><small>${x[1]}</small><b class="${x[2]}">${x[3]}</b><small>${x[4]}</small></button>`).join(''));
  put('homeHabits',habitRows(t));
  put('homeDone',dl.slice(0,3).map(doneCard).join('')||wait('오늘 해낸 작은 일 하나를 적어 보세요.'));
  const s=c.smoke;let h='<div class="head"><h2>🚭 금연 카운터</h2><button class="mini" data-act="settings">설정</button></div>';
  if(!isDay(s.start))h+=empty(ready?'설정에서 금연 시작일을 정하면 카운터가 시작돼요.':'기록을 불러오는 중이에요.');
  else{const d=(Date.now()-new Date(s.start+'T00:00'))/864e5;
    if(d<0)h+=`<div class="days">D-${Math.ceil(-d)}</div><p class="sub">${esc(s.start)}부터 시작해요.</p>`;
    else{const nx=QUIT.find(x=>x[0]>d),p=nx?Math.min(100,Math.round(d/nx[0]*100)):100,cg=Math.floor(d*s.cigs);
      h+=`<div class="days">${Math.floor(d)+1}일째</div><p class="sub">시작일 ${esc(s.start)}</p><div style="margin:12px 0">`+(s.cigs>0?`<div class="stats"><div class="stat"><small>아낀 돈</small><b class="smoke">${Math.floor(d*s.cigs/20*s.price).toLocaleString()}원</b></div><div class="stat"><small>안 피운 담배</small><b class="health">${cg.toLocaleString()}개비</b></div></div>`:'<button class="btn alt" data-act="settings">하루 흡연량을 넣으면 아낀 돈이 보여요</button>')+`</div><div class="head" style="margin-bottom:6px"><small>${nx?'다음: '+nx[1]:'1년을 넘겼어요'}</small><b>${p}%</b></div><div class="bar"><i style="width:${p}%"></i></div>`}}
  put('quit',h);
  const from=day(-27),U={habits:Object.entries(S.logs).filter(([d,l])=>d>=from&&Object.keys(l).length).length+'일 체크',done:new Set(dl.filter(d=>d[1].date>=from).map(d=>d[1].date)).size+'일 기록',roadmap:ms.filter(x=>x[1].doneAt>=from).length+'단계 완료',kpt:all('kpts').filter(k=>k[1].date>=from).length+'편 작성'};
  put('usage',Object.keys(MODS).filter(k=>m[k]).map(k=>`<div class="use"><span>${MODS[k]}</span><b>${U[k]}</b></div>`).join(''));
}
function paintHabits(){
  const r=rate(picked);$('pct').textContent=`${r.pct}% (${r.n}/${r.all})`;$('pctBar').style.width=r.pct+'%';
  if($('pickDate').value!==picked)$('pickDate').value=picked;$('pickDate').max=day();
  put('habitList',habitRows(picked,true));
  const[y,m]=cal.split('-').map(Number);$('calName').textContent=`${y}. ${m}`;
  let h=[...'일월화수목금토'].map(d=>`<span>${d}</span>`).join('')+'<span></span>'.repeat(new Date(y,m-1,1).getDay());
  for(let d=1,n=new Date(y,m,0).getDate();d<=n;d++){const ds=`${cal}-${two(d)}`,p=rate(ds).pct;h+=`<button class="${p>=80?'l3':p>=40?'l2':p?'l1':''} ${ds===picked?'sel':''}" data-act="pick" data-d="${ds}" aria-label="${m}월 ${d}일 ${p}%" ${ds>day()?'disabled':''}>${d}</button>`}
  put('cal',h);
}
function paintDone(){
  const f=$('find').value.trim().toLowerCase(),l=dones().filter(([,d])=>(goal==='all'||d.goal===goal)&&(!f||(d.text+' '+(d.lesson||'')).toLowerCase().includes(f)));
  $('doneCount').textContent=`📖 나의 성취 (${l.length})`;
  put('doneChips',[['all','전체'],...areas().filter(a=>!a.off||goal===a.id).map(a=>[a.id,label(a)])].map(([k,n])=>`<button class="chip ${goal===k?'on':''}" data-act="goal" data-g="${esc(k)}">${esc(n)}</button>`).join(''));
  put('doneList',(l.slice(0,shown).map(doneCard).join('')||wait(f||goal!=='all'?'조건에 맞는 기록이 없어요.':'첫 번째 성취를 기록해 보세요.'))+(l.length>shown?`<button class="btn alt" data-act="more">더 보기 (${l.length-shown}건)</button>`:''));
}
function paintRoad(){
  const l=all('miles').filter(m=>m[1].q===q).sort(byAt()),n=l.filter(m=>m[1].done).length,p=l.length?Math.round(n/l.length*100):0;
  put('qChips',Object.keys(QS).map(k=>`<button class="chip ${k===q?'on':''}" data-act="q" data-q="${k}">${k}</button>`).join(''));
  $('qPct').textContent=`${n} / ${l.length}`;$('qName').textContent=QS[q];$('qBar').style.width=p+'%';$('qAdd').textContent=`➕ ${q} 마일스톤`;
  put('mileList',l.map(([id,m])=>`<div class="row ${m.done?'on':''}"><button class="tick" data-act="mile" data-id="${esc(id)}" aria-pressed="${!!m.done}"><i>✓</i><span><b>${esc(m.text)}</b><span class="meta">${tag(m.goal)}</span></span></button><button class="edit" data-act="edit" data-c="miles" data-id="${esc(id)}">수정</button></div>`).join('')||wait('이 분기의 목표를 1~3개만 적어 보세요.'));
}
function paintKpt(){
  const l=all('kpts').sort((a,b)=>b[1].date.localeCompare(a[1].date)||(b[1].at||0)-(a[1].at||0));
  $('kPeriod').placeholder=autoPeriod($('kType').value);$('kptCount').textContent=`📚 회고 모음 (${l.length})`;
  put('kptList',l.map(([id,k])=>`<div class="entry"><div class="meta"><span><b>${esc(k.type)}</b> · ${esc(k.period)}</span><button class="edit" data-act="edit" data-c="kpts" data-id="${esc(id)}">수정</button></div>${[['k','Keep',k.keep],['p','Problem',k.problem],['t','Try',k.try]].filter(x=>x[2]).map(x=>`<p><b class="${x[0]}">${x[1]}</b>${esc(x[2])}</p>`).join('')}</div>`).join('')||wait('주말에 다이어리를 돌아보며 첫 회고를 남겨 보세요.'));
}
function skin(s){document.documentElement.dataset.skin=SKINS[s]?s:'amoled';ls.set('growth27.skin',s)}
let queued=false;
function paint(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;
  const c=conf(),n=new Date();if(ready)skin(c.skin);
  $('today').textContent=`${n.getMonth()+1}월 ${n.getDate()}일 (${'일월화수목금토'[n.getDay()]})`;
  if(MODS[tab]&&!c.mods[tab])tab='home';fillAreas();
  document.querySelectorAll('nav button').forEach(b=>{b.hidden=!!MODS[b.dataset.tab]&&!c.mods[b.dataset.tab];b.classList.toggle('on',b.dataset.tab===tab);b.toggleAttribute('aria-current',b.dataset.tab===tab)});
  $('quit').hidden=!c.quit;document.querySelector('.fab').hidden=tab==='settings';for(const k of['home','habits','done','roadmap','kpt','settings'])$('v-'+k).hidden=k!==tab;
  ({home:paintHome,habits:paintHabits,done:paintDone,roadmap:paintRoad,kpt:paintKpt,settings:paintSet})[tab]();
  
})}
function paintSet(){
  const c=conf();setStatus(status);$('sQuit').checked=c.quit;
  put('setHabits',manage('habits',(id,h)=>`<span class="meta">${tag(h.goal)}</span>`)||wait('아직 루틴이 없어요. 작은 습관 하나부터 추가해 보세요.'));
  put('setQ',Object.keys(QS).map(k=>`<button class="chip ${k===q?'on':''}" data-act="q" data-q="${k}">${k}</button>`).join(''));
  put('setMiles',manage('miles',(id,m)=>`<span class="meta">${tag(m.goal)}${m.done?'<span>완료</span>':''}</span>`)||wait('이 분기의 목표를 1~3개만 적어 보세요.'));
  put('setAreas',manage('areas',(id,a)=>`<span class="meta"><span class="tag ${a.color}">${COLORS[a.color]||''}</span>기록 ${usedBy(id)}건</span>`)+areas().filter(a=>a.off).map(a=>`<div class="row"><span class="name sub">${esc(label(a))} (숨김)</span><button class="edit" data-act="showArea" data-id="${esc(a.id)}">다시 쓰기</button></div>`).join(''));
  for(const[i,v]of[['sStart',c.smoke.start],['sCigs',c.smoke.cigs??''],['sPrice',c.smoke.price]])if(document.activeElement!==$(i))$(i).value=v;
  put('skins',Object.entries(SKINS).map(([k,n])=>`<button class="chip ${c.skin===k?'on':''}" data-act="skin" data-k="${k}">${n}</button>`).join(''));
  put('mods',Object.entries(MODS).map(([k,n])=>`<label class="tog">${n}<input type="checkbox" data-live data-mod="${k}" ${c.mods[k]?'checked':''}></label>`).join(''));
  $('ver').textContent=`${VERSION} · ${NEWS}`;
}
let tt;
function toast(t,undo){const e=$('toast'),b=e.querySelector('button');e.querySelector('span').textContent=t;b.hidden=!undo;b.onclick=()=>{undo();e.hidePopover()};try{e.hidePopover();e.showPopover()}catch{}clearTimeout(tt);tt=setTimeout(()=>{try{e.hidePopover()}catch{}},undo?6000:2600)}
const buzz=()=>{try{navigator.vibrate?.(15)}catch{}};
const setConf=p=>save('app','settings',{...conf(),...p});
function go(t){tab=t;try{sessionStorage.setItem('tab',t)}catch{}paint();scrollTo(0,0)}
function pick(d){if(!isDay(d))return;picked=d>day()?day():d;cal=picked.slice(0,7);paint()}

/* ---------- 입력 ---------- */
const areaOpts=v=>areas().filter(a=>!a.off||a.id===v).map(a=>`<option value="${esc(a.id)}" ${a.id===v?'selected':''}>${esc(label(a))}</option>`).join('');
let optSig='';function fillAreas(){const h=areaOpts();if(h===optSig)return;optSig=h;document.querySelectorAll('[data-goals]').forEach(s=>{const v=s.value;s.innerHTML=h;if([...s.options].some(o=>o.value===v))s.value=v})}
function addDone(p){
  const text=$(p+'Text').value.trim();if(!text){toast('해낸 일을 한 줄 적어 주세요.');$(p+'Text').focus();return false}
  const date=$(p+'Date').value;
  if(!save('done',uid('d'),{date:isDay(date)?date:day(),goal:$(p+'Goal').value,text,lesson:$(p+'Lesson').value.trim(),at:Date.now()}))return false;
  $(p+'Text').value=$(p+'Lesson').value='';toast('기록했어요 ✨');return true;
}
$('doneForm').onsubmit=e=>{e.preventDefault();if(addDone('d'))$('dDate').value=''};
$('quickForm').onsubmit=e=>{e.preventDefault();if(addDone('q')){if(e.submitter?.name==='more')$('qText').focus();else{$('qDate').value='';$('quickDlg').close()}}};
$('habitForm').onsubmit=e=>{e.preventDefault();const name=$('hName').value.trim();if(!name)return toast('루틴 내용을 적어 주세요.');if(save('habits',uid('h'),{goal:$('hGoal').value,name,from:day(),order:Date.now()})){$('hName').value='';toast('루틴을 추가했어요.')}};
$('mileForm').onsubmit=e=>{e.preventDefault();const text=$('mText').value.trim();if(!text)return toast('목표를 적어 주세요.');if(save('miles',uid('m'),{q,goal:$('mGoal').value,text,done:false,order:Date.now()})){$('mText').value='';toast('마일스톤을 추가했어요.')}};
$('kptForm').onsubmit=e=>{e.preventDefault();const v={keep:$('kKeep').value.trim(),problem:$('kProblem').value.trim(),try:$('kTry').value.trim()};if(!v.keep&&!v.problem&&!v.try)return toast('셋 중 하나만이라도 적어 주세요.');
  if(save('kpts',uid('k'),{type:$('kType').value,period:$('kPeriod').value.trim()||autoPeriod($('kType').value),date:day(),at:Date.now(),...v})){for(const i of['kPeriod','kKeep','kProblem','kTry'])$(i).value='';toast('회고를 저장했어요.')}};
$('kType').onchange=paint;$('find').oninput=()=>{shown=40;paint()};$('pickDate').onchange=e=>pick(e.target.value);

const F={icon:['아이콘 (이모지 1개)','text'],color:['색','color'],goal:['영역','goal'],name:['이름','text'],date:['날짜','date'],text:['내용','text'],lesson:['한 줄 배움','area'],q:['분기','q'],type:['주기','type'],period:['기간','text'],keep:['Keep','area'],problem:['Problem','area'],try:['Try','area']};
const KIND={areas:['icon','name','color'],habits:['name','goal'],done:['date','goal','text','lesson'],miles:['q','goal','text'],kpts:['type','period','keep','problem','try']};
const TITLE={habits:'루틴',miles:'분기 목표',areas:'영역',done:'해낸 일',kpts:'회고'};
let editing=null;
function openEdit(c,id,init){ // init이 있으면 새로 추가
  const d=init||(c==='areas'?areas().find(a=>a.id===id):S[c][id]);if(!d)return;editing=[c,id,init];
  $('editT').textContent=TITLE[c]+(init?' 추가':' 수정');document.querySelector('[data-act=remove]').hidden=!!init;document.querySelector('#editForm .two').style.gridTemplateColumns=init?'1fr':'';
  const opt=(o,v)=>o.map(([k,n])=>`<option value="${k}" ${k===v?'selected':''}>${n}</option>`).join('');
  $('editFields').innerHTML=KIND[c].map(k=>{const[n,t]=F[k],v=d[k]??'',a=`id="e_${k}" data-live`;return`<label class="f">${n}${t==='area'?`<textarea ${a}>${esc(v)}</textarea>`:t==='goal'?`<select ${a}>${areaOpts(v)}</select>`:t==='color'?`<select ${a}>${opt(Object.entries(COLORS),v)}</select>`:t==='q'?`<select ${a}>${opt(Object.keys(QS).map(k=>[k,k]),v)}</select>`:t==='type'?`<select ${a}>${opt([['주간','주간'],['월간','월간']],v)}</select>`:`<input ${a} type="${t}" value="${esc(v)}">`}</label>`}).join('');
  $('editDlg').showModal();
}
$('editForm').onsubmit=e=>{e.preventDefault();const[c,id,init]=editing,n={...(init||(c==='areas'?area(id):S[c][id]))};for(const k of KIND[c])n[k]=$('e_'+k).value.trim();
  if(((c==='habits'||c==='areas')&&!n.name)||((c==='done'||c==='miles')&&!n.text))return toast('내용을 적어 주세요.');if(c==='done'&&!isDay(n.date))return toast('날짜를 골라 주세요.');
  if(c==='areas'){n.name=n.name.slice(0,20);n.icon=[...new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(n.icon)][0]?.segment||''}
  const ok=c==='areas'?setConf({areas:init?[...areas(),n]:areas().map(a=>a.id===id?n:a)}):save(c,id,n);
  if(ok){$('editDlg').close();toast(init?'추가했어요.':'수정했어요.')}};
// 설정 탭의 목록: 순서 바꾸기, 수정, 추가
const order=c=>c==='areas'?areas().filter(a=>!a.off).map(a=>[a.id,a]):c==='habits'?habitsOn(day()).filter(([,h])=>!h.until||day()<h.until):all('miles').filter(m=>m[1].q===q).sort(byAt());
const manage=(c,sub)=>{const l=order(c);return l.map(([id,x],i)=>`<div class="row"><span class="name"><b>${esc(c==='areas'?label(x):x.name||x.text)}</b>${sub(id,x)}</span><button class="mv" data-act="move" data-c="${c}" data-id="${esc(id)}" data-n="-1" aria-label="위로" ${i?'':'disabled'}>▲</button><button class="mv" data-act="move" data-c="${c}" data-id="${esc(id)}" data-n="1" aria-label="아래로" ${i<l.length-1?'':'disabled'}>▼</button><button class="edit" data-act="edit" data-c="${c}" data-id="${esc(id)}">수정</button></div>`).join('')};
const usedBy=id=>['habits','miles','done'].reduce((n,c)=>n+all(c).filter(x=>x[1].goal===id).length,0);

function backup(){return JSON.stringify({app:'growth27',savedAt:new Date().toISOString(),...store.data,app:'growth27',app_settings:store.data.app.settings},null,1)}
function load(b){ // 백업을 지금 기록에 합칩니다. 불러온 건수를 돌려줍니다.
  const out=[],okId=i=>/^[\w.:@+~-]{1,150}$/.test(i),g=x=>/^[\w-]{1,40}$/.test(x)?x:'health',str=(x,n)=>String(x??'').slice(0,n);
  const add=(c,id,d)=>{if(okId(id))out.push([c,id,d])},log=(d,h)=>{if(isDay(d)&&okId(h))out.push(['logs',d+'/'+h,true])};
  const habit=(id,h,i)=>h?.name&&add('habits',id,{goal:g(h.goal),name:str(h.name,500),from:isDay(h.from)?h.from:'2027-01-01',until:isDay(h.until)?h.until:null,order:+(h.order??i)||0});
  const done=(id,d,i)=>isDay(d?.date)&&d.text&&add('done',id,{date:d.date,goal:g(d.goal),text:str(d.text,5000),lesson:str(d.lesson,10000),at:+d.at>0?+d.at:Date.now()-i*1000});
  const mile=(id,m,i,k)=>QS[k]&&m?.text&&add('miles',id,{q:k,goal:g(m.goal),text:str(m.text,1000),done:!!m.done,doneAt:isDay(m.doneAt)?m.doneAt:null,order:+(m.order??i)||0});
  const kpt=(id,k,i)=>isDay(k?.date)&&add('kpts',id,{type:k.type==='월간'?'월간':'주간',period:str(k.period,200),date:k.date,keep:str(k.keep,10000),problem:str(k.problem,10000),try:str(k.try,10000),at:+k.at>0?+k.at:Date.now()-i*1000});
  if(b?.app==='growth27'||b?.kind==='growth27'||b?.app?.settings){
    Object.entries(b.habits||{}).forEach(([id,h],i)=>habit(id,h,i));Object.entries(b.done||{}).forEach(([id,d],i)=>done(id,d,i));
    Object.entries(b.miles||{}).forEach(([id,m],i)=>mile(id,m,i,m?.q));Object.entries(b.kpts||{}).forEach(([id,k],i)=>kpt(id,k,i));
    for(const[k,v]of Object.entries(b.logs||{}))if(v===true)log(k.slice(0,10),k.slice(11));else for(const h in v?.done||{})log(k,h);
    const a=b.app_settings||b.app?.settings;if(a)add('app','settings',a);
  }else if(Array.isArray(b?.habits)){ // Gemini에서 만든 이전 앱. d1·k1은 예시로 들어 있던 글이라 뺍니다.
    b.habits.forEach((h,i)=>habit(h.id,h,i));for(const[d,l]of Object.entries(b.habitLogs||{}))for(const h of l)log(d,h);
    (b.doneList||[]).forEach((d,i)=>d.id!=='d1'&&done(d.id,d,i));for(const k in QS)(b.roadmap?.[k]||[]).forEach((m,i)=>mile(m.id,m,i,k));
    (b.kpts||[]).forEach((k,i)=>k.id!=='k1'&&kpt(k.id,k,i));
    if(isDay(b.smoke?.startDate))add('app','settings',{...conf(),smoke:{...conf().smoke,start:b.smoke.startDate}});
  }
  if(!out.length)throw Error('empty');for(const x of out)store.save(...x);store.onChange();return out.length;
}
$('restore').onchange=async e=>{
  const f=e.target.files[0],t=f&&await f.text();e.target.value='';if(!f)return;if(!ready)return toast('아직 기록을 불러오는 중이에요.');
  try{toast(`${load(JSON.parse(t))}건을 불러왔어요.`)}catch{toast('이 앱의 백업 파일이 아니에요.')}
};
// 같은 주소에서 쓰던 이전 버전의 기록이 이 기기에 남아 있으면 옮길지 물어봅니다.
const OLD='growth_2027_fold7_v1';
function offerOld(){const o=ls.get(OLD);if(!o?.updatedAt||ls.get('growth27.oldDone'))return;
  const n=Object.values(o.habitLogs||{}).flat().length+(o.doneList||[]).filter(d=>d.id!=='d1').length+(o.kpts||[]).filter(k=>k.id!=='k1').length;if(!n)return;
  $('oldText').textContent=`이 기기에 이전 앱에서 쓴 기록이 ${n}건 있어요. 지금 앱으로 옮길까요?`;$('old').hidden=false}
let installer=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e;$('installSec').hidden=false});

const A={
  settings(){go('settings')},quick(){$('quickDlg').showModal();$('qText').focus()},
  close(b){b.closest('dialog').close()},
  tick(b){const{id,d}=b.dataset,on=!ticks(d)[id];if(on)buzz();save('logs',d+'/'+id,on||null)},
  mile(b){const m={...S.miles[b.dataset.id]};m.done=!m.done;if(m.done){m.doneAt=day();buzz()}else delete m.doneAt;save('miles',b.dataset.id,m)},
  edit(b){openEdit(b.dataset.c,b.dataset.id)},
  add(b){const c=b.dataset.c,g=areas().find(a=>!a.off)?.id||'health';
    if(c==='areas'){if(areas().length>=12)return toast('영역은 12개까지 만들 수 있어요.');openEdit(c,null,{id:uid('a'),icon:'',name:'',color:Object.keys(COLORS).find(k=>!areas().some(a=>a.color===k))||'rose'})}
    else openEdit(c,uid(c[0]),c==='habits'?{goal:g,name:'',from:day(),order:Date.now()}:{q,goal:g,text:'',done:false,order:Date.now()})},
  move(b){const{c,id,n}=b.dataset,l=order(c),i=l.findIndex(x=>x[0]===id),j=i+ +n;if(i<0||!l[j])return;[l[i],l[j]]=[l[j],l[i]];
    if(c==='areas')setConf({areas:[...l.map(x=>x[1]),...areas().filter(a=>a.off)]});else l.forEach(([k,x],o)=>x.order!==o&&save(c,k,{...x,order:o}))},
  showArea(b){setConf({areas:areas().map(a=>a.id===b.dataset.id?{...a,off:false}:a)})},
  remove(){const[c,id]=editing;
    if(c==='areas'){const old=areas(),n=usedBy(id);if(old.filter(a=>!a.off).length<2)return toast('영역은 하나 이상 있어야 해요.');
      if(setConf({areas:n?old.map(a=>a.id===id?{...a,off:true}:a):old.filter(a=>a.id!==id)})){$('editDlg').close();toast(n?'영역을 숨겼어요. 지난 기록은 남아 있어요.':'삭제했어요.',()=>setConf({areas:old}))}return}
    const old=S[c][id],used=c==='habits'&&Object.values(S.logs).some(l=>l[id]);
    if(save(c,id,used?{...old,until:day()}:null)){$('editDlg').close();toast(used?'루틴을 뺐어요. 지난 기록은 남아 있어요.':'삭제했어요.',()=>save(c,id,old))}},
  day(b){pick(day(+b.dataset.n))},pick(b){pick(b.dataset.d)},yday(b){$(b.dataset.for).value=day(-1)},
  month(b){const[y,m]=cal.split('-').map(Number);cal=iso(new Date(y,m-1+ +b.dataset.n,1)).slice(0,7);paint()},
  goal(b){goal=b.dataset.g;shown=40;paint()},more(){shown+=40;paint()},q(b){q=b.dataset.q;paint()},
  skin(b){if(setConf({skin:b.dataset.k}))skin(b.dataset.k)},
  async logout(){if(store.pending.size&&!A.sure){A.sure=true;setTimeout(()=>A.sure=false,5000);return toast('아직 올리지 못한 기록이 있어요. 그래도 로그아웃하려면 한 번 더 눌러 주세요.')}A.sure=false;await store.logout()},
  async install(){const p=installer;installer=null;$('installSec').hidden=true;await p?.prompt()},
  old(){const n=load(ls.get(OLD));ls.set('growth27.oldDone',1);$('old').hidden=true;toast(`이전 기록 ${n}건을 옮겼어요.`)},oldNo(){ls.set('growth27.oldDone',1);$('old').hidden=true},
  backup(){if(!ready)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([backup()],{type:'application/json'}));a.download=`2027_growth_backup_${day()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},
  async copy(){if(!ready)return;try{await navigator.clipboard.writeText(backup());toast('백업 텍스트를 복사했어요.')}catch{toast('이 화면에서는 복사가 막혀 있어요.')}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act],[data-tab]');if(b)b.dataset.tab?go(b.dataset.tab):A[b.dataset.act](b);else if(e.target.tagName==='DIALOG')e.target.close()});
$('mods').onchange=e=>{const k=e.target.dataset.mod;if(k)setConf({mods:{...conf().mods,[k]:e.target.checked}})};
$('sQuit').onchange=e=>setConf({quit:e.target.checked});
for(const[i,k]of[['sStart','start'],['sCigs','cigs'],['sPrice','price']])$(i).onchange=e=>{const v=e.target.value;if(k==='start'&&!isDay(v))return;setConf({smoke:{...conf().smoke,[k]:k==='start'?v:k==='cigs'?(+v>0?+v:null):Math.max(0,+v||0)}})};

/* ---------- 시작 ---------- */
function tickDay(){const t=day();if(t!==known){if(picked===known){picked=t;cal=t.slice(0,7)}known=t}paint()}
setInterval(tickDay,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickDay()});
try{const t=sessionStorage.getItem('tab');if($('v-'+t))tab=t}catch{}
skin(ls.get('growth27.skin')||'amoled');paint();store.start();
try{if(!window.PREVIEW)navigator.serviceWorker?.register('./sw.js').catch(()=>{})}catch{}
}
