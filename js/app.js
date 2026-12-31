(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* data/*.js 가 window.EN2 에 [영역, 세트 번호, 문제들] 을 하나씩 넣어 둔다 */
const RAW={grammar:[],reading:[],listening:[],voca:[],theory:[]};
const LOADED=(window.EN2||[]).slice().sort((a,b)=>a[1]-b[1]);
LOADED.forEach(d=>{RAW[d[0]].push(...d[2]);});
const MISSING=$$('script[data-set]').length-LOADED.length;
const G=RAW.grammar,R=RAW.reading,L=RAW.listening;
const setsOf=a=>[...new Set(a.map(x=>x.set))].sort((x,y)=>x-y);
const QMAP={},PMAP={};
G.forEach(q=>{q.sec='g';QMAP[q.id]=q;});
[[R,'r'],[L,'l']].forEach(a=>a[0].forEach(p=>{PMAP[p.id]=p;p.sec=a[1];p.qs.forEach((q,i)=>{q.id=p.id+'#'+(i+1);q.sec=a[1];q.pid=p.id;QMAP[q.id]=q;});}));
const IDS={g:G.map(q=>q.id),l:[].concat(...L.map(p=>p.qs.map(q=>q.id))),r:[].concat(...R.map(p=>p.qs.map(q=>q.id)))};
const SECN={g:'문법',l:'청취',r:'독해'};
const GT={tense:'시제',subj:'가정법',verbal:'준동사',modal:'조동사',should:'should 생략',conn:'연결어',rel:'관계사'};
const GPER={tense:6,subj:6,verbal:6,modal:2,should:2,conn:2,rel:2};
const SUBN={present_prog:'현재진행',past_prog:'과거진행',future_prog:'미래진행',present_perf_prog:'현재완료진행',past_perf_prog:'과거완료진행',future_perf_prog:'미래완료진행',past:'가정법 과거',past_perf:'가정법 과거완료',gerund:'동명사',to_inf:'to부정사'};
const KIND={biography:'인물 전기',article:'잡지 기사',encyclopedia:'백과사전',letter:'비즈니스 편지',conversation:'대화',talk:'담화'};
const LPART={1:'개인 경험 대화',2:'소개·발표 담화',3:'장단점 비교 대화',4:'과정·요령 설명'};
const EXAMS=[['598','2027-01-10'],['599','2027-01-24'],['600','2027-02-14'],['601','2027-02-28'],['602','2027-03-14'],['603','2027-03-28'],['604','2027-04-11'],['605','2027-04-25'],['606','2027-05-09'],['607','2027-05-23']];
const AB=['a','b','c','d'];
/* 단어장: DAYS=[{d:일차,g:갈래,n:제목,ws:[단어]}], W=모든 단어. x 는 퀴즈 보기로 같이 쓰지 않을 단어 번호 */
const W=[],DAYS=RAW.voca;
DAYS.forEach(d=>{d.ws=d.words.map(a=>{const o={i:W.length,d:d.d,w:a[0],p:a[1],k:a[2],s:a[3],e:a[4],t:a[5],x:a[6]};W.push(o);return o;});});
const POS={n:'명사',v:'동사',a:'형용사',ad:'부사',ph:'표현',pr:'전치사'};

/* ---------- 저장 ---------- */
const KEY='gtelp_study_v1';
const DEF={sgRate:1,sgRep:'',thAt:0,thRate:1,thRep:false,examDate:'',voc:{},hist:{},wrong:{},mocks:[],rate:1,showQ:false,gN:'10',cur:null};
let S=(function(){try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){return Object.assign({},DEF);}})();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function record(id,ok){const h=S.hist[id]||(S.hist[id]={n:0,ok:0});h.n++;if(ok)h.ok++;h.last=ok?1:0;h.t=Date.now();if(ok)delete S.wrong[id];else S.wrong[id]=1;}
function statOf(ids){let n=0,ok=0;ids.forEach(id=>{const h=S.hist[id];if(h){n++;if(h.last)ok++;}});return{n:n,ok:ok,total:ids.length,pct:n?Math.round(ok/n*100):null};}
const pct=(a,b)=>b?Math.round(a/b*100):0;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t;}return a;}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2600);}
function verdict(sum){const avg=(sum/3).toFixed(1);
  if(sum>=195)return['pass','합계 '+sum+'점, 평균 '+avg+'점 — 65점 기준을 넘습니다.'];
  if(sum>=193)return['edge','합계 '+sum+'점, 평균 '+avg+'점 — 소수점 처리 방식에 따라 갈릴 수 있는 점수입니다. 합계 195점 이상을 목표로 잡으세요.'];
  return['fail','합계 '+sum+'점, 평균 '+avg+'점 — 195점까지 '+(195-sum)+'점 남았습니다.'];}

/* ---------- 화면 전환 ---------- */
const stack=[];let tick=null,homeJump=false;
const cur=()=>stack[stack.length-1];
function cleanup(){thOff();lsOff();clearInterval(tick);tick=null;$('#timer').textContent='';$('#timer').classList.remove('over');}
function go(name,p,replace){cleanup();if(replace)stack[stack.length-1]={name:name,p:p||{}};else{stack.push({name:name,p:p||{}});if(stack.length>1)history.pushState({n:stack.length},'');}render();window.scrollTo(0,0);}
function render(){const c=cur();const v=VIEWS[c.name](c.p);$('#ttl').textContent=v.title;$('#back').hidden=stack.length<2;const m=$('#app');m.className=v.wide?'wide':'';m.innerHTML=v.html;if(v.after)v.after();}
function renderKeep(){const y=window.scrollY;render();window.scrollTo(0,y);}
function needGuard(c){return c.name==='session'&&!c.p.graded&&!c.p.mock&&Object.keys(c.p.answers).length>0;}
window.addEventListener('popstate',function(){
  if(homeJump){homeJump=false;cleanup();stack.length=1;render();window.scrollTo(0,0);return;}
  if(stack.length<=1)return;
  if(needGuard(cur())&&!confirm('채점 전입니다. 나가면 고른 답이 사라집니다. 나갈까요?')){history.pushState({n:stack.length},'');return;}
  cleanup();stack.pop();render();
});
$('#back').addEventListener('click',()=>history.back());
function goHome(){if(stack.length>1){homeJump=true;history.go(-(stack.length-1));}else{render();window.scrollTo(0,0);}}

/* ---------- 음성 ---------- */
/* 재생하는 동안 화면이 저절로 꺼지지 않게 잡아 둔다 */
const WL={want:false,busy:false,lock:null};
function wake(on){WL.want=on;
  if(on&&!WL.lock&&!WL.busy&&navigator.wakeLock&&!document.hidden){WL.busy=true;
    navigator.wakeLock.request('screen').then(function(l){WL.busy=false;if(!WL.want){l.release();return;}WL.lock=l;l.addEventListener('release',function(){if(WL.lock===l)WL.lock=null;});},function(){WL.busy=false;});}
  if(!on&&WL.lock){const l=WL.lock;WL.lock=null;l.release();}}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&WL.want)wake(true);});
/* 청취·단어장 파일 재생기. ls={o,m,from,to,end} 는 지금 트는 것.
   o={src, dur, title, sub, steps:[앞뒤 단추로 옮길 자리(초)], cue(t)->{m:상태 글, id:강조할 칸}}
   m: full 실전처럼 · body 지문만 · line 지문 한 줄 · day 하루치 단어 · word 단어 하나 · song 노래(단어·핵심 이론) */
const LA=new Audio();LA.preload='auto';
let ls=null,lsWant=null,lsGoal=null,lsWait=false,lsT=0;
/* a 에서 t 초까지 시작한 것의 개수 */
function lsAt(a,t){let i=0;while(i<a.length&&a[i]<=t+.05)i++;return i;}
/* 청취 지문: p.au={src, first:첫 문항 번호, dur:전체 초, mb, q:[질문 시작], b:지문 안내, l:[줄 시작], e:지문 끝, a:답 고르기 안내, r:[질문 다시 시작]}  _src/audio/make_listening.py */
function lsPart(p){const A=p.au;return{src:A.src,dur:A.dur,title:p.title_ko,sub:'청취 '+p.set+'세트 Part '+p.part,steps:A.q.concat(A.l,[A.a],A.r),cue:function(t){let i;
  if(t<A.l[0]-.05){i=t<A.b-.05?lsAt(A.q,t):0;return{m:i?'질문 읽는 중 '+i+' / '+A.q.length:'안내'};}
  if(t<A.e){i=lsAt(A.l,t);return{m:'지문 재생 중 '+i+' / '+A.l.length,id:'ln-'+i};}
  i=lsAt(A.r,t);return{m:i?'질문 다시 읽는 중 '+i+' / '+A.r.length+' — 답을 고르세요':'안내'};}};}
/* 단어장 하루치: d.au={src, dur, mb, w:[단어 시작], x:[예문 시작], e:[예문 끝]}  _src/audio/make_voca.py */
function lsDay(d){return{src:d.au.src,dur:d.au.dur,title:d.d+'일차 단어',sub:d.n,steps:d.au.w,cue:function(t){const i=Math.max(1,lsAt(d.au.w,t)),o=d.ws[i-1];return{m:i+' / '+d.ws.length+' · '+o.w,id:'vi-'+o.i};}};}
/* 단어 노래: d.so={src, dur, mb, t:가락 이름, w:[절에서 단어 시작], k:[후렴에서 뜻 시작], a:[후렴에서 영어 시작], s:[부르는 뜻]}  여섯 단어씩 절과 후렴  _src/audio/make_song.py */
const SG=6;
/* 노래에서 되풀이할 묶음: G=[묶음마다 시작하는 초]. 묶음 처음(sgFrom)은 첫 말보다 조금 앞이라 여유를 둔다. 없으면 되감은 자리를 앞 묶음으로 본다 */
const sgGrp=(o,t)=>Math.max(0,lsAt(o.G,t+.1)-1);
const sgFrom=(o,g)=>g?o.G[g]-.05:0, sgTo=(o,g)=>g+1<o.G.length?o.G[g+1]-.06:o.dur+9;
/* cue 의 sg = 노래 화면 맨 위 칸에 보일 것 {t:안내, w:큰 글자, k:작은 글자, en:큰 글자가 영어인지, ch:후렴·되묻기 바탕, hid:떠올리는 중이라 목록의 답을 가림} */
function lsSong(d){const A=d.so,st=A.w.concat(A.k).sort((a,b)=>a-b);return{src:A.src,dur:A.dur,title:d.d+'일차 단어 노래',sub:d.n,steps:st,G:A.w.filter((x,i)=>i%SG===0),cue:function(t){
  const j=lsAt(st,t)-1;if(j<0)return{m:'시작합니다',sg:SG0};
  const c=A.w.indexOf(st[j])<0,i=c?A.k.indexOf(st[j]):A.w.indexOf(st[j]),o=d.ws[i],hid=c&&t<A.a[i]-.05;
  return{m:(Math.floor(i/SG)+1)+'묶음 '+(c?'후렴':'절')+' · '+(hid?A.s[i]:o.w),id:'sw-'+o.i,sg:{t:c?(hid?'후렴 · 뜻을 듣고 영어를 떠올려 보세요':'후렴 · 맞혔나요?'):'절 · 따라 불러 보세요',w:hid?'?':o.w,k:A.s[i],en:true,ch:c,hid:hid}};}};}
const SG0={t:'영어 두 번, 뜻 한 번 부르고 후렴에서 뒤집습니다',w:'♪',k:''};
function sgShow(c){const e=$('#sg');if(!e||!c)return;$('#sgt').textContent=c.t;const w=$('#sgw');w.textContent=c.w;w.lang=c.en?'en':'ko';$('#sgk').textContent=c.k;e.classList.toggle('ch',!!c.ch);}
const lsRate=()=>(ls&&ls.m==='song'?S.sgRate:S.rate)||1;
const lsNow=()=>lsWant!=null?lsWant:LA.currentTime;
const lsOn=()=>!!ls&&!ls.end&&ls.m!=='word';
/* 상태 글(#lst)과 멈춤 단추(#lsgo)를 맞춘다. 단추에 data-go 가 있으면(단어장) 멈춰 있을 때 그 이름으로 처음부터 튼다 */
function lsBar(){$$('.ln.cur,.vi.cur,.sgl.cur').forEach(x=>x.classList.remove('cur','hid'));
  const e=$('#lst'),b=$('#lsgo'),on=!!ls&&!LA.paused,c=ls?ls.o.cue(lsNow()):null;
  if(on&&'mediaSession' in navigator&&window.MediaMetadata&&ls.shown!==c.m){ls.shown=c.m;navigator.mediaSession.metadata=new MediaMetadata({title:ls.o.title,artist:ls.o.sub+' · '+c.m,artwork:[{src:'og-image.png',sizes:'1200x630',type:'image/png'}]});}
  if(c&&c.sg&&!ls.end)sgShow(c.sg);
  if(!e||!b)return;const go=b.dataset.go;
  if(lsOn()){e.textContent=on&&lsWait?'불러오는 중…':(on?'':'멈춤 · ')+c.m;b.disabled=false;b.textContent=on?'멈춤':'이어 듣기';
    const h=c.id&&document.getElementById(c.id);if(h){h.classList.add('cur');if(c.sg&&c.sg.hid)h.classList.add('hid'); /* 후렴·되묻기에서 떠올리는 동안 목록의 답도 가린다 */
      if((ls.m==='day'||ls.m==='song')&&ls.at!==c.id){ls.at=c.id;const q=h.getBoundingClientRect(),z=$('#sg'),top=z?z.getBoundingClientRect().bottom+4:64;if(q.top<top||q.bottom>window.innerHeight-96)h.scrollIntoView({block:'center',behavior:'smooth'});}}}
  else{if(ls&&ls.m!=='word')e.textContent='재생이 끝났습니다.';else if(e.dataset.def)e.textContent=e.dataset.def;b.disabled=!go;b.textContent=go||'멈춤';}}
function lsSeek(t){lsGoal=null;if(ls)ls.g=null;if(LA.readyState){lsWant=null;LA.currentTime=t;}else lsWant=t;}
function lsPlay(o,m,from,to){clearTimeout(lsT);ls={o:o,m:m,from:from,to:to,end:false};
  if(LA.error||LA.getAttribute('src')!==o.src){LA.src=o.src;LA.load();lsWait=true;}
  lsSeek(from);lsGo();}
function lsGo(){LA.defaultPlaybackRate=LA.playbackRate=lsRate();const r=LA.play();if(r)r.catch(function(e){if(e.name!=='AbortError'&&!LA.error)lsFail();});lsBar();}
function lsFail(){lsWait=false;LA.pause();ls=null;lsBar();const m='음성 파일을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.';toast(m);const e=$('#lst');if(e&&!e.dataset.def)e.textContent=m;}
function lsEnd(){clearTimeout(lsT);if(!ls||ls.end)return;
  if(ls.m==='song'&&S.sgRep&&LA.ended){lsSeek(S.sgRep==='g'?sgFrom(ls.o,sgGrp(ls.o,ls.o.dur)):0);lsGo();return;}ls.end=true;LA.pause();lsBar();}
/* 이 화면을 떠나면 끄고 파일도 놓아 준다 */
function lsOff(){clearTimeout(lsT);if(!ls)return;ls=null;LA.pause();lsWant=lsGoal=null;lsWait=false;LA.removeAttribute('src');LA.load();if('mediaSession' in navigator)navigator.mediaSession.metadata=null;}
/* 앞뒤 단추(잠금 화면에서도): 질문·지문 줄·단어 단위로 옮긴다. 3초 넘게 들었으면 「이전」은 그 처음으로 */
function lsMove(d){if(!lsOn())return;const all=ls.o.steps.filter(t=>t>=ls.from-.01&&t<ls.to),now=lsNow(),i=lsAt(all,now)-1;
  if(d>0){if(i+1<all.length)lsSeek(all[i+1]);}else lsSeek(i<0?ls.from:all[now-all[i]<3?Math.max(0,i-1):i]);lsBar();}
/* 정한 자리에서 멈춘다. timeupdate 는 0.25초마다라 남은 시간이 짧으면 시계로 맞춘다 */
function lsTick(){clearTimeout(lsT);if(!ls||ls.end||LA.paused||LA.seeking||lsWant!=null)return;let to=ls.to;
  if(ls.m==='song'&&S.sgRep==='g'){const o=ls.o;if(ls.g==null)ls.g=sgGrp(o,LA.currentTime);to=sgTo(o,ls.g);if(LA.currentTime>=to-.02){lsSeek(sgFrom(o,ls.g));lsBar();return;}}
  const left=(to-LA.currentTime)/LA.playbackRate;
  if(left<=.02&&to===ls.to){lsEnd();return;}if(left<.5)lsT=setTimeout(lsTick,left*1000);lsBar();}
LA.addEventListener('loadedmetadata',function(){if(lsWant!=null){LA.currentTime=lsGoal=lsWant;lsWant=null;}LA.playbackRate=lsRate();});
LA.addEventListener('canplay',function(){if(lsGoal!=null&&Math.abs(LA.currentTime-lsGoal)>1.5)LA.currentTime=lsGoal;lsGoal=null;});
LA.addEventListener('timeupdate',lsTick);
LA.addEventListener('ended',lsEnd);
/* 실전처럼 풀 때는 보기를, 노래할 때는 가사를 봐야 하니 화면이 저절로 꺼지지 않게 한다(전원 단추로 꺼도 소리는 이어진다) */
LA.addEventListener('play',function(){if(ls&&ls.end){ls.end=false;ls.to=ls.o.dur+9;}wake(!!ls&&(ls.m==='full'||ls.m==='song'));lsBar();}); /* 다 들은 뒤 잠금 화면에서 다시 누르면 이어서 끝까지 */
LA.addEventListener('pause',function(){wake(false);lsBar();});
LA.addEventListener('waiting',function(){lsWait=true;lsBar();});
LA.addEventListener('playing',function(){lsWait=false;lsBar();});
LA.addEventListener('error',function(){if(LA.getAttribute('src'))lsFail();});

/* ---------- 문제 한 개 ---------- */
function gText(q,graded){let t=esc(q.q);
  if(graded){if(q.clue){const c=esc(q.clue);const k=t.indexOf(c);if(k>=0)t=t.slice(0,k)+'<mark>'+c+'</mark>'+t.slice(k+c.length);}
    return t.replace('________','<b class="fill">'+esc(q.c[q.a])+'</b>');}
  return t.replace('________','<span class="blank"></span>');}
function qHTML(q,o){
  let text;
  if(q.sec==='g')text=gText(q,o.graded);
  else if(o.hideQ)text='<span class="muted">질문은 음성으로만 나옵니다. 보기만 보고 고르세요.</span>';
  else text=esc(q.q).replace('________','<span class="blank"></span>');
  const ch=q.c.map(function(c,i){let cls='';if(o.graded){if(i===q.a)cls='ok';else if(i===o.picked)cls='no';}else if(i===o.picked)cls='on';
    return '<button class="'+cls+'" data-act="pick" data-id="'+q.id+'" data-i="'+i+'"'+(o.graded?' disabled':'')+'><i>'+AB[i]+'</i><span>'+esc(c)+'</span></button>';}).join('');
  let ex='';
  if(o.graded){const ok=o.picked===q.a;let tag='';
    if(q.sec==='g')tag=' · '+GT[q.type]+(SUBN[q.sub]?' ('+SUBN[q.sub]+')':'');
    let ev='';
    if(q.sec==='r'&&q.para)ev='<button class="lnk" data-act="evi" data-t="pa-'+q.para+'">근거: '+q.para+'문단 보기</button>';
    if(q.sec==='l'&&q.line)ev='<button class="lnk" data-act="evi" data-t="ln-'+q.line+'">근거: '+q.line+'번째 줄 보기</button>';
    ex='<div class="ex '+(ok?'good':'bad')+'"><div class="exh">'+(ok?'정답':(o.picked==null?'안 풂':'오답'))+' · 답 ('+AB[q.a]+')'+tag+'</div><p>'+esc(q.ex)+'</p>'+(q.ko?'<p class="ko">'+esc(q.ko)+'</p>':'')+ev+'</div>';}
  return '<section class="q"><div class="qh">'+(o.num?'<span class="n">'+o.num+'.</span>':'')+'<div>'+text+'</div></div><div class="ch">'+ch+'</div>'+ex+'</section>';}

/* ---------- 세션(세트·지문·모의고사) ---------- */
function mkSession(o){return Object.assign({title:'',steps:[],answers:{},graded:false,i:0,tm:{},mock:0,reveal:{}},o);}
function stepQs(st){return st.kind==='g'?st.ids.map(id=>QMAP[id]):PMAP[st.pid].qs;}
function sessQs(s){return[].concat(...s.steps.map(stepQs));}
/* 청취 지문을 따로 풀 때도 음성이 읽어 주는 번호(모의고사와 같은 27~52)로 매긴다 */
function numMap(s){const m={},p=s.steps.length===1&&s.steps[0].kind==='l'?PMAP[s.steps[0].pid]:null,n=p?p.au.first:1;sessQs(s).forEach((q,i)=>{m[q.id]=i+n;});return m;}
function scoreOf(s){const r={g:[0,0],l:[0,0],r:[0,0],types:{}};sessQs(s).forEach(function(q){const ok=s.answers[q.id]===q.a;r[q.sec][1]++;if(ok)r[q.sec][0]++;if(q.sec==='g'){const t=r.types[q.type]||(r.types[q.type]=[0,0]);t[1]++;if(ok)t[0]++;}});return r;}
function mkSingle(p){const r=p.sec==='r';return mkSession({title:(r?'독해':'청취')+' '+p.set+'세트 · Part '+p.part,steps:[{kind:p.sec,pid:p.id,label:'Part '+p.part,timer:r?{key:'r',sec:600}:null}]});}
function mkGSet(n){return mkSession({title:'문법 실전 '+n+'세트',steps:[{kind:'g',ids:G.filter(q=>q.set===n).map(q=>q.id),label:'문법',timer:{key:'g',sec:1200}}]});}
function mkMock(n){const st=[{kind:'g',ids:G.filter(q=>q.set===n).map(q=>q.id),label:'문법',timer:{key:'g',sec:1200}}];
  L.filter(p=>p.set===n).forEach(p=>st.push({kind:'l',pid:p.id,label:'청취 '+p.part}));
  R.filter(p=>p.set===n).forEach(p=>st.push({kind:'r',pid:p.id,label:'독해 '+p.part,timer:{key:'r',sec:2400}}));
  return mkSession({title:'모의고사 '+n+'회',steps:st,mock:n});}
function keepMock(s){if(s.mock&&!s.graded){s.savedAt=Date.now();S.cur=s;save();}}
function typeTable(sc){const ks=Object.keys(GT).filter(k=>sc.types[k]);if(!ks.length)return'';
  return '<table class="tb"><tr><th>문법 유형</th><th>맞음</th><th>정답률</th></tr>'+ks.map(k=>'<tr><td>'+GT[k]+'</td><td>'+sc.types[k][0]+' / '+sc.types[k][1]+'</td><td>'+pct(sc.types[k][0],sc.types[k][1])+'%</td></tr>').join('')+'</table>';}
function summaryHTML(s){const sc=scoreOf(s);const secs=['g','l','r'].filter(k=>sc[k][1]);let h='<div class="card sum">';
  if(s.mock){const pts=secs.map(k=>pct(sc[k][0],sc[k][1]));const sum=pts.reduce((a,b)=>a+b,0);const v=verdict(sum);
    h+='<div class="big '+v[0]+'">'+(sum/3).toFixed(1)+'<small> 점 (세 영역 평균)</small></div><p class="vd '+v[0]+'">'+v[1]+'</p>';
    h+='<table class="tb"><tr><th>영역</th><th>맞음</th><th>점수</th></tr>'+secs.map((k,i)=>'<tr><td>'+SECN[k]+'</td><td>'+sc[k][0]+' / '+sc[k][1]+'</td><td>'+pts[i]+'</td></tr>').join('')+'<tr><td><b>합계</b></td><td></td><td><b>'+sum+' / 300</b></td></tr></table>';
  }else{const k=secs[0];h+='<div class="big">'+sc[k][0]+'<small> / '+sc[k][1]+' 정답</small></div>';
    if(sc[k][1]>=26)h+='<p>영역 점수로 치면 <b>'+pct(sc[k][0],sc[k][1])+'점</b>입니다.</p>';}
  return h+typeTable(sc)+'</div>';}
function readHTML(p,s,nums){const g=s.graded;
  const paras=p.paras.map(function(t,i){const h=esc(t).replace(/\[\[(.+?)\]\]/g,'<span class="vw">$1</span>');
    return '<p class="para" id="pa-'+(i+1)+'"><span class="pn">'+(i+1)+'</span>'+h+'</p>'+(g&&p.paras_ko?'<p class="pko" hidden>'+esc(p.paras_ko[i])+'</p>':'');}).join('');
  const qs=p.qs.map(q=>qHTML(q,{num:nums[q.id],picked:s.answers[q.id],graded:g})).join('');
  return '<div class="rd" data-tab="pass"><div class="tabs"><button class="on" data-act="tab" data-t="pass">지문</button><button data-act="tab" data-t="qs">문제 '+p.qs.length+'개</button></div>'+
    '<article class="pass"><div class="kind">Part '+p.part+' · '+(KIND[p.kind]||'')+'</div><h2>'+esc(p.title)+'</h2>'+(g?'<button class="lnk" data-act="ko">문단별 해석 보기 / 숨기기</button>':'')+paras+'</article><div class="qs">'+qs+'</div></div>';}
const rateOpts=v=>[0.8,0.9,1,1.1].map(r=>'<option value="'+r+'"'+(+(v||S.rate)===r?' selected':'')+'>'+r.toFixed(1)+'배</option>').join('');
function listenHTML(p,s,nums){const g=s.graded,show=g||s.reveal[p.id];
  let h='<div class="player"><div class="kind">Part '+p.part+' · '+LPART[p.part]+'</div><h2>'+esc(p.title_ko)+'</h2>'+
    '<div class="pbtn"><button class="pri" data-act="play" data-m="full" data-pid="'+p.id+'">▶ 실전처럼 듣기</button><button data-act="play" data-m="body" data-pid="'+p.id+'">지문만 듣기</button><button id="lsgo" data-act="lsgo" disabled>멈춤</button></div>'+
    '<div class="prow"><label>속도 <select data-chg="rate">'+rateOpts()+'</select></label>'+(g?'':'<label><input type="checkbox" data-chg="showq"'+(S.showQ?' checked':'')+'> 질문 글 보기</label>')+'</div>'+
    '<div class="lst" id="lst">실전처럼 듣기: 질문 → 지문 → 질문 순서로 들려줍니다('+thMin(p.au.dur)+').</div>'+
    '<p class="small muted">화면을 꺼도 이어집니다. 사람이 녹음한 것이 아니라 AI로 만든 음성입니다.</p>'+
    '<div class="lnks"><a class="lnk thdl" href="'+p.au.src+'" download="listening_'+p.set+'_'+p.part+'.mp3">음성 파일 저장 ('+p.au.mb+'MB)</a>'+
    (show?'':'<button class="lnk" data-act="reveal" data-pid="'+p.id+'">소리가 안 나오면: 스크립트 글로 보기</button>')+'</div></div>';
  if(show){h+='<div class="script">'+p.lines.map(function(ln,i){const nm=ln.s==='N'?'':'<b>'+esc((p.speakers&&p.speakers[ln.s])||ln.s)+'</b>';
      return '<button class="ln" id="ln-'+(i+1)+'" data-act="line" data-pid="'+p.id+'" data-n="'+i+'">'+nm+esc(ln.t)+(g&&p.lines_ko?'<small>'+esc(p.lines_ko[i])+'</small>':'')+'</button>';}).join('')+'</div>';}
  h+=p.qs.map(q=>qHTML(q,{num:nums[q.id],picked:s.answers[q.id],graded:g,hideQ:!g&&!S.showQ})).join('');
  return h;}
function timerFor(s,st){const el=$('#timer');clearInterval(tick);tick=null;el.textContent='';el.classList.remove('over');
  if(s.graded||!st.timer)return;const k=st.timer.key;if(!s.tm[k]){s.tm[k]=Date.now()+st.timer.sec*1000;keepMock(s);}
  const upd=function(){let d=Math.round((s.tm[k]-Date.now())/1000);const over=d<0;d=Math.abs(d);el.classList.toggle('over',over);el.textContent=(over?'초과 +':'')+Math.floor(d/60)+':'+String(d%60).padStart(2,'0');};
  upd();tick=setInterval(upd,500);}
function countHTML(s){const qs=sessQs(s);return qs.filter(q=>s.answers[q.id]!=null).length+' / '+qs.length+' 답함';}

/* ---------- 화면들 ---------- */
const VIEWS={};
function fmtD(d){return (d.getMonth()+1)+'월 '+d.getDate()+'일('+'일월화수목금토'[d.getDay()]+')';}
VIEWS.home=function(){
  let dd='';
  if(S.examDate){const d=new Date(S.examDate+'T00:00:00');const t=new Date();t.setHours(0,0,0,0);const n=Math.round((d-t)/864e5);const res=new Date(d.getTime()+5*864e5);
    dd='<div class="dd"><strong>'+(n>0?'D-'+n:(n===0?'D-DAY':'D+'+(-n)))+'</strong><span>'+fmtD(d)+' 시험 · 성적 발표 '+fmtD(res)+' 예정</span></div>';}
  const known=EXAMS.some(e=>e[1]===S.examDate);
  const opts='<option value="">시험일 고르기</option>'+EXAMS.map(e=>{const d=new Date(e[1]+'T00:00:00');return '<option value="'+e[1]+'"'+(S.examDate===e[1]?' selected':'')+'>'+e[0]+'회 · '+fmtD(d)+'</option>';}).join('')+'<option value="x"'+(S.examDate&&!known?' selected':'')+'>직접 입력</option>';
  const st={g:statOf(IDS.g),l:statOf(IDS.l),r:statOf(IDS.r)};
  const rows=['g','l','r'].map(k=>'<div class="srow"><b>'+SECN[k]+'</b><div class="meter"><i style="width:'+(st[k].pct||0)+'%"></i></div><em>'+(st[k].pct==null?'아직 없음':st[k].pct+'% · '+st[k].n+'/'+st[k].total)+'</em></div>').join('');
  let est='<p class="small muted">세 영역을 모두 풀어 보면 예상 평균이 나옵니다. 정답률은 문제마다 마지막으로 푼 결과로 셉니다.</p>';
  if(st.g.n&&st.l.n&&st.r.n){const sum=st.g.pct+st.l.pct+st.r.pct;const v=verdict(sum);est='<p class="vd '+v[0]+'"><b>지금 정답률 기준</b> '+v[1]+'</p>';}
  const wn=Object.keys(S.wrong).filter(id=>QMAP[id]).length;
  const curBtn=S.cur?'<button class="row" data-act="resume"><div class="nm"><b>풀던 '+esc(S.cur.title)+' 이어서 풀기</b><span>'+countHTML(S.cur)+'</span></div><div class="st">이어서 →</div></button>':'';
  const miss=MISSING>0?'<div class="card"><b>문제 파일 '+MISSING+'개를 불러오지 못했습니다.</b><p class="small muted">인터넷 연결을 확인하고 새로고침해 주세요. 파일로 열었다면 폴더째 받아서 열어야 합니다.</p><button class="btn" style="margin-top:8px" data-act="reload">새로고침</button></div>':'';
  return{title:'영어 Level 2 · 65점 연습장',html:miss+
    '<div class="card">'+dd+'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:'+(dd?'10':'0')+'px"><select data-chg="exam" aria-label="시험일">'+opts+'</select>'+(S.examDate&&!known||S.examX?'<input type="date" data-chg="examd" value="'+esc(S.examDate)+'" aria-label="시험 날짜">':'')+'</div></div>'+
    '<div class="card"><h2>내 정답률</h2>'+rows+est+'</div>'+curBtn+
    '<div class="grid">'+
      '<button class="tile hot" data-act="nav" data-v="gmenu"><b>문법</b><span>문제 '+G.length+'개 · 실전 세트 '+setsOf(G).length+'개</span></button>'+
      '<button class="tile" data-act="nav" data-v="sheet"><b>핵심 이론</b><span>'+(TS.length?'문법 유형 7가지 · 음성과 노래':CUE.length?'문법 유형 7가지 · 음성으로 듣기':'문법 유형 7가지 단서·함정')+'</span></button>'+
      (W.length?'<button class="tile" data-act="nav" data-v="voca"><b>단어장</b><span>'+(vCount(W).ok?'외운 단어 '+vCount(W).ok+' / '+W.length:W.length+'단어 · 노래로도 외우기')+'</span></button>':'')+
      '<button class="tile" data-act="nav" data-v="rlist"><b>독해</b><span>지문 '+R.length+'개 · 문제 '+IDS.r.length+'개</span></button>'+
      '<button class="tile" data-act="nav" data-v="llist"><b>청취</b><span>지문 '+L.length+'개 · 문제 '+IDS.l.length+'개</span></button>'+
      '<button class="tile" data-act="nav" data-v="mocks"><b>모의고사</b><span>'+mockSets().length+'회분 · 회당 80문항</span></button>'+
      '<button class="tile" data-act="nav" data-v="wrong"><b>오답 노트</b><span>'+(wn?wn+'문제 남음':'틀린 문제가 모입니다')+'</span></button>'+
      '<button class="tile" data-act="nav" data-v="calc"><b>점수 계산기</b><span>몇 개 맞으면 65점?</span></button>'+
    '</div>'+
    '<div class="note">여기 문제는 실제 기출이 아니라 같은 형식·유형으로 새로 쓴 연습 문제입니다. 실제 시험과 난이도·점수가 다를 수 있으니, 시험 주관 기관 사이트의 공식 샘플 테스트도 꼭 풀어 보세요.</div>'+
    '<p class="small muted" style="text-align:center">기록은 이 브라우저에만 저장됩니다. <button class="lnk" data-act="reset">기록 모두 지우기</button></p>'};};

VIEWS.gmenu=function(){
  const nsel='<select data-chg="gn" aria-label="문제 수">'+[['10','10문제'],['20','20문제'],['all','전부']].map(o=>'<option value="'+o[0]+'"'+(S.gN===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>';
  const types=Object.keys(GT).map(function(k){const ids=G.filter(q=>q.type===k).map(q=>q.id);const s=statOf(ids);
    return '<button class="row" data-act="gtype" data-k="'+k+'"><div class="nm"><b>'+GT[k]+'</b><span>실전 26문항 중 '+GPER[k]+'문항 · 문제 '+ids.length+'개</span><div class="meter'+(s.pct!=null&&s.pct<70?' no':' ok')+'"><i style="width:'+(s.pct||0)+'%"></i></div></div><div class="st">'+(s.pct==null?'안 풂':s.pct+'%<br>'+s.n+'/'+s.total)+'</div></button>';}).join('');
  const sets=setsOf(G).map(function(n){const s=statOf(G.filter(q=>q.set===n).map(q=>q.id));
    return '<button class="row" data-act="gset" data-n="'+n+'"><div class="nm"><b>실전 '+n+'세트</b><span>26문항 · 20분 · 끝나고 한꺼번에 채점</span></div><div class="st">'+(s.n?s.ok+' / '+s.n+' 맞음':'안 풂')+'</div></button>';}).join('');
  return{title:'문법',html:
    '<div class="card"><h2>유형별 연습</h2><p class="small muted">고르자마자 정답과 해설이 나옵니다. 안 푼 문제와 틀린 문제가 먼저 나옵니다.</p><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px"><span class="small">한 번에</span>'+nsel+'<button class="btn" data-act="gtype" data-k="">전 유형 섞어서 풀기</button></div></div>'+types+
    '<h3>실전 세트</h3>'+sets+
    '<button class="row" data-act="nav" data-v="sheet"><div class="nm"><b>핵심 이론</b><span>유형 7가지의 단서와 함정'+(TS.length?' · 음성과 노래':CUE.length?' · 음성으로 듣기':'')+'</span></div><div class="st">→</div></button>'};};

VIEWS.gquiz=function(p){
  if(p.i>=p.ids.length){
    const tot=p.ids.length;const by={};p.ids.forEach(function(id){const q=QMAP[id];const t=by[q.type]||(by[q.type]=[0,0]);t[1]++;if(p.res[id])t[0]++;});
    return{title:p.title,html:'<div class="card sum"><div class="big">'+p.ok+'<small> / '+tot+' 정답</small></div>'+typeTable({types:by})+'</div>'+
      (p.wrongIds.length?'<button class="pri" style="width:100%;margin-bottom:8px" data-act="gwrong">틀린 '+p.wrongIds.length+'문제 다시 풀기</button>':'')+
      '<button class="btn" style="width:100%;margin-bottom:8px" data-act="gmore">같은 조건으로 더 풀기</button><button class="btn" style="width:100%" data-act="back">돌아가기</button>'};}
  const q=QMAP[p.ids[p.i]],graded=p.picked!=null;
  return{title:p.title,html:'<div class="prog"><i style="width:'+Math.round(p.i/p.ids.length*100)+'%"></i></div><div class="cntline"><span>'+(p.i+1)+' / '+p.ids.length+'</span><span>맞음 '+p.ok+'</span></div>'+
    qHTML(q,{picked:p.picked,graded:graded})+(graded?'<div class="bar"><div class="barin"><span class="cnt"><span class="kbd">키보드: Enter</span></span><button class="pri" data-act="gnext">'+(p.i+1<p.ids.length?'다음 문제 →':'결과 보기')+'</button></div></div>':'<p class="hint kbd">키보드로도 고를 수 있습니다: 1·2·3·4 또는 a·b·c·d</p>')};};

/* 지문·스크립트 목록을 세트별로 묶는다 */
function passList(arr,kind){
  return setsOf(arr).map(n=>'<h3>'+n+'세트</h3>'+arr.filter(p=>p.set===n).map(function(p){const s=statOf(p.qs.map(q=>q.id));
    return '<button class="row" data-act="open" data-pid="'+p.id+'"><div class="nm"><b>Part '+p.part+' · '+esc(p.title_ko||p.title)+'</b><span>'+kind(p)+' · '+p.qs.length+'문항</span></div><div class="st">'+(s.n?s.ok+' / '+s.n:'안 풂')+'</div></button>';}).join('')).join('');}
VIEWS.rlist=function(){
  return{title:'독해',html:'<div class="card"><p class="small muted">실전은 지문 4개(전기 · 기사 · 백과사전 · 편지)에 7문항씩, 40분입니다. 지문 하나에 10분을 넘기지 않는 연습을 하세요. 마지막 두 문항은 늘 어휘(동의어) 문제입니다.</p></div>'+
    passList(R,p=>KIND[p.kind]||'')};};
VIEWS.llist=function(){
  return{title:'청취',html:'<div class="card"><p class="small muted">지문과 질문을 음성 파일로 들려줍니다. 사람이 녹음한 것이 아니라 AI로 만든 음성이라 실제 시험 성우와 다릅니다. 실전처럼 질문 글은 숨겨 두었고, 보기만 보고 풉니다. 채점하면 스크립트와 해석이 나옵니다.</p><p class="small muted">화면을 꺼도 이어집니다. 꺼질 때 소리가 멈추면 크롬이나 사파리에서 열거나, 파일을 저장해 음악 앱으로 들으세요.</p></div>'+
    passList(L,p=>LPART[p.part])};};
function mockSets(){return setsOf(R).filter(n=>L.some(p=>p.set===n)&&G.some(q=>q.set===n));}
VIEWS.mocks=function(){
  const sets=mockSets();
  return{title:'모의고사',html:'<div class="card"><p>실전과 같은 순서로 풉니다: <b>문법 26문항(20분) → 청취 26문항(약 30분) → 독해 28문항(40분)</b>. 다 풀고 제출하면 영역별 점수와 평균이 나옵니다.</p><p class="small muted">시간이 지나도 강제로 넘기지는 않고, 넘긴 시간만 빨갛게 보여 줍니다. 풀던 내용은 저장되어 나중에 이어서 풀 수 있습니다.</p></div>'+
    (S.cur?'<button class="row" data-act="resume"><div class="nm"><b>풀던 '+esc(S.cur.title)+' 이어서 풀기</b><span>'+countHTML(S.cur)+'</span></div><div class="st">이어서 →</div></button>':'')+
    sets.map(function(n){const last=S.mocks.filter(m=>m.set===n).slice(-1)[0];let st='안 풂';if(last){const sum=pct(last.g[0],last.g[1])+pct(last.l[0],last.l[1])+pct(last.r[0],last.r[1]);st='지난번 평균 '+(sum/3).toFixed(1);}
      return '<button class="row" data-act="mock" data-n="'+n+'"><div class="nm"><b>모의고사 '+n+'회</b><span>80문항 · 약 90분</span></div><div class="st">'+st+'</div></button>';}).join('')+
    (S.mocks.length?'<h3>지난 기록</h3><table class="tb"><tr><th>날짜</th><th>문법</th><th>청취</th><th>독해</th><th>평균</th></tr>'+S.mocks.slice().reverse().map(function(m){const a=pct(m.g[0],m.g[1]),b=pct(m.l[0],m.l[1]),c=pct(m.r[0],m.r[1]);const d=new Date(m.t);return '<tr><td>'+(d.getMonth()+1)+'/'+d.getDate()+' · '+m.set+'회</td><td>'+a+'</td><td>'+b+'</td><td>'+c+'</td><td><b>'+((a+b+c)/3).toFixed(1)+'</b></td></tr>';}).join('')+'</table>':'')};};

VIEWS.session=function(s){
  const st=s.steps[s.i],nums=numMap(s),multi=s.steps.length>1;let h='';
  if(s.graded&&!multi)h+=summaryHTML(s);
  if(multi)h+='<div class="stepbar">'+s.steps.map(function(x,i){const qs=stepQs(x);const done=qs.every(q=>s.answers[q.id]!=null);return '<button class="'+(i===s.i?'on':(done?'done':''))+'" data-act="step" data-i="'+i+'">'+esc(x.label)+'</button>';}).join('')+'</div>';
  if(st.kind==='g'){if(!s.graded)h+='<p class="hint">빈칸에 알맞은 것을 고르세요. 채점은 끝에서 한꺼번에 합니다.</p>';h+=st.ids.map(id=>qHTML(QMAP[id],{num:nums[id],picked:s.answers[id],graded:s.graded})).join('');}
  else if(st.kind==='r')h+=readHTML(PMAP[st.pid],s,nums);
  else h+=listenHTML(PMAP[st.pid],s,nums);
  const last=s.i===s.steps.length-1;let bar='<span class="cnt" id="cnt">'+(s.graded?'':countHTML(s))+'</span>';
  if(multi&&s.i>0)bar+='<button data-act="step" data-i="'+(s.i-1)+'">← 이전</button>';
  if(!last)bar+='<button class="pri" data-act="step" data-i="'+(s.i+1)+'">'+(s.graded?'다음':'다음: '+esc(s.steps[s.i+1].label))+' →</button>';
  if(s.graded)bar+=multi?'<button'+(last?' class="pri"':'')+' data-act="toresult">결과로</button>':'<button data-act="retry">다시 풀기</button><button class="pri" data-act="back">목록으로</button>';
  else if(last)bar+='<button class="pri" data-act="grade">'+(multi?'제출하고 채점':'채점하기')+'</button>';
  h+='<div class="bar"><div class="barin">'+bar+'</div></div>';
  return{title:s.title+(multi?' · '+st.label:''),wide:st.kind==='r',html:h,after:function(){timerFor(s,st);lsBar();}};};
VIEWS.result=function(s){
  return{title:s.title+' 결과',html:summaryHTML(s)+'<button class="pri" style="width:100%;margin-bottom:8px" data-act="review">문제·해설 다시 보기</button><button class="btn" style="width:100%" data-act="home">홈으로</button><p class="small muted" style="margin-top:12px">틀린 문제는 오답 노트에 들어갔습니다. 청취는 실제 시험 음성이 아니라 AI로 만든 음성이라 체감 난이도가 다를 수 있습니다.</p>'};};

VIEWS.wrong=function(){
  const ids=Object.keys(S.wrong).filter(id=>QMAP[id]);
  const vn=vCount(W).no,vh=vn?'<h3>단어장</h3><button class="row" data-act="vunk"><div class="nm"><b>모르는 단어 '+vn+'개</b><span>카드로 다시 외우기</span></div><div class="st">→</div></button>':'';
  if(!ids.length)return{title:'오답 노트',html:vh+'<div class="card"><p>틀린 문제가 없습니다. 문제를 풀다가 틀리면 여기에 모이고, 다시 풀어 맞히면 빠집니다.</p></div>'};
  const g=ids.filter(id=>QMAP[id].sec==='g');const by={};g.forEach(id=>{const t=QMAP[id].type;by[t]=(by[t]||0)+1;});
  const pm={};ids.filter(id=>QMAP[id].sec!=='g').forEach(id=>{const k=QMAP[id].pid;pm[k]=(pm[k]||0)+1;});
  let h='';
  if(g.length)h+='<div class="card"><h2>문법 '+g.length+'문제</h2><p class="small muted">'+Object.keys(by).map(k=>GT[k]+' '+by[k]).join(' · ')+'</p><button class="pri" style="width:100%;margin-top:8px" data-act="gwrongall">틀린 문법 문제 다시 풀기</button></div>';
  ['r','l'].forEach(function(sec){const ps=Object.keys(pm).filter(k=>PMAP[k].sec===sec);if(!ps.length)return;h+='<h3>'+SECN[sec]+'</h3>'+ps.map(function(k){const p=PMAP[k];return '<button class="row" data-act="open" data-pid="'+k+'"><div class="nm"><b>'+p.set+'세트 Part '+p.part+' · '+esc(p.title_ko||p.title)+'</b><span>틀린 문제 '+pm[k]+'개 · 지문째 다시 풀기</span></div><div class="st">→</div></button>';}).join('');});
  return{title:'오답 노트',html:h+vh};};

VIEWS.calc=function(p){if(p.g==null){p.g=24;p.l=9;p.r=19;}
  const sl=(k,nm,max)=>'<div class="sl"><b>'+nm+'</b><input type="range" min="0" max="'+max+'" step="1" value="'+p[k]+'" data-chg="calc" data-k="'+k+'" aria-label="'+nm+' 맞은 개수"><output id="o-'+k+'"></output></div>';
  return{title:'점수 계산기',html:'<div class="card"><p class="small muted">영역 점수 = 맞은 개수 ÷ 문항 수 × 100(반올림), 총점 = 세 영역 평균. 영역별 과락은 없습니다.</p>'+sl('g','문법',26)+sl('l','청취',26)+sl('r','독해',28)+'</div><div id="calcout"></div>',after:function(){calcOut(p);}};};
function calcOut(p){const a=pct(p.g,26),b=pct(p.l,26),c=pct(p.r,28),sum=a+b+c,v=verdict(sum);
  $('#o-g').textContent=p.g+'개 · '+a+'점';$('#o-l').textContent=p.l+'개 · '+b+'점';$('#o-r').textContent=p.r+'개 · '+c+'점';
  let rows='';[26,25,24,23,22,21].forEach(function(g){let need=null;for(let r=0;r<=28;r++){if(pct(g,26)+b+pct(r,28)>=195){need=r;break;}}
    rows+='<tr><td>문법 '+g+'개 ('+pct(g,26)+'점)</td><td>'+(need==null?'독해 만점이어도 부족':'독해 '+need+'개 ('+pct(need,28)+'점) 이상')+'</td></tr>';});
  $('#calcout').innerHTML='<div class="card sum"><div class="big '+v[0]+'">'+(sum/3).toFixed(1)+'<small> 점 (평균)</small></div><p class="vd '+v[0]+'">'+v[1]+'</p></div>'+
    '<div class="card"><h2>청취를 '+p.l+'개('+b+'점) 맞는다면</h2><p class="small muted">청취 26문항을 전부 찍으면 기댓값이 6~7개(23~27점)입니다. 위 청취 막대를 움직이면 표가 바뀝니다.</p><table class="tb"><tr><th>문법</th><th style="text-align:right">필요한 독해</th></tr>'+rows+'</table></div>';}

const SHEET=[
['시제','6문항','<div class="rule">보기 넷이 같은 동사의 시제만 다르면 → 진행형 여섯 가지 중 하나가 답. 시간 단서만 찾으면 됩니다.</div><table><tr><th>현재진행</th><td><code>am/is/are -ing</code><br>right now, now, at the moment, currently, at present, these days, nowadays</td></tr><tr><th>과거진행</th><td><code>was/were -ing</code><br>when + 과거동사, while, at that time, at + 과거 시각, last night</td></tr><tr><th>미래진행</th><td><code>will be -ing</code><br>when/if/until + 현재동사(뜻은 미래), tomorrow, next week, at this time tomorrow, starting next month</td></tr><tr><th>현재완료진행</th><td><code>has/have been -ing</code><br>since + 과거 시점, for + 기간 + now, lately, ever since</td></tr><tr><th>과거완료진행</th><td><code>had been -ing</code><br>before/when/until + 과거동사 <b>+ for 기간</b></td></tr><tr><th>미래완료진행</th><td><code>will have been -ing</code><br>by the time + 현재동사 <b>+ for 기간</b>, by + 미래 시점 + for 기간</td></tr></table><div class="egs">By the time the guests arrive, Mina <b>will have been cooking</b> for five hours.<small>손님들이 도착할 무렵이면 미나는 다섯 시간째 요리하고 있을 것이다. — by the time + 현재동사, for 기간</small></div><p><b>함정</b> · when / if / by the time / until 뒤에서는 미래 일도 현재시제로 씁니다. 그래서 "when he arrives"를 보고 현재로 고르면 틀립니다(주절은 미래). · <b>for + 기간</b>이 보이면 완료진행부터 의심하고, 기준 시점이 과거인지 미래인지로 had / will have 를 가릅니다. · 단순 완료(has studied)·단순 시제는 거의 답이 아닙니다.</p>'],
['가정법','6문항','<div class="rule">if절 동사 모양만 봅니다. 과거 → would + 동사원형 / had p.p. → would have p.p.</div><table><tr><th>가정법 과거</th><td><code>If + 주어 + 과거동사(were), 주어 + would/could/might + 동사원형</code><br>지금 사실의 반대</td></tr><tr><th>가정법 과거완료</th><td><code>If + 주어 + had p.p., 주어 + would/could/might + have p.p.</code><br>지난 사실의 반대</td></tr><tr><th>도치</th><td><code>Had + 주어 + p.p. ~</code> = If 주어 had p.p. / <code>Were + 주어 ~</code> = If 주어 were<br>if가 없어도 문장이 Had·Were로 시작하면 가정법</td></tr></table><div class="egs">If the store <b>had opened</b> earlier, we <b>would have bought</b> the tickets in time.<small>가게가 더 일찍 열었다면 우리는 제때 표를 샀을 것이다.</small></div><div class="egs">If I <b>were</b> you, I <b>would take</b> the earlier train.<small>내가 너라면 더 이른 기차를 탈 것이다.</small></div><p><b>함정</b> · 빈칸이 if절이면 거꾸로 주절을 봅니다(would have p.p. → had p.p.). · will·현재시제 보기는 가정법의 답이 아닙니다. · 가정법 과거에서 be동사는 주어와 상관없이 were.</p>'],
['준동사','6문항','<div class="rule">보기가 to V / V-ing / to have p.p. / having p.p. 이면 → 완료형 두 개는 지우고, 앞의 동사를 보고 to V 와 V-ing 중에 고릅니다.</div><table><tr><th>동명사만</th><td>enjoy, avoid, consider, finish, mind, keep, suggest, recommend, practice, risk, deny, admit, postpone, delay, dislike, involve, imagine, give up, put off, quit, resist, discuss, miss</td></tr><tr><th>to부정사만</th><td>want, decide, plan, hope, expect, need, agree, refuse, promise, manage, fail, tend, afford, intend, choose, learn, offer, wish, seem, pretend, prepare, hesitate</td></tr><tr><th>목적어 + to</th><td>allow, encourage, ask, advise, tell, require, enable, urge, persuade, remind, expect, want, force, invite, cause</td></tr><tr><th>그 밖의 자리</th><td>전치사 뒤 → -ing · 주어 자리 → -ing · "~하기 위해" → to · It is + 형용사 + to · 명사 + to (chance, effort, ability, way, plan, decision, time)</td></tr><tr><th>뜻이 갈리는 동사</th><td>remember / forget / regret + to(앞으로 할 일) vs -ing(이미 한 일) · stop + to(하려고 멈추다) vs -ing(그만두다) · try + to(애쓰다) vs -ing(시험 삼아 해 보다)</td></tr></table><div class="egs">The manager suggested <b>holding</b> the meeting online.<small>관리자는 회의를 온라인으로 열자고 제안했다. — suggest + -ing</small></div><p><b>함정</b> · advise / allow / recommend 는 목적어(사람)가 없으면 -ing, 있으면 to: allow <i>visitors</i> <b>to take</b> photos / allow <b>taking</b> photos.</p>'],
['조동사','2문항','<div class="rule">문법이 아니라 뜻으로 고릅니다. 앞뒤 문장에서 의무·능력·추측·예정 중 무엇인지 찾으세요.</div><table><tr><th>must</th><td>~해야 한다(의무·규칙), ~임에 틀림없다(강한 확신)</td></tr><tr><th>should</th><td>~하는 것이 좋다(권고), ~일 것이다(당연한 예상)</td></tr><tr><th>can / could</th><td>~할 수 있다(능력·가능) / 과거의 능력, 약한 가능성</td></tr><tr><th>may / might</th><td>~일지도 모른다(약한 추측), ~해도 된다(허가)</td></tr><tr><th>will</th><td>~할 것이다(미래·의지)</td></tr><tr><th>would</th><td>~하곤 했다(과거 습관), 가정법의 결과</td></tr></table><p><b>단서</b> · 규칙·법·필수 조건 → must · 조언·권장 → should · 불확실(perhaps, not sure, depending on) → may/might · 능력·방법이 생김(with this tool, thanks to) → can</p>'],
['should 생략','2문항','<div class="rule">제안·요구·주장·명령의 동사나 형용사 + that + 주어 + <u>동사원형</u>. 주어가 3인칭 단수여도 -s 를 붙이지 않습니다.</div><table><tr><th>동사</th><td>suggest, recommend, insist, demand, require, request, ask, urge, advise, propose, order, command</td></tr><tr><th>형용사</th><td>It is important / essential / vital / necessary / crucial / imperative / best / mandatory / advisable that ~</td></tr><tr><th>모양</th><td>긍정 <code>go</code> · 부정 <code>not go</code> · 수동 <code>be submitted</code></td></tr></table><div class="egs">The doctor recommended that he <b>get</b> more sleep.<small>의사는 그가 잠을 더 자야 한다고 권했다. — gets(×), will get(×)</small></div><p><b>함정</b> · 보기에 gets, got, will get, is getting 이 섞여 나오지만 답은 늘 원형입니다. · be동사는 그냥 <b>be</b>.</p>'],
['연결어','2문항','<div class="rule">빈칸 앞뒤 문장의 관계(반대·결과·추가·예시)를 먼저 정하고 보기를 봅니다.</div><table><tr><th>반대·양보</th><td>however, nevertheless, nonetheless, on the other hand, in contrast / although, even though, while, whereas / despite, in spite of</td></tr><tr><th>원인·결과</th><td>therefore, thus, as a result, consequently / because, since / because of, due to</td></tr><tr><th>추가</th><td>moreover, furthermore, in addition, besides</td></tr><tr><th>예시·강조</th><td>for example, for instance / in fact, indeed</td></tr><tr><th>대안·조건</th><td>instead, otherwise(그렇지 않으면) / unless, if, in case, once, as soon as, until, so that(~하도록)</td></tr><tr><th>동시·유사</th><td>meanwhile / similarly, likewise</td></tr></table><p><b>함정</b> · 문장 맨 앞 + 쉼표 자리는 접속부사(However, …), 두 절을 잇는 자리는 접속사(although …), 명사 앞은 전치사(despite …). 보기 넷은 보통 같은 종류라 뜻으로만 갈립니다.</p>'],
['관계사','2문항','<div class="rule">① 쉼표 뒤에는 that 을 못 씁니다. ② 선행사가 사람인지 사물인지 본 뒤 ③ 관계사 뒤 문장이 완전한지 봅니다.</div><table><tr><th>사람</th><td>who(주격) / whom(목적격) — 쉼표 없으면 that 도 가능</td></tr><tr><th>사물</th><td>which — 쉼표 없으면 that 도 가능</td></tr><tr><th>소유</th><td>whose + 명사</td></tr><tr><th>장소·시간</th><td>where / when + <b>완전한 문장</b>(주어·동사·목적어가 다 있음)</td></tr><tr><th>what</th><td>선행사가 없을 때만. 명사 뒤 빈칸에서는 늘 오답</td></tr></table><div class="egs">The library, <b>which was built in 1950</b>, will be renovated next year.<small>1950년에 지어진 그 도서관은 내년에 보수된다. — 쉼표 뒤라 that(×)</small></div><p><b>함정</b> · who / which / that 뒤에는 주어나 목적어가 빠진 문장, where / when 뒤에는 빠진 것이 없는 문장이 옵니다. 장소 명사 뒤라도 뒤 문장에 주어가 없으면 which 입니다.</p>']
];
/* ---------- 핵심 이론 듣기 ----------
   TH={src:음성 파일, dur:전체 초, mb, L:[{n:유형, rows:[[화면 표의 줄(-1 은 시작·정리 말), 시작 초]]}]}  _src/audio/make_audio.py 가 만든다.
   한 파일로 이어 놓아 화면을 꺼도 유형이 바뀔 때 끊기지 않는다. 듣던 자리는 S.thAt(초)에 남긴다. */
const TH=RAW.theory[0]||{L:[]},CUE=[];
TH.L.forEach((x,t)=>x.rows.forEach(r=>CUE.push({t:t,r:r[0],at:r[1]})));
const thStart=t=>TH.L[t]?TH.L[t].rows[0][1]:TH.dur;
const thMin=s=>'약 '+Math.max(1,Math.round(s/60))+'분';
const AU=new Audio();AU.preload='auto';
let thI=0,thWant=null,thGoal=null,thWait=false;
function thCue(s){let i=0;while(i+1<CUE.length&&CUE[i+1].at<=s+.05)i++;return i;}
const thNow=()=>thWant!=null?thWant:(AU.getAttribute('src')&&AU.readyState?AU.currentTime:Math.min(+S.thAt||0,TH.dur-1));
const thRow=c=>c.r<0?null:$('[data-act=thfrom][data-t="'+c.t+'"][data-r="'+c.r+'"]');
const thName=c=>{const e=thRow(c);return e?e.dataset.nm:(c.at===thStart(c.t)?'시작':'정리');};
function thBar(){const e=$('#thnow');if(!e)return;const on=!AU.paused,c=CUE[thI],r=thRow(c);
  e.innerHTML='<b>'+esc(TH.L[c.t].n)+'</b> '+(on&&thWait?'불러오는 중…':esc(thName(c)));
  const b=$('#thgo');b.textContent=on?'멈춤':(thNow()>1?'이어 듣기':'듣기');b.setAttribute('aria-pressed',on);
  $$('.thl.cur').forEach(x=>x.classList.remove('cur'));if(r&&on)r.classList.add('cur');
  if(on&&'mediaSession' in navigator&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:TH.L[c.t].n+' · '+thName(c),artist:'문법 핵심 이론',artwork:[{src:'og-image.png',sizes:'1200x630',type:'image/png'}]});}
/* 화면에 보이는 줄을 지금 자리에 맞춘다 */
function thShow(move){const c=CUE[thI],d=$$('details.sh')[c.t];if(d&&!d.open)d.open=true;thBar();const r=thRow(c);if(!r)return;
  const q=r.getBoundingClientRect();if(move||q.top<64||q.bottom>window.innerHeight-96)r.scrollIntoView({block:'center',behavior:'smooth'});}
function thSeek(s){thI=thCue(s);S.thAt=s;thGoal=null;save();if(AU.getAttribute('src')&&AU.readyState){thWant=null;AU.currentTime=s;}else thWant=s;}
function thPlay(s){if(AU.error||!AU.getAttribute('src')){AU.src=TH.src;AU.load();thWait=true;}
  AU.defaultPlaybackRate=AU.playbackRate=S.thRate;thSeek(s);const p=AU.play();if(p)p.catch(function(e){if(e.name!=='AbortError'&&!AU.error)thFail();});thShow();}
function thFail(){thWait=false;AU.pause();thBar();toast('음성 파일을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.');}
/* 이 화면을 떠나면 끄고 파일도 놓아 준다(잠금 화면에 재생 단추가 남지 않게) */
function thOff(){if(!AU.getAttribute('src'))return;S.thAt=thNow();save();AU.pause();thWant=null;thWait=false;AU.removeAttribute('src');AU.load();if('mediaSession' in navigator)navigator.mediaSession.metadata=null;}
/* 줄 단위로 앞뒤로 옮긴다. 줄을 3초 넘게 들었으면 「이전」은 그 줄 처음으로 */
function thMove(d){let i=thI;if(d>0)i=(i+1)%CUE.length;else if(thNow()-CUE[i].at<3)i=(i+CUE.length-1)%CUE.length;thSeek(CUE[i].at);thShow(true);}
AU.addEventListener('loadedmetadata',function(){if(thWant!=null){AU.currentTime=thGoal=thWant;thWant=null;}AU.playbackRate=S.thRate;});
/* 아이폰은 막 연 파일에서 자리 옮기기를 흘려버릴 때가 있어 한 번 더 확인한다 */
AU.addEventListener('canplay',function(){if(thGoal!=null&&Math.abs(AU.currentTime-thGoal)>1.5)AU.currentTime=thGoal;thGoal=null;});
AU.addEventListener('timeupdate',function(){if(AU.seeking||thWant!=null||AU.paused)return;const now=AU.currentTime,t=CUE[thI].t;
  if(S.thRep&&now>=thStart(t+1)-1){thSeek(thStart(t));thShow();return;}
  const i=thCue(now);if(i!==thI){thI=i;S.thAt=now;save();thShow();}});
AU.addEventListener('ended',function(){if(S.thRep){thPlay(thStart(CUE[thI].t));return;}thSeek(0);thBar();toast('핵심 이론을 끝까지 들었습니다.');});
AU.addEventListener('pause',function(){if(AU.getAttribute('src')&&!AU.ended){S.thAt=thNow();save();}thBar();});
AU.addEventListener('play',thBar);
AU.addEventListener('waiting',function(){thWait=true;thBar();});
AU.addEventListener('playing',function(){thWait=false;thBar();});
AU.addEventListener('error',function(){if(AU.getAttribute('src'))thFail();});
if('mediaSession' in navigator)[['previoustrack',()=>(ls?lsMove:thMove)(-1)],['nexttrack',()=>(ls?lsMove:thMove)(1)]].forEach(a=>{try{navigator.mediaSession.setActionHandler(a[0],a[1]);}catch(e){}});
function thMark(){$$('details.sh').forEach(function(d,t){$$('.rule,tr,.egs,.in>p',d).forEach(function(e,r){const h=$('th',e)||$('b',e);
    e.dataset.act='thfrom';e.dataset.t=t;e.dataset.r=r;e.classList.add('thl');e.dataset.nm=e.className.includes('rule')?'핵심 규칙':(e.className.includes('egs')?'예문':h.textContent);});});thBar();}
VIEWS.sheet=function(){
  const on=CUE.length>0;if(on)thI=thCue(thNow());const op=on?CUE[thI].t:0;
  const rates=[0.8,1,1.2,1.4,1.6].map(r=>'<option value="'+r+'"'+(+S.thRate===r?' selected':'')+'>'+r.toFixed(1)+'배</option>').join('');
  const player=on?'<div class="card"><h2>음성으로 듣기</h2><p class="small muted">일곱 유형을 우리말로 풀어 설명하고 영어 예문을 읽어 줍니다. 모두 '+thMin(TH.dur)+'입니다. 아래 표에서 줄을 누르면 그 줄부터 들립니다.</p>'+
    '<div class="prow"><label>속도 <select data-chg="thrate">'+rates+'</select></label><label><input type="checkbox" data-chg="threp"'+(S.thRep?' checked':'')+'> 한 유형만 반복</label></div>'+
    '<p class="small muted">화면을 꺼도 이어집니다. 꺼질 때 소리가 멈추면 크롬이나 사파리에서 열거나, 파일을 저장해 음악 앱으로 들으세요. 사람이 녹음한 것이 아니라 AI로 만든 음성입니다.</p>'+
    '<a class="lnk thdl" href="'+TH.src+'" download="core_theory.mp3">음성 파일 저장 ('+TH.mb+'MB)</a></div>':'';
  const sing=TS.length?'<div class="card"><h2>노래로 외우기</h2><p class="small muted">유형마다 한 곡입니다. 규칙은 후렴으로 되풀이하고, 뒤쪽에서는 단서만 듣고 답을 떠올립니다. AI로 만든 음성에 가락을 입힌 노래입니다.</p><div class="vbtn">'+
    TS.map((o,i)=>'<button class="btn" data-act="tsong" data-d="'+i+'">♪ '+esc(o.n)+' <small>'+thMin(o.dur)+'</small></button>').join('')+'</div></div>':'';
  return{title:'문법 핵심 이론',after:on?thMark:null,html:'<div class="card"><p>문법은 26문항 중 24개(92점)를 목표로 잡습니다. 일곱 유형이 매번 같은 개수로 나오고, 유형마다 답을 정하는 단서가 정해져 있습니다.</p><p class="small muted">유형별 문항 수는 수험서들이 공통으로 정리한 최근 경향이고, 공식 발표 수치는 아닙니다.</p></div>'+player+sing+
    SHEET.map((x,i)=>'<details class="sh"'+(i===op?' open':'')+'><summary>'+x[0]+' <em>'+x[1]+'</em></summary><div class="in">'+(on?'<button class="btn thb" data-act="thtype" data-t="'+i+'">▶ '+x[0]+' 듣기 <small>'+thMin(thStart(i+1)-thStart(i))+'</small></button>':'')+(TS[i]?'<button class="btn thb" data-act="tsong" data-d="'+i+'">♪ '+x[0]+' 노래 <small>'+thMin(TS[i].dur)+'</small></button>':'')+x[2]+'</div></details>').join('')+
    '<button class="'+(on?'btn':'pri')+'" style="width:100%" data-act="nav" data-v="gmenu">문법 문제 풀러 가기</button>'+
    (on?'<div class="bar"><div class="barin"><span class="cnt" id="thnow"></span><button data-act="thprev" aria-label="앞 줄">이전</button><button class="pri" id="thgo" data-act="thgo">듣기</button><button data-act="thnext" aria-label="다음 줄">다음</button></div></div>':'')};};

/* ---------- 핵심 이론 노래 ----------
   TH.songs=[{n:유형, name:제목, t:가락, src, dur, mb, b:[마디마다 말이 시작하는 초], L:[[묶음 이름, 갈래(규칙·절·되묻기), [[말(k 우리말·e 영어·- 떠올리는 박자), 보일 글, 답이면 1]], 앞의 규칙을 다시 부르면 1]]}]
   노랫말 _src/data/theory_song.txt, 소리 _src/audio/make_theory_song.py */
const TS=TH.songs||[];
/* 줄마다 {g 묶음, i 마디 번호, l, s, a, id 목록 칸, q 물음 글}. 되묻기는 물음 한 줄과 그 답들이 한 칸이다 */
function tsLines(o){if(o.ln)return o.ln;let i=0,rule='';const out=[];o.L.forEach(function(sec,g){let box=0,q='';sec[2].forEach(function(b,k){
    const n=i++,x={g:g,i:n,l:b[0],s:b[1].replace(/-(?=ing)/g,'-\u2060'),a:!!b[2],sec:sec}; /* \u2060 = -ing 가 줄 끝에서 쪼개지지 않게 */if(sec[1]==='되묻기'){if(b[0]!=='-'&&!b[2]){if(!k||sec[2][k-1][2]){box=n;q=b[1];}else q+=' '+b[1];}x.q=q;x.id='tl-'+box;}
    else if(sec[1]==='규칙'){if(!sec[3]&&!k)rule=n;x.id='tl-'+(rule+k);}else x.id='tl-'+n;out.push(x);});});return o.ln=out;}
const TS0={t:'되묻기에서는 답을 먼저 떠올려 보세요',w:'♪',k:''};
function lsRule(o){const X=tsLines(o),B=o.b;let i=0;const G=o.L.map(function(x){const t=B[i];i+=x[2].length;return t;});
  return{src:o.src,dur:o.dur,title:o.n+' 노래',sub:o.name,steps:B.filter((t,k)=>X[k].l!=='-'),G:G,cue:function(t){
    const j=lsAt(B,t)-1;if(j<0)return{m:'시작합니다',sg:TS0};const x=X[j],nx=X[j+1],kind=x.sec[1],m=x.sec[0];
    if(kind!=='되묻기')return{m:m+' · '+x.s,id:x.id,sg:{t:m+(kind==='규칙'?' · 같이 불러요':''),w:x.s,en:x.l==='e',k:nx&&nx.g===x.g?'다음 '+nx.s:'',ch:kind==='규칙'}};
    if(!x.a)return{m:m+' · '+x.q,id:x.id,sg:{t:'되묻기 · 답을 떠올려 보세요',w:x.q,en:/^[a-z]/i.test(x.q),k:'?',ch:true,hid:true}};
    return{m:m+' · '+x.s,id:x.id,sg:{t:'되묻기 · 맞혔나요?',w:x.s,en:x.l==='e',k:x.q,ch:true}};}};}
VIEWS.tsong=function(p){
  const o=TS[p.d],X=tsLines(o),pv=TS[p.d-1],nx=TS[p.d+1];
  const rep=[['','한 번만'],['g','한 부분(규칙·절)'],['all','노래 전체']].map(r=>'<option value="'+r[0]+'"'+((S.sgRep||'')===r[0]?' selected':'')+'>'+r[1]+'</option>').join('');
  const en=x=>x.l==='e'?' lang="en"':'';
  const li=o.L.map(function(sec,g){if(sec[3])return'';const Y=X.filter(x=>x.g===g);let h='';
    if(sec[1]==='되묻기'){const ids=[];Y.forEach(x=>{if(ids.indexOf(x.id)<0)ids.push(x.id);});
      h=ids.map(function(id){const Z=Y.filter(x=>x.id===id),A=Z.filter(x=>x.a);return'<button class="sgl qa" id="'+id+'" data-act="tsat" data-k="'+Z[0].i+'"><span>'+esc(Z[0].q&&Z.filter(x=>x.l!=='-'&&!x.a).map(x=>x.s).join(' '))+'</span><b>'+A.map(x=>'<i'+en(x)+'>'+esc(x.s)+'</i>').join('<br>')+'</b></button>';}).join('');}
    else h=Y.map(x=>'<button class="sgl" id="'+x.id+'" data-act="tsat" data-k="'+x.i+'"><b'+en(x)+'>'+esc(x.s)+'</b></button>').join('');
    return'<h3>'+esc(sec[0])+'</h3><div class="sgs tsl">'+h+'</div>';}).join('');
  return{title:o.n+' 노래',after:function(){sgShow(TS0);lsBar();},html:
    '<div class="card sg ts" id="sg" aria-live="off"><div class="sgt" id="sgt"></div><b id="sgw"></b><div class="vm" id="sgk"></div></div>'+
    '<div class="card"><h2>'+esc(o.name)+'</h2><p class="small muted">'+esc(o.t)+' · 규칙을 되풀이하는 후렴 사이에 내용을 한 줄씩 부릅니다. 뒤쪽 「되묻기」에서는 단서가 먼저 나오고 '+(X.some(x=>x.l==='-')?'한 마디 쉰 다음':'바로 다음 마디에')+' 답을 부릅니다. 그 사이에 답을 떠올려 보세요.</p>'+
      '<div class="prow"><label>반복 <select data-chg="sgrep">'+rep+'</select></label><label>속도 <select data-chg="sgrate">'+rateOpts(S.sgRate)+'</select></label><a class="lnk thdl" href="'+o.src+'" download="'+o.src.split('?')[0].split('/').pop()+'">노래 파일 저장 ('+o.mb+'MB)</a></div>'+
      '<p class="small muted">사람이 부른 것이 아니라 AI로 만든 음성에 가락을 입힌 노래입니다. 아래 줄을 누르면 그 줄부터 나옵니다. 전원 단추로 화면을 꺼도 이어지고, 멈추면 크롬이나 사파리에서 열거나 파일을 저장해 음악 앱으로 들으세요.</p></div>'+li+
    '<div class="vbtn">'+(pv?'<button class="btn" data-act="tsgo" data-d="'+(p.d-1)+'">← '+esc(pv.n)+' 노래</button>':'')+(nx?'<button class="btn" data-act="tsgo" data-d="'+(p.d+1)+'">'+esc(nx.n)+' 노래 →</button>':'')+'</div>'+
    '<div class="bar"><div class="barin"><span class="cnt" id="lst" data-def="노래 '+thMin(o.dur)+'">노래 '+thMin(o.dur)+'</span><button data-act="lsprev" aria-label="앞 줄">이전</button><button class="pri" id="lsgo" data-act="lsgo" data-go="듣기">듣기</button><button data-act="lsnext" aria-label="다음 줄">다음</button></div></div>'};};
/* ---------- 동작 ---------- */
function gStart(k,ids){const pool=ids||(k?G.filter(q=>q.type===k):G).map(q=>q.id);const rank=id=>{const h=S.hist[id];return !h?0:(h.last?2:1);};
  let sel=shuffle(pool.slice());if(!ids){sel.sort((a,b)=>rank(a)-rank(b));if(S.gN!=='all')sel=sel.slice(0,+S.gN);shuffle(sel);}
  if(!sel.length){toast('풀 문제가 없습니다.');return null;}
  return{ids:sel,i:0,picked:null,ok:0,wrongIds:[],res:{},title:ids?'틀린 문법 문제':(k?GT[k]+' 연습':'문법 섞어 풀기'),k:k||'',fromWrong:!!ids};}
/* ---------- 단어장 ---------- */
function vCount(ws){let ok=0,no=0;ws.forEach(o=>{const v=S.voc[o.w];if(v===1)ok++;else if(v===0)no++;});return{ok:ok,no:no};}
function vEx(o){return esc(o.e).replace(/\[(.+?)\]/,'<mark>$1</mark>');}
const vGrp=p=>p==='ph'?'v':(p==='pr'?'ad':p);
const vDay=n=>DAYS.find(d=>d.d===n);
function vMeter(ws){const c=vCount(ws);return'<div class="meter ok"><i style="width:'+Math.round(c.ok/ws.length*100)+'%"></i></div>';}
VIEWS.voca=function(){
  const c=vCount(W),nx=DAYS.find(d=>vCount(d.ws).ok<d.ws.length);
  return{title:'단어장',html:
    '<div class="card"><h2>외운 단어 '+c.ok+' <small class="muted">/ '+W.length+'</small></h2>'+vMeter(W)+
      '<p class="small muted">시험 지문 갈래별로 하루 30개씩, '+DAYS.length+'일 분량입니다. 어휘 문제가 뜻이 가까운 말을 고르는 유형이라 단어마다 동의어를 붙였습니다. 발음과 노래는 AI로 만든 음성입니다.</p>'+
      '<div class="vbtn">'+(nx?'<button class="pri" data-act="vday" data-d="'+nx.d+'">'+nx.d+'일차 외우기</button><button class="btn" data-act="vsong" data-d="'+nx.d+'">♪ '+nx.d+'일차 노래</button>':'')+
      (c.no?'<button class="btn" data-act="vunk">모르는 단어 '+c.no+'개</button>':'')+'</div></div>'+
    '<div class="card"><h2>섞어서 퀴즈 20문제</h2><p class="small muted">모르는 단어와 안 외운 단어가 먼저 나옵니다. 맞히면 외운 단어로, 틀리면 모르는 단어로 표시됩니다.</p>'+
      '<div class="vbtn"><button class="btn" data-act="vquiz" data-m="syn">동의어 고르기</button><button class="btn" data-act="vquiz" data-m="ko">뜻 고르기</button></div></div>'+
    '<h3>일차별</h3>'+DAYS.map(function(d){const k=vCount(d.ws);return '<button class="row" data-act="vday" data-d="'+d.d+'"><div class="nm"><b>'+d.d+'일차 · '+esc(d.n)+'</b><span>'+esc(d.g)+' · '+d.ws.length+'단어</span></div><div class="st">'+(k.ok||k.no?'외움 '+k.ok+(k.no?'<br>모름 '+k.no:''):'시작 전')+'</div></button>';}).join('')};};
VIEWS.vday=function(p){
  const d=vDay(p.d),c=vCount(d.ws),i=DAYS.indexOf(d),pv=DAYS[i-1],nx=DAYS[i+1];
  const seg=[['','모두 보기'],['ko','뜻 가리기'],['en','영어 가리기']].map(o=>'<button class="'+((p.hide||'')===o[0]?'on':'')+'" data-act="vhide" data-h="'+o[0]+'">'+o[1]+'</button>').join('');
  return{title:d.d+'일차 단어',after:lsBar,html:
    '<div class="card"><h2>'+esc(d.n)+'</h2><p class="small muted">'+esc(d.g)+' · 외움 <b id="vcnt">'+c.ok+'</b> / '+d.ws.length+'</p>'+
      '<div class="vbtn"><button class="pri" data-act="vcard" data-d="'+d.d+'">카드로 외우기</button><button class="btn" data-act="vsong" data-d="'+d.d+'">♪ 노래로 외우기</button><button class="btn" data-act="vquiz" data-m="syn" data-d="'+d.d+'">동의어 퀴즈</button><button class="btn" data-act="vquiz" data-m="ko" data-d="'+d.d+'">뜻 퀴즈</button></div>'+
      '<div class="prow" style="margin-top:8px"><label>듣기 속도 <select data-chg="rate">'+rateOpts()+'</select></label><a class="lnk thdl" href="'+d.au.src+'" download="'+d.au.src.split('?')[0].split('/').pop()+'">음성 파일 저장 ('+d.au.mb+'MB)</a></div>'+
      '<p class="small muted">아래 「듣기」를 누르면 단어와 예문을 차례로 읽어 주고, 화면을 꺼도 이어집니다. 품사에 따라 발음이 달라지는 단어는 to나 a를 붙여 읽습니다. 사람이 녹음한 것이 아니라 AI로 만든 음성입니다.</p></div>'+
    '<div class="tabs3">'+seg+'</div>'+(p.hide?'<p class="hint">가려진 단어를 누르면 보입니다.</p>':'')+
    '<div class="vl'+(p.hide?' h-'+p.hide:'')+'">'+d.ws.map(vItem).join('')+'</div>'+
    '<div class="vbtn">'+(pv?'<button class="btn" data-act="vgo" data-d="'+pv.d+'">← '+pv.d+'일차</button>':'')+(nx?'<button class="btn" data-act="vgo" data-d="'+nx.d+'">'+nx.d+'일차 →</button>':'')+'</div>'+
    '<div class="bar"><div class="barin"><span class="cnt" id="lst" data-def="단어·예문 '+thMin(d.au.dur)+'">단어·예문 '+thMin(d.au.dur)+'</span><button data-act="lsprev" aria-label="앞 단어">이전</button><button class="pri" id="lsgo" data-act="lsgo" data-go="듣기">듣기</button><button data-act="lsnext" aria-label="다음 단어">다음</button></div></div>'};};
VIEWS.vsong=function(p){
  const d=vDay(p.d),A=d.so,i=DAYS.indexOf(d),pv=DAYS[i-1],nx=DAYS[i+1],n=Math.ceil(d.ws.length/SG);
  const rep=[['','한 번만'],['g','한 묶음(6단어)'],['all','노래 전체']].map(o=>'<option value="'+o[0]+'"'+((S.sgRep||'')===o[0]?' selected':'')+'>'+o[1]+'</option>').join('');
  let li='';for(let g=0;g<n;g++)li+='<h3>'+(g+1)+'묶음</h3><div class="sgs">'+d.ws.slice(g*SG,g*SG+SG).map((o,k)=>'<button class="sgl" id="sw-'+o.i+'" data-act="sgat" data-k="'+(g*SG+k)+'"><b lang="en">'+esc(o.w)+'</b><span>'+esc(A.s[g*SG+k])+'</span></button>').join('')+'</div>';
  return{title:d.d+'일차 노래',after:function(){sgShow(SG0);lsBar();},html:
    '<div class="card sg" id="sg" aria-live="off"><div class="sgt" id="sgt"></div><b id="sgw" lang="en"></b><div class="vm" id="sgk"></div></div>'+
    '<div class="card"><h2>'+esc(d.n)+'</h2><p class="small muted">'+esc(A.t)+' · 여섯 단어씩 다섯 묶음입니다. 절에서는 영어를 두 번, 뜻을 한 번 부릅니다. 후렴에서는 뜻이 먼저 나오니, 쉬는 박자에 영어를 떠올려 보세요. 강세가 있는 글자를 박자에 맞췄습니다.</p>'+
      '<div class="prow"><label>반복 <select data-chg="sgrep">'+rep+'</select></label><label>속도 <select data-chg="sgrate">'+rateOpts(S.sgRate)+'</select></label><a class="lnk thdl" href="'+A.src+'" download="'+A.src.split('?')[0].split('/').pop()+'">노래 파일 저장 ('+A.mb+'MB)</a></div>'+
      '<p class="small muted">사람이 부른 것이 아니라 AI로 만든 음성에 가락을 입힌 노래입니다. 아래 단어를 누르면 그 단어부터 나옵니다. 전원 단추로 화면을 꺼도 이어지고, 멈추면 크롬이나 사파리에서 열거나 파일을 저장해 음악 앱으로 들으세요.</p></div>'+li+
    '<div class="vbtn">'+(pv?'<button class="btn" data-act="sgday" data-d="'+pv.d+'">← '+pv.d+'일차 노래</button>':'')+(nx?'<button class="btn" data-act="sgday" data-d="'+nx.d+'">'+nx.d+'일차 노래 →</button>':'')+'</div>'+
    '<div class="bar"><div class="barin"><span class="cnt" id="lst" data-def="노래 '+thMin(A.dur)+'">노래 '+thMin(A.dur)+'</span><button data-act="lsprev" aria-label="앞 단어">이전</button><button class="pri" id="lsgo" data-act="lsgo" data-go="듣기">듣기</button><button data-act="lsnext" aria-label="다음 단어">다음</button></div></div>'};};
function vItem(o){const v=S.voc[o.w];
  return '<div class="vi" id="vi-'+o.i+'" data-act="vshow"><div class="vh"><b class="en" lang="en">'+esc(o.w)+'</b><span class="ps">'+POS[o.p]+'</span><button class="say" data-act="vsay" data-i="'+o.i+'" aria-label="'+esc(o.w)+' 발음 듣기">발음</button>'+
    '<button class="kn'+(v===1?' on':(v===0?' no':''))+'" data-act="vknow" data-i="'+o.i+'" aria-pressed="'+(v===1)+'">'+(v===0?'모름':'외움')+'</button></div>'+
    '<div class="vm ko">'+esc(o.k)+'</div>'+(o.s.length?'<div class="vs en" lang="en">= '+esc(o.s.join(', '))+'</div>':'')+
    '<p class="ve en" lang="en">'+vEx(o)+'</p><p class="vt ko">'+esc(o.t)+'</p></div>';}
VIEWS.vcard=function(p){
  if(p.i>=p.ids.length){const no=p.no.length;return{title:p.title,html:'<div class="card sum"><div class="big">'+(p.ids.length-no)+'<small> / '+p.ids.length+' 아는 단어</small></div>'+
      (no?'<p class="small muted">모르는 단어: '+p.no.map(i=>esc(W[i].w)).join(', ')+'</p>':'')+'</div>'+
      (no?'<button class="pri wd" data-act="vagain">모르는 단어 '+no+'개 다시 보기</button>':'')+
      '<button class="btn wd" data-act="vcq">이 단어들로 동의어 퀴즈</button><button class="btn wd" data-act="back">돌아가기</button>'};}
  const o=W[p.ids[p.i]];
  return{title:p.title,html:'<div class="prog"><i style="width:'+Math.round(p.i/p.ids.length*100)+'%"></i></div><div class="cntline"><span>'+(p.i+1)+' / '+p.ids.length+'</span><span>'+POS[o.p]+'</span></div>'+
    '<div class="card vcd" data-act="vopen"><b lang="en">'+esc(o.w)+'</b><p class="ve" lang="en">'+vEx(o)+'</p>'+
      (p.open?'<div class="va"><div class="vm">'+esc(o.k)+'</div>'+(o.s.length?'<div class="vs" lang="en">= '+esc(o.s.join(', '))+'</div>':'')+'<p class="vt">'+esc(o.t)+'</p></div>':'<p class="hint">카드를 누르면 뜻이 나옵니다.</p>')+'</div>'+
    '<div class="bar"><div class="barin"><button data-act="vsay" data-i="'+o.i+'" data-ex="1">발음</button><span class="cnt"></span>'+
      (p.open?'<button data-act="vmark" data-k="0">몰라요</button><button class="pri" data-act="vmark" data-k="1">알아요</button>':'<button class="pri" data-act="vopen">뜻 보기</button>')+'</div></div>'};};
/* 퀴즈 한 문제: 뜻이 겹칠 수 있는 단어(x)는 보기에서 뺀다 */
function vMakeQ(o,m){const txt=z=>m==='syn'?z.s[Math.floor(Math.random()*z.s.length)]:z.k;
  const ans=txt(o),used={},ch=[ans];used[ans]=1;
  const pool=shuffle(W.filter(z=>z!==o&&vGrp(z.p)===vGrp(o.p)&&!o.x.includes(z.i)&&(m!=='syn'||z.s.length)));
  const pick=[];for(const z of pool){if(ch.length>=4)break;if(pick.some(y=>y.x.includes(z.i)))continue;const s=txt(z);if(used[s])continue;used[s]=1;ch.push(s);pick.push(z);}
  if(ch.length<4)return null;shuffle(ch);return{i:o.i,c:ch,a:ch.indexOf(ans)};}
function vStart(ws,m,title,n){const rk=o=>{const v=S.voc[o.w];return v===0?0:(v===1?2:1);};
  const list=shuffle(ws.filter(o=>m!=='syn'||o.s.length)).sort((a,b)=>rk(a)-rk(b)).slice(0,n);
  const qs=shuffle(list.map(o=>vMakeQ(o,m)).filter(Boolean));
  if(!qs.length){toast('이 단어들에는 동의어 문제가 없습니다. 뜻 퀴즈를 풀어 보세요.');return null;}
  return{title:title,m:m,ws:ws.map(o=>o.i),n:n,qs:qs,i:0,picked:null,ok:0,no:[]};}
VIEWS.vquiz=function(p){
  if(p.i>=p.qs.length)return{title:p.title,html:'<div class="card sum"><div class="big">'+p.ok+'<small> / '+p.qs.length+' 정답</small></div>'+(p.no.length?'<p class="small muted">틀린 단어: '+p.no.map(i=>esc(W[i].w)).join(', ')+'</p>':'')+'</div>'+
    (p.no.length?'<button class="pri wd" data-act="vagain">틀린 단어 '+p.no.length+'개 카드로 보기</button>':'')+'<button class="btn wd" data-act="vmore">같은 조건으로 더 풀기</button><button class="btn wd" data-act="back">돌아가기</button>'};
  const q=p.qs[p.i],o=W[q.i],g=p.picked!=null,ok=p.picked===q.a;
  return{title:p.title,html:'<div class="prog"><i style="width:'+Math.round(p.i/p.qs.length*100)+'%"></i></div><div class="cntline"><span>'+(p.i+1)+' / '+p.qs.length+'</span><span>맞음 '+p.ok+'</span></div>'+
    '<section class="q"><div class="vh"><b lang="en">'+esc(o.w)+'</b><span class="ps">'+POS[o.p]+'</span><button class="say" data-act="vsay" data-i="'+o.i+'">발음</button></div><p class="ve" lang="en">'+vEx(o)+'</p>'+
    '<p class="small muted">'+(p.m==='syn'?'뜻이 가장 가까운 말을 고르세요.':'뜻을 고르세요.')+'</p>'+
    '<div class="ch">'+q.c.map((c,k)=>'<button'+(g?' disabled':'')+' class="'+(g?(k===q.a?'ok':(k===p.picked?'no':'')):'')+'" data-act="vpick" data-k="'+k+'"><i>'+AB[k]+'</i><span>'+esc(c)+'</span></button>').join('')+'</div>'+
    (g?'<div class="ex '+(ok?'good':'bad')+'"><div class="exh">'+(ok?'정답':'오답 · 답 ('+AB[q.a]+')')+'</div><div>'+esc(o.k)+(o.s.length?' <span lang="en">= '+esc(o.s.join(', '))+'</span>':'')+'</div><div class="ko">'+esc(o.t)+'</div></div>':'')+'</section>'+
    (g?'<div class="bar"><div class="barin"><span class="cnt"><span class="kbd">키보드: Enter</span></span><button class="pri" data-act="vnext">'+(p.i+1<p.qs.length?'다음 문제 →':'결과 보기')+'</button></div></div>':'<p class="hint kbd">키보드로도 고를 수 있습니다: 1·2·3·4 또는 a·b·c·d</p>')};};
function vCards(ids,title){return{title:title,ids:ids,i:0,open:false,no:[]};}
const vUnknown=()=>W.filter(o=>S.voc[o.w]===0);

const ACT={
  thgo:function(){if(!AU.paused)AU.pause();else thPlay(thNow());},
  thtype:b=>thPlay(thStart(+b.dataset.t)),
  thfrom:b=>thPlay(CUE.find(c=>c.t===+b.dataset.t&&c.r===+b.dataset.r).at),
  thprev:()=>thMove(-1),
  thnext:()=>thMove(1),
  vday:b=>go('vday',{d:+b.dataset.d}),
  vsong:b=>go('vsong',{d:+b.dataset.d}),
  sgday:b=>go('vsong',{d:+b.dataset.d},true),
  sgat:function(b){const d=vDay(cur().p.d),t=d.so.w[+b.dataset.k];if(lsOn()){lsSeek(t);if(LA.paused)lsGo();else lsBar();}else lsPlay(lsSong(d),'song',t,d.so.dur+9);},
  tsong:b=>go('tsong',{d:+b.dataset.d}),
  tsgo:b=>go('tsong',{d:+b.dataset.d},true),
  tsat:function(b){const o=TS[cur().p.d],t=o.b[+b.dataset.k];if(lsOn()){lsSeek(t);if(LA.paused)lsGo();else lsBar();}else lsPlay(lsRule(o),'song',t,o.dur+9);},
  vgo:function(b){go('vday',{d:+b.dataset.d,hide:cur().p.hide},true);},
  vhide:function(b){cur().p.hide=b.dataset.h;renderKeep();},
  vshow:function(b){const l=b.closest('.vl');if(l&&/h-/.test(l.className))b.classList.toggle('show');},
  vknow:function(b){const o=W[+b.dataset.i],on=S.voc[o.w]!==1;if(on)S.voc[o.w]=1;else delete S.voc[o.w];save();b.className='kn'+(on?' on':'');b.textContent='외움';b.setAttribute('aria-pressed',on);const n=$('#vcnt');if(n)n.textContent=vCount(vDay(o.d).ws).ok;},
  /* 하루치를 이어 듣는 중이면 그 단어로 옮겨 가고, 아니면 그 단어만(카드에서는 예문까지) 들려준다 */
  vsay:function(b){const o=W[+b.dataset.i],d=vDay(o.d),A=d.au,k=o.i-d.ws[0].i;if(lsOn()&&!LA.paused){lsSeek(A.w[k]);lsBar();return;}lsPlay(lsDay(d),'word',A.w[k],b.dataset.ex?A.e[k]:A.x[k]-.1);},
  vcard:function(b){const d=vDay(+b.dataset.d);const l=d.ws.filter(o=>S.voc[o.w]!==1);go('vcard',vCards(shuffle((l.length?l:d.ws).map(o=>o.i)),d.d+'일차 카드'));},
  vunk:function(){go('vcard',vCards(shuffle(vUnknown().map(o=>o.i)),'모르는 단어'));},
  vopen:function(){const p=cur().p;if(p.open)return;p.open=true;renderKeep();},
  vmark:function(b){const p=cur().p,o=W[p.ids[p.i]],k=+b.dataset.k;S.voc[o.w]=k;save();if(!k)p.no.push(o.i);p.i++;p.open=false;lsEnd();render();window.scrollTo(0,0);},
  vagain:function(){go('vcard',vCards(shuffle(cur().p.no.slice()),'모르는 단어'),true);},
  vcq:function(){const p=vStart(cur().p.ids.map(i=>W[i]),'syn','동의어 퀴즈',30);if(p)go('vquiz',p,true);},
  vquiz:function(b){const d=b.dataset.d?vDay(+b.dataset.d):null,m=b.dataset.m;const p=vStart(d?d.ws:W,m,(d?d.d+'일차 ':'')+(m==='syn'?'동의어 퀴즈':'뜻 퀴즈'),d?30:20);if(p)go('vquiz',p);},
  vpick:function(b){const p=cur().p;if(p.picked!=null)return;const q=p.qs[p.i],o=W[q.i];p.picked=+b.dataset.k;const ok=p.picked===q.a;S.voc[o.w]=ok?1:0;save();if(ok)p.ok++;else p.no.push(o.i);renderKeep();},
  vnext:function(){const p=cur().p;p.i++;p.picked=null;lsEnd();render();window.scrollTo(0,0);},
  vmore:function(){const c=cur().p;const p=vStart(c.ws.map(i=>W[i]),c.m,c.title,c.n);if(p)go('vquiz',p,true);},
  nav:b=>go(b.dataset.v,{}),
  back:()=>history.back(),
  home:()=>goHome(),
  reset:function(){if(confirm('풀이 기록·오답 노트·모의고사·단어장 기록을 모두 지웁니다. 되돌릴 수 없습니다. 지울까요?')){S=Object.assign({},DEF,{voc:{},hist:{},wrong:{},mocks:[]});save();render();toast('기록을 지웠습니다.');}},
  gtype:function(b){const p=gStart(b.dataset.k);if(p)go('gquiz',p);},
  gset:b=>go('session',mkGSet(+b.dataset.n)),
  gnext:function(){const p=cur().p;p.i++;p.picked=null;render();window.scrollTo(0,0);},
  gwrong:function(){const p=cur().p;const n=gStart('',p.wrongIds.slice());if(n)go('gquiz',n,true);},
  gmore:function(){const p=cur().p;const n=p.fromWrong?gStart('',Object.keys(S.wrong).filter(id=>QMAP[id]&&QMAP[id].sec==='g')):gStart(p.k);if(n)go('gquiz',n,true);else history.back();},
  gwrongall:function(){const n=gStart('',Object.keys(S.wrong).filter(id=>QMAP[id]&&QMAP[id].sec==='g'));if(n)go('gquiz',n);},
  open:b=>go('session',mkSingle(PMAP[b.dataset.pid])),
  reload:function(){location.reload();},
  mock:function(b){if(S.cur&&!confirm('풀던 '+S.cur.title+' 기록이 있습니다. 지우고 새로 시작할까요?'))return;S.cur=null;save();go('session',mkMock(+b.dataset.n));},
  resume:function(){const s=S.cur;if(!s)return;const d=Date.now()-(s.savedAt||Date.now());Object.keys(s.tm||{}).forEach(k=>{s.tm[k]+=d;});go('session',s);},
  pick:function(b){const c=cur();
    if(c.name==='gquiz'){const p=c.p;if(p.picked!=null)return;const q=QMAP[p.ids[p.i]];p.picked=+b.dataset.i;const ok=p.picked===q.a;p.res[q.id]=ok;record(q.id,ok);save();if(ok)p.ok++;else p.wrongIds.push(q.id);renderKeep();const e=$('.ex');if(e&&e.getBoundingClientRect().bottom>window.innerHeight-70)e.scrollIntoView({block:'center',behavior:'smooth'});return;}
    if(c.name==='session'){const s=c.p;if(s.graded)return;s.answers[b.dataset.id]=+b.dataset.i;$$('button',b.parentNode).forEach(x=>x.classList.toggle('on',x===b));const n=$('#cnt');if(n)n.textContent=countHTML(s);keepMock(s);}},
  step:function(b){const s=cur().p;lsOff();s.i=+b.dataset.i;keepMock(s);render();window.scrollTo(0,0);},
  grade:function(){const s=cur().p;const qs=sessQs(s);const un=qs.filter(q=>s.answers[q.id]==null).length;if(un&&!confirm('안 푼 문제가 '+un+'개 있습니다. 그대로 채점할까요?'))return;
    cleanup();s.graded=true;qs.forEach(q=>record(q.id,s.answers[q.id]===q.a));
    if(s.mock){const sc=scoreOf(s);S.mocks.push({set:s.mock,t:Date.now(),g:sc.g,l:sc.l,r:sc.r});S.cur=null;save();s.i=0;go('result',s,true);}else{save();render();window.scrollTo(0,0);}},
  toresult:()=>history.back(),
  review:function(){const s=cur().p;s.i=0;go('session',s);},
  retry:function(){const s=cur().p;go('session',mkSession({title:s.title,steps:JSON.parse(JSON.stringify(s.steps))}),true);},
  tab:function(b){const rd=b.closest('.rd');rd.dataset.tab=b.dataset.t;$$('.tabs button',rd).forEach(x=>x.classList.toggle('on',x===b));window.scrollTo(0,0);},
  ko:function(b){const ps=$$('.pko',b.closest('.pass'));const hide=ps.length&&!ps[0].hidden;ps.forEach(x=>{x.hidden=hide;});},
  evi:function(b){const el=document.getElementById(b.dataset.t);if(!el)return;const rd=el.closest('.rd');if(rd&&rd.dataset.tab!=='pass'&&window.matchMedia('(max-width:979px)').matches){rd.dataset.tab='pass';$$('.tabs button',rd).forEach(x=>x.classList.toggle('on',x.dataset.t==='pass'));}
    el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');},
  reveal:function(b){const s=cur().p;if(!confirm('스크립트를 글로 보면 듣기 연습이 되지 않습니다. 볼까요?'))return;s.reveal[b.dataset.pid]=1;renderKeep();},
  lsgo:function(){if(lsOn()){if(LA.paused)lsGo();else LA.pause();}else if(cur().name==='vday'){const d=vDay(cur().p.d);lsPlay(lsDay(d),'day',0,d.au.dur+9);}else if(cur().name==='vsong'){const d=vDay(cur().p.d);lsPlay(lsSong(d),'song',0,d.so.dur+9);}else if(cur().name==='tsong'){const o=TS[cur().p.d];lsPlay(lsRule(o),'song',0,o.dur+9);}},
  lsprev:()=>lsMove(-1),
  lsnext:()=>lsMove(1),
  line:function(b){const p=PMAP[b.dataset.pid],i=+b.dataset.n,A=p.au;lsPlay(lsPart(p),'line',A.l[i],i+1<A.l.length?A.l[i+1]-.05:A.e);},
  play:function(b){const p=PMAP[b.dataset.pid],A=p.au;if(b.dataset.m==='full')lsPlay(lsPart(p),'full',0,A.dur+9);else lsPlay(lsPart(p),'body',A.l[0],A.e);}
};
const CHG={
  thrate:function(e){S.thRate=+e.value;save();AU.defaultPlaybackRate=AU.playbackRate=S.thRate;},
  threp:function(e){S.thRep=e.checked;save();},
  rate:e=>{S.rate=+e.value;save();LA.defaultPlaybackRate=LA.playbackRate=lsRate();},
  sgrate:e=>{S.sgRate=+e.value;save();LA.defaultPlaybackRate=LA.playbackRate=lsRate();},
  sgrep:e=>{S.sgRep=e.value;save();if(ls)ls.g=null;},
  showq:e=>{S.showQ=e.checked;save();renderKeep();},
  gn:e=>{S.gN=e.value;save();},
  exam:function(e){if(e.value==='x'){S.examX=1;if(EXAMS.some(x=>x[1]===S.examDate))S.examDate='';}else{S.examX=0;S.examDate=e.value;}save();render();},
  examd:function(e){S.examDate=e.value;save();render();},
  calc:function(e){const p=cur().p;p[e.dataset.k]=+e.value;calcOut(p);}
};
const app=$('#app');
app.addEventListener('click',function(e){const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const f=ACT[b.dataset.act];if(f)f(b,e);});
app.addEventListener('change',function(e){const k=e.target.dataset&&e.target.dataset.chg;if(k&&CHG[k])CHG[k](e.target);});
app.addEventListener('input',function(e){if(e.target.dataset&&e.target.dataset.chg==='calc')CHG.calc(e.target);});
document.addEventListener('keydown',function(e){const c=cur();if(!c||e.ctrlKey||e.metaKey||e.altKey)return;const p=c.p;
  if(c.name==='vcard'){if(p.i>=p.ids.length||(e.target.closest&&e.target.closest('button')&&(e.key==='Enter'||e.key===' ')))return;
    if(!p.open&&(e.key==='Enter'||e.key===' ')){e.preventDefault();ACT.vopen();}else if(p.open&&(e.key==='1'||e.key==='2')){e.preventDefault();$('[data-act=vmark][data-k="'+(e.key==='1'?0:1)+'"]').click();}return;}
  if(c.name!=='gquiz'&&c.name!=='vquiz')return;if(p.i>=(p.ids||p.qs).length)return;
  if(p.picked==null){const k=e.key.toLowerCase();const i='1234'.indexOf(k)>=0?'1234'.indexOf(k):'abcd'.indexOf(k);if(i>=0&&k.length===1){const b=$$('.ch button')[i];if(b){e.preventDefault();b.click();}}}
  else if(e.key==='Enter'||e.key===' '||e.key==='ArrowRight'){e.preventDefault();ACT[c.name==='vquiz'?'vnext':'gnext']();}});
if(S.cur){try{sessQs(S.cur).forEach(q=>{if(!q)throw 0;});}catch(e){S.cur=null;}}
window.__gs={W:W,DAYS:DAYS,vMakeQ:vMakeQ,S:()=>S,stack:stack,G:G,R:R,L:L,QMAP:QMAP,TH:TH,CUE:CUE,AU:AU,WL:WL,LA:LA,ls:()=>ls};
go('home',{});
})();
