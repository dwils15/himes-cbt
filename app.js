(()=>{'use strict';
const IDS=['RED','GREEN','BLUE','PINK','YELLOW','ORANGE','PURPLE','Room058','Room059','Room102','Room133','Room137'];
const LABELS=['RED','GREEN','BLUE','PINK','YELLOW','ORANGE','PURPLE','Rm 058','Rm 059','Rm 102','Rm 133','Rm 137'];
const BG=['#e5242e','#10a45c','#2563eb','#efa2cf','#ffdc37','#f5902a','#8a37da','#40566d','#40566d','#40566d','#40566d','#40566d'];
const FG=['#fff','#fff','#fff','#171717','#161616','#171717','#fff','#fff','#fff','#fff','#fff','#fff'];
const LIMIT=[51,53,57,16,37,42,74,999,999,999,999,999];
const SENDERS=['52-Lower','52-Upper','52-Checkin','52Checkout','Lab58','Lab59','Lab102','Lab133','Lab137','Managers'];
const $=id=>document.getElementById(id);
const base=String(window.HIMES_CONFIG?.firebaseDatabaseURL||'').trim().replace(/\/+$/,'');
const API_KEY=String(window.HIMES_CONFIG?.firebaseApiKey||'').trim();
const LIVE=/^https:\/\/[a-z0-9.-]+\.(?:firebaseio\.com|firebasedatabase\.app)$/i.test(base)&&!!API_KEY;
const KEY='himes-cbt-web-demo-v7';const NODE='himesCBT';
const STALE_AFTER_MS=20*60*1000;
// Keep chat messages for 365 days in Firebase, but only display messages
// from the most recent 16 hours. Cleanup is client-driven (no paid services).
const CHAT_MAX_AGE_MS=365*86400000;
const CHAT_VISIBLE_AGE_MS=16*60*60000;
const CHAT_MAINTENANCE_MS=15*60000;
const CHAT_MAINTENANCE_KEY='himes-cbt-v75-chat-cleaned-at';
const init=()=>({sections:Object.fromEntries(IDS.map(id=>[id,{value:null,open:true,updated:null}])),requests:{},messages:[]});
let data=init(),selected=new Set(IDS),dirty=new Map(),sectionChanges=new Map(),lastSeen=null,chatOpen=false,busy=false,lock=null;
let retentionBusy=false;
const iso=()=>new Date().toISOString();
const safeText=(v)=>String(v??'');
const formatTime=(t)=>{const x=Date.parse(t);return Number.isFinite(x)?new Date(x).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):''};
const elapsed=(t)=>{if(!t)return '--:--';const ts=Date.parse(t);if(!Number.isFinite(ts))return '--:--';const s=Math.max(0,Math.floor((Date.now()-ts)/1000));return s<3600?`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:s<86400?`${Math.floor(s/3600)}h ${String(Math.floor(s%3600/60)).padStart(2,'0')}m`:`${Math.floor(s/86400)}d ${Math.floor(s%86400/3600)}h`};
const sec=id=>data.sections[id]||{value:null,open:true,updated:null};
function overdue(id){const s=sec(id);if(!s.open||!s.updated)return false;const stamp=Date.parse(s.updated);return Number.isFinite(stamp)&&Date.now()-stamp>=STALE_AFTER_MS}
function autoRequestDue(){return IDS.filter(id=>overdue(id)&&!pending(id))}
function pending(id){const stamp=Date.parse(data.requests?.[id]||'');const last=Date.parse(sec(id).updated||'');return sec(id).open&&Number.isFinite(stamp)&&(!Number.isFinite(last)||last<stamp)}
function display(id){const s=sec(id);if(!s.open)return 'CLOSED';if(s.value===0)return '✕';if(s.value===99)return '✓';if(Number.isFinite(s.value))return String(s.value).padStart(2,'0');return '—'}
function notify(message,isError=false){$('notice').textContent=message;$('notice').hidden=!message;if(isError)$('notice').style.background='#63262d';else $('notice').style.background='#47340f'}
function saveLocal(){localStorage.setItem(KEY,JSON.stringify(data))}
// Firebase Spark-compatible anonymous sign-in. No email, password, or billing required.
// The refresh token is for this anonymous Firebase identity ONLY, never an LSU account.
const ANON_KEY='himes-cbt-anonymous-firebase-refresh';
let authSession=null,authPending=null;
async function authenticate(forceNew=false){
 if(authSession&&!forceNew&&Date.now()<authSession.expiry-60000)return authSession.token;
 if(authPending&&!forceNew)return authPending;
 authPending=(async()=>{
   let result=null;
   const saved=!forceNew?localStorage.getItem(ANON_KEY):null;
   if(saved){
     const r=await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(API_KEY)}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:saved})});
     if(r.ok){const j=await r.json();result={token:j.id_token,refresh:j.refresh_token,seconds:Number(j.expires_in)||3600}}
     else localStorage.removeItem(ANON_KEY);
   }
   if(!result){
     const r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(API_KEY)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})});
     const j=await r.json();if(!r.ok)throw Error('Firebase anonymous sign-in failed: '+String(j.error?.message||r.status));
     result={token:j.idToken,refresh:j.refreshToken,seconds:Number(j.expiresIn)||3600};
   }
   localStorage.setItem(ANON_KEY,result.refresh);
   authSession={token:result.token,expiry:Date.now()+result.seconds*1000};
   return result.token;
 })();
 try{return await authPending}finally{authPending=null}
}
async function api(path,method='GET',body,query){
 const token=await authenticate();
 const request=async(t)=>{
  const url=new URL(`${base}/${NODE}/${path}.json`);
  url.searchParams.set('auth',t);
  if(query)for(const [k,v] of Object.entries(query))url.searchParams.set(k,String(v));
  return fetch(url.toString(),{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
 };
 let r=await request(token);
 if(r.status===401){authSession=null;r=await request(await authenticate())}
 if(!r.ok){const response=await r.text().catch(()=> '');throw Error(`Database ${r.status} — ${response.slice(0,150)||'check database rules / configuration'}`)}
 if(r.status===204)return null;
 return r.json();
}
// Fetch only the last 16 hours of chat using indexed 'at' timestamps.
// Seat status and update-request data are small separate records.
async function read(){if(LIVE){
 const [sections,requests,messages]=await Promise.all([
  api('sections'),api('requests'),
  api('messages','GET',undefined,{orderBy:'"at"',startAt:JSON.stringify(new Date(Date.now()-CHAT_VISIBLE_AGE_MS).toISOString())})
 ]);
 const fresh=init();
 for(const id of IDS){const s=sections?.[id];if(s&&typeof s==='object')fresh.sections[id]={value:Number.isInteger(s.value)?s.value:null,open:s.open!==false,updated:typeof s.updated==='string'?s.updated:null};}
 fresh.requests=requests&&typeof requests==='object'?requests:{};
 fresh.messages=messages&&typeof messages==='object'?Object.values(messages).filter(x=>x&&typeof x.text==='string'&&isChatVisible(x)).sort((a,b)=>String(a.at).localeCompare(String(b.at))):[];
 data=fresh;
 }else{try{const raw=localStorage.getItem(KEY);if(raw){const old=JSON.parse(raw);data={...init(),...old,sections:{...init().sections,...old.sections}}}}catch{data=init()}}
 $('status').textContent=LIVE?'LIVE · CONNECTED':'DEMO · LOCAL ONLY';$('status').className='status '+(LIVE?'live':'demo');$('lastSync').textContent='Updated '+new Date().toLocaleTimeString();render();}
// When the webpage is open, remove only messages older than 365 days.
// Querying old records by timestamp avoids downloading the entire year of chat.
async function pruneChatIfDue(){
 if(!LIVE||retentionBusy||document.visibilityState!=='visible')return;
 const last=Number(localStorage.getItem(CHAT_MAINTENANCE_KEY)||0);
 if(Date.now()-last<CHAT_MAINTENANCE_MS)return;
 retentionBusy=true;
 try{
  const cutoff=new Date(Date.now()-CHAT_MAX_AGE_MS).toISOString();
  const old=await api('messages','GET',undefined,{orderBy:'"at"',endAt:JSON.stringify(cutoff)});
  const keys=Object.entries(old||{}).filter(([,m])=>m&&typeof m.at==='string'&&m.at<cutoff).map(([key])=>key);
  // Keep each request modest. Firebase multi-location PATCH applies null as deletion.
  for(let i=0;i<keys.length;i+=200){
   const changes=Object.fromEntries(keys.slice(i,i+200).map(k=>[k,null]));
   await api('messages','PATCH',changes);
  }
  localStorage.setItem(CHAT_MAINTENANCE_KEY,String(Date.now()));
  if(keys.length)await read();
 }catch(e){console.warn('Himes CBT chat retention cleanup could not finish:',e)}
 finally{retentionBusy=false}
}
async function updateSection(id,value,open,doUpdate){const old=sec(id);const next={value:doUpdate?value:old.value,open:open===undefined?old.open:open,updated:doUpdate?iso():old.updated};if(LIVE)await api('sections/'+id,'PUT',next);data.sections[id]=next;saveLocal();}
async function setRequests(ids){const timestamp=iso();if(LIVE){for(const id of ids)await api('requests/'+id,'PUT',timestamp)}else{for(const id of ids)data.requests[id]=timestamp;saveLocal()}for(const id of ids)data.requests[id]=timestamp;}
async function postMessage(sender,text){const item={sender,text:text.slice(0,500),at:iso()};if(LIVE){await api('messages','POST',item)}else{data.messages.push(item);data.messages=data.messages.filter(m=>{const t=Date.parse(m.at||'');return Number.isFinite(t)&&t>=Date.now()-CHAT_MAX_AGE_MS});saveLocal()}return item;}
function renderTiles(){const root=$('tiles');root.replaceChildren();for(let i=0;i<IDS.length;i++){const id=IDS[i];const card=document.createElement('div');card.className='tile'+(pending(id)?' pending':'')+(overdue(id)?' overdue':'');card.style.background=BG[i];card.style.color=FG[i];card.dataset.section=id;const n=document.createElement('div');n.className='name';n.textContent=LABELS[i];const c=document.createElement('div');c.className='count'+(sec(id).open?'':' closed');c.textContent=display(id);const t=document.createElement('div');t.className='age';t.dataset.time=id;t.textContent='◷ '+elapsed(sec(id).updated);card.append(n,c,t);root.append(card)}const actions=document.createElement('div');actions.className='tile actions';actions.innerHTML='<button class="request" id="requestAll">🔔 REQUEST UPDATE</button><button class="edit" id="openEditor">✎ EDIT COUNTS</button>';root.append(actions);$('requestAll').onclick=async()=>{if(!confirm('Request updated counts from every OPEN section?'))return;const ids=IDS.filter(x=>sec(x).open);await run(async()=>{await setRequests(ids);await postMessage('52-Checkin','Please update seat counts for: ALL open sections.');await read()})};$('openEditor').onclick=showEditor;const outstanding=IDS.filter(pending);if(outstanding.length)notify(`🔔 Updated counts requested: ${outstanding.map(x=>LABELS[IDS.indexOf(x)]).join(', ')}`);else notify('');}
function sender(){return $('sender').value}
function showEditor(){$('editorBackdrop').classList.remove('hidden');renderEditor()}
function renderEditor(){const host=$('editRows');host.replaceChildren();IDS.forEach((id,i)=>{const open=sectionChanges.has(id)?sectionChanges.get(id):sec(id).open;const row=document.createElement('div');row.className='edit-row';const stripe=document.createElement('span');stripe.className='stripe';stripe.style.background=BG[i];const label=document.createElement('strong');label.textContent=LABELS[i];const input=document.createElement('input');input.type='number';input.inputMode='numeric';input.min='0';input.max=String(LIMIT[i]);input.placeholder=`0–${LIMIT[i]}`;input.disabled=!open;if(dirty.has(id)&&dirty.get(id)!==99)input.value=String(dirty.get(id));const yes=document.createElement('button');yes.className='quick-state';yes.textContent='✓';yes.disabled=!open;const no=document.createElement('button');no.className='quick-state';no.textContent='✕';no.disabled=!open;const toggle=document.createElement('button');toggle.className='switch'+(open?'':' closed');toggle.textContent=open?'OPEN':'CLOSED';toggle.title='Toggle section OPEN/CLOSED';toggle.onclick=()=>{sectionChanges.set(id,!open);if(!open)dirty.delete(id);renderEditor()};const paint=()=>{yes.classList.toggle('chosen',dirty.get(id)===99);no.classList.toggle('chosen',dirty.get(id)===0)};input.oninput=()=>{if(input.value==='')dirty.delete(id);else dirty.set(id,Number(input.value));paint()};yes.onclick=()=>{dirty.set(id,99);input.value='';paint()};no.onclick=()=>{dirty.set(id,0);input.value='0';paint()};paint();row.append(stripe,label,input,yes,no,toggle);host.append(row)})}
function closeEditor(){$('editorBackdrop').classList.add('hidden');$('editError').textContent=''}
async function run(work){if(busy)return;busy=true;try{await work()}catch(e){notify('Action failed: '+e.message,true);$('status').textContent=LIVE?'CONNECTION ERROR':'DEMO · LOCAL ONLY';$('status').className='status error';$('editError').textContent=e.message}finally{busy=false}}
async function saveEditor(){const updates=[];for(const id of IDS){const state=sectionChanges.has(id)?sectionChanges.get(id):sec(id).open;const value=dirty.get(id);if(value!==undefined){const ix=IDS.indexOf(id);if(!state){$('editError').textContent=`${LABELS[ix]} is CLOSED`;return}if(!Number.isInteger(value)||value<0||(value>LIMIT[ix]&&value!==99)){ $('editError').textContent=`Invalid value for ${LABELS[ix]}`;return}}
 if(sectionChanges.has(id)||dirty.has(id))updates.push({id,value,open:state,write:dirty.has(id)})}
 if(!updates.length)return closeEditor();await run(async()=>{for(const u of updates)await updateSection(u.id,u.value,u.open,u.write);dirty.clear();sectionChanges.clear();await read();closeEditor()})}
function isChatVisible(m){const t=Date.parse(m?.at||'');return Number.isFinite(t)&&t>=Date.now()-CHAT_VISIBLE_AGE_MS&&t<=Date.now()+60000}
function renderChat(){const list=$('chatList');const atBottom=list.scrollTop+list.clientHeight>=list.scrollHeight-35;list.replaceChildren();const visible=data.messages.filter(isChatVisible);for(const m of visible){const div=document.createElement('div');div.className='bubble';const name=document.createElement('b');name.textContent=m.sender||'Unknown';const date=document.createElement('time');date.textContent=formatTime(m.at);name.append(date);const p=document.createElement('p');p.textContent=m.text;div.append(name,p);list.append(div)}if(atBottom||chatOpen)list.scrollTop=list.scrollHeight;const count=visible.length;const prior=lastSeen;if(!chatOpen&&prior!==null&&count>prior)$('unread').hidden=false;if(chatOpen){lastSeen=count;$('unread').hidden=true}}
function render(){renderTiles();renderChat()}
function openChat(){chatOpen=true;$('chatPanel').classList.add('open');document.querySelector('.dashboard').classList.remove('chat-hidden');$('chatToggle').setAttribute('aria-expanded','true');$('chatToggle').title='Hide team chat';renderChat()}
function closeChat(){chatOpen=false;$('chatPanel').classList.remove('open');document.querySelector('.dashboard').classList.add('chat-hidden');$('chatToggle').setAttribute('aria-expanded','false');$('chatToggle').title='Show team chat'}
function toggleChat(){if(chatOpen)closeChat();else openChat()}
function renderChoices(){const root=$('requestChoices');root.replaceChildren();IDS.forEach((id,i)=>{const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(id);cb.onchange=()=>{if(cb.checked)selected.add(id);else selected.delete(id)};label.append(cb,document.createTextNode(' '+LABELS[i]));root.append(label)})}
function changeSender(){$('quick').classList.toggle('hidden',!['Managers','52-Checkin'].includes(sender()));localStorage.setItem('himes-cbt-sender',sender())}
async function requestSelected(){const ids=IDS.filter(id=>selected.has(id)&&sec(id).open);if(!ids.length){notify('Select at least one OPEN section.');return}const all=IDS.filter(id=>sec(id).open);const text=ids.length===all.length?'Please update seat counts for: ALL open sections.':'Please update seat counts for: '+ids.map(id=>LABELS[IDS.indexOf(id)]).join(', ')+'.';await run(async()=>{await setRequests(ids);await postMessage(sender(),text);await read()})}
async function wake(toggle){try{if(toggle){if(!('wakeLock' in navigator))throw Error('Wake Lock not supported');lock=await navigator.wakeLock.request('screen')}else{if(lock)await lock.release();lock=null}}catch(e){$('awake').checked=false;notify('Keep Screen Awake unavailable: '+e.message,true)}}
$('refresh').onclick=()=>run(async()=>{await read();notify('✓ Seat counts and chat refreshed at '+new Date().toLocaleTimeString());});$('editClose').onclick=closeEditor;$('editCancel').onclick=closeEditor;$('save').onclick=saveEditor;$('chatToggle').onclick=toggleChat;$('chatClose').onclick=closeChat;
$('sender').replaceChildren(...SENDERS.map(s=>{const opt=document.createElement('option');opt.value=s;opt.textContent=s;return opt}));$('sender').value=SENDERS.includes(localStorage.getItem('himes-cbt-sender'))?localStorage.getItem('himes-cbt-sender'):'52-Checkin';$('sender').onchange=changeSender;changeSender();$('selectAll').onclick=()=>{selected=new Set(IDS);renderChoices()};$('selectNone').onclick=()=>{selected.clear();renderChoices()};$('quickSend').onclick=requestSelected;renderChoices();$('chatForm').onsubmit=e=>{e.preventDefault();const input=$('chatInput');const msg=input.value.trim();if(!msg)return;run(async()=>{await postMessage(sender(),msg);input.value='';await read()})};$('awake').checked=localStorage.getItem('himes-cbt-screen-awake')!=='off';
$('awake').onchange=()=>{localStorage.setItem('himes-cbt-screen-awake',$('awake').checked?'on':'off');wake($('awake').checked)};document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&$('awake').checked&&!lock)wake(true)});$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('For iPhone full-screen display, use Safari → Share → Add to Home Screen.')}};
// Keep screen awake is ON by default, subject to browser permission and visibility.
if($('awake').checked)wake(true);
// On wide screens chat starts visible; on smaller screens it opens on demand.
if(matchMedia('(min-width:1051px)').matches)openChat();else closeChat();
$('storageHint').textContent=LIVE?'Firebase Spark · Anonymous connection · Shared counts and chat':'Demo mode: this browser only. Configure free Firebase Spark for sharing.';render();run(read).then(()=>pruneChatIfDue());// Advance timers locally each second. Recompute overdue styling from saved timestamps,
// without making any network request per second.
setInterval(()=>{
 document.querySelectorAll('[data-time]').forEach(el=>el.textContent='◷ '+elapsed(sec(el.dataset.time).updated));
 document.querySelectorAll('[data-section]').forEach(el=>{
  const id=el.dataset.section;
  const due=overdue(id);
  el.classList.toggle('overdue',due);
  el.classList.toggle('pending',pending(id));
 });
},1000);
// Create a single persistent update request when a section reaches 20 minutes.
// A request stays outstanding until a new explicit count submission changes its
// updated timestamp. Polling and timer display changes do NOT reset the clock.
setInterval(()=>{
 if(busy||document.visibilityState!=='visible')return;
 const due=autoRequestDue();if(!due.length)return;
 run(async()=>{
  await setRequests(due);
  renderTiles();
 });
},5000);
setInterval(()=>{if(LIVE&&document.visibilityState==='visible'&&!busy)run(read)},10000);
setInterval(pruneChatIfDue,CHAT_MAINTENANCE_MS);
// Remove messages from the visible chat after they age past 16 hours even
// when the browser is offline; archived backend messages are unaffected.
setInterval(()=>{if(!busy)renderChat()},60000);
})();
