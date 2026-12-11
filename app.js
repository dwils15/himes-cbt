(()=>{'use strict';
const IDS=['RED','GREEN','BLUE','PINK','YELLOW','ORANGE','PURPLE','Room058','Room059','Room102','Room133','Room137'];
const LABELS=['RED','GREEN','BLUE','PINK','YELLOW','ORANGE','PURPLE','Rm 058','Rm 059','Rm 102','Rm 133','Rm 137'];
const BG=['#e5242e','#10a45c','#2563eb','#efa2cf','#ffdc37','#f5902a','#8a37da','#40566d','#40566d','#40566d','#40566d','#40566d'];
const FG=['#fff','#fff','#fff','#171717','#161616','#171717','#fff','#fff','#fff','#fff','#fff','#fff'];
const LIMIT=[51,53,57,16,37,42,74,999,999,999,999,999];
const SENDERS=['52-Lower','52-Upper','52-Checkin','52Checkout','Lab58','Lab59','Lab102','Lab133','Lab137','Managers'];
// Mobile notification targets follow the same identity as the Team Chat sender.
// Floor assignments. They also determine which requests trigger phone alerts.
const COLOR_IDS=IDS.slice(0,7);
const DEFAULT_WATCH={
 '52-Lower':['YELLOW','PINK','PURPLE','ORANGE'],
 '52-Upper':['RED','GREEN','BLUE'],
 '52-Checkin':[], '52Checkout':[],
 'Lab58':['Room058'],'Lab59':['Room059'],'Lab102':['Room102'],
 'Lab133':['Room133'],'Lab137':['Room137'],'Managers':IDS
};
const WATCH_KEY='himes-cbt-mobile-watched-v79';
const ALERT_SEEN_KEY='himes-cbt-mobile-alerts-seen-v79';
const MOBILE_MAX_WIDTH='(max-width:760px)';
let watchedOverrides={},alertSeen={};
try{watchedOverrides=JSON.parse(localStorage.getItem(WATCH_KEY)||'{}')||{}}catch{}
// v7.9 assigned *all seven* colors to Upper and Lower by default.
// Migrate that old default (including cases saved from the alert selection UI)
// to the actual floor groups; keep genuinely customized selections intact.
let watchMigrated=false;
for(const floor of ['52-Upper','52-Lower']){
 const previous=watchedOverrides[floor];
 if(Array.isArray(previous)&&previous.length===COLOR_IDS.length&&
    COLOR_IDS.every(id=>previous.includes(id))){
  delete watchedOverrides[floor];watchMigrated=true;
 }
}
if(watchMigrated){try{localStorage.setItem(WATCH_KEY,JSON.stringify(watchedOverrides))}catch{}}
try{alertSeen=JSON.parse(localStorage.getItem(ALERT_SEEN_KEY)||'{}')||{}}catch{}
const mobileDevice=()=>matchMedia(MOBILE_MAX_WIDTH).matches||matchMedia('(pointer:coarse)').matches;
function watchedSections(identity){
 const custom=watchedOverrides[identity];
 return (Array.isArray(custom)?custom:(DEFAULT_WATCH[identity]||[])).filter(id=>IDS.includes(id));
}

const $=id=>document.getElementById(id);
const base=String(window.HIMES_CONFIG?.firebaseDatabaseURL||'').trim().replace(/\/+$/,'');
const API_KEY=String(window.HIMES_CONFIG?.firebaseApiKey||'').trim();
const LIVE=/^https:\/\/[a-z0-9.-]+\.(?:firebaseio\.com|firebasedatabase\.app)$/i.test(base)&&!!API_KEY;
const KEY='himes-cbt-web-demo-v7';const NODE='himesCBT';
const STALE_AFTER_MS=20*60*1000;
const RESET_AFTER_MS=4*60*60*1000;
const RESET_DECLINED_KEY='himes-cbt-v77-reset-cancelled-for';
// Keep chat messages for 365 days in Firebase, but only display messages
// from the most recent 16 hours. Cleanup is client-driven (no paid services).
const CHAT_MAX_AGE_MS=365*86400000;
const CHAT_VISIBLE_AGE_MS=16*60*60000;
const CHAT_MAINTENANCE_MS=15*60000;
const CHAT_MAINTENANCE_KEY='himes-cbt-v75-chat-cleaned-at';
const init=()=>({sections:Object.fromEntries(IDS.map(id=>[id,{value:null,open:true,updated:null}])),requests:{},messages:[]});
let data=init(),selected=new Set(IDS),dirty=new Map(),sectionChanges=new Map(),lastSeen=null,chatOpen=false,busy=false,lock=null;
let retentionBusy=false;
// An in-place editor must not be re-created during the 10-second Firebase poll.
let quickEditingId=null,quickDraft='',quickChoice=null;
const CHAT_CLEARED_KEY='himes-cbt-chat-cleared-view-after';
const MOBILE_URL='https://dwils15.github.io/himes-cbt/';
const iso=()=>new Date().toISOString();
const safeText=(v)=>String(v??'');
const formatTime=(t)=>{const x=Date.parse(t);return Number.isFinite(x)?new Date(x).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):''};
const elapsed=(t)=>{if(!t)return '--:--';const ts=Date.parse(t);if(!Number.isFinite(ts))return '--:--';const s=Math.max(0,Math.floor((Date.now()-ts)/1000));return s<3600?`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:s<86400?`${Math.floor(s/3600)}h ${String(Math.floor(s%3600/60)).padStart(2,'0')}m`:`${Math.floor(s/86400)}d ${Math.floor(s%86400/3600)}h`};
const sec=id=>data.sections[id]||{value:null,open:true,updated:null};
function overdue(id){const s=sec(id);if(!s.open||!s.updated)return false;const stamp=Date.parse(s.updated);return Number.isFinite(stamp)&&Date.now()-stamp>=STALE_AFTER_MS}
function autoRequestDue(){return IDS.filter(id=>overdue(id)&&!pending(id))}
function pending(id){const stamp=Date.parse(data.requests?.[id]||'');const last=Date.parse(sec(id).updated||'');return sec(id).open&&Number.isFinite(stamp)&&(!Number.isFinite(last)||last<stamp)}
// The selected chat identity also routes page and device notifications.
const ORIGINAL_TITLE=document.title;
let attentionTick=false;
function myPendingIds(){
 const identity=sender();
 if(!SENDERS.includes(identity))return [];
 const watch=new Set(watchedSections(identity));
 return IDS.filter(id=>watch.has(id)&&pending(id));
}
function updateAttention(){
 const assigned=new Set(myPendingIds());
 document.querySelectorAll('[data-section]').forEach(tile=>tile.classList.toggle('alert-target',assigned.has(tile.dataset.section)));
 document.documentElement.classList.toggle('has-station-request',assigned.size>0);
 // A changing tab title catches desktop attention when another tab has focus.
 // The browser may throttle background animation; it is not used for delivery.
 if(document.hidden&&assigned.size){
  document.title=attentionTick?'🔔 UPDATE REQUESTED · Himes CBT':ORIGINAL_TITLE;
 }else{document.title=ORIGINAL_TITLE;}
}

// Only a successful explicit seat-count submission advances a section's `updated` time.
// Use the newest of those persisted timestamps across all 12 sections for inactivity.
function newestCountUpdate(){
 let newest=0;
 for(const id of IDS){
  const t=Date.parse(sec(id).updated||'');
  if(Number.isFinite(t))newest=Math.max(newest,t);
 }
 return newest;
}
const resetDialog=()=>$('resetBackdrop');
function hideResetPrompt(){resetDialog().classList.add('hidden')}
function checkFourHourReset(){
 if(busy || document.visibilityState!=='visible')return;
 const newest=newestCountUpdate();
 // No known update timestamps: do not invent inactivity or display a prompt.
 if(!newest || Date.now()-newest<RESET_AFTER_MS){hideResetPrompt();return}
 if(localStorage.getItem(RESET_DECLINED_KEY)===String(newest))return;
 if(!$('editorBackdrop').classList.contains('hidden')||quickEditingId!==null)return;
 if(!resetDialog().classList.contains('hidden'))return;
 $('resetAge').textContent='Last seat-count update: '+new Date(newest).toLocaleString()+'.';
 resetDialog().dataset.lastUpdated=String(newest);
 resetDialog().classList.remove('hidden');
}
async function confirmFourHourReset(){
 const btn=$('resetConfirm');btn.disabled=true;
 $('resetError').textContent='';
 try{
  // Refresh directly before a destructive reset: another device may have
  // updated counts while this confirmation window was open.
  if(LIVE){
   const liveSections=await api('sections');
   for(const id of IDS){
    const s=liveSections?.[id];
    if(s && typeof s==='object')data.sections[id]={value:Number.isInteger(s.value)?s.value:null,open:s.open!==false,updated:typeof s.updated==='string'?s.updated:null};
   }
  }
  const current=newestCountUpdate();
  const acknowledged=Number(resetDialog().dataset.lastUpdated);
  if(!current || current!==acknowledged || Date.now()-current<RESET_AFTER_MS){
   hideResetPrompt();render();notify('Counts changed on another device. The reset was cancelled.');return;
  }
  // One multi-path PATCH makes all 12 count clears plus pending-request
  // clears a single Firebase operation. No OPEN/CLOSED or chat changes.
  const changes={};
  for(const id of IDS){
   changes['sections/'+id+'/value']=null;
   changes['sections/'+id+'/updated']=null;
   changes['requests/'+id]=null;
  }
  if(LIVE)await api('','PATCH',changes);
  for(const id of IDS){data.sections[id]={...sec(id),value:null,updated:null};delete data.requests[id]}
  if(!LIVE)saveLocal();
  dirty.clear();sectionChanges.clear();
  hideResetPrompt();
  await read();
  notify('All 12 seat counts were reset. OPEN/CLOSED settings and chat were retained.');
 }catch(e){
  $('resetError').textContent='Reset failed; counts were not confirmed cleared. '+e.message;
 }finally{btn.disabled=false}
}
function cancelFourHourReset(){
 const latest=Number(resetDialog().dataset.lastUpdated);
 if(latest)localStorage.setItem(RESET_DECLINED_KEY,String(latest));
 hideResetPrompt();
}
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
  const url=new URL(`${base}/${NODE}${path?'/'+path:''}.json`);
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
 $('status').textContent=LIVE?'LIVE · CONNECTED':'DEMO · LOCAL ONLY';$('status').className='status '+(LIVE?'live':'demo');$('lastSync').textContent='Updated '+new Date().toLocaleTimeString();render();updateEditorRequestFlags();checkSectionRequests();updateAttention();checkFourHourReset();}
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
function addQuickTileControls(card,id,i){
 card.classList.add('quick-editing');
 const header=document.createElement('div');header.className='quick-tile-title';
 const label=document.createElement('span');label.textContent=LABELS[i]+' · Edit';
 const close=document.createElement('button');close.type='button';close.textContent='✕';close.title='Cancel';close.setAttribute('aria-label','Cancel editing '+LABELS[i]);close.onclick=cancelQuickEdit;header.append(label,close);
 const note=document.createElement('div');note.className='quick-tile-note';note.textContent=sec(id).open?'Current: '+display(id):'CLOSED · use Edit Counts to reopen';
 card.append(header,note);
 if(!sec(id).open){const button=document.createElement('button');button.className='muted';button.textContent='Close';button.onclick=cancelQuickEdit;card.append(button);return}
 const input=document.createElement('input');input.className='quick-tile-input';input.type='number';input.inputMode='numeric';input.min='0';input.max=String(LIMIT[i]);input.setAttribute('aria-label',LABELS[i]+' new seat count');input.placeholder='0–'+LIMIT[i];input.value=quickChoice===null?quickDraft:'';
 input.oninput=()=>{quickDraft=input.value;quickChoice=null;paint()};
 const shortcuts=document.createElement('div');shortcuts.className='quick-tile-actions';
 const yes=document.createElement('button');yes.type='button';yes.textContent='✓';yes.title='Seats available';yes.setAttribute('aria-label','Seats available');
 const no=document.createElement('button');no.type='button';no.textContent='✕';no.title='Seats full';no.setAttribute('aria-label','Seats full');
 const paint=()=>{yes.classList.toggle('chosen',quickChoice===99);no.classList.toggle('chosen',quickChoice===0)};
 yes.onclick=()=>{quickChoice=99;quickDraft='';input.value='';paint()};
 no.onclick=()=>{quickChoice=0;quickDraft='0';input.value='0';paint()};paint();
 shortcuts.append(yes,no);
 const footer=document.createElement('div');footer.className='quick-tile-footer';
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.onclick=cancelQuickEdit;
 const save=document.createElement('button');save.type='button';save.className='save-quick';save.textContent='Save';save.onclick=saveQuickEdit;
 footer.append(cancel,save);
 card.append(input,shortcuts,footer);
}
function cancelQuickEdit(){quickEditingId=null;quickDraft='';quickChoice=null;renderTiles()}
function openQuickEdit(id){if(busy)return;quickEditingId=id;const current=sec(id).value;quickChoice=null;quickDraft=Number.isInteger(current)&&current!==99?String(current):'';renderTiles();const input=document.querySelector('.quick-tile-input');if(input){input.focus();input.select()}}
async function saveQuickEdit(){if(busy||!quickEditingId)return;const id=quickEditingId;const idx=IDS.indexOf(id);
 if(!sec(id).open){notify(LABELS[idx]+' is CLOSED. Open it using Edit Counts first.',true);return}
 const value=quickChoice!==null?quickChoice:(quickDraft.trim()===''?null:Number(quickDraft));
 if(value===null||!Number.isInteger(value)||value<0||(value>LIMIT[idx]&&value!==99)){notify('Enter a valid number from 0 to '+LIMIT[idx]+', or use ✓ / ✕.',true);return}
 await run(async()=>{await updateSection(id,value,sec(id).open,true);quickEditingId=null;quickDraft='';quickChoice=null;await read();notify(LABELS[idx]+' saved. All connected devices will receive the new count.')});
}
function updateCurrentTiles(){
 const root=$('tiles');
 for(const id of IDS){const card=root.querySelector('[data-section="'+id+'"]');if(!card)continue;
  const i=IDS.indexOf(id);card.classList.toggle('pending',pending(id));card.classList.toggle('overdue',overdue(id));
  if(id===quickEditingId)continue;
  const c=card.querySelector('.count');if(c){c.textContent=display(id);c.classList.toggle('closed',!sec(id).open)}
 }
}
function updateRequestNotice(){const scoped=mobileDevice()?new Set(watchedSections(sender())):null;const outstanding=IDS.filter(id=>pending(id)&&(!scoped||scoped.has(id)));if(outstanding.length)notify(`🔔 Updated counts requested: ${outstanding.map(x=>LABELS[IDS.indexOf(x)]).join(', ')}`);else if(!quickEditingId)notify('')}
function renderTiles(){
 const root=$('tiles');
 const activeEditor=root.querySelector('.tile.quick-editing');
 if(quickEditingId!==null&&activeEditor?.dataset.section===quickEditingId){updateCurrentTiles();updateRequestNotice();return}
 root.replaceChildren();
 for(let i=0;i<IDS.length;i++){
  const id=IDS[i];const editing=quickEditingId===id;
  const card=document.createElement('div');card.className='tile section-tile'+(pending(id)?' pending':'')+(overdue(id)?' overdue':'')+(myPendingIds().includes(id)?' alert-target':'');
  card.style.background=BG[i];card.style.color=FG[i];card.dataset.section=id;
  if(editing){addQuickTileControls(card,id,i)}else{
   const n=document.createElement('div');n.className='name';n.textContent=LABELS[i];
   const c=document.createElement('div');c.className='count'+(sec(id).open?'':' closed');c.textContent=display(id);
   const t=document.createElement('div');t.className='age';t.dataset.time=id;t.textContent='◷ '+elapsed(sec(id).updated);
   const hint=document.createElement('div');hint.className='edit-hint';hint.textContent='Tap to edit';
   card.append(n,c,t,hint);card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Edit '+LABELS[i]+' — '+display(id));
   card.onclick=()=>openQuickEdit(id);card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openQuickEdit(id)}};
  }
  root.append(card)
 }
 const actions=document.createElement('div');actions.className='tile actions';actions.innerHTML='<button class="request" id="requestAll">🔔 REQUEST UPDATE</button><button class="edit" id="openEditor">✎ EDIT COUNTS</button>';root.append(actions);
 $('requestAll').onclick=async()=>{if(!confirm('Request updated counts from every OPEN section?'))return;const ids=IDS.filter(x=>sec(x).open);await run(async()=>{await setRequests(ids);await postMessage('52-Checkin','Please update seat counts for: ALL open sections.');await read()})};
 $('openEditor').onclick=()=>{quickEditingId=null;quickDraft='';quickChoice=null;showEditor()};
 updateRequestNotice();
}
function sender(){return $('sender').value}
function updateEditorRequestFlags(){
 // Keep input fields and unsaved changes untouched when Firebase updates.
 for(const row of document.querySelectorAll('.edit-row[data-editor-section]')){
  const id=row.dataset.editorSection;
  const needed=pending(id);
  row.classList.toggle('edit-requested',needed);
  const badge=row.querySelector('.edit-request-badge');
  if(badge)badge.classList.toggle('hidden',!needed);
 }
}
function showEditor(){$('editorBackdrop').classList.remove('hidden');renderEditor()}
function renderEditor(){const host=$('editRows');host.replaceChildren();IDS.forEach((id,i)=>{const open=sectionChanges.has(id)?sectionChanges.get(id):sec(id).open;const row=document.createElement('div');row.className='edit-row';row.dataset.editorSection=id;const stripe=document.createElement('span');stripe.className='stripe';stripe.style.background=BG[i];const label=document.createElement('div');label.className='edit-label';
 const labelText=document.createElement('strong');labelText.textContent=LABELS[i];label.append(labelText);
 const request=document.createElement('span');request.className='edit-request-badge'+(pending(id)?'':' hidden');request.textContent='🔔 UPDATE REQUESTED';request.setAttribute('aria-label','Update requested for '+LABELS[i]);label.append(request);row.classList.toggle('edit-requested',pending(id));
 const input=document.createElement('input');input.type='number';input.inputMode='numeric';input.min='0';input.max=String(LIMIT[i]);input.placeholder=`0–${LIMIT[i]}`;input.disabled=!open;if(dirty.has(id)&&dirty.get(id)!==99)input.value=String(dirty.get(id));const yes=document.createElement('button');yes.className='quick-state';yes.textContent='✓';yes.disabled=!open;const no=document.createElement('button');no.className='quick-state';no.textContent='✕';no.disabled=!open;const toggle=document.createElement('button');toggle.className='switch'+(open?'':' closed');toggle.textContent=open?'OPEN':'CLOSED';toggle.title='Toggle section OPEN/CLOSED';toggle.onclick=()=>{sectionChanges.set(id,!open);if(!open)dirty.delete(id);renderEditor()};const paint=()=>{yes.classList.toggle('chosen',dirty.get(id)===99);no.classList.toggle('chosen',dirty.get(id)===0)};input.oninput=()=>{if(input.value==='')dirty.delete(id);else dirty.set(id,Number(input.value));paint()};yes.onclick=()=>{dirty.set(id,99);input.value='';paint()};no.onclick=()=>{dirty.set(id,0);input.value='0';paint()};paint();row.append(stripe,label,input,yes,no,toggle);host.append(row)})}
function closeEditor(){$('editorBackdrop').classList.add('hidden');$('editError').textContent=''}
async function run(work){if(busy)return;busy=true;try{await work()}catch(e){notify('Action failed: '+e.message,true);$('status').textContent=LIVE?'CONNECTION ERROR':'DEMO · LOCAL ONLY';$('status').className='status error';$('editError').textContent=e.message}finally{busy=false}}
async function saveEditor(){const updates=[];for(const id of IDS){const state=sectionChanges.has(id)?sectionChanges.get(id):sec(id).open;const value=dirty.get(id);if(value!==undefined){const ix=IDS.indexOf(id);if(!state){$('editError').textContent=`${LABELS[ix]} is CLOSED`;return}if(!Number.isInteger(value)||value<0||(value>LIMIT[ix]&&value!==99)){ $('editError').textContent=`Invalid value for ${LABELS[ix]}`;return}}
 if(sectionChanges.has(id)||dirty.has(id))updates.push({id,value,open:state,write:dirty.has(id)})}
 if(!updates.length)return closeEditor();await run(async()=>{for(const u of updates)await updateSection(u.id,u.value,u.open,u.write);dirty.clear();sectionChanges.clear();await read();closeEditor()})}
function isChatVisible(m){const t=Date.parse(m?.at||'');return Number.isFinite(t)&&t>=Date.now()-CHAT_VISIBLE_AGE_MS&&t<=Date.now()+60000}
function renderChat(){const list=$('chatList');const atBottom=list.scrollTop+list.clientHeight>=list.scrollHeight-35;list.replaceChildren();const clearAfter=Number(localStorage.getItem(CHAT_CLEARED_KEY)||0);const visible=data.messages.filter(m=>isChatVisible(m)&&(!clearAfter||Date.parse(m.at)>clearAfter));for(const m of visible){const div=document.createElement('div');div.className='bubble';const name=document.createElement('b');name.textContent=m.sender||'Unknown';const date=document.createElement('time');date.textContent=formatTime(m.at);name.append(date);const p=document.createElement('p');p.textContent=m.text;div.append(name,p);list.append(div)}if(atBottom||chatOpen)list.scrollTop=list.scrollHeight;const count=visible.length;const prior=lastSeen;if(!chatOpen&&prior!==null&&count>prior)$('unread').hidden=false;if(chatOpen){lastSeen=count;$('unread').hidden=true}const clearButton=$('clearChat');if(clearButton){clearButton.textContent=clearAfter?'Show history':'Clear view';clearButton.title=clearAfter?'Restore the last 16 hours of chat':'Hide messages on this device, keep Firebase history'}}
function render(){renderTiles();renderChat()}
function openChat(){
 chatOpen=true;
 $('chatPanel').classList.add('open');
 document.querySelector('.dashboard').classList.remove('chat-hidden');
 $('chatToggle').setAttribute('aria-expanded','true');
 $('chatToggle').setAttribute('aria-label','Hide team chat');
 $('chatToggle').title='Hide team chat';
 $('chatToggle').firstChild.textContent='✕';
 renderChat();
}
function closeChat(){
 chatOpen=false;
 $('chatPanel').classList.remove('open');
 document.querySelector('.dashboard').classList.add('chat-hidden');
 $('chatToggle').setAttribute('aria-expanded','false');
 $('chatToggle').setAttribute('aria-label','Show team chat');
 $('chatToggle').title='Show team chat';
 $('chatToggle').firstChild.textContent='💬';
}
function toggleChat(){chatOpen?closeChat():openChat()}
function renderChoices(){const root=$('requestChoices');root.replaceChildren();IDS.forEach((id,i)=>{const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(id);cb.onchange=()=>{if(cb.checked)selected.add(id);else selected.delete(id)};label.append(cb,document.createTextNode(' '+LABELS[i]));root.append(label)})}
// Ask for a station every time the webpage is loaded on a shared workstation.
// We may remember the last station as a hint, but never silently activate it.
function changeSender(){
 const identity=sender();const chosen=SENDERS.includes(identity);
 $('quick').classList.toggle('hidden',!chosen||!['Managers','52-Checkin'].includes(identity));
 if(chosen)localStorage.setItem('himes-cbt-sender',identity);
 $('mobileStation').value=chosen?identity:'';
 $('stationSelect').value=chosen?identity:'';
 $('stationPrompt').classList.toggle('selected',chosen);
 $('stationTitle').textContent=chosen?'✓ Station selected: '+identity:'👋 Select your section/room';
 $('stationInstructions').textContent=chosen?'Seat-update alerts and chat messages are now associated with '+identity+'. Change this selection when another proctor uses the device.':'Choose your section or room to receive the correct seat-count update alerts. This is also your chat name.';
 $('stationSelect').setAttribute('aria-invalid',String(!chosen));
 renderMobileAlertSettings();
 if(chosen)checkSectionRequests();
}
function selectStation(identity){if(!SENDERS.includes(identity))return;$('sender').value=identity;changeSender()}
function stationOptions(){
 return [new Option('Select section/room…',''),...SENDERS.map(x=>new Option(x,x))];
}
async function requestSelected(){if(!sender()){notify('Please select your section/room before sending a request.');$('stationSelect').focus();return}const ids=IDS.filter(id=>selected.has(id)&&sec(id).open);if(!ids.length){notify('Select at least one OPEN section.');return}const all=IDS.filter(id=>sec(id).open);const text=ids.length===all.length?'Please update seat counts for: ALL open sections.':'Please update seat counts for: '+ids.map(id=>LABELS[IDS.indexOf(id)]).join(', ')+'.';await run(async()=>{await setRequests(ids);await postMessage(sender(),text);await read()})}

// In-page alerts work with the website open. System notifications need an
// explicit permission grant, and on iOS require an installed Home Screen app.
let notificationRegistration=null;
async function prepareNotifications(){
 if(!('serviceWorker' in navigator))return null;
 try{
  notificationRegistration=notificationRegistration||await navigator.serviceWorker.register('./sw.js',{scope:'./'});
  return notificationRegistration;
 }catch(e){console.warn('Himes CBT service worker could not be registered:',e);return null}
}
async function enableMobileAlerts(){
 const status=$('mobileAlertStatus');
 if(!('Notification' in window)){
  status.textContent='System notifications are unavailable in this browser. In-page alerts will still work while the site is open.';
  return;
 }
 try{
  await prepareNotifications();
  const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
  if(permission==='granted')status.textContent='Device alerts enabled while this webpage can run. Closed/suspended apps require server push.';
  else if(permission==='denied')status.textContent='Notifications blocked. Enable them in your device settings; in-page alerts still work.';
  else status.textContent='Notification permission was not granted; in-page alerts still work.';
  const desk=$('desktopAlertStatus');if(desk)desk.textContent=status.textContent;
 }catch(e){status.textContent='Notifications unavailable: '+e.message}
}
function renderMobileAlertSettings(){
 const identity=sender();
 const watch=watchedSections(identity);
 if($('mobileStation'))$('mobileStation').value=identity;
 const current=$('watchSummary');
 if(current)current.textContent=watch.length?`Alerts for ${watch.map(id=>LABELS[IDS.indexOf(id)]).join(', ')}`:'No sections selected for alerts';
 const host=$('watchChoices');
 if(host){
  host.replaceChildren();
  IDS.forEach((id,i)=>{
   const label=document.createElement('label');
   const box=document.createElement('input');box.type='checkbox';box.checked=watch.includes(id);
   box.onchange=()=>{
    const chosen=new Set(watchedSections(identity));
    if(box.checked)chosen.add(id);else chosen.delete(id);
    watchedOverrides[identity]=IDS.filter(x=>chosen.has(x));
    localStorage.setItem(WATCH_KEY,JSON.stringify(watchedOverrides));
    renderMobileAlertSettings();checkSectionRequests();
   };
   label.append(box,document.createTextNode(' '+LABELS[i]));host.append(label);
  });
 }
 if($('mobileAlertStatus')){
  const has=('Notification' in window);
  $('mobileAlertStatus').textContent=!has?'In-page alerts available; this browser does not expose system notifications.':
   Notification.permission==='granted'?'Device notifications enabled while this app can run.':
   Notification.permission==='denied'?'System notifications blocked in device settings; in-page alerts still work.':
   'Enable notifications for alerts when you switch tabs. Background delivery depends on device support.';
 }
}
function showRequestBanner(ids){
 const label=ids.map(id=>LABELS[IDS.indexOf(id)]).join(', ');
 $('mobileRequestText').textContent=`Seat-count update requested for ${label}.`;
 $('mobileRequestBanner').classList.remove('hidden');
 $('mobileRequestOpen').onclick=()=>{
  $('mobileRequestBanner').classList.add('hidden');
  if(ids.length===1)openQuickEdit(ids[0]);else showEditor();
 };
}
async function showSystemAlert(ids){
 if(!('Notification' in window)||Notification.permission!=='granted')return;
 const body='Please update seat counts for: '+ids.map(id=>LABELS[IDS.indexOf(id)]).join(', ');
 try{
  const registration=await prepareNotifications();
  if(registration?.showNotification){
   await registration.showNotification('Himes CBT · Seat update requested',{
    body,icon:'icon-192.png',badge:'icon-192.png',tag:'himes-seat-request-'+sender(),
    data:{url:'./'},renotify:false,silent:true
   });
  }else if(!mobileDevice()){
   new Notification('Himes CBT · Seat update requested',{body,silent:true});
  }
 }catch(e){console.warn('Could not display system notification:',e)}
}
function checkSectionRequests(){
 const identity=sender();
 if(!SENDERS.includes(identity))return;
 const requested=[];
 for(const id of myPendingIds()){
  const stamped=String(data.requests?.[id]||'');
  const seenKey=identity+':'+id;
  if(!stamped||!Number.isFinite(Date.parse(stamped))||stamped===alertSeen[seenKey])continue;
  if(Number.isFinite(Date.parse(alertSeen[seenKey]||''))&&Date.parse(stamped)<=Date.parse(alertSeen[seenKey]))continue;
  alertSeen[seenKey]=stamped;requested.push(id);
 }
 if(!requested.length)return;
 localStorage.setItem(ALERT_SEEN_KEY,JSON.stringify(alertSeen));
 // Keep the page banner for visible, matching-station requests.
 // The desktop's tile and tab attention operate independently.
 if(document.visibilityState==='visible')showRequestBanner(requested);
 if(mobileDevice()&&typeof navigator.vibrate==='function'){
  // Browser vibration is independent of silent system notifications. Some
  // browsers suppress vibration when a page is backgrounded.
  try{navigator.vibrate(150)}catch{}
 }
 // On desktop, use a silent system notification primarily when the user
 // is away from this tab. On phones, ask for a system notification whenever
 // supported because the app may be minimized between polls.
 if(mobileDevice()||document.visibilityState!=='visible')void showSystemAlert(requested);
 updateAttention();
}
$('mobileRequestDismiss').onclick=()=>$('mobileRequestBanner').classList.add('hidden');
$('mobileStation').onchange=()=>selectStation($('mobileStation').value);
$('stationSelect').onchange=()=>selectStation($('stationSelect').value);
$('mobileEnableAlerts').onclick=enableMobileAlerts;
$('desktopEnableAlerts').onclick=enableMobileAlerts;
$('mobileWatchToggle').onclick=()=>{$('watchPanel').classList.toggle('hidden');renderMobileAlertSettings()};
$('mobileWatchClose').onclick=()=>$('watchPanel').classList.add('hidden');
void prepareNotifications();

async function wake(toggle){try{if(toggle){if(!('wakeLock' in navigator))throw Error('Wake Lock not supported');lock=await navigator.wakeLock.request('screen')}else{if(lock)await lock.release();lock=null}}catch(e){$('awake').checked=false;notify('Keep Screen Awake unavailable: '+e.message,true)}}
$('clearChat').onclick=()=>{
 const cleared=Number(localStorage.getItem(CHAT_CLEARED_KEY)||0);
 if(cleared){localStorage.removeItem(CHAT_CLEARED_KEY);renderChat();return}
 if(!confirm("Clear this device\'s visible chat? Messages remain in Firebase for 365 days and other devices are unaffected. You can restore the last 16 hours using Show history."))return;
 localStorage.setItem(CHAT_CLEARED_KEY,String(Date.now()));renderChat();
};
$('qrOpen').onclick=()=>{$('qrBackdrop').classList.remove('hidden')};
$('qrClose').onclick=()=>{$('qrBackdrop').classList.add('hidden')};
$('copyMobileUrl').onclick=async()=>{try{await navigator.clipboard.writeText(MOBILE_URL);$('copyMobileUrl').textContent='✓ Copied'}catch{$('copyMobileUrl').textContent='Select and copy the URL above'}};
$('qrBackdrop').onclick=e=>{if(e.target===$('qrBackdrop'))$('qrBackdrop').classList.add('hidden')};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('qrBackdrop').classList.contains('hidden'))$('qrBackdrop').classList.add('hidden')});
$('refresh').onclick=async()=>{
 const feedback=$('refreshFeedback');
 if(busy){feedback.textContent='Sync already running';return}
 $('refresh').disabled=true;
 $('refresh').textContent='⟳';
 feedback.textContent='Refreshing…';
 await run(async()=>{
  await read();
  feedback.textContent='✓ Refreshed '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit',second:'2-digit'});
 });
 if($('status').classList.contains('error'))feedback.textContent='Refresh failed — see error above';
 $('refresh').textContent='↻';
 $('refresh').disabled=false;
};$('resetCancel').onclick=cancelFourHourReset;
$('resetConfirm').onclick=confirmFourHourReset;
$('editClose').onclick=closeEditor;$('editCancel').onclick=closeEditor;$('save').onclick=saveEditor;$('chatToggle').onclick=toggleChat;$('chatClose').onclick=closeChat;
$('sender').replaceChildren(...stationOptions());$('mobileStation').replaceChildren(...stationOptions());$('stationSelect').replaceChildren(...stationOptions());$('sender').value='';$('mobileStation').value='';$('stationSelect').value='';$('sender').onchange=changeSender;changeSender();$('selectAll').onclick=()=>{selected=new Set(IDS);renderChoices()};$('selectNone').onclick=()=>{selected.clear();renderChoices()};$('quickSend').onclick=requestSelected;renderChoices();$('chatForm').onsubmit=e=>{e.preventDefault();const input=$('chatInput');const msg=input.value.trim();if(!msg)return;if(!sender()){notify('Please select your section/room before sending a message.');$('stationSelect').focus();return}run(async()=>{await postMessage(sender(),msg);input.value='';await read()})};$('awake').checked=localStorage.getItem('himes-cbt-screen-awake')!=='off';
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
 attentionTick=!attentionTick;updateAttention();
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
// Best-effort checks in background tabs: mobile OSs may suspend the page.
setInterval(()=>{if(LIVE&&!busy)run(read)},10000);
setInterval(pruneChatIfDue,CHAT_MAINTENANCE_MS);
// No automatic reset: only show a confirmation after four hours without a count update.
setInterval(checkFourHourReset,30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){checkFourHourReset();if(!busy)run(read)}updateAttention()});
// Remove messages from the visible chat after they age past 16 hours even
// when the browser is offline; archived backend messages are unaffected.
setInterval(()=>{if(!busy)renderChat()},60000);
})();
