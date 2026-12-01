const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])).replace(/\*\*(.+?)\*\*/g,'<mark class="em">$1</mark>');
function load(k){try{return JSON.parse(localStorage.getItem("bi:"+k))||{}}catch(e){return{}}}
function save(k,v){v.t=Date.now();try{localStorage.setItem("bi:"+k,JSON.stringify(v))}catch(e){}if(window.Sync)window.Sync.push(k,v)}
function fmtDate(d){const [y,m,dd]=d.split("-");return `${+y}년 ${+m}월 ${+dd}일`}
function shortDate(d){const [,m,dd]=d.split("-");return `${+m}월 ${+dd}일`}
const DAY=864e5;
function ymd(ts){const d=new Date(ts);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function sod(ts){const d=new Date(ts);d.setHours(0,0,0,0);return d.getTime()}
const MODE={light:{label:"가볍게",time:"약 5분",desc:"맞혀보기, 핵심 정리, 퀴즈"},deep:{label:"깊게",time:"약 15분",desc:"흐름 잇기, 실전 상황, 직접 설명까지"}};
const GAP=[1,3,7,14,30];
// 인공지능 피드백 서버 주소 (클라우드플레어 워커). 비어 있으면 피드백 버튼이 숨겨져요.
const FEEDBACK_URL="https://insurance-feedback.insurance-daily.workers.dev";

const issues=(window.ISSUES||[]).map((x,i)=>({id:x.date+"-"+(i+1),...x}));
const BYID=new Map(issues.map(i=>[i.id,i]));
const JOBS=window.JOBS||[];const WEEKLY=(window.WEEKLY||[]).slice().sort((a,b)=>a.id<b.id?1:-1);
const BASICS=window.BASICS||[];
const COMPANIES=window.COMPANIES||[];
const NEWS=(window.NEWS||[]).slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(a.id<b.id?1:-1));
/* 분야: 이슈의 분야(tag)와 이어보기 이름으로 큰 분야를 정해요 */
const FIELDS=[["감독·제도",/감독|규제|당국|정책|법/],["회계·계리",/회계|계리|가정|부채/],["실적·건전성",/실적|건전성|자본|지급여력|킥스/],["실손·건강",/실손|건강|의료|암|간병|질병/],["자동차",/자동차|운전/],["상품·판매",/상품|판매|채널|설계사|수수료|요율/],["보험사기",/사기/],["고령화·연금",/고령|연금|요양|치매|노후/]];
const fieldsOf=it=>{const txt=[it.tag,it.thread&&it.thread.name].join(" ");const f=FIELDS.filter(([,re])=>re.test(txt)).map(x=>x[0]);return f.length?f:["기타"]};
const FIELD_LIST=()=>{const used=new Set(issues.flatMap(fieldsOf));return [...FIELDS.map(x=>x[0]),"기타"].filter(f=>used.has(f))};
const coVars=c=>`--cc:${c.color||"var(--accent)"};--ci:${c.ink||"#fff"}`;
/* 회사 로고: 회사 홈페이지 아이콘을 여러 곳에서 차례로 시도하고, 모두 실패하면 짧은 이름을 보여줘요 */
const logoSrcs=site=>{const host=site.replace(/\.(co\.kr|or\.kr|com|net|kr)$/,"").includes(".")?site:"www."+site,e=encodeURIComponent(site);
  return [[`https://${host}/apple-touch-icon.png`,40],[`https://www.google.com/s2/favicons?domain=${e}&sz=128`,17],[`https://${host}/favicon.ico?s=1`,16],[`https://${site}/favicon.ico?s=1`,16],[`https://icons.duckduckgo.com/ip3/${e}.ico`,17],[`https://www.google.com/s2/favicons?domain=${host}&sz=64`,17]]};
window.coLogoNext=img=>{if(!img.parentNode||img.dataset.dead)return;img.dataset.dead=1;const list=JSON.parse(img.dataset.srcs);const i=+img.dataset.i+1;if(i>=list.length){img.remove();return}
  const n=img.cloneNode();delete n.dataset.dead;n.removeAttribute("data-dead");n.dataset.i=i;n.src=list[i][0];img.replaceWith(n)};
window.coLogoLoad=img=>{if(img.dataset.dead)return;const list=JSON.parse(img.dataset.srcs),min=list[+img.dataset.i][1];if(img.naturalWidth<min)return coLogoNext(img);const box=img.parentNode;box.classList.add("haslogo");if(img.naturalWidth<48)box.classList.add("small")};
const coMono=(c,cls)=>{const srcs=c.site?logoSrcs(c.site):[];return `<span class="comono${cls?" "+cls:""}" style="${coVars(c)}" aria-hidden="true">${esc(c.mono||c.name.slice(0,2))}${srcs.length?`<img src="${srcs[0][0]}" data-srcs='${JSON.stringify(srcs)}' data-i="0" alt="" loading="lazy" referrerpolicy="no-referrer" onload="coLogoLoad(this)" onerror="coLogoNext(this)">`:""}</span>`};
/* 무거운 데이터는 필요한 화면에서만 받아와요: data/ 폴더는 scripts/build-data.mjs가 만든 파일이라 손으로 고치지 않아요 */
const PROFILES=window.PROFILES={};
const LESSONS=window.LESSONS={};
const LESSON_SET=new Set(window.LESSON_KEYS||[]),PROFILE_SET=new Set(window.PROFILE_KEYS||[]);
const hasL=t=>LESSON_SET.has(t),hasP=n=>PROFILE_SET.has(n);
const DH=window.DETAIL_H||{},LH=window.LAZY_H||{};
const got=new Set(),inflight={};
window.__detail=(date,arr)=>{for(const f of arr){const it=BYID.get(f.id);if(it)Object.assign(it,f)}};
window.__lazy=(name,obj)=>{Object.assign(name==="lessons"?LESSONS:PROFILES,obj)};
function loadOnce(key,src){if(got.has(key))return Promise.resolve();
  return inflight[key]||(inflight[key]=new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;
    s.onload=()=>{got.add(key);delete inflight[key];ok()};s.onerror=()=>{s.remove();delete inflight[key];no(new Error(src))};document.head.appendChild(s)}))}
function needKeys(n){const k=[];for(const d of new Set(n.dates||[]))if(DH[d])k.push(["d"+d,`data/d/${d}.js?h=${DH[d]}`]);
  if(n.lessons)k.push(["lessons",`data/lessons.js?h=${LH.lessons}`]);if(n.profiles)k.push(["profiles",`data/profiles.js?h=${LH.profiles}`]);return k}
const ready=n=>needKeys(n).every(([k])=>got.has(k));
const need=n=>Promise.all(needKeys(n).map(([k,src])=>loadOnce(k,src)));
const idle=f=>(window.requestIdleCallback||(g=>setTimeout(g,300)))(f);
const coNews=name=>NEWS.filter(n=>(n.companies||[]).includes(name));
/* 회사별 묶기: 이슈의 companies와 본문에 나온 회사 이름으로 찾아요 */
/* 회사별 묶기: 이슈의 companies와 본문에 나온 회사 이름으로 찾아요 (본문 검사는 data/index.js를 만들 때 미리 해둬요) */
const coOf=it=>it.co||[];
const coIssues=name=>issues.filter(it=>coOf(it).includes(name)).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(a.id<b.id?1:-1));
const daily=issues.filter(i=>!i.basic);
const dates=[...new Set(daily.map(i=>i.date))].sort().reverse();
const byDate=d=>daily.filter(i=>i.date===d).sort((a,b)=>a.id<b.id?-1:1);
const basicIssues=b=>(b.order||[]).map(id=>issues.find(i=>i.id===id)).filter(Boolean);
const basicOf=it=>it.basic&&it.thread?BASICS.find(b=>b.id===it.thread.id):null;
const lightQuiz=it=>(it.quiz||[]).map((q,k)=>({...q,k})).filter(q=>!q.deep);
function status(it){const s=load(it.id);if(s.done)return"done";if(s.pred!=null||(s.qa&&Object.keys(s.qa).length)||s.role||s.sum||s.iv)return"doing";return""}
const cfg=()=>load("cfg");
const defMode=()=>cfg().mode==="deep"?"deep":"light";
const goal=()=>{const g=cfg().goal;return g===0||g==="0"?0:(+g||3)};

const GLOSS=(window.GLOSS_DATA||[]).map(([t,d,ids])=>({t,d,issues:ids.map(id=>BYID.get(id)).filter(Boolean)})).sort((a,b)=>a.t.localeCompare(b.t,"ko"));
const THREADS=(()=>{const m=new Map();for(const it of issues){if(!it.thread)continue;const k=it.thread.id;if(!m.has(k))m.set(k,{id:k,name:it.thread.name,issues:[]});m.get(k).issues.push(it)}
  for(const t of m.values())t.issues.sort((a,b)=>a.id<b.id?-1:1);return [...m.values()].sort((a,b)=>{const la=a.issues[a.issues.length-1].id,lb=b.issues[b.issues.length-1].id;return la<lb?1:-1})})();

/* 기록 집계 */
function doneByDay(){const m={};for(const it of issues){const s=load(it.id);if(!s.done)continue;const ts=s.doneAt||s.t;if(!ts)continue;const k=ymd(ts);m[k]=(m[k]||0)+1}return m}
function streak(m){let n=0;const d=new Date();if(!m[ymd(d)])d.setDate(d.getDate()-1);while(m[ymd(d)]){n++;d.setDate(d.getDate()-1)}return n}
function longest(m){const ks=Object.keys(m).sort();let best=0,cur=0,prev=null;for(const k of ks){const d=new Date(k+"T00:00:00");if(prev&&Math.round((d-prev)/DAY)===1)cur++;else cur=1;best=Math.max(best,cur);prev=d}return best}
function rvNext(s){return (s.rv&&s.rv.n)||sod(s.doneAt||s.t||Date.now())+DAY}
function dueList(){const now=Date.now();return issues.filter(it=>{const s=load(it.id);return s.done&&rvNext(s)<=now})}
function nextReview(){let best=null;for(const it of issues){const s=load(it.id);if(!s.done)continue;const n=rvNext(s);if(n>Date.now()&&(!best||n<best))best=n}return best}

/* 길찾기 */
const SECS=[
  {k:"issue",label:"이슈",icon:'<path d="M4 5h12v14H6a2 2 0 0 1-2-2z"/><path d="M16 9h4v8a2 2 0 0 1-2 2"/><path d="M8 9h4M8 13h4"/>',tabs:[["","오늘 이슈"],["threads","이어보기"],["weekly","주간 큰 그림"]]},
  {k:"basics",label:"기초",icon:'<path d="M12 3 3 8l9 5 9-5z"/><path d="m3 13 9 5 9-5"/>',tabs:[["basics","기초 다지기"]]},
  {k:"review",label:"복습",icon:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',tabs:[["review","오늘의 복습"]]},
  {k:"study",label:"사전",icon:'<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',tabs:[["terms","용어 사전"]]},
  {k:"company",label:"회사",icon:'<path d="M4 21V7l6-3v17"/><path d="M10 9h8a2 2 0 0 1 2 2v10"/><path d="M3 21h18"/><path d="M7 10h.01M7 14h.01M14 13h2M14 17h2"/>',tabs:[["companies","회사별 보기"]]},
  {k:"me",label:"마이",icon:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',tabs:[["me","내 공부"],["notes","오답노트"],["settings","설정"],["league","친구 리그"]]}];
function navKey(){const h=decodeURIComponent(location.hash.slice(1));if(!h||h.startsWith("d-")||h.startsWith("i-"))return"";if(h.startsWith("g-")||h.startsWith("l-"))return"terms";if(h.startsWith("t-"))return"threads";if(h.startsWith("w-"))return"weekly";if(h.startsWith("b-"))return"basics";if(h.startsWith("c-")||h.startsWith("cr-"))return"companies";return h}
function secOf(k){return SECS.find(s=>s.tabs.some(t=>t[0]===k))||SECS[0]}
function renderShell(){
  const k=navKey(),sec=secOf(k),due=dueList().length,u=window.Auth&&window.Auth.user;
  if(!/^i-/.test(decodeURIComponent(location.hash.slice(1)))){if(window._vio){window._vio.disconnect();window._vio=null}window.vUpd=null;const vp=$("#vprog");if(vp)vp.innerHTML=""}
  const cnt=s=>s.k==="review"&&due?`<span class="cnt">${due}</span>`:"";
  const item=s=>`<a href="#${s.tabs[0][0]}"${s.k===sec.k?' class="on" aria-current="page"':""}>${s.label}${cnt(s)}</a>`;
  $("#gnav").innerHTML=SECS.slice(0,-1).map(item).join("");
  $("#side").innerHTML=SECS.map(s=>`<a href="#${s.tabs[0][0]}"${s.k===sec.k?' class="on" aria-current="page"':""}>${s.label}${cnt(s)}${s.k==="me"&&u?'<span class="dot" aria-hidden="true"></span>':""}</a>`).join("");
  const who=$("#who");who.href=u?"#me":"#settings";who.textContent=u?(u.displayName||"로그인됨")+"님":"로그인";who.classList.toggle("on",sec.k==="me");
  $("#tabs").innerHTML=sec.tabs.length>1?sec.tabs.map(([h,l])=>`<a href="#${h}" class="${k===h?"on":""}">${l}</a>`).join(""):"";
  $("#topbar").classList.toggle("single",sec.tabs.length<2);
  const h=decodeURIComponent(location.hash.slice(1));
  const pg=document.querySelector(".page");
  pg.classList.toggle("read",/^(i-|g-|l-|t-|w-|b-|c-|cr-|review$|interview$|mock$)/.test(h));
  pg.classList.toggle("wide",/^i-/.test(h));
}
function meLabel(){return ""}
function brand(){return ""}
/* 지나온 화면 기억: 뒤로 링크는 방금 보던 화면과 보던 위치로 돌아가요 */
const trail=[];let goingBack=false;
function backLabel(t){t=(t||"").trim();return t?(t.length>24?t.slice(0,24)+"…":t):"이전 화면"}
function back(href,label){
  if(trail.length>=2){const p=trail[trail.length-2];return `<a class="back" href="${p.h||"#"}" data-back="1">← ${esc(backLabel(p.t))}</a>`}
  return `<a class="back" href="${href}">← ${label}</a>`}
document.addEventListener("click",e=>{const a=e.target.closest("a[data-back]");if(a&&trail.length>=2){e.preventDefault();history.back()}});
/* 같은 이슈 안에서 단계(…/2, …/3)만 옮길 때는 브라우저 기록을 쌓지 않고 바꿔요 */
document.addEventListener("click",e=>{const a=e.target.closest('a[href^="#i-"]');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const base=x=>decodeURIComponent(x).replace(/\/[123]$/,"").replace(/-(light|deep)$/,""),to=a.getAttribute("href"),cur=location.hash;
  if(/^#i-/.test(cur)&&base(to)===base(cur)&&to!==cur){e.preventDefault();location.replace(location.href.split("#")[0]+to)}});

/* 화면마다 먼저 받아야 할 데이터: 이슈 상세(날짜별), 용어 학습, 회사 정보 */
const userDates=()=>[...new Set(issues.filter(it=>{const s=load(it.id);return (s.qa&&Object.keys(s.qa).length)||(s.role&&s.role.trim())||(s.iv&&s.iv.trim())}).map(i=>i.date))];
const ivDates=name=>coIssues(name).filter(i=>i.hi).map(i=>i.date);
function issueOfHash(h){let rest=h.slice(2),mode=null,stage=1;
  const sm=rest.match(/\/([123])$/);if(sm){stage=+sm[1];rest=rest.slice(0,-2)}
  for(const m of ["light","deep"])if(rest.endsWith("-"+m)){mode=m;rest=rest.slice(0,-m.length-1)}
  return {it:BYID.get(rest),mode,stage}}
function needsFor(h){
  if(h==="me"||h==="notes")return {dates:userDates()};
  if(h==="settings")return null;
  if(h==="review")return {dates:dueList().slice(0,10).map(i=>i.date)};
  if(h.startsWith("l-")){const t=h.slice(2),g=GLOSS.find(x=>x.t===t);return hasL(t)?{lessons:true,dates:g?g.issues.map(i=>i.date):[]}:null}
  if(h.startsWith("w-")){const w=WEEKLY.find(x=>x.id===h.slice(2));return w?{dates:issues.filter(i=>i.date>=w.start&&i.date<=w.end).map(i=>i.date)}:null}
  if(h.startsWith("cr-"))return {profiles:true};
  if(h.startsWith("c-")){const name=h.slice(2);return COMPANIES.some(c=>c.name===name)?{profiles:true,dates:ivDates(name)}:null}
  if(h.startsWith("i-")){const {it}=issueOfHash(h);return it?{dates:[it.date]}:null}
  return null}
let routeSeq=0;
function route(){
  const seq=++routeSeq;
  hidePop();renderShell();
  const h=decodeURIComponent(location.hash.slice(1));
  if(!issues.length){$("#head").innerHTML=brand()+`<p class="empty">첫 이슈가 아직 올라오지 않았어요.</p>`;$("#main").innerHTML="";return null}
  const n=needsFor(h);
  if(n&&!ready(n)){
    const tm=setTimeout(()=>{if(seq===routeSeq){$("#head").innerHTML="";$("#main").innerHTML=`<p class="empty" role="status">불러오는 중이에요</p>`}},150);
    return need(n).then(()=>true,()=>false).then(ok=>{clearTimeout(tm);if(seq!==routeSeq)return false;
      if(!ok){$("#head").innerHTML="";$("#main").innerHTML=`<section class="step"><p style="margin:0">내용을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해주세요.</p><div class="row"><button class="pri" id="retryB">다시 시도</button></div></section>`;$("#retryB").onclick=()=>route();return true}
      dispatch(h);return true})}
  dispatch(h);return null}
function dispatch(h){
  if(h==="me")return showMe();
  if(h==="notes")return showNotes();
  if(h==="settings")return showSettings();
  if(h==="review")return showReview();
  if(h==="basics")return showBasics();
  if(h.startsWith("b-"))return showBasic(h.slice(2));
  if(h==="terms")return showTerms();
  if(h.startsWith("g-"))return showTerm(h.slice(2));
  if(h.startsWith("l-"))return showLesson(h.slice(2));
  if(h==="threads")return showThreads();
  if(h.startsWith("t-"))return showThread(h.slice(2));
  if(h==="weekly")return showWeeklyList();
  if(h.startsWith("w-"))return showWeek(h.slice(2));
  if(h==="interview"||h==="mock"){history.replaceState(null,"","#");return showList(dates[0])}
  if(h==="companies")return showCompanies();
  if(h.startsWith("cr-"))return showLatest(h.slice(3));
  if(h.startsWith("c-"))return showCompany(h.slice(2));
  if(h==="search"){history.replaceState(null,"","#");showList(dates[0]);openSearch();return}
  if(h==="league")return showLeague();
  if(h.startsWith("i-")){
    const {it,mode,stage}=issueOfHash(h);
    if(it){const st=load(it.id);if(mode&&st.mode!==mode){st.mode=mode;save(it.id,st)}return showIssue(it,mode||defMode(),stage,mode)}
  }
  const d=h.startsWith("d-")&&dates.includes(h.slice(2))?h.slice(2):dates[0];
  showList(d);
}
function track(){
  const h=location.hash||"#";
  if(trail.length&&trail[trail.length-1].h===h)return null;
  /* 같은 이슈의 단계만 바뀌면(…/2, …/3) 새 기록을 쌓지 않고 지금 기록을 바꿔요. 그래야 '← 목록'이 목록으로 가요 */
  const base=x=>x.replace(/\/[123]$/,"").replace(/-(light|deep)$/,"");
  if(trail.length&&/^#i-/.test(h)&&base(trail[trail.length-1].h)===base(h)){trail[trail.length-1].h=h;return null}
  if(trail.length>=2&&trail[trail.length-2].h===h){trail.pop();return trail[trail.length-1]}
  trail.push({h,t:"",y:0});if(trail.length>50)trail.shift();return null;
}
function afterRender(){const top=trail[trail.length-1];const t=document.querySelector("#head h1,#main h1");if(top&&t)top.t=t.dataset.t||t.textContent}
window.addEventListener("hashchange",()=>{
  if(window._cqClose)window._cqClose(true);
  const prevTop=trail[trail.length-1];if(prevTop)prevTop.y=window.scrollY;
  const back=track(),fin=()=>{afterRender();window.scrollTo(0,back?back.y:0)};
  const p=route();if(p)p.then(r=>{if(r)fin()});else fin();
});

/* 용어 풍선 */
let pop=null;
function hidePop(){if(pop){pop.remove();pop=null}}
function hl(text,it,used){
  if(/\$\$/.test(text))return String(text).split(/(\$\$[\s\S]*?\$\$)/).map((part,i)=>i%2?esc(part):hl(part,it,used)).join("");
  let h=esc(text);const ts=(it.terms||[]).map(x=>x.t).filter(t=>!used.has(t)).sort((a,b)=>b.length-a.length);if(!ts.length)return h;
  const re=new RegExp(ts.map(t=>esc(t).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|"),"g");
  return h.replace(re,m=>{if(used.has(m))return m;used.add(m);return `<button type="button" class="term" data-t="${m}">${m}</button>`});
}
document.addEventListener("click",e=>{
  const b=e.target.closest(".term");
  if(b){e.preventDefault();hidePop();const t=b.dataset.t;const g=GLOSS.find(x=>x.t===t);if(!g)return;
    pop=document.createElement("div");pop.id="pop";pop.setAttribute("role","dialog");
    pop.innerHTML=`<b>${esc(g.t)}</b><p>${esc(g.d)}</p>${hasL(g.t)?`<a href="#l-${encodeURIComponent(g.t)}">기본 뜻 알기 →</a> · `:""}<a href="#g-${encodeURIComponent(g.t)}">용어 사전에서 보기 →</a>`;
    document.body.appendChild(pop);const r=b.getBoundingClientRect();const w=Math.min(320,innerWidth-32);pop.style.width=w+"px";
    pop.style.top=(r.bottom+scrollY+6)+"px";pop.style.left=Math.max(16,Math.min(r.left+scrollX,innerWidth-16-w))+"px";return}
  if(pop&&!e.target.closest("#pop"))hidePop();
});

/* 달력 */
let calMonth=null;
function renderCal(sel){
  const box=$("#cal");if(!box)return;
  const m=doneByDay(),G=goal();const [y,mo]=calMonth.split("-").map(Number);
  const first=new Date(y,mo-1,1).getDay(),days=new Date(y,mo,0).getDate(),today=ymd(Date.now()),pub=new Set(dates);
  let cells="",total=0,met=0;
  for(let i=0;i<first;i++)cells+=`<span class="cd blank" aria-hidden="true"></span>`;
  for(let d=1;d<=days;d++){
    const k=`${y}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`,c=m[k]||0;total+=c;if((G&&c>=G))met++;
    const lv=c===0?0:c===1?1:c<=3?2:c<=5?3:4;
    const cls=`cd lv${lv}${k===today?" today":""}${k===sel?" sel":""}${(G&&c>=G)?" met":""}`;
    const inner=`<b>${d}</b><i>${c?c+"개":""}</i>${pub.has(k)?`<u aria-hidden="true"></u>`:""}`;
    const label=`${mo}월 ${d}일, ${c}개 완료${(G&&c>=G)?", 목표 달성":""}${pub.has(k)?", 이슈 보기":""}`;
    cells+=pub.has(k)?`<a class="${cls}" href="#d-${k}" aria-label="${label}" title="${label}">${inner}</a>`:`<span class="${cls}" title="${label}">${inner}</span>`;
  }
  const wk=["일","월","화","수","목","금","토"].map(w=>`<span class="wk">${w}</span>`).join("");
  box.innerHTML=`<div class="calhead"><button id="calPrev" aria-label="이전 달">‹</button><b>${y}년 ${mo}월</b><button id="calNext" aria-label="다음 달">›</button></div>
    <div class="calgrid">${wk}${cells}</div>
    <div class="calfoot"><span>${mo}월에 <b>${total}개</b> 완료 · 목표 달성 <b>${met}일</b></span><span class="legend">적음<i class="lv0"></i><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><i class="lv4"></i>많음</span></div>
    <p class="small" style="margin:0">숫자는 그날 끝낸 이슈 개수, ${G?`왼쪽 위 체크는 하루 목표(${G}개)를 채운 날이에요.`:"하루 목표는 설정하지 않았어요."} 점이 찍힌 날은 이슈가 올라온 날이라 누르면 그날 목록으로 가요.</p>`;
  const shift=n=>{const dt=new Date(y,mo-1+n,1);calMonth=dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0");renderCal(sel)};
  $("#calPrev").onclick=()=>shift(-1);$("#calNext").onclick=()=>shift(1);
}

/* 배지 */
function badges(){
  const m=doneByDay(),G=goal();let done=0,deep=0,rv=0,iv=0;const tags=new Set();
  for(const it of issues){const s=load(it.id);if(s.done){done++;tags.add(it.tag);if(s.doneMode==="deep")deep++}rv+=(s.rv&&s.rv.c)||0;if(s.iv&&s.iv.trim())iv++}
  const L=longest(m),met=G?Object.values(m).filter(c=>c>=G).length:0;
  const B=(name,desc,cur,target,unit)=>({name,desc,cur,target,unit,ok:cur>=target});
  return [B("첫 걸음","이슈 1개 끝내기",done,1,"개"),B("사흘 연속","3일 연속 공부하기",L,3,"일"),B("일주일 연속","7일 연속 공부하기",L,7,"일"),B("한 달 연속","30일 연속 공부하기",L,30,"일"),
    B("이슈 10개","이슈 10개 끝내기",done,10,"개"),B("이슈 50개","이슈 50개 끝내기",done,50,"개"),B("이슈 100개","이슈 100개 끝내기",done,100,"개"),
    B("깊이 파기","깊게 보기로 5개 끝내기",deep,5,"개"),B("복습 장인","복습 10번 하기",rv,10,"번"),B("분야 탐험가","5개 분야에서 이슈 끝내기",tags.size,5,"개"),
    B("목표 달인","하루 목표 7번 채우기",met,7,"번")];
}

/* 개인정보 안내와 계정 */
const NOTICE=`<details class="notice"><summary>무엇을 저장하나요?</summary><ul>
  <li><b>저장하는 것:</b> 구글 계정의 고유 번호와 학습 기록(예측 답, 퀴즈 답, 완료 여부와 시각, 복습 일정, 고른 방식, 하루 목표, 직접 쓴 답)이에요. 로그인할 때 구글이 알려주는 이름과 이메일은 로그인 정보로만 남고, 학습 기록에는 넣지 않아요.</li>
  <li><b>목적:</b> 다른 기기에서 들어와도 공부한 기록을 이어 보기 위해서예요. 다른 용도로는 쓰지 않아요.</li>
  <li><b>친구들 정답률:</b> 로그인한 사람이 퀴즈에서 처음 고른 답은 누가 골랐는지 없이 숫자로만 합쳐져서, "친구들 몇 %가 맞혔어요"를 보여주는 데 쓰여요.</li>
  <li><b>친구 리그:</b> 참가하면 직접 정한 별명과 이번 주에 끝낸 이슈 개수만 순위표에 올라가고, 로그인한 사람은 순위표를 볼 수 있어요. 나가면 순위표에서 빠져요.</li>
  <li><b>오류 신고:</b> 신고한 내용은 누가 보냈는지 없이 운영자에게만 전달돼요.</li>
  <li><b>보관 위치:</b> 서울에 있는 구글 서버(파이어베이스)예요. 다른 사용자는 내 기록을 볼 수 없어요.</li>
  <li><b>인공지능 피드백:</b> 피드백 받기를 누른 답만 피드백을 만들려고 해외의 인공지능 서비스(앤트로픽의 클로드)로 보내요. 하루 사용 횟수를 세려고 계정 고유 번호를 이틀 동안 클라우드플레어에 보관해요. 답에 개인정보를 적지 마세요.</li>
  <li><b>알아둘 점:</b> 사이트 운영자는 관리 화면에서 로그인한 사람의 이메일과 저장된 기록을 볼 수 있어요. 직접 쓰는 답에는 개인적인 내용을 적지 마세요.</li>
  <li><b>지우는 법:</b> 로그인한 뒤 "내 기록 지우기"를 누르면 저장된 기록과 로그인 정보가 모두 지워져요. 이미 숫자로 합쳐진 정답률 집계는 누구 것인지 알 수 없어서 따로 빠지지 않아요.</li></ul></details>`;
function accountHTML(){
  const A=window.Auth;
  if(!A)return `<p class="small" style="margin:0">로그인 기능을 불러오는 중이에요. 인터넷 연결이 불안정하면 로그인 없이 이 기기에만 기록이 남아요.</p>${NOTICE}`;
  const st=A.state;
  if(!A.user){
    const msg=st==="deleted"?`<span class="ok">기록과 로그인 정보를 모두 지웠어요.</span>`:st==="loginError"?`<span class="no">로그인하지 못했어요. 잠시 뒤 다시 눌러주세요.</span>`:`지금 기록은 이 기기에만 있어요. 로그인하면 어느 기기에서나 이어져요.`;
    return `<div class="authrow"><span>${msg}</span><button id="loginBtn" class="pri">구글로 로그인</button></div>${NOTICE}`;
  }
  const name=esc(A.user.displayName||"로그인한 사용자");
  const m=st==="loading"?"기록을 불러오는 중이에요":st==="error"?`<span class="no">기록을 저장하지 못했어요. 인터넷 연결을 확인해주세요.</span>`:st==="deleting"?"기록을 지우는 중이에요":st==="deleteError"?`<span class="no">지우지 못했어요. 다시 시도해주세요.</span>`:st==="partial"?`<span class="ok">학습 기록은 모두 지웠어요.</span> 로그인 정보까지 지우려면 한 번 더 눌러주세요`:"기록이 계정에 저장되고 있어요";
  return `<div class="authrow"><span><b>${name}</b>님 · ${m}</span><span class="row"><button id="logoutBtn">로그아웃</button><button id="delBtn">내 기록 지우기</button></span></div>
    <div id="delAsk" hidden class="ask"><p>정말 지울까요? 이 계정에 저장된 학습 기록과 로그인 정보가 모두 지워지고, 되돌릴 수 없어요.</p><span class="row"><button id="delYes" class="danger">모두 지우기</button><button id="delNo">취소</button></span></div>${NOTICE}`;
}
function wireAccount(){
  const A=window.Auth;if(!A)return;
  const on=(id,f)=>{const e=document.getElementById(id);if(e)e.onclick=f};
  on("loginBtn",()=>A.login());on("logoutBtn",()=>A.logout());on("delYes",()=>A.removeAll());
  on("delBtn",()=>{$("#delAsk").hidden=false});on("delNo",()=>{$("#delAsk").hidden=true});
}

/* 내 생각 노트 */
function collectNotes(){
  const out=[];
  for(const it of issues){const s=load(it.id);
    if(s.role&&s.role.trim()&&it.role)out.push({it,kind:"실전 상황",q:it.role.q,a:s.role,model:it.role.model,t:s.t||0});
    if(s.sum&&s.sum.trim())out.push({it,kind:"한 줄 요약",q:"보험을 모르는 친구에게 한 줄로 설명한다면?",a:s.sum,model:it.summary,t:s.t||0});
    if(s.iv&&s.iv.trim()&&it.interview)out.push({it,kind:"직접 설명",q:it.interview.q,a:s.iv,model:it.interview.guide,t:s.t||0});}
  return out.sort((x,y)=>x.it.id<y.it.id?1:x.it.id>y.it.id?-1:0);
}
function notesText(){
  const ns=collectNotes();const lines=[`내 생각 노트 · 인슈`,`내보낸 날: ${fmtDate(ymd(Date.now()))}`,`쓴 답 ${ns.length}개`,""];
  let cur=null;
  for(const n of ns){
    if(cur!==n.it.id){cur=n.it.id;lines.push("━━━━━━━━━━━━━━━━━━━━",`[${fmtDate(n.it.date)}] ${n.it.title}`,`분야: ${n.it.tag||""}${n.it.jobs?" · 관련 직무: "+n.it.jobs.join(", "):""}`,"")}
    lines.push(`▶ ${n.kind}`,`질문: ${n.q}`,`내 답: ${n.a}`,`${n.kind==="직접 설명"?"답변 뼈대":n.kind==="한 줄 요약"?"예시 요약":"모범 해설"}: ${n.model||""}`,"");
  }
  return lines.join("\n").replace(/\*\*/g,"");
}

/* 마이페이지: 내 공부 / 오답노트 / 설정 */
/* PURE-START 화면과 상관없이 계산만 하는 함수들 (단위 검사가 이 구간을 그대로 꺼내 써요) */
function pickNext(c){
  if(c.doing)return {k:"doing",it:c.doing};
  if(c.dueN>0)return {k:"review",n:c.dueN};
  if(c.open)return {k:"open",it:c.open};
  if(c.basic)return {k:"basic",it:c.basic};
  if(c.term)return {k:"term",t:c.term};
  return null}
function weekCompare(m,now){
  const d=new Date(now),wd=(d.getDay()+6)%7;let cur=0,prev=0;
  for(let i=0;i<=wd;i++){
    cur+=m[ymd(new Date(d.getFullYear(),d.getMonth(),d.getDate()-i).getTime())]||0;
    prev+=m[ymd(new Date(d.getFullYear(),d.getMonth(),d.getDate()-i-7).getTime())]||0}
  return {cur,prev,diff:cur-prev}}
function nextBadge(bs){
  let best=null;
  for(const b of bs){if(b.ok)continue;const r=Math.min(1,b.cur/b.target);if(!best||r>best.r)best={b,r}}
  return best?{name:best.b.name,left:Math.max(1,best.b.target-best.b.cur),unit:best.b.unit,pct:Math.round(best.r*100)}:null}
function weakTags(rows){
  return rows.filter(r=>r.qN>=3&&r.qOK<r.qN).map(r=>({...r,p:Math.round(r.qOK/r.qN*100)}))
    .sort((a,b)=>a.p-b.p||b.qN-a.qN).slice(0,2)}
/* PURE-END */

function ownedWrong(){
  const out=[];
  for(const it of issues){const s=load(it.id);
    for(const [k,j] of Object.entries(s.qa||{})){const q=(it.quiz||[])[k];if(q&&+j!==q.a)out.push({it,q,k,j:+j,t:s.t||0})}}
  return out.sort((x,y)=>y.t-x.t)}
const NS={tag:"",w:10,n:10};
const bar=p=>`<div class="bar"><i style="width:${Math.max(0,Math.min(100,p))}%"></i></div>`;

function showMe(){
  $("#head").innerHTML=`<h1>내 공부</h1><p class="meta">오늘 할 일과 지금까지의 진도를 한눈에 봐요.</p>`;
  const now=Date.now(),m=doneByDay(),G=goal(),todayN=m[ymd(now)]||0,sk=streak(m),lg=longest(m);
  let qN=0,qOK=0;const tg={};let doing=null,doT=-1;
  for(const it of issues){const s=load(it.id);const tag=it.tag||"보험 이슈";const T=tg[tag]||(tg[tag]={tag,qN:0,qOK:0});
    if(!s.done&&status(it)==="doing"&&(s.t||0)>doT){doing=it;doT=s.t||0}
    for(const [k,j] of Object.entries(s.qa||{})){const q=(it.quiz||[])[k];if(!q)continue;qN++;T.qN++;if(+j===q.a){qOK++;T.qOK++}}}
  const dueN=dueList().length;
  const open=dates.length?byDate(dates[0]).find(it=>status(it)!=="done"):null;
  const bp=basicPath().filter(x=>x.it),bpCur=bp.find(x=>x.state==="cur");
  const LK=window.LESSON_KEYS||[],lDone=LK.filter(lessonDone).length;
  const termG=GLOSS.find(g=>hasL(g.t)&&!lessonDone(g.t));
  const nx=pickNext({doing,dueN,open,basic:bpCur&&bpCur.it,term:termG&&termG.t});
  const cta=!nx?`<p class="alldone">오늘 할 일을 모두 끝냈어요</p>`:(()=>{
    const [href,lab]=nx.k==="doing"?[`#i-${esc(nx.it.id)}`,`이어서 풀기 · ${esc(nx.it.title)}`]
      :nx.k==="review"?["#review",`복습할 이슈 ${nx.n}개`]
      :nx.k==="open"?[`#i-${esc(nx.it.id)}`,`오늘 이슈 풀기 · ${esc(nx.it.title)}`]
      :nx.k==="basic"?[`#i-${esc(nx.it.id)}`,`기초 다지기 · ${esc(nx.it.title)}`]
      :[`#l-${encodeURIComponent(nx.t)}`,`용어 배우기 · ${esc(nx.t)}`];
    return `<a class="ctab" href="${href}"><span>${lab}</span><i aria-hidden="true">→</i></a>`})();
  const today=`<section class="step today"><div class="sh"><h2>오늘</h2><span class="small">연속 <b>${sk}</b>일 · 최장 ${lg}일</span></div>
    <div class="tdn"><b>${G?`오늘 ${todayN}/${G}개`:`오늘 ${todayN}개 끝냄`}</b>${G&&todayN>=G?`<span class="ok">목표를 채웠어요</span>`:""}</div>${G?bar(todayN/G*100):""}${cta}</section>`;
  const dDone=daily.filter(it=>status(it)==="done").length,bDone=bp.filter(x=>x.done).length;
  const row=(href,name,a,b)=>`<a class="pg" href="${href}"><span class="pgl"><b>${name}</b><em>${a}/${b}개</em></span>${bar(b?a/b*100:0)}</a>`;
  const prog=`<section class="step"><div class="sh"><h2>진도</h2></div>${row("#","이슈",dDone,daily.length)}${row("#basics","기초 다지기",bDone,bp.length)}${row("#terms","용어 학습",lDone,LK.length)}
    <p class="small" style="margin:0">이슈는 매일 올라온 이슈, 기초 다지기는 기초 글, 용어 학습은 기본 뜻 알기를 끝낸 개수예요.</p></section>`;
  const wc=weekCompare(m,now);
  const wtxt=wc.cur===0&&wc.prev===0?"이번 주에 아직 끝낸 이슈가 없어요":`이번 주 ${wc.cur}개 끝냈어요 · ${wc.diff===0?"지난주와 같아요":`지난주보다 ${Math.abs(wc.diff)}개 ${wc.diff>0?"더":"덜"}`}`;
  const week=`<section class="step"><div class="sh"><h2>이번 주</h2></div><p class="wk1">${wtxt}</p><p class="small" style="margin:0">월요일부터 오늘까지를 지난주 같은 요일까지와 견줬어요.</p></section>`;
  const weak=weakTags(Object.values(tg));
  const wk=`<section class="step"><div class="sh"><h2>약한 분야</h2><span class="small">${qN?`전체 정답률 ${Math.round(qOK/qN*100)}%`:""}</span></div>${weak.length?weak.map(w=>{
    const t=issues.find(it=>(it.tag||"보험 이슈")===w.tag&&status(it)!=="done");
    return `<div class="wkr"><div class="tgh"><b>${esc(w.tag)}</b><span>정답률 ${w.p}% · ${w.qN}문제 중 ${w.qOK}개</span></div>${bar(w.p)}${t?`<a class="more" href="#i-${esc(t.id)}">아직 안 끝낸 이슈 풀기 →</a>`:`<a class="more" href="#notes">이 분야 이슈는 모두 끝냈어요. 오답 노트 보기 →</a>`}</div>`}).join(""):`<p class="small" style="margin:0">한 분야에서 퀴즈를 3문제 이상 풀고 틀린 문제가 생기면, 정답률이 낮은 분야를 여기서 알려줘요.</p>`}</section>`;
  const bs=badges(),got=bs.filter(b=>b.ok),nb=nextBadge(bs);
  const bd=`<section class="step"><div class="sh"><h2>배지</h2><span class="small">${got.length}/${bs.length}개</span></div>
    ${got.length?`<div class="bchips">${got.map(b=>`<span class="bchip" title="${esc(b.desc)}">${esc(b.name)}</span>`).join("")}</div>`:`<p class="small" style="margin:0">아직 받은 배지가 없어요. 이슈를 하나 끝내면 첫 배지를 받아요.</p>`}
    ${nb?`<div class="nbd"><p class="small" style="margin:0"><b>다음 배지</b> · ${esc(nb.name)}까지 ${nb.left}${nb.unit} 남았어요</p>${bar(nb.pct)}</div>`:`<p class="small" style="margin:0">모든 배지를 받았어요.</p>`}</section>`;
  $("#main").innerHTML=`<div class="mepane"><div>${today}${prog}${week}${wk}</div><div><section class="cal" id="cal" aria-label="학습 달력"></section>${bd}</div></div>`;
  if(!calMonth)calMonth=ymd(now).slice(0,7);
  renderCal(null);
}

function showNotes(){
  $("#head").innerHTML=`<h1>오답노트</h1><p class="meta">틀린 문제를 다시 풀고, 내가 쓴 답을 모아 봐요.</p>`;
  $("#main").innerHTML=`<div class="setcol"><section class="step"><div class="sh"><h2>오답 노트</h2><span class="small" id="wCnt"></span></div><div id="wBox" class="nbox"></div></section><section class="step"><div class="sh"><h2>내가 쓴 답</h2><span class="small" id="nCnt"></span></div><div id="nBox" class="nbox"></div></section></div>`;
  renderWrong();renderNotes();
}
function renderWrong(){
  const all=ownedWrong(),tags=[...new Set(all.map(w=>w.it.tag||"보험 이슈"))];
  if(NS.tag&&!tags.includes(NS.tag))NS.tag="";
  const list=all.filter(w=>!NS.tag||(w.it.tag||"보험 이슈")===NS.tag),shown=list.slice(0,NS.w);
  $("#wCnt").textContent=`${all.length}문제`;
  if(!all.length){$("#wBox").innerHTML=`<p class="small" style="margin:0">틀린 문제가 생기면 여기에 모여요. 다시 풀어서 맞히면 빠져요.</p>`;return}
  $("#wBox").innerHTML=`<div class="chips" role="group" aria-label="분야">${["",...tags].map((t,i)=>`<button data-wt="${i}" class="${t===NS.tag?"on":""}">${t?esc(t):"전체"}</button>`).join("")}</div>`+
    shown.map((w,i)=>`<div class="wn"><p class="small" style="margin:0">${shortDate(w.it.date)} · ${esc(w.it.tag||"")}</p><p class="q" style="font-size:16px">${esc(w.q.q)}</p>
    <p class="mine"><span class="no">내 답</span> ${esc(w.q.o[w.j])}</p><div class="row"><button data-rt="${i}">다시 풀기</button><a class="more" href="#i-${esc(w.it.id)}">이슈 다시 보기 →</a></div><div class="rt" id="rt${i}" hidden></div></div>`).join("")+
    (list.length>shown.length?`<button id="wMore">더 보기 (${list.length-shown.length}개 남음)</button>`:"");
  const box=$("#wBox");
  box.querySelectorAll("[data-wt]").forEach(b=>b.onclick=()=>{NS.tag=["",...tags][+b.dataset.wt];NS.w=10;renderWrong()});
  if($("#wMore"))$("#wMore").onclick=()=>{NS.w+=10;renderWrong()};
  box.querySelectorAll("[data-rt]").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.rt,w=shown[i],p=$("#rt"+i);
    if(!p.hidden){p.hidden=true;return}
    p.hidden=false;
    p.innerHTML=`<div class="row" data-ro>${w.q.o.map((o,j)=>`<button data-j="${j}">${esc(o)}</button>`).join("")}</div><div class="ro-out"></div>`;
    const row=p.querySelector("[data-ro]");
    row.onclick=e=>{const c=e.target.closest("button");if(!c||c.disabled)return;const j=+c.dataset.j;
      row.querySelectorAll("button").forEach(y=>{y.classList.toggle("picked",+y.dataset.j===j);y.disabled=true});
      const ok=j===w.q.a;
      p.querySelector(".ro-out").innerHTML=`<div class="reveal"><span class="${ok?"ok":"no"}">${ok?"정답이에요. 오답 노트에서 뺄게요. ":"아쉬워요. 정답은 "+esc(w.q.o[w.q.a])+". 다시 풀기를 누르면 또 풀어볼 수 있어요. "}</span>${esc(w.q.e)}</div>`;
      if(ok){/* 복습과 같은 방식: 이슈 기록의 퀴즈 답을 정답으로 고쳐 저장해요 */
        const s=load(w.it.id);if(s.qa&&s.qa[w.k]!=null&&+s.qa[w.k]!==w.q.a){s.qa[w.k]=w.q.a;save(w.it.id,s)}
        setTimeout(()=>{if($("#wBox"))renderWrong()},1400)}}});
}
function renderNotes(){
  const notes=collectNotes(),shown=notes.slice(0,NS.n);
  $("#nCnt").textContent=`${notes.length}개`;
  $("#nBox").innerHTML=notes.length?shown.map(n=>`<details class="note"><summary><span class="small">${shortDate(n.it.date)} · ${n.kind}</span><br>${esc(n.it.title)}</summary><p class="small" style="margin:8px 0 4px">${esc(n.q)}</p><p class="ans">${esc(n.a)}</p><a class="more" href="#i-${esc(n.it.id)}-deep">이슈에서 모범 해설과 비교하기 →</a></details>`).join("")+
    (notes.length>shown.length?`<button id="nMore">더 보기 (${notes.length-shown.length}개 남음)</button>`:"")+
    `<div class="row"><button class="pri" id="expBtn">노트 파일로 받기</button><button id="cpyBtn">전체 복사</button></div><p class="small" id="expMsg" style="margin:0">실전 상황, 한 줄 요약, 직접 설명에 쓴 답을 모범 해설과 함께 한 파일로 정리해줘요. 파일과 복사에는 전체가 들어가요.</p>`
    :`<p class="small" style="margin:0">깊게 보기에서 실전 상황, 한 줄 요약, 직접 설명에 답을 쓰면 여기에 모여요. 모은 답은 파일로 내보낼 수 있어요.</p>`;
  if($("#nMore"))$("#nMore").onclick=()=>{NS.n+=10;renderNotes()};
  if($("#expBtn")){
    $("#expBtn").onclick=()=>{const blob=new Blob(["﻿"+notesText()],{type:"text/plain;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`보험이슈_생각노트_${ymd(Date.now())}.txt`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);$("#expMsg").textContent="파일을 내려받았어요."};
    $("#cpyBtn").onclick=async()=>{try{await navigator.clipboard.writeText(notesText());$("#expMsg").textContent="노트 전체를 복사했어요. 메모장이나 문서에 붙여넣으세요."}catch(e){$("#expMsg").textContent="복사하지 못했어요. 노트 파일로 받기를 이용해주세요."}};
  }
}

function showSettings(){
  $("#head").innerHTML=`<h1>설정</h1><p class="meta">계정과 공부 방식을 정해요.</p>`;
  const G=goal(),todayN=doneByDay()[ymd(Date.now())]||0,dm=defMode();
  $("#main").innerHTML=`<div class="setcol"><section class="step"><div class="sh"><h2>내 계정</h2></div><div id="account">${accountHTML()}</div></section>
  <section class="step"><div class="sh"><h2>하루 목표</h2><span class="small">${G?`오늘 ${todayN}/${G}개`:`오늘 ${todayN}개 끝냄`}</span></div>
    <div class="goalrow"><label for="goalSel">하루에</label><select id="goalSel"><option value="0"${G===0?" selected":""}>목표 없음</option>${[1,2,3,4,5,6,7,8,10].map(n=>`<option value="${n}"${n===G?" selected":""}>${n}개</option>`).join("")}</select>${G?"<span>끝내기</span>":""}</div>
    ${G?`${bar(todayN/G*100)}<p class="small" style="margin:0">${todayN>=G?"오늘 목표를 채웠어요. 달력에 체크가 붙어요.":`오늘 ${G-todayN}개 더 끝내면 목표 달성이에요.`}</p>`:`<p class="small" style="margin:0">목표 없이 내 속도대로 공부하고 있어요. 언제든 목표를 다시 정할 수 있어요.</p>`}</section>
  <section class="step"><div class="sh"><h2>이슈 기본 보기</h2></div><p class="small" style="margin:0">이슈를 열 때 먼저 보여줄 보기예요. 이슈 화면 위에서 언제든 바꿀 수 있어요.</p><div class="modepick">${["light","deep"].map(m=>`<button data-dm="${m}" class="${dm===m?"on":""}" aria-pressed="${dm===m}"><b>${MODE[m].label}</b><span>${MODE[m].time}</span><em>${MODE[m].desc}</em></button>`).join("")}</div></section></div>`;
  wireAccount();
  document.querySelectorAll("[data-dm]").forEach(b=>b.onclick=()=>{const c=cfg();c.mode=b.dataset.dm;save("cfg",c);showSettings()});
  $("#goalSel").onchange=e=>{const c=cfg();c.goal=+e.target.value;save("cfg",c);showSettings()};
}

/* 날짜 이동용 달력 (마이페이지의 기록 달력과는 따로 둬요) */
let dcalM=null,dcalYV=false,dcalYr=0;
const dcalOpen=()=>{try{const v=localStorage.getItem("bi-dcal");if(v==="1")return true;if(v==="0")return false}catch(e){}return false};
const dcalSave=o=>{try{localStorage.setItem("bi-dcal",o?"1":"0")}catch(e){}};
const calShift=(ym,n)=>{const [y,m]=ym.split("-").map(Number),dt=new Date(y,m-1+n,1);return dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")};
const calBounds=(ds,todayStr)=>{const min=ds[ds.length-1].slice(0,7),cur=todayStr.slice(0,7),top=ds[0].slice(0,7);return{min,max:cur>top?cur:top}};
const calClamp=(ym,min,max)=>ym<min?min:ym>max?max:ym;
function calMonthHTML(ym,info,sel,today,bd){
  const [y,mo]=ym.split("-").map(Number),first=new Date(y,mo-1,1).getDay(),days=new Date(y,mo,0).getDate();
  let cells="";
  for(let i=0;i<first;i++)cells+=`<span class="dd blank" aria-hidden="true"></span>`;
  for(let d=1;d<=days;d++){
    const k=`${y}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`,x=info(k),wd=(first+d-1)%7;
    const cls=`dd${wd===0?" sun":""}${k===today?" today":""}${k===sel?" sel":""}${x.n?(x.done===x.n?" all":x.done?" part":""):" none"}`;
    if(!x.n){cells+=`<span class="${cls}"><b>${d}</b></span>`;continue}
    const lab=`${mo}월 ${d}일 이슈 ${x.n}개${x.done===x.n?", 모두 완료":x.done?`, ${x.done}개 완료`:""}`;
    cells+=`<a class="${cls}" href="#d-${k}" aria-label="${lab}"${k===sel?' aria-current="date"':""}><b>${d}</b><i>${x.done===x.n?"✓":x.n+"개"}</i></a>`;
  }
  const wk=["일","월","화","수","목","금","토"].map((w,i)=>`<span class="dw${i===0?" sun":""}">${w}</span>`).join("");
  return `<div class="dch"><button type="button" data-m="-1" aria-label="이전 달"${ym<=bd.min?" disabled":""}>‹</button><button type="button" class="dtitle" id="dtitle" aria-label="연도와 달 고르기" aria-expanded="false">${y}년 ${mo}월 <span aria-hidden="true">▾</span></button><button type="button" data-m="1" aria-label="다음 달"${ym>=bd.max?" disabled":""}>›</button></div><div class="dgrid">${wk}${cells}</div>`;
}

function calYearHTML(y,info,curM,todayM,bd){
  const y0=+bd.min.slice(0,4),y1=+bd.max.slice(0,4);let cells="";
  for(let m=1;m<=12;m++){const k=`${y}-${String(m).padStart(2,"0")}`,ok=k>=bd.min&&k<=bd.max,n=ok?info(k):0;
    cells+=`<button type="button" class="dm${k===curM?" sel":""}${k===todayM?" today":""}${n?"":" none"}" data-pm="${k}"${ok?"":" disabled"}${k===curM?' aria-current="true"':""} aria-label="${y}년 ${m}월${n?`, 이슈가 올라온 날 ${n}일`:""}"><b>${m}월</b><i>${n?n+"일":""}</i></button>`}
  return `<div class="dch"><button type="button" data-y="-1" aria-label="이전 해"${y<=y0?" disabled":""}>‹</button><button type="button" class="dtitle" id="dtitle" aria-label="연도와 달 고르기" aria-expanded="true">${y}년 <span aria-hidden="true">▴</span></button><button type="button" data-y="1" aria-label="다음 해"${y>=y1?" disabled":""}>›</button></div><div class="dmgrid">${cells}</div>`;
}

/* 오늘 이슈 목록 */
function showList(d){
  const c=cfg();const job=c.field||"";
  const all=byDate(d);const list=job?all.filter(i=>fieldsOf(i).includes(job)):all;
  const m=doneByDay(),G=goal(),todayN=m[ymd(Date.now())]||0,sk=streak(m),dueArr=dueList(),due=dueArr.length;
  const asc=[...dates].reverse(),di=asc.indexOf(d),prev=asc[di-1],next=asc[di+1];
  const WD="일월화수목금토";
  const home=d===dates[0],WDN=WD[new Date(d+"T00:00:00").getDay()],realToday=ymd(Date.now());
  const arrow=(t,dir,lab)=>t?`<a href="#d-${t}" aria-label="${lab}">${dir}</a>`:`<a class="off" aria-disabled="true" aria-label="${lab}">${dir}</a>`;
  const calOpen=dcalOpen();dcalM=d.slice(0,7);
  const dp=d.split("-");
  const goalHTML=G?`<span class="hgoal" role="group" aria-label="오늘 목표 ${todayN} / ${G}">오늘 목표 <span class="meter" style="grid-template-columns:repeat(${G},1fr)" aria-hidden="true">${Array.from({length:G},(_,i)=>`<i${i<todayN?' class="y"':""}></i>`).join("")}</span><b>${todayN} / ${G}</b></span>`:`<span class="hgoal">오늘 <b>${todayN}</b>개 끝냄</span>`;
  const bar=`<div class="hbar"><h1 class="hdate" data-t="${shortDate(d)} 이슈 목록">${+dp[1]}.${dp[2]}<em>${WDN}요일</em></h1><div class="harr">${arrow(prev,"‹","이전 이슈 날짜")}${arrow(next,"›","다음 이슈 날짜")}<button type="button" class="cal" id="dpick" aria-expanded="${calOpen}" aria-controls="dcal" aria-label="달력 열고 닫기">달력</button></div>${home?"":`<a class="hback" href="#">오늘로</a>`}${goalHTML}</div><div class="dcal" id="dcal"${calOpen?"":" hidden"}></div>`;
  $("#head").innerHTML="";
  /* 오른쪽 칸: 내 학습 기록, 이번 주 큰 그림과 복습, 관심 회사 소식 */
  const totalDone=issues.filter(i=>status(i)==="done").length;
  const wdays=[];for(let i=6;i>=0;i--){const t=new Date();t.setDate(t.getDate()-i);const k=ymd(t.getTime());wdays.push(`<i${m[k]?' class="y"':""} title="${t.getMonth()+1}월 ${t.getDate()}일${m[k]?" 공부함":""}">${WD[t.getDay()]}</i>`)}
  const rec=`<section class="hrec"><h3>내 학습 기록</h3><div class="hbig"><div><b>${sk}<small>일</small></b><span>연속 학습</span></div><div><b>${totalDone}<small>개</small></b><span>지금까지 완료한 이슈</span></div></div><div class="hweek" role="img" aria-label="최근 7일 중 ${wdays.filter(x=>x.includes('class="y"')).length}일 공부했어요">${wdays.join("")}</div></section>`;
  const wk=WEEKLY[0],wkShow=wk&&Date.now()-new Date(wk.end+"T00:00:00").getTime()<7*DAY;
  let box="";
  if(wkShow||due){
    const grp={};dueArr.forEach(it=>{const s=load(it.id),n=Math.max(1,Math.round((sod(Date.now())-sod(s.doneAt||s.t||Date.now()))/DAY));grp[n]=(grp[n]||0)+1});
    const gl=Object.keys(grp).map(Number).sort((x,y)=>x-y).map(n=>`${n}일 전 ${grp[n]}개`).join(" · ");
    box=`<section class="hbox"><h3>${wkShow?"이번 주 큰 그림":"오늘의 복습"}</h3>${wkShow?`<a href="#w-${esc(wk.id)}">${shortDate(wk.start)}~${shortDate(wk.end)}<span>${esc(wk.title)}</span></a>`:""}${due?`<a href="#review">오늘 복습할 이슈 ${due}개<span>${gl}</span></a>`:""}</section>`}
  const hs=["light","deep"].map(k=>`${MODE[k].label} ${MODE[k].time.replace("약 ","")}`).join(", ");
  const flist=["",...FIELD_LIST()];
  const filt=`<div class="hhead"><span class="hsum">이슈 ${all.length}개 · ${hs}</span><div class="areaf"><button type="button" class="areab${job?" on":""}" id="areaB" aria-expanded="false" aria-haspopup="true" aria-controls="areaM">분야별 보기${job?` · <b>${esc(job)}</b>`:""} <span class="caret" aria-hidden="true">▾</span></button><div class="aream" id="areaM" hidden role="menu" aria-label="분야 고르기">${flist.map(j=>`<button type="button" role="menuitemradio" aria-checked="${j===job}" data-job="${esc(j)}" class="${j===job?"on":""}"><span>${j||"전체"}</span>${j===job?'<i aria-hidden="true">✓</i>':""}</button>`).join("")}</div></div></div>`;
  const rows=list.length?list.map(it=>cardHTML(it,all.indexOf(it)+1)).join(""):`<p class="empty">이날은 "${esc(job)}" 분야의 이슈가 없어요. 다른 분야나 전체를 골라보세요.</p>`;
  $("#main").innerHTML=`<div class="hm"><div class="hmain">${bar}${filt}<div class="ilist">${rows}</div><p class="hnote">퀴즈를 모두 풀면 완료로 표시되고, 1일·3일·7일·14일·30일 뒤에 복습으로 다시 나와요. 로그인하면 기록이 계정에 저장돼요.</p></div><aside class="haside" aria-label="내 학습 기록">${rec}${box}${favNewsHTML()}</aside></div>`;
  const dayInfo=k=>{const l=byDate(k);return{n:l.length,done:l.filter(i=>status(i)==="done").length}};
  const monthDays=k=>dates.filter(x=>x.startsWith(k)).length;
  dcalYV=false;
  const paintCal=(focusSel)=>{const box=$("#dcal");if(!box)return;const bd=calBounds(dates,realToday);dcalM=calClamp(dcalM,bd.min,bd.max);
    box.innerHTML=dcalYV?calYearHTML(dcalYr,monthDays,dcalM,realToday.slice(0,7),bd):calMonthHTML(dcalM,dayInfo,d,realToday,bd);
    const re=q=>{const f=box.querySelector(q);if(f&&!f.disabled)f.focus()};
    box.querySelectorAll("[data-m]").forEach(x=>x.onclick=()=>{dcalM=calShift(dcalM,+x.dataset.m);paintCal();re(`[data-m="${x.dataset.m}"]`)});
    box.querySelectorAll("[data-y]").forEach(x=>x.onclick=()=>{dcalYr+=+x.dataset.y;paintCal();re(`[data-y="${x.dataset.y}"]`)});
    box.querySelectorAll("[data-pm]").forEach(x=>x.onclick=()=>{dcalM=x.dataset.pm;dcalYV=false;paintCal();re("#dtitle")});
    const t=$("#dtitle");if(t)t.onclick=()=>{dcalYV=!dcalYV;dcalYr=+dcalM.slice(0,4);paintCal();re("#dtitle")}};
  paintCal();
  $("#dpick").onclick=()=>{const box=$("#dcal"),o=box.hidden;box.hidden=!o;$("#dpick").setAttribute("aria-expanded",String(o));dcalSave(o);if(o){dcalM=d.slice(0,7);dcalYV=false;paintCal()}};
  document.onkeydown=e=>{if(e.key==="Escape"){const box=$("#dcal");if(box&&!box.hidden&&dcalYV){dcalYV=false;paintCal();const t=$("#dtitle");if(t)t.focus()}else if(box&&!box.hidden){box.hidden=true;$("#dpick").setAttribute("aria-expanded","false");dcalSave(false);$("#dpick").focus()}return}
    if(!/^#?(d-.*)?$/.test(location.hash)||e.target.closest("input,textarea,select"))return;if(e.key==="ArrowLeft"&&prev)location.hash="d-"+prev;if(e.key==="ArrowRight"&&next)location.hash="d-"+next};
  {const B=$("#areaB"),M=$("#areaM");const close=(f)=>{M.hidden=true;B.setAttribute("aria-expanded","false");if(f)B.focus()};
    B.onclick=e=>{e.stopPropagation();const o=M.hidden;M.hidden=!o;B.setAttribute("aria-expanded",String(o));if(o){const t=M.querySelector(".on")||M.querySelector("button");if(t)t.focus()}};
    M.onkeydown=e=>{const bs=[...M.querySelectorAll("button")],i=bs.indexOf(document.activeElement);if(e.key==="ArrowDown"){e.preventDefault();bs[(i+1)%bs.length].focus()}else if(e.key==="ArrowUp"){e.preventDefault();bs[(i-1+bs.length)%bs.length].focus()}};
    document.addEventListener("click",function f(e){if(!document.body.contains(M)){document.removeEventListener("click",f);return}if(!e.target.closest(".areaf"))close()});
    document.addEventListener("keydown",function k(e){if(!document.body.contains(M)){document.removeEventListener("keydown",k);return}if(e.key==="Escape"&&!M.hidden){e.stopPropagation();close(true)}},true);}
  document.querySelectorAll("#areaM [data-job]").forEach(b=>b.onclick=()=>{const c=cfg();c.field=b.dataset.job;save("cfg",c);showList(d)});
  idle(()=>{if(location.hash===""||location.hash==="#d-"+d)need({dates:[d]}).catch(()=>{})});
}
function cardHTML(it,n){const s=status(it);
  const stamp=s==="done"?`<span class="stamp">완료</span>`:s==="doing"?`<span class="ing">진행 중</span>`:"";
  const dm=defMode();
  return `<article class="irow${s==="done"?" done":""}"><div class="ino" aria-hidden="true">${String(n).padStart(2,"0")}</div>
    <div><div class="icat"><span>${esc(it.tag||"보험 이슈")}</span>${it.jobs&&it.jobs.length?`<span class="jobs">${it.jobs.map(j=>`<span>${esc(j)}</span>`).join("")}</span>`:""}</div>
    <h2><a href="#i-${esc(it.id)}">${esc(it.title)}</a>${stamp}</h2></div>
    <div class="igo">${["light","deep"].map(m=>`<a href="#i-${esc(it.id)}-${m}" class="${dm===m?"p":""}" title="${MODE[m].desc}">${MODE[m].label} ${MODE[m].time.replace("약 ","")}</a>`).join("")}</div></article>`}
function modeLinks(it,cur){return `<div class="mini-modes left">${["light","deep"].map(m=>`<a href="#i-${esc(it.id)}-${m}" class="${cur===m?"on":""}" title="${MODE[m].desc}">${MODE[m].label} ${MODE[m].time.replace("약 ","")}</a>`).join("")}</div>`}
function miniList(list){return `<ul class="links">${list.map(it=>{const s=status(it);return `<li><a href="#i-${esc(it.id)}">${esc(it.title)}</a><span class="small">${shortDate(it.date)} · ${esc(it.tag||"")}${s==="done"?' · <span class="ok">완료</span>':""}</span></li>`}).join("")}</ul>`}

/* 그림: 기사 숫자로 사이트가 직접 그려요 */
function fnum(v){return Math.abs(v)>=1000?v.toLocaleString("ko-KR"):String(v)}
function figHTML(f){
  const cap=`${f.title?`<figcaption><b>${esc(f.title)}</b>${f.note?`<span>${esc(f.note)}</span>`:""}</figcaption>`:""}`;
  if(f.type==="bars"){
    const items=f.items||[],vals=items.map(x=>+x.value||0),neg=vals.some(v=>v<0),ref=f.ref&&+f.ref.value;
    const max=Math.max(...vals.map(Math.abs),ref?Math.abs(ref):0)*1.08||1;
    const pos=v=>neg?50+v/max*50:v/max*100;
    const rows=items.map(x=>{const v=+x.value||0;const left=neg?Math.min(50,pos(v)):0,w=neg?Math.abs(pos(v)-50):pos(v);
      return `<div class="fb-row${x.hi?" hi":""}"><span class="fb-l">${esc(x.label)}</span><span class="fb-t">${neg?'<i class="fb-zero"></i>':""}<i class="fb-b${v<0?" neg":""}" style="left:${left}%;width:${Math.max(w,.8)}%"></i>${ref&&!neg?`<i class="fb-ref" style="left:${pos(ref)}%"></i>`:""}</span><span class="fb-v${v<0?" neg":""}">${esc(x.text||(v>0&&neg?"+":"")+fnum(v)+(f.unit||""))}</span></div>`}).join("");
    const tl=Math.max(...items.map(x=>{const t=String(x.text||(fnum(+x.value||0)+(f.unit||"")));return [...t].reduce((a,ch)=>a+(/[가-힣]/.test(ch)?14:/[0-9]/.test(ch)?8.6:/[ ,.()+%−-]/.test(ch)?5:9),0)}));
    return `<figure class="fig">${cap}<div class="fbars" style="--vw:${Math.max(88,Math.ceil(tl)+10)}px">${rows}</div>${ref&&!neg?`<p class="fig-ref"><i></i>${esc(f.ref.label||"기준")} ${fnum(ref)}${f.unit||""}</p>`:""}</figure>`}
  if(f.type==="compare"){
    return `<figure class="fig">${cap}<div class="fcmp"><div class="fcmp-h"><span></span><span>${esc(f.left)}</span><span></span><span>${esc(f.right)}</span></div>${(f.rows||[]).map(r=>`<div class="fcmp-r"><span class="fcmp-l">${esc(r.label)}</span><span class="fcmp-a">${esc(r.left)}</span><span class="fcmp-x" aria-hidden="true">→</span><span class="fcmp-b">${esc(r.right)}</span></div>`).join("")}</div></figure>`}
  if(f.type==="timeline"){
    return `<figure class="fig">${cap}<ol class="ftl">${(f.items||[]).map(x=>`<li class="${x.now?"now":""}"><span class="ftl-w">${esc(x.when)}</span><span class="ftl-l">${esc(x.label)}</span></li>`).join("")}</ol></figure>`}
  if(f.type==="split"){
    const items=f.items||[],tot=+f.total||items.reduce((s,x)=>s+(+x.value||0),0)||1;
    return `<figure class="fig">${cap}<div class="fsplit">${items.map((x,i)=>`<i class="c${i%5}" style="width:${(+x.value||0)/tot*100}%"></i>`).join("")}</div><ul class="fsplit-k">${items.map((x,i)=>`<li><i class="c${i%5}"></i>${esc(x.label)} <b>${esc(x.text||fnum(+x.value))}</b></li>`).join("")}</ul></figure>`}
  return "";
}

/* 한 번만 일어나야 하는 일(깊게 보기 첫 완료 등)을 기억해요 */
function xpData(){const x=load("xp");x.log=x.log||{};x.ev=x.ev||{};x.total=x.total||0;return x}
function weekStart(ts){const d=new Date(sod(ts));d.setDate(d.getDate()-(d.getDay()+6)%7);return ymd(d.getTime())}
function weekDone(){const m=doneByDay(),ws=weekStart(Date.now());let n=0;for(const [k,v] of Object.entries(m))if(k>=ws)n+=v;return n}
function weekXP(x){x=x||xpData();const ws=weekStart(Date.now());let n=0;for(const [k,v] of Object.entries(x.log))if(k>=ws)n+=v;return n}
function todayXP(x){return (x||xpData()).log[ymd(Date.now())]||0}
function issueXP(id){const x=xpData();let n=0;for(const [k,v] of Object.entries(x.ev))if(k.split(":")[1]===id)n+=+v||0;return n}
function addXP(key){const x=xpData();if(key&&x.ev[key]!=null)return 0;if(key){x.ev[key]=1;save("xp",x)}leagueBump();return 1}


/* 안내 상자 */
function mascot(o){return window.mascotSVG?window.mascotSVG(o):""}
function mascotSay(text,o,extra){return `<div class="mnote"><p>${text}</p>${extra||""}</div>`}
const CHEERS=["숫자 뒤의 이유까지 봤어요.","이런 게 쌓이면 뉴스가 다르게 보여요.","오늘도 한 걸음 나아갔어요.","깔끔하게 끝냈어요.","이 흐름, 다음 뉴스에서 또 만날 거예요."];

/* 완료 축하 화면 */
function celebrate(o){
  const old=document.getElementById("cele");if(old)old.remove();
  const m=doneByDay(),G=goal(),todayN=m[ymd(Date.now())]||0,sk=streak(m);
  const box=document.createElement("div");box.id="cele";box.className="cele";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label",o.title);
  const conf=Array.from({length:36},(_,i)=>`<i style="left:${(i*97)%100}%;background:${["#FFB82E","#10A37A","#EC4A5A","#5B6CF0","#F472B6"][i%5]};animation-delay:${(i%9)*.08}s;animation-duration:${1.6+(i%5)*.25}s"></i>`).join("");
  box.innerHTML=`<div class="conf" aria-hidden="true">${conf}</div><div class="cele-card">
    <div class="cele-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
    <h2>${esc(o.title)}</h2><p class="cele-say">${esc(o.say||CHEERS[Math.floor(Math.random()*CHEERS.length)])}</p>
    
    <div class="cele-stats"><div><b>${weekDone()}개</b><span>이번 주 끝낸 이슈</span></div><div><b>${sk}일</b><span>연속 학습</span></div><div><b>${G?`${todayN}/${G}`:`${todayN}개`}</b><span>${G?"오늘 목표":"오늘 끝낸 이슈"}</span></div></div>
    <div class="cele-btns">${o.next?`<a class="pri" href="${o.next.href}">${esc(o.next.label)}</a>`:""}<button id="celeX">${o.next?"여기 더 볼래요":"닫기"}</button></div></div>`;
  document.body.appendChild(box);
  const close=()=>box.remove();
  box.querySelector("#celeX").onclick=close;box.onclick=e=>{if(e.target===box)close()};
  box.querySelectorAll("a").forEach(a=>a.addEventListener("click",close));
  document.addEventListener("keydown",function k(e){if(e.key==="Escape"){close();document.removeEventListener("keydown",k)}});
  (box.querySelector(".cele-btns .pri")||box.querySelector("#celeX")).focus();
}
function nextOf(it){const bs=basicOf(it);if(bs){const path=basicPath();const k=path.findIndex(x=>x.it&&x.it.id===it.id);const nx=path.slice(k+1).find(x=>x.it);return nx?{href:"#i-"+nx.it.id,label:"다음 단계로"}:{href:"#basics",label:"기초 다지기 길로"}}
  const sib=byDate(it.date);const nx=sib.slice(sib.findIndex(x=>x.id===it.id)+1).find(x=>status(x)!=="done");return nx?{href:"#i-"+nx.id,label:"다음 이슈 풀기"}:{href:"#d-"+it.date,label:"목록으로"}}
function goalBonus(){const m=doneByDay(),G=goal();if(!G)return;if((m[ymd(Date.now())]||0)>=G)addXP("goal:"+ymd(Date.now()),30,"하루 목표 달성")}

/* 친구 리그 */
let lgTimer=null;
function leagueBump(){const c=cfg();if(!c.nick||!window.LeagueDB||!window.Auth||!window.Auth.user)return;clearTimeout(lgTimer);lgTimer=setTimeout(()=>{window.LeagueDB.push(weekStart(Date.now()),c.nick,weekDone()).catch(e=>console.warn("리그 저장 실패",e))},2500)}
function showLeague(){
  const ws=weekStart(Date.now()),we=ymd(new Date(ws+"T00:00:00").getTime()+6*DAY),c=cfg(),A=window.Auth,x=xpData();
  $("#head").innerHTML=`<h1>친구 리그</h1><p class="meta">${shortDate(ws)}~${shortDate(we)} · 이번 주에 끝낸 이슈 개수로 순위를 매겨요. 매주 월요일에 새로 시작해요.</p>`;
  const dm=doneByDay();const days=Array.from({length:7},(_,i)=>{const d=ymd(new Date(ws+"T00:00:00").getTime()+i*DAY);return {d,n:dm[d]||0}});const mx=Math.max(3,...days.map(v=>v.n));
  const mine=`<section class="step"><div class="sh"><h2>이번 주 내 기록</h2></div><div class="lg-me"><b>${weekDone()}</b><span>개 끝냄</span></div>
    <div class="wkbars">${days.map((v,i)=>`<div class="${v.d===ymd(Date.now())?"on":""}"><i style="height:${Math.round(v.n/mx*100)}%"></i><em>${v.n||""}</em><span>${"월화수목금토일"[i]}</span></div>`).join("")}</div>
    <p class="small" style="margin:0">이슈의 확인 퀴즈를 모두 풀면 끝낸 이슈로 세요.</p></section>`;
  let body="";
  if(!A)body=`<section class="step"><p class="small" style="margin:0">로그인 기능을 불러오는 중이에요.</p></section>`;
  else if(!A.user)body=`<section class="step">${mascotSay("리그는 로그인한 친구들끼리 겨뤄요. 로그인하면 별명으로 참가할 수 있어요.",{mood:"happy",pose:"point"})}<div class="row" style="margin-top:12px"><button class="pri" id="lgLogin">구글로 로그인</button></div></section>`;
  else if(!c.nick)body=`<section class="step"><div class="sh"><h2>리그 참가하기</h2></div>${mascotSay("별명을 정하면 이번 주에 끝낸 이슈 개수와 함께 순위표에 올라가요. 실명 말고 별명을 써주세요.",{mood:"happy",pose:"point"})}
    <div class="row" style="margin-top:12px"><input id="nick" maxlength="10" placeholder="별명 (2~10자)" aria-label="별명" style="flex:1;min-width:160px"><button class="pri" id="nickB">참가하기</button></div><div class="err" id="nickE"></div>
    <p class="small" style="margin:0">순위표에는 별명과 이번 주에 끝낸 이슈 개수만 보여요. 로그인한 사람은 누구나 순위표를 볼 수 있어요. 언제든 나갈 수 있어요.</p></section>`;
  else body=`<section class="step"><div class="sh"><h2>이번 주 순위</h2><span class="small">${esc(c.nick)}(으)로 참가 중</span></div><div id="lgList"><p class="small" style="margin:0">순위를 불러오는 중이에요.</p></div>
    <div class="row" style="margin-top:6px"><button id="lgRe">새로고침</button><button id="lgOut">리그에서 나가기</button></div></section>`;
  $("#main").innerHTML=body+mine;
  const on=(id,f)=>{const e=document.getElementById(id);if(e)e.onclick=f};
  on("lgLogin",()=>A.login());
  on("nickB",async()=>{const v=$("#nick").value.trim();if(v.length<2){$("#nickE").textContent="별명을 2자 이상 적어주세요";return}
    try{await window.LeagueDB.push(ws,v,weekDone());const c2=cfg();c2.nick=v;save("cfg",c2);showLeague()}catch(e){$("#nickE").textContent="참가하지 못했어요. 운영자가 리그 저장 규칙을 아직 열지 않았을 수 있어요."}});
  on("lgOut",async()=>{try{await window.LeagueDB.leave(ws)}catch(e){}const c2=cfg();delete c2.nick;save("cfg",c2);showLeague()});
  on("lgRe",()=>showLeague());
  if(c.nick&&A&&A.user&&window.LeagueDB){
    window.LeagueDB.push(ws,c.nick,weekDone()).catch(()=>{}).finally(()=>window.LeagueDB.top(ws).then(list=>{
      if(!list.some(r=>r.me))list.push({me:true,name:c.nick,xp:weekDone()});list.sort((a,b)=>b.xp-a.xp);
      const myRank=list.findIndex(r=>r.me)+1;
      const say=list.length<2?"아직 참가한 친구가 없어요. 링크를 친구들에게 보내서 같이 겨뤄봐요!":myRank===1?"이번 주 1등이에요! 이대로 지켜봐요.":`지금 ${myRank}등이에요. 이슈 ${list[myRank-2].xp-list[myRank-1].xp+1}개만 더 끝내면 한 계단 올라가요!`;
      $("#lgList").innerHTML=mascotSay(say,{mood:myRank===1?"happy":"thinking",pose:myRank===1?"cheer":"think"})+`<ol class="lg">${list.map((r,i)=>`<li class="${r.me?"me":""}"><span class="rk${i<3?" t"+(i+1):""}">${i+1}</span><b>${esc(r.name)}${r.me?" (나)":""}</b><em>${r.xp}개</em></li>`).join("")}</ol>`;
    }).catch(()=>{$("#lgList").innerHTML=`<p class="small no" style="margin:0">순위를 불러오지 못했어요. 운영자가 리그 저장 규칙을 아직 열지 않았거나 인터넷이 불안정할 수 있어요.</p>`}));
  }
}

/* 순서 맞추기·짝 맞추기 */
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function shuffledIdx(n){let o;do{o=shuffle([...Array(n).keys()])}while(n>2&&o.every((v,i)=>v===i));return o}
const chainOf=it=>(Array.isArray(it.chain)?it.chain:[]).map(x=>typeof x==="string"?{s:x}:{s:String((x&&x.s)||""),why:(x&&x.why)||"",side:(x&&x.side)||""});
function flowStep(C,i,k,last,full){const u=document.createElement("div");u.className="cu"+(full&&k.why&&!last?" hw":"");
  u.innerHTML=`<div class="cs${last?" fin":""}"><b>${i+1}</b><span>${esc(k.s)}</span></div>${full&&k.side?`<div class="cside"><small>＋ 더해진 요인</small>${esc(k.side)}</div>`:""}${full&&k.why&&!last?`<div class="cwhy">${esc(k.why)}</div>`:""}`;C.appendChild(u)}
function wireOrder(it,st){
  const box=$("#ordBox");if(!box)return;const ch=chainOf(it);
  const full=()=>{const C=$("#chain");C.innerHTML="";ch.forEach((k,i)=>flowStep(C,i,k,i===ch.length-1,true))};
  const start=()=>{let next=1,miss=0;const C=$("#chain");C.innerHTML="";flowStep(C,0,ch[0],ch.length===1,false);
    const rest=shuffledIdx(ch.length-1).map(i=>i+1);
    box.innerHTML=`<p class="ord-msg" id="ordMsg"><b>2번 고리</b>는 무엇일까요?</p><div class="ord">${rest.map(i=>`<button type="button" data-c="${i}">${esc(ch[i].s)}</button>`).join("")}</div>`;
    box.querySelector(".ord").onclick=e=>{const b=e.target.closest("button");if(!b||b.disabled)return;const c=+b.dataset.c;
      if(c===next){b.remove();flowStep(C,next,ch[next],false,false);next++;
        if(next===ch.length){full();box.innerHTML=`<p class="small" style="margin:0"><span class="ok">${miss?`완성했어요. 헷갈린 고리가 ${miss}번 있었어요.`:"한 번에 맞혔어요!"}</span> <button class="lnk" id="ordRe">다시 해보기</button></p>`;
          st.ch=1;save(it.id,st);addXP(`c:${it.id}`,miss?8:15,"순서 맞추기");$("#ordRe").onclick=start;window.vUpd&&window.vUpd();window.cqRefresh&&window.cqRefresh()}
        else $("#ordMsg").innerHTML=`좋아요! <b>${next+1}번 고리</b>는 무엇일까요?`}
      else{miss++;b.classList.remove("shake");void b.offsetWidth;b.classList.add("shake");b.addEventListener("animationend",()=>b.classList.remove("shake"),{once:true});$("#ordMsg").innerHTML=`<span class="no">그 고리는 아직이에요.</span> 바로 앞 고리의 결과로 이어지는 걸 찾아보세요.`}}};
  if(st.ch){full();box.innerHTML=`<p class="small" style="margin:0"><span class="ok">순서 맞추기를 끝냈어요.</span> <button class="lnk" id="ordRe">다시 해보기</button></p>`;$("#ordRe").onclick=start}
  else start();
}
function matchTerms(it){return (it.terms||[]).slice(0,4)}
function wireMatch(it,st){
  const box=$("#mBox");if(!box)return;const ts=matchTerms(it);
  const done=()=>`<p class="small" style="margin:0"><span class="ok">용어 짝 맞추기를 끝냈어요.</span> <button class="lnk" id="mRe">다시 해보기</button></p>`;
  const start=()=>{const order=shuffle(ts.map((x,i)=>i)),opts=shuffle(ts.map((x,i)=>i));let k=0,miss=0;const got=[];
    const draw=()=>{const cur=order[k];
      box.innerHTML=`<div class="mq-top"><span>이 뜻에 맞는 용어를 골라요</span><span class="mq-dots">${order.map((x,i)=>`<i class="${i<k?"ok":i===k?"on":""}"></i>`).join("")}</span></div>
        <div class="mq-def"><span class="mq-n">${k+1} / ${ts.length}</span><p>${esc(ts[cur].d)}</p></div>
        <div class="mq-opts">${opts.map(i=>`<button data-o="${i}"${got.includes(i)?" disabled class=\"used\"":""}>${esc(ts[i].t)}</button>`).join("")}</div>
        <p class="small" id="mMsg" style="margin:0;min-height:1.4em"></p>
        ${got.length?`<ul class="mq-got">${got.map(i=>`<li><b>${esc(ts[i].t)}</b><span>${esc(ts[i].d)}</span></li>`).join("")}</ul>`:""}`;
      box.querySelector(".mq-opts").onclick=e=>{const b=e.target.closest("button");if(!b||b.disabled)return;const o=+b.dataset.o;
        if(o===cur){b.classList.add("ok-m");got.push(o);k++;
          if(k>=ts.length){setTimeout(()=>{box.innerHTML=`<p class="small" style="margin:0 0 10px"><span class="ok">${miss?`다 맞췄어요. ${miss}번 헷갈렸어요.`:"한 번에 다 맞췄어요!"}</span> <button class="lnk" id="mRe">다시 해보기</button></p><ul class="mq-got">${ts.map(x=>`<li><b>${esc(x.t)}</b><span>${esc(x.d)}</span></li>`).join("")}</ul>`;st.mt=1;save(it.id,st);addXP(`m:${it.id}`,miss?8:15);$("#mRe").onclick=start;window.vUpd&&window.vUpd();window.cqRefresh&&window.cqRefresh()},350)}
          else setTimeout(draw,350)}
        else{miss++;b.classList.remove("shake");void b.offsetWidth;b.classList.add("shake");b.addEventListener("animationend",()=>b.classList.remove("shake"),{once:true});$("#mMsg").innerHTML=`<span class="no">아니에요.</span> "${esc(ts[o].t)}"은(는) 다른 뜻이에요. 다시 골라보세요.`}}};
    draw()};
  if(st.mt){box.innerHTML=done();$("#mRe").onclick=start}else start();
}
/* 복습용 숫자 빈칸 문제: 이슈의 숫자 타일로 만들어요 */
function numberQ(it){const ns=(it.numbers||[]).filter(x=>x.value&&x.label);if(ns.length<3)return null;const seed=Math.floor(sod(Date.now())/DAY);const pick=ns[seed%ns.length];
  const opts=shuffle(ns.map(x=>x.value).filter((v,i,a)=>a.indexOf(v)===i)).slice(0,4);if(!opts.includes(pick.value))opts[0]=pick.value;
  const o=shuffle(opts);return {q:`빈칸 채우기: "${pick.label}"은(는) [ ? ]였어요.`,o,a:o.indexOf(pick.value),e:pick.note?`${pick.label}: ${pick.value}. ${pick.note}`:`${pick.label}: ${pick.value}`,k:null,num:1}}

/* 기초 다지기 길 */
function basicPath(){const out=[];BASICS.forEach((b,u)=>{const list=basicIssues(b);out.push({unit:b,u});if(!list.length)out.push({unit:b,u,empty:1});list.forEach(it=>out.push({unit:b,u,it}))});
  let open=true,pu=-1;for(const x of out){if(!x.it)continue;if(x.u!==pu){pu=x.u;open=true}const d=status(x.it)==="done";x.done=d;x.state=d?"done":open?"cur":"lock";if(!d&&open)open=false}return out}

/* 이슈 화면 */
let statsCache={};
/* 담당자 질문: 상황, 말풍선(인용한 말), 할 일로 나눠 보여줘요 */
function roleQ(q){
  const m=q.match(/^([\s\S]*?)["“]([\s\S]+?)["”]([\s\S]*)$/);
  if(!m){const ss=q.split(/(?<=[.?!])\s+/);let k=ss.length;while(k>0&&/\?$/.test(ss[k-1].trim()))k--;
    if(k>0&&k<ss.length)return `<p class="rq-sit">${esc(ss.slice(0,k).join(" "))}</p><div class="rq-ask"><span>미션</span><p>${esc(ss.slice(k).join(" "))}</p></div>`;
    return `<div class="rq-ask"><span>미션</span><p>${esc(q)}</p></div>`}
  const sit=m[1].trim(),said=m[2].trim(),ask=m[3].trim();
  const w=(sit.match(/([가-힣]+님|면접관|고객|선배|상사|동료)(?:이|가|께서)?\s*(?:묻|말|물어|질문)/)||[])[1]||"질문";
  return `${sit?`<p class="rq-sit">${esc(sit)}</p>`:""}<div class="rq-bub"><span class="rq-who">${esc(w)}</span><p>${esc(said)}</p></div>${ask?`<div class="rq-ask"><span>미션</span><p>${esc(ask)}</p></div>`:""}`}
const KO="가나다라마바사아";
function optsHTML(opts,attr){const short=opts.length<=3&&opts.every(o=>String(o).length<=12);
  return `<div class="opts${short?" h":""}"${attr||""}>${opts.map((o,j)=>`<button type="button" class="opt" data-j="${j}"><i aria-hidden="true">${KO[j]||j+1}</i><span>${esc(o)}</span></button>`).join("")}</div>`}
function markOpts(row,j,a){row.querySelectorAll("button.opt").forEach(b=>{const x=+b.dataset.j;b.classList.remove("right","mine","dim");b.classList.add(x===a?"right":x===j?"mine":"dim")})}
const CQ_STAGE={1:"훑어보기",2:"들여다보기",3:"확인하기"};
/* 확인하기 팝업의 화면 목록과 진행 판단 */
const quizNeed=all=>all.filter(q=>q.k!=null).map(q=>q.k);
function cqScreens(it,all,steps){const s=[];steps.forEach((p,si)=>{if(p.k==="quiz")all.forEach((q,i)=>s.push({si,k:"quiz",i}));else if(p.k==="write"){if(it.role)s.push({si,k:"role"});if(it.interview)s.push({si,k:"interview"})}else s.push({si,k:p.k})});return s}
function cqDone(c,k,i){const st=c.st;
  if(k==="match")return !!st.mt;
  if(k==="quiz"){const q=c.all[i];return q.k!=null?!!(st.qa&&st.qa[q.k]!=null):c.ctx.loc[i]!=null}
  if(k==="chain")return !!st.ch;
  if(k==="role")return !!(st.role&&st.role.trim());
  if(k==="interview")return !!(st.iv&&st.iv.trim());
  return false}
function cqStepDone(c,si){return c.screens.filter(s=>s.si===si).every(s=>cqDone(c,s.k,s.i))}
function cqTouched(c){const st=c.st;return !!(st.mt||st.ch||(st.qa&&Object.keys(st.qa).length)||(st.role&&st.role.trim())||(st.iv&&st.iv.trim()))}
function cqFirstOpen(c){const si=c.steps.findIndex((s,i)=>!cqStepDone(c,i));if(si<0)return 0;const k=c.screens.findIndex(s=>s.si===si&&!cqDone(c,s.k,s.i));return k<0?0:k}
function cqTop(c){const {it,st,all,steps}=c;if(!steps.length)return"";
  const has=k=>steps.some(s=>s.k===k),sums=[];
  if(has("match"))sums.push(["용어 맞히기",st.mt?"완료":`0 / ${matchTerms(it).length}`]);
  if(has("quiz")){const nd=quizNeed(all);sums.push(["확인 퀴즈",`${nd.filter(k=>st.qa&&st.qa[k]!=null).length} / ${nd.length||all.length}`])}
  if(has("chain"))sums.push(["흐름 잇기",st.ch?"완성":"아직"]);
  if(has("write")){const w=[[it.role,st.role],[it.interview,st.iv]].filter(x=>x[0]);sums.push(["써보기",`${w.filter(x=>x[1]&&x[1].trim()).length} / ${w.length}`])}
  const min=Math.max(1,(has("match")?1:0)+(has("quiz")?Math.ceil(all.length*.5):0)+(has("chain")?2:0)+(has("write")?3:0));
  const allDone=steps.every((s,i)=>s.k==="write"||cqStepDone(c,i));
  const lab=allDone?"다시 보기 →":cqTouched(c)?"이어서 하기 →":"확인하기 시작 →";
  return `<div class="cq-sum" style="--c:${sums.length}">${sums.map(x=>`<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join("")}</div>
    <div class="cq-start"><div><b>${steps.length}단계 · 약 ${min}분</b><span>${steps.map(s=>esc(s.name)).join(" → ")}</span></div><button type="button" class="cq-open" id="cqStart">${lab}</button></div>`}

function showIssue(it,mode,stage,hm){
  if(window._vio){window._vio.disconnect();window._vio=null}window.vUpd=null;if(window._cqClose)window._cqClose(true);
  const st=load(it.id);const deep=mode==="deep";const used=new Set();
  const bs=basicOf(it);
  const sib=bs?basicIssues(bs):byDate(it.date);const k0=sib.findIndex(x=>x.id===it.id);
  const cos=coOf(it);
  const reg=[];let cs=0;
  let n=0;const N=()=>String(++n).padStart(2,"0");
  const sec=(title,body,cls,o)=>{o=o||{};const id="v"+(n+1);reg.push({id,label:o.l||title,stage:cs,done:o.done||null,modal:o.modal||null});
    if(o.modal){n++;return""}
    return `<section class="vit${cls?" "+cls:""}" id="${id}"><div class="vn" aria-hidden="true">${N()}</div><div class="vb"><h3>${title}</h3>${body}</div></section>`};
  const stg=(num,name,body)=>body?`<section class="vst"><div class="vsh"><b>${num}</b><h2>${name}</h2><span id="vss${num}"></span></div>${body}</section>`:"";
  let s1="",s2="",s3="";
  const quizDone=()=>{const qs=(window._vAll||[]).filter(q=>q.k!=null);return qs.length>0&&qs.every(q=>st.qa&&st.qa[q.k]!=null)};
  const all=(deep?(it.quiz||[]).map((q,k)=>({...q,k})):lightQuiz(it)).map(q=>({...q,from:null}));
  window._vAll=all;
  const steps=[];
  if(matchTerms(it).length>=3)steps.push({k:"match",name:"용어 맞히기"});
  if(all.length)steps.push({k:"quiz",name:"확인 퀴즈"});
  if(deep&&chainOf(it).length>=2)steps.push({k:"chain",name:"흐름 잇기"});
  if(deep&&(it.role||it.interview))steps.push({k:"write",name:"써보기"});
  if(it.predict)s1+=sec("맞혀보기",`<p class="q">${esc(it.predict.q)}</p>${optsHTML(it.predict.options,' id="pOpts"')}<div id="pOut"></div>`,"predict",{l:"맞혀보기",done:()=>st.pred!=null});
  if(it.brief&&(it.brief.what||it.brief.why||it.brief.so))s1+=sec("세 줄 요약",`<dl class="brief">${[["무슨 일이",it.brief.what],["왜",it.brief.why],["그래서",it.brief.so]].filter(r=>r[1]).map(r=>`<dt>${r[0]}</dt><dd>${hl(r[1],it,used)}</dd>`).join("")}</dl>`,"",{l:"세 줄 요약"});
  {const tl=it.terms||[];const names=(it.pre&&it.pre.length?it.pre:tl.slice(0,2).map(x=>x.t));
   const cards=names.map(nm=>tl.find(x=>x.t===nm)).filter(Boolean);
   if(cards.length)s1+=sec("필수 용어",`<div class="pre">${cards.map(x=>`<div class="pre-c"><b>${esc(x.t)}</b><p>${esc(x.d)}</p>${hasL(x.t)?`<a href="#l-${encodeURIComponent(x.t)}">기본 뜻 알기 →</a>`:""}</div>`).join("")}</div>`)}
  if(it.comic&&it.comic.panels&&window.comicHTML)s1+=sec("네 컷으로 보기",comicHTML(it.comic),"",{l:"네 컷"});
  if(it.points)s1+=sec("핵심 정리",`<ul class="points">${it.points.map(p=>`<li><span>${hl(p,it,used)}</span></li>`).join("")}</ul>${it.terms?`<p class="small" style="margin:0">밑줄 친 용어를 누르면 뜻이 나와요.</p>`:""}`);
  cs=1;
  if(it.figs&&it.figs.length)s2+=sec("그림으로 보기",(deep?it.figs:it.figs.slice(0,1)).map(f=>`<div class="figx">${figHTML(f)}${f.look?`<p class="look"><span aria-hidden="true">→</span>${hl(f.look,it,used)}</p>`:""}</div>`).join(""));
  if(deep&&it.gauge)s2+=sec("핵심 숫자",`<p class="q">${esc(it.gauge.q)}</p>
    <label class="small" for="gR">${esc(it.gauge.label)} <b id="gV" style="font-family:var(--f-num)"></b></label>
    <input type="range" id="gR" min="${it.gauge.min}" max="${it.gauge.max}" step="1" value="${it.gauge.value}">
    <div class="gauge"><div><span>보험금으로 나감</span><em id="g1"></em></div><div><span>운영비 (가정)</span><em>${it.gauge.cost}원</em></div><div><span>보험사에 남는 돈</span><em id="g3"></em></div></div>
    <p class="small" id="gN"></p>`,"",{l:"핵심 숫자"});
  if(deep&&it.numbers)s2+=sec("핵심 숫자",`<div class="ntiles" style="--c:${Math.min(4,it.numbers.length)}">${it.numbers.map(x=>{const v=String(x.value);return `<div class="nt"><span>${esc(x.label)}</span><b class="${/^\s*\+/.test(v)?"up":/^\s*[−\-–]/.test(v)?"dn":""}">${esc(v)}</b>${x.note?`<em>${esc(x.note)}</em>`:""}</div>`}).join("")}</div>`,"",{l:"핵심 숫자"});
  if(deep&&it.why)s2+=sec("의미 짚기",`<blockquote class="vwhy">${hl(it.why,it,used)}</blockquote>`);
  cs=2;
  /* 흐름 잇기·실전 상황·직접 설명·용어 맞히기·확인 퀴즈는 팝업 안에서만 그려요. 학습 순서에는 항목으로 남겨요 */
  if(steps.some(s=>s.k==="chain"))s3+=sec("흐름 잇기","","",{l:"흐름 잇기",done:()=>!!st.ch,modal:"chain"});
  if(deep&&it.role)s3+=sec("실전 상황","","",{l:"실전 상황",done:()=>!!(st.role&&st.role.trim()),modal:"role"});
  if(deep&&it.interview)s3+=sec("직접 설명","","",{l:"직접 설명",done:()=>!!(st.iv&&st.iv.trim()),modal:"interview"});
  if(steps.some(s=>s.k==="match"))s3+=sec("용어 맞히기","","",{l:"용어 맞히기",done:()=>!!st.mt,modal:"match"});
  if(all.length)s3+=sec("확인 퀴즈","","",{l:"확인 퀴즈",done:quizDone,modal:"quiz"});
  if(it.terms)s3+=sec("용어 모음",`<div class="vterms">${it.terms.map(x=>`<p><b>${esc(x.t)}</b>${esc(x.d)}</p>`).join("")}</div><a class="more" href="#terms">용어 사전 전체 보기 →</a>`);
  if(it.thread){const th=THREADS.find(t=>t.id===it.thread.id);const others=th?th.issues.filter(x=>x.id!==it.id).slice(-3).reverse():[];
    s3+=sec("이어 보기",others.length?`<div class="vmore"><div class="vmh"><div><small>이 이슈가 속한 흐름</small><b>${esc(it.thread.name)}</b></div><a class="all" href="#t-${esc(it.thread.id)}">${th.issues.length}개 전체 보기 →</a></div>${others.map(x=>`<a class="r" href="#i-${esc(x.id)}"><span>${shortDate(x.date)}</span><em>${esc(x.title)}</em>${status(x)==="done"?`<small>완료</small>`:""}<i aria-hidden="true">→</i></a>`).join("")}</div>`:`<p class="small" style="margin:0">이 흐름의 첫 이슈예요. 이어지는 소식이 올라오면 여기에 연결돼요.</p>`,"",{l:"이어 보기"})}
  /* 단계 정하기 */
  const avail=[1,2,3].filter(g=>reg.some(r=>r.stage===g-1));
  if(!avail.includes(stage))stage=avail[0]||1;
  const hf=g=>`#i-${it.id}${hm?"-"+hm:""}${g>1?"/"+g:""}`;
  const modeSeg=`<div class="vmode" role="group" aria-label="보는 방식">${["light","deep"].map(m=>`<a href="#i-${esc(it.id)}-${m}${stage>1?"/"+stage:""}" class="${mode===m?"on":""}"${mode===m?' aria-current="true"':""} title="${MODE[m].desc}">${MODE[m].label} ${MODE[m].time.replace("약 ","")}</a>`).join("")}</div>`;
  const tabs=`<nav class="stp" aria-label="학습 단계">${avail.map(g=>`<a href="${esc(hf(g))}" data-g="${g}" class="${g===stage?"on":""}"${g===stage?' aria-current="step"':""}><i>${g}</i><span>${CQ_STAGE[g]}</span><em>${reg.filter(r=>r.stage===g-1).length}칸</em></a>`).join("")}</nav>`;
  const head=(bs?back(`#b-${bs.id}`,`기초 다지기 · ${esc(bs.name)}`):back(`#d-${it.date}`,`${shortDate(it.date)} 이슈 목록`))+`
    <div class="vcat"><span>${bs?"기초 다지기 · ":k0>=0?String(k0+1).padStart(2,"0")+" · ":""}${esc(it.tag||"보험 이슈")}</span>${it.jobs&&it.jobs.length?`<span class="jobs">${it.jobs.map(j=>`<span>${esc(j)}</span>`).join("")}</span>`:""}</div><h1 data-t="${esc(it.title)}">${esc(it.title)}</h1>
    <div class="vmeta"><div class="vcos">${cos.length?`이 이슈의 회사 ${cos.map(n=>`<a href="#c-${encodeURIComponent(n)}">${esc(n)}</a>`).join(" · ")}`:fmtDate(it.date)}</div>${modeSeg}</div>${avail.length>1?tabs:""}`;
  const prevI=k0>0?sib[k0-1]:null,nx=k0>=0?sib[k0+1]:null;
  const lst=bs?"#b-"+bs.id:"#d-"+it.date,lstT=bs?"기초 다지기":shortDate(it.date)+" 이슈 목록";
  const cut=t=>t.length>30?t.slice(0,30)+"…":t;
  const ctx={loc:{},onPick:null};
  const c={it,st,mode,all,steps,screens:cqScreens(it,all,steps),ctx,nxHref:nx?"#i-"+nx.id:lst,nxLabel:nx?"다음 이슈로 →":"목록으로 →",after:null};
  const bodies={1:s1,2:s2,3:(steps.length?`<div id="cqTop">${cqTop(c)}</div>`:"")+s3};
  let h=stg(stage,CQ_STAGE[stage],bodies[stage]);
  const ai=avail.indexOf(stage);
  if(ai<avail.length-1){const pg=ai>0?avail[ai-1]:0,ng=avail[ai+1];
    const nSec=reg.filter(r=>r.stage===stage-1).length;
    h+=`<nav class="stp-nx" aria-label="단계 이동"><span class="dn"><i aria-hidden="true">✓</i>${CQ_STAGE[stage]}를 다 봤어요${nSec?` <em>${nSec}칸</em>`:""}</span><span class="bt">${pg?`<a class="pv" href="${esc(hf(pg))}">← 이전 단계</a>`:""}<a class="np" href="${esc(hf(ng))}">${CQ_STAGE[ng]} →</a></span></nav>`}
  else{
    if(!deep&&(it.chain||it.role))h+=`<p class="vhint">더 파고들고 싶으면 위에서 <a href="#i-${esc(it.id)}-deep${stage>1?"/"+stage:""}">깊게 보기</a>로 바꿔보세요. 흐름 잇기, 실전 상황, 직접 설명이 더해져요.</p>`;
    const c1=prevI?`<a href="#i-${esc(prevI.id)}"><small>이전 이슈</small>← ${esc(cut(prevI.title))}</a>`:nx?`<a href="${lst}"><small>목록</small>← ${esc(lstT)}</a>`:"";
    const c2=nx?`<a href="#i-${esc(nx.id)}"><small>다음 이슈</small>${esc(cut(nx.title))} →</a>`:`<a href="${lst}"><small>목록</small>${esc(lstT)} →</a>`;
    h+=`<nav class="vend${c1?"":" one"}" aria-label="이전 이슈와 다음 이슈">${c1}${c2}</nav>`}
  if(it.sources)h+=`<section class="vsrc">원문 기사: ${it.sources.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(" · ")}<br>이 페이지의 해설은 원문을 바탕으로 새로 쓴 학습용 정리예요.</section>`;
  h+=`<details class="report"><summary>내용이 틀렸나요? 알려주세요</summary><textarea id="repT" placeholder="어느 부분이 어떻게 틀렸는지 적어주세요. 개인정보는 적지 마세요." maxlength="1000"></textarea><div class="err" id="repE"></div><div class="row"><button id="repB">보내기</button></div></details>`;
  /* 오른쪽 학습 순서 */
  const GN=avail.map(g=>[g,CQ_STAGE[g]]);
  const side=`<nav class="vsteps" aria-label="학습 순서"><h5>학습 순서</h5>${GN.map(g=>`<div class="g">${g[0]} ${g[1]}</div>`+reg.filter(r=>r.stage===g[0]-1).map(r=>`<a href="${esc(location.hash||"#")}" data-go="${r.id}">${esc(r.label)}</a>`).join("")).join("")}</nav>${it.summary?`<div class="vone"><h5>한 줄로</h5>${esc(it.summary)}</div>`:""}`;
  $("#head").innerHTML="";
  $("#main").innerHTML=`<div class="iss"><div class="imain">${head}${h}</div><aside class="iside">${side}</aside></div>`;
  const vp=$("#vprog");if(vp){vp.style.gridTemplateColumns=`repeat(${GN.length},1fr)`;vp.innerHTML=GN.map(g=>`<div data-s="${g[0]}">${g[0]} ${g[1]}</div>`).join("");
    vp.querySelectorAll("div").forEach(d=>d.onclick=()=>{const g=+d.dataset.s;if(g!==stage)location.hash=hf(g)})}
  wire(it,st,mode,all,ctx);
  /* 지나간 항목과 지금 보는 항목 표시 */
  reg.forEach(r=>{r.el=document.getElementById(r.id)});
  const here=reg.map((r,i)=>r.el?i:-1).filter(i=>i>=0);
  const isDone=r=>!!(r.done&&r.done());
  const upd=()=>{const vh=innerHeight;let cur=here.length?here[0]:-1;
    here.forEach(i=>{if(reg[i].el.getBoundingClientRect().top<vh*.4)cur=i});
    if(here.length&&innerHeight+scrollY>=document.documentElement.scrollHeight-4)cur=here[here.length-1];
    const ok=reg.map((r,i)=>i!==cur&&(r.el?(i<cur||isDone(r)):r.stage<stage-1?(r.done?isDone(r):true):isDone(r)));
    document.querySelectorAll(".vsteps a[data-go]").forEach(a=>{const i=reg.findIndex(r=>r.id===a.dataset.go);a.className=i===cur?"now":ok[i]?"ok":"";if(i===cur)a.setAttribute("aria-current","step");else a.removeAttribute("aria-current")});
    GN.forEach(g=>{const rs=reg.map((r,i)=>({r,i})).filter(x=>x.r.stage===g[0]-1),k=rs.filter(x=>ok[x.i]).length,has=rs.some(x=>x.i===cur);
      const sp=document.getElementById("vss"+g[0]);if(sp)sp.textContent=k===rs.length?"모두 봤어요":`${rs.length}개 중 ${k}개 봤어요`;
      const pv=document.querySelector(`#vprog [data-s="${g[0]}"]`);if(pv)pv.className=k===rs.length?"y":(k>0||has)?"h":"";
      const dn=rs.every(x=>x.r.done?isDone(x.r):true)&&(rs.some(x=>x.r.done)||g[0]<stage);
      const tb=document.querySelector(`.stp a[data-g="${g[0]}"]`);if(tb){tb.classList.toggle("dn",dn);const ic=tb.querySelector("i");if(ic)ic.textContent=dn?"✓":g[0]}})};
  window.vUpd=upd;
  if(window.IntersectionObserver){const io=new IntersectionObserver(upd,{rootMargin:"-40% 0px -59% 0px"});reg.forEach(r=>r.el&&io.observe(r.el));window._vio=io}
  const reduce=()=>matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth";
  const go=r=>{if(r.modal)openCheck(c,r.modal,$("#cqStart"));else{const t=document.getElementById(r.id);if(t)t.scrollIntoView({behavior:reduce(),block:"start"})}};
  c.after=()=>{const t=$("#cqTop");if(t){t.innerHTML=cqTop(c);bindStart()}upd()};
  const bindStart=()=>{const b=$("#cqStart");if(b)b.onclick=()=>openCheck(c,null,b)};
  bindStart();
  document.querySelectorAll(".vsteps a[data-go]").forEach(a=>a.onclick=e=>{e.preventDefault();const r=reg.find(x=>x.id===a.dataset.go);if(!r)return;
    if(r.stage===stage-1)go(r);else{window._goSec=r.id;location.hash=hf(r.stage+1)}});
  upd();
  if(window._goSec){const r=reg.find(x=>x.id===window._goSec);window._goSec=null;if(r&&r.stage===stage-1)setTimeout(()=>go(r),80)}
}

/* 확인하기 팝업: 한 화면에 한 가지씩 */
function openCheck(c,startKind,opener){
  if(window._cqClose)window._cqClose(true);
  const {it,st,mode,all,steps,screens,ctx}=c;
  let pos=startKind?Math.max(0,screens.findIndex(s=>s.k===startKind)):cqFirstOpen(c);
  if(startKind==="quiz"){const q0=screens.findIndex(s=>s.k==="quiz"&&!cqDone(c,"quiz",s.i));if(q0>=0)pos=q0}
  const prevOverflow=document.body.style.overflow;
  const ov=document.createElement("div");ov.className="cq-ov";
  ov.innerHTML=`<div class="cq-win" role="dialog" aria-modal="true" aria-labelledby="cqT" tabindex="-1">
    <div class="cq-hd"><div><b id="cqT"></b><small id="cqN"></small></div><button type="button" class="cq-x" aria-label="닫기">✕</button></div>
    <div class="cq-bars" id="cqBars" aria-hidden="true"></div>
    <div class="cq-body" id="cqB" tabindex="-1"></div>
    <div class="cq-ft"><button type="button" class="lnk cq-prev" id="cqPrev">← 이전</button><button type="button" class="cq-go" id="cqGo"></button></div></div>`;
  document.body.appendChild(ov);document.body.style.overflow="hidden";
  const win=ov.querySelector(".cq-win"),body=$("#cqB");
  const flush=()=>{const r=$("#rT"),v=$("#vT");let ch=false;if(r&&st.role!==r.value){st.role=r.value;ch=true}if(v&&st.iv!==v.value){st.iv=v.value;ch=true}if(ch)save(it.id,st)};
  const close=silent=>{flush();ov.remove();document.body.style.overflow=prevOverflow;window._cqClose=null;window.cqRefresh=null;ctx.onPick=null;
    if(window._cqCel){const f=window._cqCel;window._cqCel=null;setTimeout(f,300)}
    if(!silent){c.after&&c.after();const b=$("#cqStart")||opener;if(b&&b.focus)b.focus()}};
  window._cqClose=close;
  const foot=()=>{const go=$("#cqGo"),pv=$("#cqPrev");if(!go)return;
    if(pos>=screens.length){pv.hidden=false;pv.textContent="다시 풀기";go.disabled=false;go.className="cq-go on";go.textContent="닫기";return}
    const sc=screens[pos],nxs=screens[pos+1];pv.hidden=pos===0;pv.textContent="← 이전";
    const adv=!nxs?"결과 보기 →":nxs.si!==sc.si?`다음: ${steps[nxs.si].name} →`:sc.k==="quiz"?"다음 문제 →":"다음 →";
    let on=true,t=adv;
    if(sc.k==="role"||sc.k==="interview"){const ta=$(sc.k==="role"?"#rT":"#vT"),has=ta&&ta.value.trim();t=has?adv:(nxs?"건너뛰기 →":"건너뛰고 결과 보기 →")}
    else if(sc.k==="match"){on=!!st.mt;if(!on)t="용어를 모두 맞히면 넘어가요"}
    else if(sc.k==="quiz"){on=cqDone(c,"quiz",sc.i);if(!on)t="답을 고르면 다음으로 넘어가요"}
    else if(sc.k==="chain"){on=!!st.ch;if(!on)t="사슬을 완성하면 넘어가요"}
    go.disabled=!on;go.className="cq-go"+(on?" on":"");go.textContent=t};
  window.cqRefresh=foot;ctx.onPick=foot;
  const result=()=>{const has=k=>steps.some(s=>s.k===k),rs=[];
    if(has("match"))rs.push(["용어 맞히기",st.mt?"완료":"아직"]);
    if(has("quiz")){const nd=all.filter(q=>q.k!=null);rs.push(["확인 퀴즈",`${nd.filter(q=>st.qa&&st.qa[q.k]===q.a).length} / ${nd.length}개 맞힘`])}
    if(has("chain"))rs.push(["흐름 잇기",st.ch?"완성":"아직"]);
    if(has("write")){const w=[[it.role,st.role],[it.interview,st.iv]].filter(x=>x[0]);rs.push(["써보기",`${w.filter(x=>x[1]&&x[1].trim()).length} / ${w.length}`])}
    let note="";if(st.done){const d=st.rv&&st.rv.n?Math.round((st.rv.n-sod(Date.now()))/DAY):null;note=`<p class="small cq-note">이 이슈를 완료했어요.${d==null?"":d>0?` ${d}일 뒤 복습에 다시 나와요.`:" 오늘 복습에 나와요."}</p>`}
    return `<div class="cq-end"><p class="cq-big">확인하기를 끝냈어요</p><div class="cq-rs">${rs.map(x=>`<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join("")}</div>${note}</div>`};
  const render=()=>{flush();
    const bars=$("#cqBars");
    if(pos>=screens.length){$("#cqT").textContent="결과";$("#cqN").textContent="모든 단계를 지났어요";bars.innerHTML=steps.map(()=>`<i class="ok"></i>`).join("");body.innerHTML=result();foot();body.scrollTop=0;win.focus();return}
    const sc=screens[pos],step=steps[sc.si];
    $("#cqT").textContent=`${sc.si+1} / ${steps.length} · ${step.name}`;
    $("#cqN").textContent=steps[sc.si+1]?`다음: ${steps[sc.si+1].name}`:"마지막 단계예요";
    bars.innerHTML=steps.map((s,i)=>`<i class="${i<sc.si?"ok":i===sc.si?"on":""}"></i>`).join("");
    if(sc.k==="match"){body.innerHTML=`<p class="cq-sub">뜻을 보고 알맞은 용어를 골라요</p><div id="mBox"></div>`;wireMatch(it,st)}
    else if(sc.k==="quiz"){const q=all[sc.i];
      body.innerHTML=`<div class="qz"><div class="cq-qn">문제 ${sc.i+1} / ${all.length}</div><p class="q">${esc(q.q)}</p>${optsHTML(q.o,` data-q="${sc.i}"`)}<div id="qO${sc.i}"></div></div>`;wireQuiz(it,st,mode,all,ctx)}
    else if(sc.k==="chain"){body.innerHTML=`${it.chainQ?`<p class="q">${esc(it.chainQ)}</p>`:""}<p class="small" style="margin:0 0 4px">뒤섞인 고리를 원인에서 결과 순서로 눌러서 사슬을 완성해보세요.</p><div class="cv" id="chain"></div><div id="ordBox"></div>`;wireOrder(it,st)}
    else if(sc.k==="role"){body.innerHTML=`<p class="cq-sub">실전 상황</p>${roleQ(it.role.q)}<textarea id="rT" placeholder="생각나는 대로 적어보세요">${esc(st.role||"")}</textarea><div class="err" id="rE"></div>
      <div class="row"><button class="pri" id="rM">모범 해설과 비교하기</button>${fbBtn("r")}</div><div id="rO"></div><div id="rFO"></div>`;wireWrite(it,st)}
    else if(sc.k==="interview"){body.innerHTML=`<p class="cq-sub">직접 설명</p><p class="q">${esc(it.interview.q)}</p><textarea id="vT" placeholder="친구에게 설명하듯 2~4문장으로">${esc(st.iv||"")}</textarea><div class="err" id="vE"></div>
      <div class="row"><button class="pri" id="vM">답변 뼈대 보기</button>${fbBtn("v")}</div><div id="vO"></div><div id="vFO"></div>`;wireWrite(it,st)}
    foot();body.scrollTop=0;win.focus();
    body.querySelectorAll("textarea").forEach(t=>t.addEventListener("input",foot))};
  $("#cqGo").onclick=()=>{const go=$("#cqGo");if(go.disabled)return;if(pos>=screens.length){window._cqClose&&window._cqClose();return}pos++;render()};
  $("#cqPrev").onclick=()=>{if(pos>=screens.length){pos=0}else if(pos>0)pos--;render()};
  ov.querySelector(".cq-x").onclick=()=>close();
  ov.addEventListener("click",e=>{if(e.target===ov)close()});
  ov.addEventListener("keydown",e=>{
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();return}
    if(e.key!=="Tab")return;
    const f=[...ov.querySelectorAll('button,textarea,a[href],input,summary,[tabindex="0"]')].filter(x=>!x.disabled&&!x.hidden&&x.getClientRects().length);
    if(!f.length){e.preventDefault();return}
    const a=document.activeElement,i=f.indexOf(a);
    if(e.shiftKey&&(i<=0)){e.preventDefault();f[f.length-1].focus()}
    else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus()}});
  render();
  const first=[...body.querySelectorAll("button:not([disabled])")][0];(first||ov.querySelector(".cq-x")).focus();
}

function fbBtn(p){return FEEDBACK_URL?`<button id="${p}F">인공지능 피드백 받기</button>`:""}
async function askFeedback(it,kind,p){
  const t=$("#"+p+"T"),e=$("#"+p+"E"),out=$("#"+p+"FO"),btn=$("#"+p+"F");
  if(!t.value.trim()){e.textContent="먼저 내 답을 적어보세요";return}
  const A=window.Auth;
  if(!A||!A.user){out.innerHTML=`<p class="small" style="margin:8px 0 0">인공지능 피드백은 로그인한 사람만 받을 수 있어요. <a href="#settings">설정</a>에서 로그인해주세요.</p>`;return}
  btn.disabled=true;out.innerHTML=`<div class="fb">답을 읽고 생각하는 중이에요. 10초쯤 걸려요.</div>`;
  try{
    const token=await A.token();
    const r=await fetch(FEEDBACK_URL,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({issueId:it.id,kind,answer:t.value})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){out.innerHTML=`<p class="small no" style="margin:8px 0 0">${esc(d.error||"피드백을 받아오지 못했어요. 잠시 뒤 다시 시도해주세요.")}</p>`;return}
    out.innerHTML=`<div class="fb"><strong>인공지능 피드백</strong>\n${esc(d.text)}</div><p class="small" style="margin:6px 0 0">오늘 남은 피드백 ${d.left}회 · 인공지능 피드백은 틀릴 수 있으니 모범 해설과 함께 보세요.</p>`;
  }catch(err){out.innerHTML=`<p class="small no" style="margin:8px 0 0">피드백 서버에 연결하지 못했어요. 인터넷 연결을 확인해주세요.</p>`}
  finally{btn.disabled=false}
}
function needText(tId,eId){if(!$(tId).value.trim()){$(eId).textContent="먼저 내 답을 적어보세요";return false}return true}
function friendLine(it,k,q){
  const s=statsCache[it.id];if(!s)return"";const c=s["q"+k]||{};const tot=Object.values(c).reduce((a,b)=>a+(+b||0),0);
  if(tot<3)return `<p class="small fr">친구들 답이 모이는 중이에요 (${tot}명). 3명 넘게 풀면 정답률이 보여요.</p>`;
  const ok=+(c[q.a]||0);return `<p class="small fr">친구들 ${tot}명 중 <b>${Math.round(ok/tot*100)}%</b>가 정답을 골랐어요.</p>`;
}
function quizShow(it,all,i,j,row){const q=all[i];markOpts(row,j,q.a);
  const o=$("#qO"+i);if(o)o.innerHTML=`<div class="reveal"><span class="${j===q.a?"ok":"no"}">${j===q.a?"정답이에요. ":"아쉬워요. 정답은 "+esc(q.o[q.a])+". "}</span>${esc(q.e)}</div>${q.k!=null?friendLine(it,q.k,q):""}`;window.vUpd&&window.vUpd()}
/* 지금 화면에 그려진 확인 퀴즈 문제에 눌렀을 때 동작을 연결해요 */
function wireQuiz(it,st,mode,all,ctx){
  st.qa=st.qa||{};
  const need=quizNeed(all);
  document.querySelectorAll("[data-q]").forEach(row=>{const i=+row.dataset.q,q=all[i];
    if(q.k!=null&&st.qa[q.k]!=null)quizShow(it,all,i,st.qa[q.k],row);
    else if(q.k==null&&ctx&&ctx.loc[i]!=null)quizShow(it,all,i,ctx.loc[i],row);
    row.onclick=e=>{const b=e.target.closest("button");if(!b)return;const j=+b.dataset.j;
      let fresh=false;
      if(q.k!=null){const first=st.qa[q.k]==null;st.qa[q.k]=j;if(first)addXP(`q:${it.id}:${q.k}`,j===q.a?10:2,j===q.a?"정답":"도전");
        if(first&&window.Stats&&window.Stats.record(it.id,q.k,j)){const s=statsCache[it.id];if(s){const c=s["q"+q.k]||(s["q"+q.k]={});c[j]=(+c[j]||0)+1}}
        if(need.every(k=>st.qa[k]!=null)){if(!st.done){st.doneAt=Date.now();st.rv={s:0,n:sod(Date.now())+DAY,c:0};fresh=true}st.done=true;if(st.doneMode!=="deep")st.doneMode=mode}
        save(it.id,st)}
      else{if(ctx)ctx.loc[i]=j;if(q.from)addXP(`x:${it.id}:${q.q.slice(0,24)}`,j===q.a?5:1,"지난 이슈 복습")}
      quizShow(it,all,i,j,row);
      if(ctx&&ctx.onPick)ctx.onPick(i,j);
      if(q.k!=null&&need.every(k=>st.qa[k]!=null)){
        if(fresh)addXP(`d:${it.id}`,20,"이슈 완료");
        const deepNew=mode==="deep"&&addXP(`dd:${it.id}`,20,"깊게 보기 완료");
        if(fresh||deepNew){goalBonus();renderShell();const cel=()=>celebrate({title:mode==="deep"?"깊게 보기 완료!":"이슈 완료!",next:nextOf(it)});
          /* 확인하기 팝업 안에서 끝냈으면 팝업을 닫은 뒤에 축하 창을 띄워요 */
          if(window._cqClose)window._cqCel=cel;else setTimeout(cel,500)}}}});
}
/* 실전 상황·직접 설명 */
function wireWrite(it,st){
  const persist=(id,key,eid)=>{const t=$(id);if(!t)return;let tm;t.oninput=()=>{$(eid).textContent="";clearTimeout(tm);tm=setTimeout(()=>{st[key]=t.value;save(it.id,st)},400)}};
  persist("#rT","role","#rE");persist("#sT","sum","#sE");persist("#vT","iv","#vE");
  const check=`<p class="small" style="margin:8px 0 0">스스로 점검해보세요. 일시적인 현상인지 구조적인 변화인지 짚었나요? 무엇과 비교한 숫자인지 따져봤나요? 한 시점이 아니라 추세를 봤나요?</p>`;
  if($("#rM"))$("#rM").onclick=()=>{if(!needText("#rT","#rE"))return;st.role=$("#rT").value;save(it.id,st);addXP(`r:${it.id}`,10,"담당자 답 쓰기");$("#rO").innerHTML=`<div class="reveal nolab"><strong>모범 해설</strong>\n${esc(it.role.model)}</div>${check}`};
  if($("#sM"))$("#sM").onclick=()=>{if(!needText("#sT","#sE"))return;st.sum=$("#sT").value;save(it.id,st);addXP(`s:${it.id}`,10,"한 줄 요약 쓰기");$("#sO").innerHTML=`<div class="reveal nolab"><strong>예시 요약</strong>\n${esc(it.summary)}</div><p class="small" style="margin:8px 0 0">내 요약에 핵심 숫자나 원인이 빠지진 않았는지, 보험을 모르는 사람도 알아들을 말인지 비교해보세요.</p>`};
  if($("#vM"))$("#vM").onclick=()=>{if(!needText("#vT","#vE"))return;st.iv=$("#vT").value;save(it.id,st);addXP(`v:${it.id}`,10,"스스로 답 쓰기");$("#vO").innerHTML=`<div class="reveal nolab"><strong>답변 뼈대</strong>\n${esc(it.interview.guide)}</div><p class="small" style="margin:8px 0 0">결론 → 근거(숫자) → 내 직무 관점 → 마무리 순서로 말했는지 비교해보세요.</p>`};
  if($("#rF"))$("#rF").onclick=()=>{st.role=$("#rT").value;save(it.id,st);askFeedback(it,"role","r")};
  if($("#sF"))$("#sF").onclick=()=>{st.sum=$("#sT").value;save(it.id,st);askFeedback(it,"sum","s")};
  if($("#vF"))$("#vF").onclick=()=>{st.iv=$("#vT").value;save(it.id,st);askFeedback(it,"iv","v")};
}
function wire(it,st,mode,all,ctx){
  const P=$("#pOpts");
  const pReveal=j=>{markOpts(P,j,it.predict.answer);
    const right=j===it.predict.answer;$("#pOut").innerHTML=`<div class="reveal"><span class="${right?"ok":"no"}">${right?"예측이 맞았어요. ":"예측과 달라요. "}</span>${esc(it.predict.reveal)}</div>`;window.vUpd&&window.vUpd()};
  if(P){P.onclick=e=>{const b=e.target.closest("button");if(!b)return;const first=st.pred==null;st.pred=+b.dataset.j;save(it.id,st);pReveal(st.pred);if(first)addXP(`p:${it.id}`,st.pred===it.predict.answer?5:2,st.pred===it.predict.answer?"예측 적중":"예측 참여")};if(st.pred!=null)pReveal(st.pred)}
  if(it.gauge&&$("#gR")){const g=it.gauge,r=$("#gR");const f=()=>{const v=+r.value,left=100-v-g.cost;$("#gV").textContent=v+"%";$("#g1").textContent=v+"원";
      const e=$("#g3");e.textContent=(left>0?"+":"")+left+"원";e.style.color=left<0?"var(--bad)":"var(--good)";
      $("#gN").textContent=`보험료 100원 기준이에요. ${g.label}과 운영비 비율을 더한 합산비율은 지금 ${v+g.cost}%이고, 100%를 넘으면 보험 영업만으로는 적자예요. ${g.note||""}`};r.oninput=f;f()}
  st.qa=st.qa||{};
  if(window.Stats&&!statsCache[it.id])window.Stats.get(it.id).then(s=>{statsCache[it.id]=s||{};document.querySelectorAll("[data-q]").forEach(row=>{const i=+row.dataset.q,q=all[i];if(q&&q.k!=null&&st.qa[q.k]!=null)quizShow(it,all,i,st.qa[q.k],row)})}).catch(()=>{});
  const rb=$("#repB"),rt=$("#repT");
  if(rb)rb.onclick=async()=>{const t=$("#repT").value.trim();if(!t){$("#repE").textContent="어떤 부분이 틀렸는지 적어주세요";return}
    if(!window.Stats){$("#repE").textContent="지금은 보낼 수 없어요. 잠시 뒤 다시 시도해주세요.";return}
    $("#repB").disabled=true;try{await window.Stats.report(it.id,t);$("#repT").value="";$("#repE").innerHTML=`<span class="ok">보냈어요. 확인해서 고칠게요. 고마워요.</span>`}catch(e){$("#repE").textContent="보내지 못했어요. 잠시 뒤 다시 시도해주세요."}finally{$("#repB").disabled=false}};
  if(rt)rt.oninput=()=>{$("#repE").textContent=""};
}

/* 기초 다지기 */
const UCOL=["#552518","#3B82F6","#10A37A","#F59E0B","#EC4899","#14B8A6","#EF4444","#8B5CF6","#65A30D"];
let openUnit=null;
function showBasics(){
  const path=basicPath(),nodes=path.filter(x=>x.it),done=nodes.filter(x=>x.done).length,cur=nodes.find(x=>x.state==="cur");
  const pct=nodes.length?Math.round(done/nodes.length*100):0;
  $("#head").innerHTML=`<h1>기초 다지기</h1><p class="meta">오늘 뉴스의 배경이 되는 큰 흐름을 한 칸씩 익혀요. 흐름마다 첫 칸은 바로 열려 있고, 흐름 안에서는 앞 칸을 끝내면 다음 칸이 열려요.</p>`;
  const units=BASICS.map((b,u)=>({b,u,items:path.filter(x=>x.it&&x.u===u)}));
  const curU=cur?cur.u:-1;if(openUnit===null)openUnit=curU;
  const ring=(d,n,col)=>{const r=17,c=2*Math.PI*r,f=n?d/n:0;return `<svg class="bring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="${r}" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="22" cy="22" r="${r}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c*f} ${c}" transform="rotate(-90 22 22)"/></svg>`};
  let h=`<div class="bhero"><div class="bhero-l" aria-label="기초 다지기 진도 ${done}/${nodes.length}칸"><div class="bhero-n"><b>${pct}</b>%</div><div class="bhero-bar"><i style="width:${pct}%"></i></div></div>
    ${cur?`<a class="bhero-r" href="#i-${esc(cur.it.id)}"><span class="bhero-txt"><span class="bhero-k">${done?"이어서 할 칸":"첫 칸"} · ${cur.u+1}단계 ${esc(cur.unit.name)}</span><b>${esc(cur.it.title)}</b></span><span class="bhero-go">${done?"이어서 하기":"시작하기"} →</span></a>`:`<div class="bhero-r none"><b>${nodes.length?"열린 칸을 모두 끝냈어요":"기초 칸을 채우는 중이에요"}</b><span class="bhero-k">새 칸은 채워지는 대로 열려요.</span></div>`}</div>`;
  h+=`<div class="blist2">`;
  for(const {b,u,items} of units){const col=UCOL[u%UCOL.length],d=items.filter(x=>x.done).length,n=items.length;
    const ust=!n?"wait":d===n?"done":u===curU?"cur":"todo";const uc=items.find(x=>x.state==="cur");const open=n&&openUnit===u;
    h+=`<section class="bu2 ${ust}${open?" open":""}" style="--u:${col}"><button class="bu2-h" data-u="${u}" ${n?"":"disabled"} aria-expanded="${open}">
      <span class="bu2-n">${ust==="done"?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>':u+1}</span>
      <span class="bu2-t"><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></span>
      <span class="bu2-r">${n?`${ring(d,n,col)}<em>${d}/${n}</em>`:`<em class="w">준비 중</em>`}${n?`<span class="bu2-c" aria-hidden="true">▾</span>`:""}</span></button>
      ${open?`<ol class="bl2">${items.map((x,k)=>{const st=x.state;const inner=`<span class="bl2-i">${st==="done"?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>':st==="lock"?'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8.5a3 3 0 0 1 6 0V11"/></svg>':k+1}</span><span class="bl2-t">${esc(x.it.title)}<em>${fmtDate(x.it.date)}</em></span>${st==="cur"?`<span class="bl2-go">${k?"이어서":"시작"}</span>`:st==="done"?`<span class="bl2-ok">완료</span>`:""}`;
        return `<li class="${st}">${st==="lock"?`<button type="button" data-lock="${uc?esc(uc.it.id):""}">${inner}</button>`:`<a href="#i-${esc(x.it.id)}">${inner}</a>`}</li>`}).join("")}</ol><a class="bu2-more" href="#b-${esc(b.id)}">이 흐름 자세히 보기 →</a>`:""}</section>`}
  h+=`</div><p class="small" id="pathMsg" role="status"></p>`;
  $("#main").innerHTML=h;
  document.querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>{const u=+b.dataset.u;openUnit=openUnit===u?-1:u;showBasics()});
  document.querySelectorAll("[data-lock]").forEach(b=>b.onclick=()=>{const g=b.dataset.lock;$("#pathMsg").innerHTML=`🔒 이 흐름의 앞 칸을 먼저 끝내면 열려요.${g?` <a href="#i-${g}">이 흐름에서 지금 할 칸으로 가기 →</a>`:""}`});
}
function showBasic(id){
  const b=BASICS.find(x=>x.id===id);if(!b)return showBasics();
  const list=basicIssues(b),idx=BASICS.indexOf(b),nx=BASICS[idx+1];
  const recent=daily.filter(i=>i.thread&&i.thread.id===b.id).sort((x,y)=>x.id<y.id?1:-1).slice(0,5);
  $("#head").innerHTML=back("#basics","기초 다지기")+`<span class="tag light">기초 ${idx+1} / ${BASICS.length}</span><h1>${esc(b.name)}</h1><p class="meta">${esc(b.desc)}</p>`;
  let h=`<section class="step"><div class="sh"><h2>왜 먼저 알아야 할까</h2></div><p style="margin:0">${esc(b.why)}</p></section>`;
  h+=`<section class="step"><div class="sh"><h2>순서대로 보기</h2><span class="small">${list.length}개</span></div>${list.length?`<ol class="steps">${list.map((it,n)=>{const s=status(it);return `<li><span class="sn${s==="done"?" done":""}">${s==="done"?"✓":n+1}</span><div><a href="#i-${esc(it.id)}">${esc(it.title)}</a><span class="small">${fmtDate(it.date)}${s==="doing"?" · 진행 중":""}</span></div></li>`}).join("")}</ol>`:`<p class="small" style="margin:0">이 흐름의 기초 이슈를 준비하고 있어요. 원문 기사를 확인해가며 곧 채워져요.</p>`}</section>`;
  if(recent.length)h+=`<section class="step"><div class="sh"><h2>이 흐름의 최근 소식</h2></div>${miniList(recent)}<a class="more" href="#t-${esc(b.id)}">처음부터 지금까지 시간 순서로 보기 →</a></section>`;
  if(nx)h+=`<nav class="next"><a href="#basics">← 기초 다지기</a><a href="#b-${esc(nx.id)}">다음 흐름: ${esc(nx.name)} →</a></nav>`;
  $("#main").innerHTML=h;
}

/* 오늘의 복습 */
function pickQs(it,s){const qs=(it.quiz||[]).map((q,k)=>({...q,k}));const wrong=qs.filter(q=>s.qa&&s.qa[q.k]!=null&&+s.qa[q.k]!==q.a);
  const rest=qs.filter(q=>!wrong.includes(q));const seed=sod(Date.now())/DAY;rest.sort((a,b)=>((a.k*7+seed)%5)-((b.k*7+seed)%5));return [...wrong,...rest].slice(0,2)}
function showReview(){
  $("#head").innerHTML=brand()+`<h1>오늘의 복습</h1><p class="meta" style="margin:0">끝낸 이슈를 1일, 3일, 7일, 14일, 30일 뒤에 다시 꺼내요. 다 맞히면 다음 복습이 뒤로 미뤄지고, 틀리면 내일 다시 나와요.</p>`;
  const due=dueList().slice(0,10);
  if(!due.length){const nx=nextReview();$("#main").innerHTML=`<section class="step"><p style="margin:0">오늘 복습할 이슈가 없어요.</p><p class="small" style="margin:0">${nx?`다음 복습은 ${shortDate(ymd(nx))}에 있어요.`:"이슈를 끝내면 다음 날부터 복습이 시작돼요."} 그동안 <a href="#">오늘 이슈</a>를 풀거나 <a href="#terms">용어 사전</a>을 훑어보세요.</p></section>`;return}
  const sets=due.map(it=>{const s=load(it.id);const qs=pickQs(it,s);const nq=numberQ(it);if(nq)qs.push(nq);return {it,s,qs,ans:{}}});
  $("#main").innerHTML=sets.map((x,n)=>`<section class="step" id="rv${n}"><div class="sh"><span class="n">${String(n+1).padStart(2,"0")}</span><h2>${esc(x.it.tag||"")}</h2><span class="small">${(x.s.rv&&x.s.rv.c)?x.s.rv.c+1+"번째 복습":"첫 복습"}</span></div>
    <a class="rvt" href="#i-${esc(x.it.id)}">${esc(x.it.title)}</a>
    ${x.it.points?`<details class="small"><summary>핵심 정리 다시 보기</summary><ul class="points">${x.it.points.map(p=>`<li>${esc(p)}</li>`).join("")}</ul></details>`:""}
    ${x.qs.map((q,i)=>`<div><p class="q" style="font-size:16px">${esc(q.q)}${x.s.qa&&x.s.qa[q.k]!=null&&+x.s.qa[q.k]!==q.a?' <span class="small no">지난번에 틀린 문제</span>':""}</p><div class="row" data-r="${n}" data-i="${i}">${q.o.map((o,j)=>`<button data-j="${j}">${esc(o)}</button>`).join("")}</div><div id="rO${n}_${i}"></div></div>`).join("")}
    <div id="rR${n}"></div></section>`).join("");
  document.querySelectorAll("[data-r]").forEach(row=>{row.onclick=e=>{const b=e.target.closest("button");if(!b)return;const n=+row.dataset.r,i=+row.dataset.i,x=sets[n],q=x.qs[i],j=+b.dataset.j;
    if(x.ans[i]!=null)return;x.ans[i]=j;row.querySelectorAll("button").forEach(y=>{y.classList.toggle("picked",+y.dataset.j===j);y.disabled=true});
    $(`#rO${n}_${i}`).innerHTML=`<div class="reveal"><span class="${j===q.a?"ok":"no"}">${j===q.a?"정답이에요. ":"아쉬워요. 정답은 "+esc(q.o[q.a])+". "}</span>${esc(q.e)}</div>`;
    if(Object.keys(x.ans).length===x.qs.length){const s=load(x.it.id);const ok=x.qs.every((q,i)=>x.ans[i]===q.a);const rv=s.rv||{s:0,c:0};
      rv.c=(rv.c||0)+1;rv.s=ok?Math.min((rv.s||0)+1,GAP.length-1):0;rv.n=sod(Date.now())+GAP[rv.s]*DAY;s.rv=rv;
      let fixed=0;x.qs.forEach((q,i)=>{if(x.ans[i]===q.a&&s.qa&&s.qa[q.k]!=null&&+s.qa[q.k]!==q.a){s.qa[q.k]=q.a;fixed++}});save(x.it.id,s);
      addXP(`rv:${x.it.id}:${rv.c}`,ok?20:10,"복습");
      if(sets.every(y=>Object.keys(y.ans).length===y.qs.length)){goalBonus();setTimeout(()=>celebrate({title:"오늘 복습 끝!",say:"잊을 때쯤 다시 꺼내는 게 제일 오래 남아요.",next:{href:"#",label:"오늘 이슈 보러 가기"}}),600)}
      $(`#rR${n}`).innerHTML=`<p class="small" style="margin:0">${ok?'<span class="ok">다 맞혔어요.</span>':'<span class="no">틀린 문제가 있어요.</span>'} 다음 복습은 ${shortDate(ymd(rv.n))}이에요.${fixed?` 다시 맞힌 ${fixed}문제는 오답 노트에서 뺐어요.`:""}</p>`;
      renderShell();}}});
}

/* 용어 사전 */
const lessonDone=t=>!!load("l:"+t).done;
function showTerms(){
  const nL=GLOSS.filter(g=>hasL(g.t)).length,nD=GLOSS.filter(g=>hasL(g.t)&&lessonDone(g.t)).length;
  $("#head").innerHTML=brand()+`<h1>용어 사전</h1><p class="meta" style="margin:0">이슈에 나온 보험 용어 ${GLOSS.length}개가 모여 있어요. "기본 뜻 알기"로 용어 하나를 비유와 숫자 예시로 차근차근 배울 수 있어요.</p>
    ${nL?`<div class="statline"><span>기본 뜻 알기 <b>${nD}/${nL}</b>개 완료</span></div>`:""}`;
  $("#main").innerHTML=`<div class="tbar"><input type="search" id="tq" placeholder="용어 찾기" aria-label="용어 찾기"><div class="chips" role="group" aria-label="보기"><button data-tf="" class="on">전체</button><button data-tf="n">아직 안 배운 용어</button></div></div><div id="tres" class="glist2"></div>`;
  let tf="";const rk=g=>!hasL(g.t)?1:lessonDone(g.t)?2:0;
  const render=()=>{const q=$("#tq").value.trim();const list=GLOSS.filter(g=>(!q||g.t.includes(q)||g.d.includes(q))&&(!tf||(tf==="l"&&hasL(g.t))||(tf==="n"&&hasL(g.t)&&!lessonDone(g.t)))).sort((a,b)=>rk(a)-rk(b));
    $("#tres").innerHTML=list.length?list.map(g=>{const L=hasL(g.t),dn=L&&lessonDone(g.t);return `<div class="gi2${L?" has":""}"><a class="gi2-m" href="#g-${encodeURIComponent(g.t)}"><b>${esc(g.t)}</b><span>${esc(g.d)}</span><em>이슈 ${g.issues.length}개</em></a>${L?`<a class="gi2-l${dn?" done":""}" href="#l-${encodeURIComponent(g.t)}">${dn?"✓ 학습 완료":"기본 뜻 알기 →"}</a>`:`<span class="gi2-w">학습 준비 중</span>`}</div>`}).join(""):`<p class="empty">맞는 용어가 없어요.</p>`};
  $("#tq").oninput=render;document.querySelectorAll("[data-tf]").forEach(b=>b.onclick=()=>{tf=b.dataset.tf;document.querySelectorAll("[data-tf]").forEach(x=>x.classList.toggle("on",x===b));render()});render();
}
function showTerm(t){
  const g=GLOSS.find(x=>x.t===t);if(!g)return showTerms();const L=hasL(t);
  $("#head").innerHTML=brand()+back("#terms","용어 사전")+`<h1>${esc(g.t)}</h1>`;
  $("#main").innerHTML=`<section class="step"><p style="margin:0;font-size:16.5px">${esc(g.d)}</p></section>
    ${L?`<a class="lcta" href="#l-${encodeURIComponent(t)}"><span class="lcta-ic">📘</span><span><b>기본 뜻 알기</b><em>쉬운 한 줄 → 비유 → 차근차근 → 숫자 예시 → 헷갈리는 용어 → 퀴즈 · 약 3분</em></span><span class="lcta-go">${lessonDone(t)?"다시 보기":"시작하기"} →</span></a>`:`<section class="step pf-empty"><p class="small" style="margin:0">이 용어의 "기본 뜻 알기"를 준비하고 있어요. 곧 비유와 숫자 예시로 배울 수 있어요.</p></section>`}
    <section class="step"><div class="sh"><h2>이 용어가 나온 이슈</h2><span class="small">${g.issues.length}개</span></div>${miniList(g.issues)}</section>`;
}
function termSentences(t){const out=[];const g=GLOSS.find(x=>x.t===t);for(const it of (g?g.issues:[]).slice().sort((a,b)=>a.date<b.date?1:-1)){for(const p of [...(it.points||[]),it.why||""]){for(const sn of p.split(/(?<=[.요다])\s+/))if(sn.replace(/\*\*/g,"").includes(t)&&out.length<3&&!out.some(o=>o.it===it))out.push({it,sn})}}return out}
function showLesson(t){
  const L=LESSONS[t],g=GLOSS.find(x=>x.t===t);if(!L)return showTerm(t);const st=load("l:"+t);
  $("#head").innerHTML=brand()+back(`#g-${encodeURIComponent(t)}`,"용어 사전")+`<span class="tag">기본 뜻 알기</span><h1>${esc(t)}</h1>${g?`<p class="meta">${esc(g.d)}</p>`:""}`;
  let n=0;const N=()=>String(++n).padStart(2,"0");const sec=(title,body,cls)=>`<section class="step${cls?" "+cls:""}"><div class="sh"><span class="n">${N()}</span><h2>${title}</h2></div>${body}</section>`;
  let h=sec("한 줄로 먼저",`<p class="ls-easy">${esc(L.easy)}</p>`);
  if(L.analogy)h+=sec("비유로 이해하기",`<div class="ls-ana"><span aria-hidden="true">💡</span><p>${esc(L.analogy)}</p></div>`);
  if(L.steps)h+=sec("차근차근 알아보기",`<ol class="ls-steps">${L.steps.map(x=>`<li><b>${esc(x.h)}</b><p>${esc(x.t)}</p></li>`).join("")}</ol>`);
  if(L.example)h+=sec(esc(L.example.title||"숫자로 보기"),`<div class="ls-ex">${L.example.rows.map(r=>`<div class="${r.hi?"hi":""}"><span>${esc(r.label)}</span><b>${esc(r.value)}</b></div>`).join("")}</div>${L.example.note?`<p class="expl">${esc(L.example.note)}</p>`:""}`);
  if(L.vs&&L.vs.length)h+=sec("헷갈리기 쉬운 용어",`<div class="ls-vs">${L.vs.map(v=>`<div><b>${esc(t)} <i>vs</i> ${GLOSS.some(x=>x.t===v.t)?`<a href="#${LESSONS[v.t]?"l":"g"}-${encodeURIComponent(v.t)}">${esc(v.t)}</a>`:esc(v.t)}</b><p>${esc(v.d)}</p></div>`).join("")}</div>`);
  if(L.why)h+=sec("왜 중요할까",`<p style="margin:0;font-size:15.5px">${esc(L.why)}</p>`);
  const ss=termSentences(t);
  if(ss.length)h+=sec("뉴스에서는 이렇게 쓰여요",`<ul class="ls-news">${ss.map(x=>`<li><p>${esc(x.sn).replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"g"),m=>`<mark class="em">${m}</mark>`)}</p><a href="#i-${esc(x.it.id)}">${shortDate(x.it.date)} · ${esc(x.it.title)} →</a></li>`).join("")}</ul>`);
  if(L.quiz&&L.quiz.length)h+=sec("확인 퀴즈",L.quiz.map((q,i)=>`<div><p class="q" style="font-size:16px">${esc(q.q)}</p><div class="row" data-lq="${i}">${q.o.map((o,j)=>`<button data-j="${j}">${esc(o)}</button>`).join("")}</div><div id="lqO${i}"></div></div>`).join("")+`<div id="lqDone"></div>`);
  if(L.related&&L.related.length)h+=`<section class="step"><div class="sh"><h2>이어서 배울 용어</h2></div><div class="cochips">${L.related.map(r=>`<a href="#${LESSONS[r]?"l":"g"}-${encodeURIComponent(r)}">${esc(r)}${LESSONS[r]?(lessonDone(r)?" ✓":" →"):""}</a>`).join("")}</div></section>`;
  $("#main").innerHTML=h;
  st.qa=st.qa||{};
  const show=(i,j,row)=>{const q=L.quiz[i];row.querySelectorAll("button").forEach(x=>x.classList.toggle("picked",+x.dataset.j===j));$("#lqO"+i).innerHTML=`<div class="reveal"><span class="${j===q.a?"ok":"no"}">${j===q.a?"정답이에요. ":"아쉬워요. 정답은 "+esc(q.o[q.a])+". "}</span>${esc(q.e)}</div>`};
  const fin=()=>{if(L.quiz.every((q,i)=>st.qa[i]!=null)){const first=!st.done;st.done=true;st.doneAt=st.doneAt||Date.now();save("l:"+t,st);
    const nx=(L.related||[]).find(r=>LESSONS[r]&&!lessonDone(r));$("#lqDone").innerHTML=`<div class="ls-fin"><b>✓ ${esc(t)} 기본 뜻 알기 완료!</b>${nx?`<a href="#l-${encodeURIComponent(nx)}">다음 용어: ${esc(nx)} →</a>`:`<a href="#terms">용어 사전으로 →</a>`}</div>`;if(first){renderShell();const nD=Object.keys(LESSONS).filter(lessonDone).length;setTimeout(()=>celebrate({title:"용어 학습 완료!",say:`"${t}"의 기본 뜻을 익혔어요. 지금까지 ${nD}개 용어를 배웠어요.`,next:nx?{href:"#l-"+encodeURIComponent(nx),label:"다음 용어: "+nx}:{href:"#terms",label:"용어 사전으로"}}),500)}}};
  document.querySelectorAll("[data-lq]").forEach(row=>{const i=+row.dataset.lq;if(st.qa[i]!=null)show(i,st.qa[i],row);row.onclick=e=>{const b=e.target.closest("button");if(!b)return;const j=+b.dataset.j;if(st.qa[i]==null){st.qa[i]=j;save("l:"+t,st)}show(i,j,row);fin()}});
  fin();
}

/* 이어보기 */
function thCard(t,mx,today){
  const n=t.issues.length,yr=today.slice(0,4);
  const tlD=d=>{const [y,m,dd]=d.split("-");return y===yr?shortDate(d):`${y}.${+m}.${+dd}`};
  const wk=t.WK;
  const bars=wk.map(c=>c?`<i style="height:${4+Math.round(c/mx*22)}px"></i>`:`<i class="z"></i>`).join("");
  const rec=t.issues.slice(-3).reverse();
  return `<a class="th-card" href="#t-${esc(t.id)}"><div class="th-top"><h3>${esc(t.name)}</h3><div class="th-act"><div class="th-bars" role="img" aria-label="최근 8주 주별 이슈 수: ${wk.join(", ")}">${bars}</div></div></div><ol class="th-tl">${rec.map((it,k)=>`<li${k?"":' class="now"'}><time>${tlD(it.date)}</time><span>${esc(it.title)}</span></li>`).join("")}</ol><div class="th-foot"><span>${n>3?`${n-3}개 더`:""}</span><b>흐름 전체 보기 →</b></div></a>`;
}
function showThreads(){
  $("#head").innerHTML=brand()+`<h1>이슈 이어보기</h1>`;
  if(!THREADS.length){$("#main").innerHTML=`<p class="empty">아직 묶인 흐름이 없어요.</p>`;return}
  const today=ymd(Date.now()),t0=new Date(today+"T00:00:00").getTime(),day=864e5;
  const days=d=>Math.round((t0-new Date(d+"T00:00:00").getTime())/day);
  let mx=1;
  const ts=THREADS.map(t=>{const WK=Array(8).fill(0);t.issues.forEach(it=>{const g=days(it.date);if(g>=0&&g<56)WK[7-Math.floor(g/7)]++});mx=Math.max(mx,...WK);return {...t,WK}});
  const on=ts.filter(t=>days(t.issues[t.issues.length-1].date)<=14),off=ts.filter(t=>!on.includes(t));
  const grid=l=>`<div class="th-grid">${l.map(t=>thCard(t,mx,today)).join("")}</div>`;
  $("#main").innerHTML=(on.length?grid(on):"")+(off.length?`<div class="th-sub"><h2>한동안 조용한 흐름 <span class="small">${off.length}개</span></h2><p class="small" style="margin:0">2주 넘게 새 소식이 없는 흐름이에요.</p></div>${grid(off)}`:"");
}
function showThread(id){
  const t=THREADS.find(x=>x.id===id);if(!t)return showThreads();
  $("#head").innerHTML=brand()+back("#threads","이슈 이어보기")+`<h1>${esc(t.name)}</h1><p class="meta" style="margin:0">이슈 ${t.issues.length}개 · ${shortDate(t.issues[0].date)}부터</p>`;
  $("#main").innerHTML=`<ol class="tl">${t.issues.map(it=>{const s=status(it);return `<li><span class="tld">${fmtDate(it.date)}</span><a href="#i-${esc(it.id)}">${esc(it.title)}</a>${it.p0?`<p>${esc(it.p0)}</p>`:""}${s==="done"?'<span class="small ok">완료</span>':""}</li>`}).join("")}</ol>
    <p class="small">위에서 아래로 시간 순서예요. 새 소식이 올라오면 아래에 이어 붙어요.</p>`;
}

/* 주간 큰 그림 */
function nextSunday(){const d=new Date();d.setDate(d.getDate()+((7-d.getDay())%7));return ymd(d.getTime())}
let wkJump="";
function wkData(w){
  const wi=issues.filter(i=>i.date>=w.start&&i.date<=w.end).sort((a,b)=>a.id<b.id?-1:1);
  const qs=[];wi.forEach(it=>(it.quiz||[]).forEach((q,k)=>{if(!q.deep)qs.push({...q,it})}));const quiz=qs.filter((_,i)=>i%Math.max(1,Math.ceil(qs.length/10))===0).slice(0,10);
  return {wi,quiz};
}
function wkScroll(id){const t=document.getElementById(id);if(t)t.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth",block:"start"})}
/* 주 이름: 그 주 목요일이 속한 달로 "11월 셋째주"처럼 불러요 */
function wkName(w){const t=new Date(w.start+"T00:00:00");t.setDate(t.getDate()+3);return `${t.getMonth()+1}월 ${["첫째","둘째","셋째","넷째","다섯째"][Math.ceil(t.getDate()/7)-1]}주`}
function showWeeklyList(){
  $("#head").innerHTML=brand()+`<h1>주간 큰 그림</h1>`;
  if(!WEEKLY.length){$("#main").innerHTML=`<section class="step"><p style="margin:0">첫 주간 큰 그림은 ${shortDate(nextSunday())} 일요일 아침에 올라와요.</p><p class="small" style="margin:0">한 주 동안 올라온 이슈들이 서로 어떻게 이어지는지 정리하고, 그 주 이슈에서 뽑은 퀴즈 10문제로 마무리해요.</p></section>`;return}
  const w=WEEKLY[0],st=load("wk-"+w.id);
  const hero=`<section class="wk-hero"><div class="wk-per">${wkName(w)} (${shortDate(w.start)}~${shortDate(w.end)})</div><h2>${esc(w.title)}</h2>${w.takeaway?`<p class="wk-tk">${esc(w.takeaway)}</p>`:""}    <div class="wk-btns"><a class="wk-btn pri" href="#w-${esc(w.id)}">큰 그림 읽기 →</a><button type="button" class="wk-btn" data-wkq="${esc(w.id)}">${st.done?"퀴즈 다시 보기":"주간 퀴즈 풀기"}</button>${st.done?'<span class="ok small">퀴즈 완료</span>':""}</div></section>`;
  const rest=WEEKLY.slice(1).map(v=>{const s=load("wk-"+v.id);return `<a class="wk-row" href="#w-${esc(v.id)}"><span class="wk-p">${wkName(v)}</span><span><span class="wk-t">${esc(v.title)}</span>${v.takeaway?`<span class="wk-s">${esc(v.takeaway.replace(/\*\*/g,""))}</span>`:""}</span><span class="wk-st">${s.done?'<span class="ok">퀴즈 완료</span>':""}</span></a>`}).join("");
  $("#main").innerHTML=hero+(rest?`<div class="wk-list">${rest}</div>`:"");
  const qb=document.querySelector("[data-wkq]");if(qb)qb.onclick=()=>{wkJump="quiz";location.hash="#w-"+qb.dataset.wkq};
}
function wkTagSum(l){
  const m=new Map();l.forEach(it=>{const t=String(it.tag||"").split(" · ")[0].trim();if(!t)return;m.set(t,(m.get(t)||0)+1)});
  const a=[...m.entries()].map(([n,c],i)=>({n,c,i})).sort((x,y)=>y.c-x.c||x.i-y.i);
  const top=a.slice(0,3).map(x=>`${esc(x.n)}${x.c>1?` <b>${x.c}</b>`:""}`).join('<i class="wk-dot"> · </i>');
  return top+(a.length>3?` <span class="wk-more">외 ${a.length-3}</span>`:"");
}
function showWeek(id){
  const w=WEEKLY.find(x=>x.id===id);if(!w)return showWeeklyList();
  const {wi,quiz}=wkData(w);
  const st=load("wk-"+w.id);st.qa=st.qa||{};
  $("#head").innerHTML=brand()+back("#weekly","주간 큰 그림")+`<div class="wk-cv"><div class="wk-per">${wkName(w)} (${shortDate(w.start)}~${shortDate(w.end)})</div><h1>${esc(w.title)}</h1>${w.takeaway?`<p class="wk-lead">${esc(w.takeaway)}</p>`:""}<div class="wk-btns">${quiz.length?`<button type="button" class="wk-btn pri" id="wkQBtn"></button>`:""}${wi.length?`<button type="button" class="wk-btn" id="wkIBtn">이번 주 이슈 ${wi.length}개 보기</button>`:""}</div></div>`;
  let h="";
  if(w.big&&w.big.length)h+=`<h2 class="wk-h" style="margin-top:0">이번 주 큰 그림</h2>${w.big.map(p=>`<p class="wk-p15">${esc(p)}</p>`).join("")}`;
  const cnt={};wi.forEach(i=>{const k=i.thread&&i.thread.id;if(k)cnt[k]=(cnt[k]||0)+1});
  if(w.flows&&w.flows.length)h+=`<h2 class="wk-h">이어지는 흐름</h2><ol class="wk-fl">${w.flows.map((f,i)=>{const t=THREADS.find(x=>x.id===f.thread);const inner=`<span class="n">${i+1}</span><b>${esc(t?t.name:f.note)}</b>${t?`<span class="fn">${esc(f.note)}</span><span class="c">${cnt[t.id]||0}개</span>`:""}`;return `<li>${t?`<a href="#t-${esc(t.id)}">${inner}</a>`:`<div class="wk-fa">${inner}</div>`}</li>`}).join("")}</ol>`;
  if(wi.length){
    const days=[];wi.forEach(it=>{let d=days.find(x=>x.date===it.date);if(!d)days.push(d={date:it.date,l:[]});d.l.push(it)});
    days.sort((a,b)=>a.date<b.date?-1:1);
    h+=`<h2 class="wk-h" id="wk-s-iss">이번 주 이슈 <span>${wi.length}개</span></h2><div class="wk-days">${days.map((d,di)=>`<details${di===0?" open":""}><summary><b>${shortDate(d.date)}</b><span class="wd">${["일","월","화","수","목","금","토"][new Date(d.date+"T00:00:00").getDay()]}요일</span><span class="ts">${wkTagSum(d.l)}</span><span class="c">${d.l.length}개</span></summary><ul>${d.l.map(it=>`<li><a href="#i-${esc(it.id)}">${esc(it.title)}</a>${status(it)==="done"?'<span class="ok">완료</span>':""}</li>`).join("")}</ul></details>`).join("")}</div>`;
  }
  if(w.next)h+=`<h2 class="wk-h">다음 주에 지켜볼 것</h2><p class="wk-p15">${esc(w.next)}</p>`;
  if(quiz.length)h+=`<section class="step" id="wk-s-quiz" style="margin-top:40px;scroll-margin-top:16px"><div class="sh"><h2>주간 퀴즈</h2><span class="small" id="wkScore"></span></div>${quiz.map((q,i)=>`<div><p class="q" style="font-size:16px"><span class="small">${shortDate(q.it.date)} · </span>${esc(q.q)}</p><div class="row" data-w="${i}">${q.o.map((o,j)=>`<button data-j="${j}">${esc(o)}</button>`).join("")}</div><div id="wO${i}"></div></div>`).join("")}</section>`;
  $("#main").innerHTML=`<div class="wk-body">${h}</div>`;
  const qbtn=$("#wkQBtn");if(qbtn)qbtn.onclick=()=>wkScroll("wk-s-quiz");
  const ibtn=$("#wkIBtn");if(ibtn)ibtn.onclick=()=>wkScroll("wk-s-iss");
  const score=()=>{const n=Object.keys(st.qa).length,ok=quiz.filter((q,i)=>st.qa[i]===q.a).length;$("#wkScore").textContent=n?`${quiz.length}문제 중 ${ok}개 정답`:"";qbtn.textContent=st.done?"퀴즈 결과 보기 →":"주간 퀴즈 풀기 →"};
  const show=(i,j,row)=>{const q=quiz[i];row.querySelectorAll("button").forEach(x=>x.classList.toggle("picked",+x.dataset.j===j));$("#wO"+i).innerHTML=`<div class="reveal"><span class="${j===q.a?"ok":"no"}">${j===q.a?"정답이에요. ":"아쉬워요. 정답은 "+esc(q.o[q.a])+". "}</span>${esc(q.e)}</div>`};
  document.querySelectorAll("[data-w]").forEach(row=>{const i=+row.dataset.w;if(st.qa[i]!=null)show(i,st.qa[i],row);
    row.onclick=e=>{const b=e.target.closest("button");if(!b)return;const j=+b.dataset.j;st.qa[i]=j;if(Object.keys(st.qa).length>=quiz.length)st.done=true;save("wk-"+w.id,st);show(i,j,row);score()}});
  if(quiz.length)score();
  if(wkJump==="quiz"){wkJump="";setTimeout(()=>wkScroll("wk-s-quiz"),150)}
}

/* 면접 연습 */
let ivJob="";
function showInterview(){
  $("#head").innerHTML=brand()+`<h1>면접 연습</h1><p class="meta" style="margin:0">이슈마다 나올 법한 면접 질문을 모았어요. 말하듯 적어보고 답변 뼈대와 비교해보세요. 쓴 답은 이슈 화면과 오답노트에도 함께 저장돼요.</p>`;
  const list=issues.filter(i=>i.interview&&(!ivJob||fieldsOf(i).includes(ivJob)));
  $("#main").innerHTML=`<div class="chips" role="group" aria-label="분야별 보기"><span class="small">분야별 보기</span>${["",...FIELD_LIST()].map(j=>`<button data-ivj="${esc(j)}" class="${j===ivJob?"on":""}">${j||"전체"}</button>`).join("")}</div>
    ${list.length?list.map(it=>{const s=load(it.id);return `<section class="step"><div class="sh"><h2>${shortDate(it.date)} · ${esc(it.tag||"")}</h2>${s.iv&&s.iv.trim()?'<span class="small ok">답 씀</span>':""}</div>
    <p class="q">${esc(it.interview.q)}</p><a class="more" href="#i-${esc(it.id)}-deep">관련 이슈: ${esc(it.title)} →</a>
    <textarea data-iv="${esc(it.id)}" placeholder="면접관에게 말하듯 2~4문장으로">${esc(s.iv||"")}</textarea>
    <details><summary class="small" style="cursor:pointer;color:var(--accent)">답변 뼈대 보기</summary><div class="reveal" style="margin-top:8px">${esc(it.interview.guide)}</div></details></section>`}).join(""):`<p class="empty">이 직무 관점의 면접 질문이 아직 없어요.</p>`}`;
  document.querySelectorAll("[data-ivj]").forEach(b=>b.onclick=()=>{ivJob=b.dataset.ivj;showInterview()});
  document.querySelectorAll("[data-iv]").forEach(t=>{let tm;t.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{const s=load(t.dataset.iv);s.iv=t.value;save(t.dataset.iv,s)},400)}});
}

/* 내 지원 회사 고정 (최대 3곳) */
const favs=()=>(cfg().fav||[]).filter(n=>COMPANIES.some(c=>c.name===n));
function toggleFav(name){const c=cfg();let f=favs();if(f.includes(name))f=f.filter(x=>x!==name);else{if(f.length>=3){alertBox("지원 회사는 3곳까지 고정할 수 있어요. 다른 회사를 먼저 풀어주세요.");return false}f.push(name)}c.fav=f;save("cfg",c);return true}
function alertBox(t){let b=document.getElementById("toast1");if(!b){b=document.createElement("div");b.id="toast1";b.className="toast1";b.setAttribute("role","status");document.body.appendChild(b)}b.textContent=t;b.classList.add("on");clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove("on"),2600)}
const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>';
function favBtn(name,big){const on=favs().includes(name);return `<button type="button" class="favb${on?" on":""}${big?" big":""}" data-fav="${esc(name)}" aria-pressed="${on}" aria-label="${esc(name)} ${on?"지원 회사 고정 풀기":"지원 회사로 고정"}">${STAR}${big?`<span>${on?"지원 회사로 고정됨":"지원 회사로 고정"}</span>`:""}</button>`}
function wireFav(after){document.querySelectorAll("[data-fav]").forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();if(toggleFav(b.dataset.fav))after()})}
function favNewsHTML(){const f=favs();
  if(!f.length)return "";
  const since=ymd(Date.now()-14*DAY);
  return `<section class="favbox"><div class="sh"><h2>내 지원 회사 소식</h2></div><div class="favgrid">${f.map(n=>{const c=COMPANIES.find(x=>x.name===n);const nw=coNews(n).filter(x=>x.date>=since).slice(0,3);const is=coIssues(n).filter(x=>x.date>=since);
    return `<div class="favc" style="${coVars(c)}"><a class="favc-h" href="#c-${encodeURIComponent(n)}">${coMono(c)}<b>${esc(n)}</b><em>${nw.length||is.length?`최근 2주 소식 ${coNews(n).filter(x=>x.date>=since).length}개${is.length?` · 이슈 ${is.length}개`:""}`:"최근 2주 새 소식 없음"}</em></a>${nw.length?`<ul>${nw.map(x=>`<li><span>${shortDate(x.date)}</span>${esc(x.title)}</li>`).join("")}</ul>`:""}</div>`}).join("")}</div></section>`}

/* 회사 기본 정보 아이콘 */
const ICO=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
function prodIcon(n){
  if(/자동차/.test(n))return ICO('<path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>');
  if(/장기|건강|보장/.test(n))return ICO('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M8 12h2l1-2 2 4 1-2h2"/>');
  if(/일반|화재|기업/.test(n))return ICO('<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>');
  if(/다이렉트|온라인|디지털/.test(n))return ICO('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>');
  if(/연금|저축|변액|투자/.test(n))return ICO('<path d="M4 18l5-5 4 3 7-8"/><path d="M15 8h5v5"/>');
  if(/설계사|대면|채널|방카/.test(n))return ICO('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 11l2 2 4-4"/>');
  if(/재보험|해외/.test(n))return ICO('<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16"/>');
  return ICO('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>');}
function cultIcon(t){
  if(/근무|시간|출퇴근|재택/.test(t))return ICO('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>');
  if(/교육|멘토|학습|성장/.test(t))return ICO('<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4c0 1.5 2.5 3 5 3s5-1.5 5-3v-4"/>');
  if(/채용|직무|계리|상품개발/.test(t))return ICO('<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2"/>');
  if(/상|격려|도전|문화/.test(t))return ICO('<path d="M12 4l2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 16.3 7 19l1.2-5.6L4 9.6 9.6 9z"/>');
  return ICO('<path d="M5 12.5l4.5 4.5L19 7.5"/>');}
/* 회사별 보기 */
let coQ="";
function showCompanies(){
  $("#head").innerHTML=`<h1>회사별 보기</h1><p class="meta" style="margin:0">관심 있는 회사에 관한 이슈를 한곳에 모아 봐요. 그 회사가 최근 어떤 일을 겪었는지 훑고, 업계 전체 흐름과 함께 연결해서 생각해봐요.</p>`;
  const kinds=[["생명","생명보험사"],["손해","손해보험사"],["재보험","재보험사"]];
  const card0=c=>{const list=coIssues(c.name),nw=coNews(c.name),dates=[...list,...nw].map(x=>x.date).sort().reverse(),n=list.length+nw.length;return `<a class="cocard${n||hasP(c.name)?"":" off"}" style="${coVars(c)}" href="#c-${encodeURIComponent(c.name)}">${coMono(c)}<b>${esc(c.name)}</b><span>${c.group?esc(c.group)+" 계열":"독립 보험사"}</span><em>${n?`${nw.length?`소식 ${nw.length}개`:""}${nw.length&&list.length?" · ":""}${list.length?`이슈 ${list.length}개`:""} · 최근 ${shortDate(dates[0])}`:hasP(c.name)?"기본 정보 있음 · 소식 모으는 중":"아직 소식 없음"}</em></a>`};
  const card=c=>`<div class="cowrap">${card0(c)}${favBtn(c.name)}</div>`;
  $("#main").innerHTML=`<input type="search" id="coq" placeholder="회사 이름 찾기" aria-label="회사 이름 찾기" value="${esc(coQ)}"><div id="cores"></div>`;
  const render=()=>{const q=coQ.trim();let h="";
    for(const [k,label] of kinds){const cs=COMPANIES.filter(c=>c.kind===k&&(!q||[c.name,c.group,...(c.aka||[])].some(x=>x&&x.includes(q)))).sort((a,b)=>(coIssues(b.name).length+coNews(b.name).length)-(coIssues(a.name).length+coNews(a.name).length));
      if(cs.length)h+=`<section class="cosec"><h2>${label}</h2><div class="cogrid">${cs.map(card).join("")}</div></section>`}
    const fv=favs().map(n=>COMPANIES.find(c=>c.name===n));
    if(!q)h=(fv.length?`<section class="cosec"><h2>내 지원 회사</h2><div class="cogrid">${fv.map(card).join("")}</div></section>`:`<p class="small favtip">${STAR} 카드 오른쪽 위 별을 누르면 지원 회사로 고정돼요(최대 3곳). 오늘 이슈 화면에 그 회사 새 소식이 먼저 뜨고요.</p>`)+h;
    const fn=fv.filter(Boolean).map(c=>c.name),fcols=fn.map(name=>({name,l:NEWS.filter(n=>(n.companies||[]).includes(name))})).filter(x=>x.l.length);
    const nwA=n=>{const u=n.source&&n.source.url;return /^https?:\/\//.test(u||"")?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n.title)}</a>`:`<span>${esc(n.title)}</span>`};
    if(!q&&fcols.length)h+=`<section class="fnw"><h2>내 지원 회사 소식</h2><div class="fnw-cols">${fcols.map(x=>`<div class="fnw-col"><div class="fnw-h"><b>${esc(x.name)}</b><span>${x.l.length}개</span></div><ul>${x.l.slice(0,5).map(n=>`<li><time>${shortDate(n.date)}</time>${nwA(n)}</li>`).join("")}</ul><a class="fnw-all" href="#c-${encodeURIComponent(x.name)}">모두 보기 →</a></div>`).join("")}</div></section>`;
    $("#cores").innerHTML=h||`<p class="empty">"${esc(q)}"에 맞는 회사가 없어요.</p>`;wireFav(render)};
  $("#coq").oninput=e=>{coQ=e.target.value;render()};render();
}
function showCompany(name){
  const c=COMPANIES.find(x=>x.name===name);if(!c)return showCompanies();
  const list=coIssues(name),done=list.filter(i=>status(i)==="done").length,nw=coNews(name);
  const kindLabel={"생명":"생명보험사","손해":"손해보험사","재보험":"재보험사"}[c.kind];
  const pf0=PROFILES[name],lastR=pf0&&pf0.results&&pf0.results.items[pf0.results.items.length-1],found=pf0&&pf0.facts&&pf0.facts.find(f=>f.label==="설립");
  const kpi=[lastR&&[lastR.label+" 순이익",lastR.text],found&&["설립",(found.value.match(/\d{4}년/)||[found.value])[0]],["회사 소식",nw.length+"개"],["공부할 이슈",list.length+"개"]].filter(Boolean);
  $("#head").innerHTML=back("#companies","회사별 보기")+`<div class="cohero" style="${coVars(c)}"><div class="cohero-top">${coMono(c,"big")}<div class="cohero-t"><div class="cohero-tags"><span>${kindLabel}</span>${c.group?`<span>${esc(c.group)} 계열</span>`:""}</div><h1>${esc(c.name)}</h1></div>${favBtn(c.name,true)}</div>
    ${pf0&&pf0.summary?`<p class="cohero-sum">${esc(pf0.summary)}</p>`:""}<div class="cohero-kpi">${kpi.map(([l,v])=>`<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("")}</div></div>`;
  let h="";const pf=PROFILES[name];
  if(pf){const tabs=[["about","한눈에"],pf.products&&["products","주력 상품"],pf.talent&&["talent","인재상·문화"],pf.results&&["results","실적"],pf.history&&["history","걸어온 길"],pf.tips&&["tips","알아둘 점"]].filter(Boolean);
    const P={};
    P.about=`${pf.facts?`<dl class="pf-facts">${pf.facts.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join("")}</dl>`:""}${pf.strengths?`<h3 class="pf-h">이 회사의 특징</h3><ol class="pf-str">${pf.strengths.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>`:""}`;
    if(pf.products)P.products=`<div class="pf-prod">${pf.products.map(x=>`<div class="pp"><span class="pp-ic">${prodIcon(x.name)}</span><div><b>${esc(x.name)}</b><p>${esc(x.d)}</p></div></div>`).join("")}</div>`;
    if(pf.talent)P.talent=`<div class="pf-talent">${pf.talent.map((t,i)=>`<div class="tl"><span class="tl-n">${String(i+1).padStart(2,"0")}</span><b>${esc(t.k)}</b><p>${esc(t.d)}</p></div>`).join("")}</div>${pf.culture?`<h3 class="pf-h">일하는 방식과 분위기</h3><ul class="pf-cul">${pf.culture.map(x=>`<li><span class="cu-ic">${cultIcon(x)}</span><p>${esc(x)}</p></li>`).join("")}</ul>`:""}`;
    if(pf.results)P.results=(pf.latest?`<a class="lr-cta" href="#cr-${encodeURIComponent(name)}"><span><em>최근 실적 자세히 보기</em><b>${esc(pf.latest.period)} · ${esc(pf.latest.kpi[0].label)} ${esc(pf.latest.kpi[0].value)} (${esc(pf.latest.kpi[0].change)})</b></span><span class="lr-go">→</span></a>`:"")+figHTML({type:"bars",title:pf.results.title,unit:pf.results.unit,items:pf.results.items.map((x,i,a)=>({label:x.label,value:x.value,text:x.text,hi:i===a.length-1}))})+`<ul class="pf-rn">${pf.results.items.filter(x=>x.note).map(x=>`<li><b>${esc(x.label)}</b> ${esc(x.note)}</li>`).join("")}</ul>${pf.results.note?`<p class="expl">${esc(pf.results.note)}</p>`:""}`;
    if(pf.history)P.history=figHTML({type:"timeline",title:"",items:pf.history.map(x=>({when:x.when,label:x.label}))});
    if(pf.tips)P.tips=`<ol class="pf-tips">${pf.tips.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>`;
    h+=`<section class="step pf" style="${coVars(c)}"><div class="pf-head"><h2>회사 기본 정보</h2><span>${esc(pf.updated||"")} 기준</span></div>
      <div class="pf-tabs" role="tablist">${tabs.map(([k,l],i)=>`<button role="tab" data-pt="${k}" aria-selected="${i===0}" class="${i===0?"on":""}">${l}</button>`).join("")}</div>
      ${tabs.map(([k],i)=>`<div class="pf-p" data-pp="${k}"${i?" hidden":""}>${P[k]}</div>`).join("")}
      ${pf.sources?`<details class="pf-src small"><summary>출처 ${pf.sources.length}곳</summary><ul>${pf.sources.map(x=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a></li>`).join("")}</ul></details>`:""}</section>`}
  else h+=`<section class="step pf-empty"><p class="small" style="margin:0">이 회사의 특징, 인재상, 분위기, 실적 요약을 출처를 확인해가며 채우는 중이에요.</p></section>`;
  if(nw.length){const kinds=[...new Set(nw.map(n=>n.kind).filter(Boolean))];
    h+=`<section class="step"><div class="sh"><h2>회사 소식 모아보기</h2><span class="small">최신순 · ${nw.length}개</span></div>
      ${kinds.length>1?`<div class="chips" role="group" aria-label="소식 종류"><button class="on" data-nk="">전체</button>${kinds.map(k=>`<button data-nk="${esc(k)}">${esc(k)}</button>`).join("")}</div>`:""}
      <ul class="nwl" id="nwl">${nw.map(n=>newsLi(n,name)).join("")}</ul></section>`}
  if(list.length){
    h+=`<section class="step"><div class="sh"><h2>깊게 공부할 이슈</h2><span class="small">최신순</span></div><ol class="cotl">${list.map(it=>{const s=status(it);return `<li class="${s}"><span class="cotl-d">${fmtDate(it.date)}</span><a href="#i-${esc(it.id)}">${esc(it.title)}</a><span class="small">${esc(it.tag||"")}${s==="done"?' · <span class="ok">끝냄</span>':s==="doing"?" · 진행 중":""}</span></li>`}).join("")}</ol></section>`;
    const ivs=list.filter(it=>it.interview);
    if(ivs.length)h+=`<section class="step"><div class="sh"><h2>${esc(c.name)}에 대해 생각해볼 질문</h2><span class="small">${ivs.length}개</span></div>
      <p class="small" style="margin:0">이 회사가 나온 이슈의 생각해볼 질문이에요. "우리 회사의 이 일을 어떻게 보나요?"처럼 회사 이름을 넣어 물어본다고 생각하고 답해보세요.</p>
      ${ivs.map(it=>{const s=load(it.id);return `<div class="coq"><p class="q" style="font-size:16px;margin:0">${esc(it.interview.q)}</p><span class="small">${shortDate(it.date)} · ${esc(it.title)}${s.iv&&s.iv.trim()?' · <span class="ok">답 씀</span>':""}</span>
        <details><summary class="small" style="cursor:pointer;color:var(--accent)">답변 뼈대 보기</summary><div class="reveal" style="margin-top:8px">${esc(it.interview.guide)}</div></details>
        <a class="more" href="#i-${esc(it.id)}-deep">이슈에서 내 답 써보기 →</a></div>`}).join("")}</section>`;
    const gm=new Map(GLOSS.map(g=>[g.t,g]));const terms=[...new Set(list.flatMap(it=>it.tn||[]))].map(t=>gm.get(t)).filter(Boolean).slice(0,10);
    if(terms.length)h+=`<section class="step"><div class="sh"><h2>이 회사 이슈에 나온 용어</h2></div><div class="termlist">${terms.map(x=>`<details><summary>${esc(x.t)}</summary><p>${esc(x.d)}</p></details>`).join("")}</div></section>`;
  }
  const common=issues.filter(it=>!coOf(it).length&&!it.basic).sort((a,b)=>a.date<b.date?1:-1).slice(0,5);
  if(common.length)h+=`<section class="step"><div class="sh"><h2>업계 전체 흐름도 함께</h2></div><p class="small" style="margin:0">특정 회사가 아니라 업계 모두에 영향을 주는 최근 이슈예요. "업계 흐름 속에서 이 회사는?"으로 이어서 생각해보기 좋아요.</p>${miniList(common)}</section>`;
  const sib=COMPANIES.filter(x=>x.name!==c.name&&((c.group&&x.group===c.group)||x.kind===c.kind)).sort((a,b)=>((b.group&&b.group===c.group)?1:0)-((a.group&&a.group===c.group)?1:0)).slice(0,8);
  h+=`<section class="step"><div class="sh"><h2>함께 비교해볼 회사</h2></div><div class="cochips">${sib.map(x=>`<a href="#c-${encodeURIComponent(x.name)}" style="${coVars(x)}"><i class="codot"></i>${esc(x.name)}${x.group&&x.group===c.group?" · 같은 그룹":""}</a>`).join("")}</div></section>`;
  $("#main").innerHTML=h;
  wireFav(()=>showCompany(name));
  document.querySelectorAll("[data-pt]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-pt]").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-selected",x===b)});document.querySelectorAll("[data-pp]").forEach(p=>p.hidden=p.dataset.pp!==b.dataset.pt)});
  document.querySelectorAll("[data-nk]").forEach(b=>b.onclick=()=>{const k=b.dataset.nk;document.querySelectorAll("[data-nk]").forEach(x=>x.classList.toggle("on",x===b));document.querySelectorAll("#nwl li").forEach(li=>li.hidden=!!k&&li.dataset.k!==k)});
}
function newsLi(n,cur){const others=(n.companies||[]).filter(x=>x!==cur);
  return `<li data-k="${esc(n.kind||"")}"><div class="nw-top"><span class="nw-d">${shortDate(n.date)}</span>${n.kind?`<span class="nw-k">${esc(n.kind)}</span>`:""}${!cur?(n.companies||[]).map(c=>`<a class="nw-c" href="#c-${encodeURIComponent(c)}">${esc(c)}</a>`).join(""):""}</div>
    <b class="nw-t">${esc(n.title)}</b>${n.text?`<p class="nw-x">${esc(n.text)}</p>`:""}${n.point?`<p class="nw-p"><span>생각해볼 점</span>${esc(n.point)}</p>`:""}
    <div class="nw-f">${n.source&&n.source.url?`<a href="${esc(n.source.url)}" target="_blank" rel="noopener">${esc(n.source.name||"원문 기사")} ↗</a>`:""}${n.issue&&issues.find(i=>i.id===n.issue)?`<a href="#i-${esc(n.issue)}">이슈로 깊게 공부하기 →</a>`:""}${cur&&others.length?others.map(c=>`<a href="#c-${encodeURIComponent(c)}">${esc(c)}</a>`).join(""):""}</div></li>`}

/* 모의 면접 */
let MK=null;const MKSET={co:"",n:5,sec:120};let MKK="",MKQ="";
function mockPool(name){
  const out=[],c=name&&COMPANIES.find(x=>x.name===name),pf=name&&PROFILES[name],job=(cfg().job||"계리·상품개발");
  if(c){
    out.push({kind:"지원 동기",q:`왜 ${name}인가요? 경쟁사와 비교해서 ${name}을(를) 고른 이유를 말해보세요.`,
      guide:pf?`결론부터: ${name}을(를) 고른 이유 한 문장\n근거: ${(pf.strengths||[]).slice(0,2).join(" / ")}\n관점: 이 강점이 내가 하고 싶은 일(${job})과 어떻게 이어지는지\n마무리: 입사해서 해보고 싶은 일`:"결론부터: 지원 이유 한 문장\n근거: 회사의 강점이나 최근 소식 하나를 숫자와 함께\n관점: 내 직무와의 연결\n마무리: 입사 후 하고 싶은 일",w:3});
    if(pf&&pf.results)out.push({kind:"회사 이해",q:`${name}의 최근 실적을 아는 대로 설명해보세요. 좋아진 점과 걱정되는 점을 나눠서요.`,guide:`최근 3년 순이익: ${pf.results.items.map(x=>x.label+" "+x.text).join(" → ")}\n${pf.results.note||""}\n좋은 점과 걱정되는 점을 하나씩, 숫자와 함께 말하면 좋아요.`,w:2});
    if(pf&&pf.talent)out.push({kind:"인재상",q:`${name}의 인재상 가운데 본인과 가장 잘 맞는 것은 무엇이고, 그걸 보여준 경험은 무엇인가요?`,guide:`인재상: ${pf.talent.map(t=>t.k+"("+t.d+")").join(", ")}\n하나를 골라 → 내 경험(상황, 내가 한 일, 결과) → 입사 후 어떻게 이어갈지 순서로 말해요.`,w:2});
    if(pf&&pf.products)out.push({kind:"상품 이해",q:`${name}의 주력 상품 하나를 골라, 계리·상품개발 관점에서 앞으로 어떤 점을 관리해야 할지 말해보세요.`,guide:pf.products.map(x=>x.name+": "+x.d).join("\n")+"\n손해율, 보험료, 경쟁 상품, 제도 변화 중 하나와 연결해서 말하면 좋아요.",w:2});
    for(const n of coNews(name).slice(0,8))out.push({kind:"최근 소식",q:`${name}의 최근 소식 "${n.title}"을(를) 어떻게 보나요?`,guide:`${n.text||""}${n.point?"\n면접 포인트: "+n.point:""}\n결론 → 근거(숫자) → 직무 관점 → 회사에 주는 의미 순서로 말해요.`,w:1,link:n.issue?"#i-"+n.issue:null});
    for(const it of coIssues(name).filter(i=>i.interview).slice(0,6))out.push({kind:"관련 이슈",q:it.interview.q.replace(/^/,"")+` (${name} 입장에서)`,guide:it.interview.guide,w:2,link:"#i-"+it.id+"-deep"});
  }
  const recent=issues.filter(i=>i.interview&&!i.basic).sort((a,b)=>a.date<b.date?1:-1).slice(0,12);
  for(const it of recent)if(!out.some(o=>o.link==="#i-"+it.id+"-deep"))out.push({kind:"업계 이슈",q:it.interview.q,guide:it.interview.guide,w:c?0.6:1,link:"#i-"+it.id+"-deep"});
  return out}
function mockPick(pool,n){const a=pool.slice(),out=[];const first=a.findIndex(x=>x.kind==="지원 동기");if(first>=0)out.push(a.splice(first,1)[0]);
  while(out.length<n&&a.length){const tot=a.reduce((s,x)=>s+x.w,0);let r=Math.random()*tot,k=0;for(;k<a.length;k++){r-=a[k].w;if(r<=0)break}out.push(a.splice(Math.min(k,a.length-1),1)[0])}return out}
function showMock(){
  if(MK&&MK.i<MK.qs.length)return mockQ();
  if(MK&&MK.i>=MK.qs.length)return mockEnd();
  const f=favs();if(!MKSET.co&&f.length)MKSET.co=f[0];
  $("#head").innerHTML=`<h1>모의 면접</h1><p class="meta" style="margin:0">지원할 회사를 고르면 그 회사 소식과 기본 정보, 이슈로 면접 질문이 연달아 나와요. 시간 안에 말하듯 적고, 끝나면 답변 뼈대와 한꺼번에 비교해요.</p>`;
  const opt=(arr,key,lab)=>`<div class="mk-row"><span class="mk-l">${lab}</span><div class="mk-opts">${arr.map(([v,t])=>`<button data-mk="${key}" data-v="${esc(v)}" class="${String(MKSET[key])===String(v)?"on":""}">${t}</button>`).join("")}</div></div>`;
  const cos=[...f,...COMPANIES.map(c=>c.name).filter(n=>!f.includes(n))];
  const hist=(load("mock").list||[]);
  $("#main").innerHTML=`<section class="step mk-set"><div class="sh"><h2>면접 준비</h2></div>
    <div class="mk-co-pick"><span class="mk-l">지원 회사</span>
      <div class="mk-cp"><div class="mk-cp-top"><div class="mk-kinds" role="group" aria-label="업권">${[["","전체"],["생명","생명보험사"],["손해","손해보험사"],["재보험","재보험사"]].map(([k,l])=>`<button data-mkk="${k}" class="${MKK===k?"on":""}">${l}</button>`).join("")}</div><input type="search" id="mkQ" placeholder="회사 이름 찾기" aria-label="회사 이름 찾기" value="${esc(MKQ)}"></div>
      <div class="mk-cos" id="mkCos"></div><p class="small" id="mkSel" style="margin:0"></p></div></div>
    ${opt([[3,"3개"],[5,"5개"],[7,"7개"]],"n","질문 수")}${opt([[60,"1분"],[120,"2분"],[180,"3분"],[0,"제한 없음"]],"sec","답변 시간")}
    <p class="small" id="mkInfo" style="margin:0"></p>
    <div class="row"><button class="pri mk-go" id="mkGo">면접 시작하기</button></div></section>
    ${hist.length?`<section class="step"><div class="sh"><h2>지난 모의 면접</h2><span class="small">${hist.length}번</span></div><ul class="links">${hist.slice().reverse().map((x,i)=>`<li><a href="#" data-mh="${hist.length-1-i}">${fmtDate(x.date)} · ${esc(x.co||"업계 전반")} · 질문 ${x.qs.length}개</a><span class="small">${x.qs.filter((q,k)=>(x.a[k]||"").trim()).length}개 답함</span></li>`).join("")}</ul></section>`:""}`;
  const info=()=>{const pool=mockPool(MKSET.co);$("#mkInfo").textContent=`${MKSET.co||"업계 전반"} 질문 후보 ${pool.length}개 가운데 ${Math.min(MKSET.n,pool.length)}개를 골라요.${MKSET.co&&!PROFILES[MKSET.co]?" 이 회사 기본 정보가 아직 채워지는 중이라 질문이 적을 수 있어요.":""}`};info();
  const drawCos=()=>{const q=MKQ.trim();const list=COMPANIES.filter(c=>(!MKK||c.kind===MKK)&&(!q||[c.name,c.group,...(c.aka||[])].some(x=>x&&x.includes(q)))).sort((a,b)=>(f.includes(b.name)?1:0)-(f.includes(a.name)?1:0));
    $("#mkCos").innerHTML=(!q&&!MKK?`<button class="mk-c${!MKSET.co?" on":""}" data-mkc=""><span class="comono" style="--cc:var(--ink-3);--ci:#fff">업계</span><b>업계 전반</b></button>`:"")+list.map(c=>`<button class="mk-c${MKSET.co===c.name?" on":""}" data-mkc="${esc(c.name)}" style="${coVars(c)}">${coMono(c)}<b>${f.includes(c.name)?"★ ":""}${esc(c.name)}</b></button>`).join("")+(list.length?"":`<p class="small" style="margin:0">"${esc(q)}"에 맞는 회사가 없어요.</p>`);
    $("#mkSel").innerHTML=`선택: <b>${esc(MKSET.co||"업계 전반")}</b>`;
    document.querySelectorAll("[data-mkc]").forEach(b=>b.onclick=()=>{MKSET.co=b.dataset.mkc;drawCos();info()})};
  drawCos();
  document.querySelectorAll("[data-mkk]").forEach(b=>b.onclick=()=>{MKK=b.dataset.mkk;document.querySelectorAll("[data-mkk]").forEach(x=>x.classList.toggle("on",x===b));drawCos()});
  $("#mkQ").oninput=e=>{MKQ=e.target.value;drawCos()};
  document.querySelectorAll("[data-mk]").forEach(b=>b.onclick=()=>{MKSET[b.dataset.mk]=+b.dataset.v;showMock()});
  $("#mkGo").onclick=()=>{const qs=mockPick(mockPool(MKSET.co),MKSET.n);if(!qs.length)return alertBox("질문을 만들 자료가 아직 없어요.");MK={co:MKSET.co,sec:MKSET.sec,qs,a:[],i:0,date:ymd(Date.now())};showMock()};
  document.querySelectorAll("[data-mh]").forEach(a=>a.onclick=e=>{e.preventDefault();const x=hist[+a.dataset.mh];MK={...x,i:x.qs.length,old:true};showMock()});
}
let mkTimer=null;
function mockQ(){
  clearInterval(mkTimer);const q=MK.qs[MK.i],c=MK.co&&COMPANIES.find(x=>x.name===MK.co);
  $("#head").innerHTML=`<div class="mk-top"${c?` style="${coVars(c)}"`:""}><span class="mk-co">${c?coMono(c):""}${esc(MK.co||"업계 전반")} 모의 면접</span><span class="mk-prog">${MK.i+1} / ${MK.qs.length}</span></div><div class="mk-bar"><i style="width:${MK.i/MK.qs.length*100}%"></i></div>`;
  $("#main").innerHTML=`<section class="step mk-q"><span class="mk-kind">${esc(q.kind)}</span><p class="mk-text">${esc(q.q)}</p>
    ${MK.sec?`<div class="mk-time"><div class="mk-tb"><i id="mkT"></i></div><span id="mkS"></span></div>`:""}
    <textarea id="mkA" placeholder="면접관 앞에서 말하듯 적어보세요. 결론부터, 근거는 숫자로.">${esc(MK.a[MK.i]||"")}</textarea>
    <div class="row mk-btns"><button id="mkSkip">건너뛰기</button><button class="pri" id="mkNext">${MK.i===MK.qs.length-1?"면접 끝내기":"다음 질문"}</button></div></section>
    <p class="small"><a href="#" id="mkQuit">그만두기</a> · 답은 끝난 뒤 답변 뼈대와 함께 다시 볼 수 있어요.</p>`;
  const ta=$("#mkA");ta.focus();
  if(MK.sec){let left=MK.sec;const T=$("#mkT"),S=$("#mkS");const tick=()=>{if(!document.body.contains(T)){clearInterval(mkTimer);return}T.style.width=(left/MK.sec*100)+"%";S.textContent=left>0?`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`:"시간 끝! 마무리하고 넘어가요";T.parentNode.classList.toggle("low",left<=15);S.classList.toggle("low",left<=15);if(left<=0)clearInterval(mkTimer);left--};tick();mkTimer=setInterval(tick,1000)}
  const go=skip=>{clearInterval(mkTimer);MK.a[MK.i]=skip?"":ta.value;MK.i++;window.scrollTo(0,0);showMock()};
  $("#mkNext").onclick=()=>go(false);$("#mkSkip").onclick=()=>go(true);
  $("#mkQuit").onclick=e=>{e.preventDefault();clearInterval(mkTimer);MK=null;showMock()};
}
function mockEnd(){
  clearInterval(mkTimer);
  if(!MK.old){const h=load("mock");h.list=(h.list||[]).concat([{co:MK.co,date:MK.date,qs:MK.qs,a:MK.a}]).slice(-20);save("mock",h);MK.old=true}
  const answered=MK.qs.filter((q,k)=>(MK.a[k]||"").trim()).length;
  $("#head").innerHTML=`<h1>모의 면접 돌아보기</h1><p class="meta" style="margin:0">${esc(MK.co||"업계 전반")} · ${fmtDate(MK.date)} · ${MK.qs.length}개 중 ${answered}개 답함</p>`;
  $("#main").innerHTML=MK.qs.map((q,k)=>`<section class="step mk-rv"><div class="sh"><span class="n">${String(k+1).padStart(2,"0")}</span><h2>${esc(q.kind)}</h2></div><p class="q" style="margin:0">${esc(q.q)}</p>
    <div class="mk-mine"><span>내 답</span><p>${(MK.a[k]||"").trim()?esc(MK.a[k]):'<em>건너뛴 질문이에요</em>'}</p></div>
    <div class="reveal nolab"><strong>답변 뼈대</strong>\n${esc(q.guide)}</div>
    <p class="small" style="margin:0">결론부터 말했는지, 숫자 근거가 있는지, 내 직무와 회사로 이어졌는지 비교해보세요.${q.link?` <a href="${q.link}">관련 이슈 보기 →</a>`:""}</p></section>`).join("")+
    `<div class="row"><button class="pri" id="mkAgain">같은 회사로 다시 보기</button><button id="mkHome">처음으로</button></div>`;
  $("#mkAgain").onclick=()=>{MKSET.co=MK.co||"";const qs=mockPick(mockPool(MKSET.co),MKSET.n);MK={co:MKSET.co,sec:MKSET.sec,qs,a:[],i:0,date:ymd(Date.now())};window.scrollTo(0,0);showMock()};
  $("#mkHome").onclick=()=>{MK=null;window.scrollTo(0,0);showMock()};
}

/* 최근 실적 자세히 보기 */
function showLatest(name){
  const c=COMPANIES.find(x=>x.name===name),pf=PROFILES[name],L=pf&&pf.latest;if(!L){const sq=routeSeq;return need({dates:ivDates(name)}).catch(()=>{}).then(()=>{if(sq===routeSeq)showCompany(name)})}
  $("#head").innerHTML=back(`#c-${encodeURIComponent(name)}`,name)+`<div class="lr-head" style="${coVars(c)}">${coMono(c)}<div><span class="tag">최근 실적 자세히 보기</span><h1>${esc(name)} ${esc(L.period)} 실적</h1><p class="meta" style="margin:0">${fmtDate(L.date)} 발표 기준</p></div></div>`;
  let n=0;const N=()=>String(++n).padStart(2,"0");const sec=(t,b)=>`<section class="step"><div class="sh"><span class="n">${N()}</span><h2>${t}</h2></div>${b}</section>`;
  let h=sec("한 줄 요약",`<p class="ls-easy">${esc(L.headline)}</p>`);
  h+=sec("핵심 숫자",`<div class="lr-kpi">${L.kpi.map(k=>`<div><span>${esc(k.label)}</span><b>${esc(k.value)}</b>${k.change?`<em class="${k.up?"up":"down"}">${esc(k.change)}</em>`:""}</div>`).join("")}</div>`);
  if(L.parts)h+=sec(esc(L.parts.title),figHTML({type:"bars",title:"",unit:L.parts.unit,items:L.parts.items})+(L.parts.note?`<p class="expl">${esc(L.parts.note)}</p>`:""));
  if(L.csm)h+=sec("미래 이익 창고, 보험계약마진",`<div class="lr-csm">${L.csm.map(x=>`<div><span>${esc(x.label)}</span><b>${esc(x.value)}</b><p>${esc(x.note)}</p></div>`).join("")}</div>${hasL("보험계약마진")?`<a class="more" href="#l-${encodeURIComponent("보험계약마진")}">보험계약마진이 뭔지 기본 뜻 알기 →</a>`:""}`);
  if(L.good||L.watch)h+=sec("좋아진 점과 지켜볼 점",`<div class="lr-gw"><div class="g"><h3>좋아진 점</h3><ul>${(L.good||[]).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div><div class="w"><h3>지켜볼 점</h3><ul>${(L.watch||[]).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div>`);
  if(L.plan)h+=sec("회사가 밝힌 계획",`<ul class="pf-str">${L.plan.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`);
  if(L.think&&L.think.length){const ts=load("cr:"+name);ts.a=ts.a||{};
    h+=sec("스스로 생각해볼 거리",`<p class="small" style="margin:0 0 4px">정답이 정해진 문제가 아니에요. 내 생각을 짧게 적어보고, 막히면 생각의 실마리를 열어보세요. 적은 내용은 이 기기${window.Auth&&window.Auth.user?"와 계정":""}에 저장돼요.</p>${L.think.map((t,i)=>`<div class="tk"><p class="tk-q"><span>Q${i+1}</span>${esc(t.q)}</p><textarea data-tk="${i}" placeholder="내 생각을 적어보세요">${esc(ts.a[i]||"")}</textarea>${t.hint?`<details class="tk-h"><summary>생각의 실마리 보기</summary><p>${esc(t.hint)}</p></details>`:""}</div>`).join("")}`)}
  if(L.tips)h+=sec("알아둘 점",`<ol class="pf-tips">${L.tips.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>`);
  if(L.sources)h+=`<section class="src small">출처: ${L.sources.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join(" · ")}<br>기사 숫자를 바탕으로 새로 정리한 학습용 분석이에요.</section>`;
  h+=`<nav class="next"><a href="#c-${encodeURIComponent(name)}">← ${esc(name)} 페이지로</a></nav>`;
  $("#main").innerHTML=`<div class="lr-wrap" style="${coVars(c)}">${h}</div>`;
  document.querySelectorAll("[data-tk]").forEach(t=>{let tm;t.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{const ts=load("cr:"+name);ts.a=ts.a||{};ts.a[t.dataset.tk]=t.value;save("cr:"+name,ts)},400)}});
  const mk=document.querySelector('.next a[href="#mock"]');if(mk)mk.onclick=()=>{MK=null;MKSET.co=name};
}

/* 찾기: 화면 위에 뜨는 통합 찾기 창 */
const SR={el:null,q:"",kind:"",cur:0,tm:null};
const SR_KINDS=[["issue","이슈",4],["term","용어",3],["co","회사",3],["week","주간 큰 그림",2]];
const srRecent=()=>{try{const a=JSON.parse(localStorage.getItem("srch-recent"));return Array.isArray(a)?a.slice(0,6):[]}catch(e){return[]}};
const srSetRecent=a=>{try{localStorage.setItem("srch-recent",JSON.stringify(a))}catch(e){}};
const srPlain=s=>String(s??"").replace(/\*\*/g,"");
function srHit(text,q){const t=srPlain(text);if(!q)return esc(t);const lo=t.toLowerCase(),ql=q.toLowerCase();let o="",i=0,j;
  while((j=lo.indexOf(ql,i))>=0){o+=esc(t.slice(i,j))+`<b class="sr-hit">${esc(t.slice(j,j+q.length))}</b>`;i=j+q.length}
  return o+esc(t.slice(i))}
function srFind(q){
  const ql=q.toLowerCase(),has=s=>srPlain(s).toLowerCase().includes(ql);
  const issue=daily.filter(it=>has([it.title,it.tag,it.summary,it.p0,...(it.tn||[])].join(" "))).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(a.id<b.id?1:-1))
    .map(it=>({href:"#i-"+it.id,t:it.title,m:shortDate(it.date)+(it.tag?" · "+it.tag:""),d:false}));
  const nameHit=GLOSS.filter(g=>has(g.t)),descHit=GLOSS.filter(g=>!has(g.t)&&has(g.d));
  const term=[...nameHit,...descHit].map(g=>({href:"#g-"+encodeURIComponent(g.t),t:g.t,m:g.d,d:true}));
  const KN={생명:"생명보험사",손해:"손해보험사",재보험:"재보험사"};
  const co=(window.COMPANIES||[]).filter(c=>has(c.name)||(c.aka||[]).some(has)).map(c=>({href:"#c-"+encodeURIComponent(c.name),t:c.name,m:KN[c.kind]||"",d:false}));
  const week=WEEKLY.filter(w=>has([w.title,w.takeaway,w.big].join(" "))).map(w=>({href:"#w-"+w.id,t:w.title,m:wkName(w),d:false}));
  return {issue,term,co,week}}
function srRow(r,q,i){return `<a class="sr-row" role="option" href="${esc(r.href)}" data-i="${i}"><span class="sr-t">${srHit(r.t,q)}</span><span class="sr-m${r.d?" sr-d":""}">${r.d?srHit(r.m,q):esc(r.m)}</span></a>`}
function srRender(){
  const el=SR.el,box=el.querySelector(".sr-res"),chips=el.querySelector(".sr-chips"),q=SR.q.trim();
  if(!q){chips.hidden=true;const rec=srRecent();
    const top=[...GLOSS].sort((a,b)=>b.issues.length-a.issues.length).slice(0,6).map(g=>g.t);
    const ch=a=>`<div class="sr-chs">${a.map(x=>`<button type="button" class="sr-w" data-w="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
    box.innerHTML=(rec.length?`<div class="sr-grp"><div class="sr-gh"><b>최근에 찾은 말</b><button type="button" class="sr-clr">지우기</button></div>${ch(rec)}</div>`:"")+`<div class="sr-grp"><div class="sr-gh"><b>자주 나오는 용어</b></div>${ch(top)}</div>`;
    SR.rows=[];return}
  const res=srFind(q),tot=SR_KINDS.reduce((n,k)=>n+res[k[0]].length,0);
  if(SR.kind&&!res[SR.kind].length)SR.kind="";
  chips.hidden=false;
  chips.innerHTML=[["","전체",tot],...SR_KINDS.filter(k=>res[k[0]].length).map(k=>[k[0],k[1],res[k[0]].length])].map(([k,l,n])=>`<button type="button" class="sr-chip${SR.kind===k?" on":""}" data-k="${k}">${l} ${n}</button>`).join("");
  if(!tot){box.innerHTML=`<div class="sr-none"><p>‘${esc(q)}’에 맞는 결과가 없어요.</p><p class="sr-m">다른 말로 찾아보세요. 예: 손해율, 보험계약마진</p></div>`;SR.rows=[];return}
  let n=0;SR.rows=[];
  const grp=(k,label,list,more)=>{const rows=list.map(r=>{SR.rows.push(r);return srRow(r,q,n++)}).join("");return `<div class="sr-grp"><div class="sr-gh"><b>${label}</b><span>${res[k].length}</span>${more?`<button type="button" class="sr-more" data-k="${k}">모두 보기 →</button>`:""}</div>${rows}</div>`};
  box.innerHTML=SR.kind?grp(SR.kind,SR_KINDS.find(k=>k[0]===SR.kind)[1],res[SR.kind],false)
    :SR_KINDS.filter(k=>res[k[0]].length).map(([k,l,p])=>grp(k,l,res[k].slice(0,p),res[k].length>p)).join("");
  SR.cur=0;srMark()}
function srMark(){const rows=SR.el.querySelectorAll(".sr-row");rows.forEach((r,i)=>{const on=i===SR.cur;r.classList.toggle("cur",on);r.setAttribute("aria-selected",on)});const c=rows[SR.cur];if(c)c.scrollIntoView({block:"nearest"})}
function srSave(q){q=q.trim();if(!q)return;srSetRecent([q,...srRecent().filter(x=>x!==q)].slice(0,6))}
function srGo(i){const r=SR.rows&&SR.rows[i];if(!r)return;srSave(SR.q);srClose(false);location.hash=r.href}
function srSet(q){SR.q=q;SR.kind="";const inp=SR.el.querySelector(".sr-in");inp.value=q;srRender();inp.focus()}
function srClose(back=true){if(!SR.el)return;SR.el.remove();SR.el=null;document.body.style.overflow="";document.removeEventListener("keydown",srKey,true);
  if(back){const b=$("#srbtn");if(b)b.focus()}}
function srKey(e){
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();srClose();return}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){const n=(SR.rows||[]).length;if(!n)return;e.preventDefault();SR.cur=(SR.cur+(e.key==="ArrowDown"?1:n-1))%n;srMark();return}
  if(e.key==="Enter"&&e.target.classList.contains("sr-in")){e.preventDefault();srGo(SR.cur);return}
  if(e.key==="Tab"){const f=[...SR.el.querySelectorAll("input,button,a")].filter(x=>!x.closest("[hidden]"));if(!f.length)return;const a=f[0],z=f[f.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}}
function openSearch(q){
  if(SR.el)return;
  SR.q=q||"";SR.kind="";SR.cur=0;
  const el=document.createElement("div");el.className="sr-back";
  el.innerHTML=`<div class="sr-win" role="dialog" aria-modal="true" aria-label="찾기"><div class="sr-top"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input class="sr-in" type="search" placeholder="이슈, 용어, 회사, 주간 큰 그림 찾기" aria-label="찾기" autocomplete="off" value="${esc(SR.q)}"><kbd>Esc</kbd><button type="button" class="sr-x">취소</button></div><div class="sr-chips" hidden></div><div class="sr-res" role="listbox"></div><div class="sr-foot"><span>↑↓ 고르기</span><span>Enter 열기</span><span>Esc 닫기</span></div></div>`;
  document.body.appendChild(el);SR.el=el;document.body.style.overflow="hidden";
  const inp=el.querySelector(".sr-in");
  el.addEventListener("mousedown",e=>{if(e.target===el)srClose()});
  el.querySelector(".sr-x").onclick=()=>srClose();
  inp.oninput=()=>{clearTimeout(SR.tm);SR.tm=setTimeout(()=>{SR.q=inp.value;SR.kind="";srRender()},80)};
  el.addEventListener("click",e=>{
    const t=e.target;let b;
    if(b=t.closest(".sr-w"))return srSet(b.dataset.w);
    if(t.closest(".sr-clr")){srSetRecent([]);return srRender()}
    if(b=t.closest(".sr-chip,.sr-more")){SR.kind=b.dataset.k;srRender();return}
    if(b=t.closest(".sr-row")){if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();srGo(+b.dataset.i)}});
  el.addEventListener("mouseover",e=>{const r=e.target.closest(".sr-row");if(r&&+r.dataset.i!==SR.cur){SR.cur=+r.dataset.i;srMark()}});
  document.addEventListener("keydown",srKey,true);
  srRender();inp.focus()}
document.addEventListener("keydown",e=>{
  if(SR.el)return;
  const tg=e.target,typing=tg&&(/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)||tg.isContentEditable);
  if((e.key==="/"&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k")){e.preventDefault();openSearch()}});
document.addEventListener("click",e=>{if(e.target.closest("#srbtn")){e.preventDefault();openSearch()}});

/* 수식: $$ … $$ 안의 레이텍을 보기 좋게 그려요 */
(function(){let t=null,kp=null;
  const loadKatex=()=>kp||(kp=new Promise((ok,no)=>{const B="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/",css=document.createElement("link");css.rel="stylesheet";css.href=B+"katex.min.css";document.head.appendChild(css);
    const add=(f,next)=>{const s=document.createElement("script");s.src=B+f;s.onload=next;s.onerror=()=>no(new Error(f));document.head.appendChild(s)};
    add("katex.min.js",()=>add("contrib/auto-render.min.js",ok))}));
  const run=()=>{if(!window.renderMathInElement){const tx=($("#head").textContent||"")+($("#main").textContent||"");if(tx.includes("$$")||tx.includes("\\(")){loadKatex().then(run,()=>{})}return}
    try{renderMathInElement(document.body,{delimiters:[{left:"$$",right:"$$",display:true},{left:"\\(",right:"\\)",display:false}],throwOnError:false,ignoredTags:["script","noscript","style","textarea","pre","code","option","input"]})}catch(e){}};
  new MutationObserver(()=>{clearTimeout(t);t=setTimeout(run,20)}).observe(document.body,{childList:true,subtree:true});window.addEventListener("load",run)})();
window.App={rerender:()=>route(),authChanged(){renderShell();if(location.hash==="#league")return showLeague();if(location.hash==="#settings"){const box=$("#account");if(box){box.innerHTML=accountHTML();wireAccount()}}}};
track();{const p=route();if(p)p.then(r=>{if(r)afterRender()});else afterRender()}
