'use strict';
const $=id=>document.getElementById(id), hide=(id,on)=>$(id).classList.toggle('hidden',!on);
const STAGES=['LINE','TWO LINES','HOUSE'];let db,auth,uid,room='',role='',roomData={},players={},tickets={},claims={},myTicket=null,autoTimer=null,processing=false,lastHandled='',localDabs={},lastGame=0,online=true;
function notice(t){$('notice').textContent=t;hide('notice',true)}
function rand(max){if(max<=0)throw Error('Invalid range');const lim=Math.floor(4294967296/max)*max;let a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=lim);return a[0]%max}
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const ranges=[[1,9],[10,19],[20,29],[30,39],[40,49],[50,59],[60,69],[70,79],[80,90]];
// Allocate each decade to six tickets; each ticket has 15 numbers, five per row.
// Standard UK 90-ball: 1-3 per column, 5 per row; varied valid column patterns.
function makeStrip(){
 for(let attempt=0;attempt<150;attempt++){
  const counts=Array.from({length:6},()=>Array(9).fill(0));
  const left=Array.from({length:6},()=>[4,4,1]);
  const sizes=ranges.map(([a,b])=>b-a+1);
  function allocate(c){
   if(c===9)return left.every(x=>x.every(v=>v===0));
   const candidates=[];
   function enumerate(t,remain,arr){
    if(t===6){if(remain===0)candidates.push(arr.slice());return}
    for(const n of shuffle([1,2,3])){
     if(left[t][n-1]===0||remain-n<6-t-1||remain-n>3*(6-t-1))continue;
     arr.push(n);enumerate(t+1,remain-n,arr);arr.pop();
    }
   }
   enumerate(0,sizes[c],[]);shuffle(candidates);
   for(const pattern of candidates){
    pattern.forEach((n,t)=>{counts[t][c]=n;left[t][n-1]--});
    if(allocate(c+1))return true;
    pattern.forEach((n,t)=>{left[t][n-1]++;counts[t][c]=0});
   }
   return false;
  }
  if(!allocate(0))continue;
  // Exchange column occupancies between tickets while retaining each column's
  // six-ticket total and each ticket's 15 numbers. Allows valid varied patterns.
  for(let swap=0,limit=1+rand(7);swap<limit;swap++){
   const t=rand(6),u=(t+1+rand(5))%6,c=rand(9),d=(c+1+rand(8))%9;
   const a=counts[t][c],b=counts[u][c],x=counts[t][d],y=counts[u][d];
   if(a===b||x===y||a+x!==b+y||a===y)continue;
   counts[t][c]=b;counts[u][c]=a;counts[t][d]=y;counts[u][d]=x;
  }
  const cols=Array.from({length:6},()=>Array.from({length:9},()=>[]));
  for(let c=0;c<9;c++){
   const nums=shuffle(Array.from({length:sizes[c]},(_,i)=>ranges[c][0]+i));let k=0;
   for(let t=0;t<6;t++){cols[t][c]=nums.slice(k,k+counts[t][c]).sort((a,b)=>a-b);k+=counts[t][c]}
  }
  const tickets=[];let valid=true;
  for(let t=0;t<6;t++){
   const grid=Array.from({length:3},()=>Array(9).fill(0)),rowCount=[0,0,0];
   function place(c){
    if(c===9)return rowCount.every(n=>n===5);
    const ns=cols[t][c];const masks=ns.length===1?[[0],[1],[2]]:ns.length===2?[[0,1],[0,2],[1,2]]:[[0,1,2]];
    for(const rows of shuffle(masks)){
     if(rows.some(r=>rowCount[r]>=5))continue;
     rows.forEach((r,i)=>{grid[r][c]=ns[i];rowCount[r]++});
     if(place(c+1))return true;
     rows.forEach(r=>{grid[r][c]=0;rowCount[r]--});
    }return false;
   }
   if(!place(0)){valid=false;break}tickets.push(grid);
  }
  if(valid&&tickets.every(validateTicket))return tickets;
 }
 throw Error('Unable to generate valid six-ticket strip; please retry');
}
function validateTicket(g){
 if(!Array.isArray(g)||g.length!==3||!g.every(r=>Array.isArray(r)&&r.length===9&&r.filter(Boolean).length===5))return false;
 const counts=Array.from({length:9},(_,c)=>g.filter(r=>r[c]).length);
 if(counts.some(n=>n<1||n>3))return false;
 const nums=g.flat().filter(Boolean);if(new Set(nums).size!==15)return false;
 return g.every(r=>r.every((n,c)=>!n||(n>=ranges[c][0]&&n<=ranges[c][1])))&&
  counts.every((_,c)=>{const a=g.map(r=>r[c]).filter(Boolean);return a.every((n,i)=>i===0||a[i-1]<n)});
}
function validClaim(ticket,history,stage){const called=new Set(history),complete=ticket.map(row=>row.filter(Boolean).every(n=>called.has(n))),needed=stage===0?1:stage===1?2:3;return {valid:complete.filter(Boolean).length>=needed,missing:ticket.flat().filter(n=>n&&!called.has(n)),complete}}
function cleanName(s){return s.trim().replace(/[<>]/g,'').slice(0,20)}
const CALLS={"1": "Kelly's Eye", "2": "One Little Duck", "3": "Cup of Tea", "4": "Knock at the Door", "5": "Man Alive", "6": "Half a Dozen", "7": "Lucky Seven", "8": "Garden Gate", "9": "Doctor's Orders", "10": "Prime Minister's Den", "11": "Legs Eleven", "12": "One Dozen", "13": "Unlucky for Some", "14": "Valentine's Day", "15": "Young and Keen", "16": "Sweet Sixteen", "17": "Dancing Queen", "18": "Coming of Age", "19": "Goodbye Teens", "20": "One Score", "21": "Key of the Door", "22": "Two Little Ducks", "23": "Thee and Me", "24": "Two Dozen", "25": "Duck and Dive", "26": "Pick and Mix", "27": "Gateway to Heaven", "28": "Overweight", "29": "Rise and Shine", "30": "Dirty Gertie", "31": "Get Up and Run", "32": "Buckle My Shoe", "33": "All the Threes", "34": "Ask for More", "35": "Jump and Jive", "36": "Three Dozen", "37": "More than Eleven", "38": "Christmas Cake", "39": "39 Steps", "40": "Life Begins", "41": "Time for Fun", "42": "Winnie the Pooh", "43": "Down on Your Knees", "44": "Droopy Drawers", "45": "Halfway There", "46": "Up to Tricks", "47": "Four and Seven", "48": "Four Dozen", "49": "PC", "50": "Half a Century", "51": "Tweak of the Thumb", "52": "Weeks in a Year", "53": "Stuck in the Tree", "54": "Clean the Floor", "55": "Snakes Alive", "56": "Was She Worth It?", "57": "Heinz Varieties", "58": "Make Them Wait", "59": "Brighton Line", "60": "Five Dozen", "61": "Baker's Bun", "62": "Tickety-Boo", "63": "Tickle Me 63", "64": "Almost Retired", "65": "Old Age Pension", "66": "Clickety Click", "67": "Made in Heaven", "68": "Saving Grace", "69": "Either Way Up", "70": "Three Score and Ten", "71": "Bang on the Drum", "72": "Six Dozen", "73": "Queen Bee", "74": "Hit the Floor", "75": "Strive and Strive", "76": "Trombones", "77": "Sunset Strip", "78": "Heaven's Gate", "79": "One More Time", "80": "Four Score", "81": "Stop and Run", "82": "Straight On Through", "83": "Time for Tea", "84": "Seven Dozen", "85": "Staying Alive", "86": "Between the Sticks", "87": "Torquay in Devon", "88": "Two Fat Ladies", "89": "Nearly There", "90": "Top of the Shop"};
function say(n){if(!$('voice').checked||!('speechSynthesis'in window))return;try{speechSynthesis.cancel();let u=new SpeechSynthesisUtterance($('delay').value!=='0'&&$('callStyle').value==='traditional'?CALLS[n]+', '+n:String(n));u.lang='en-GB';speechSynthesis.speak(u)}catch(e){}}
function revealedHistory(g){const h=g.history||[];return h.slice(0,Math.max(0,Math.min(h.length,Number(g.revealedCount??0))))}
function gamePath(p=''){return 'rooms/'+room+(p?'/'+p:'')}
async function startFirebase(){const cfg=window.BINGO_FIREBASE||{};if(!cfg.apiKey||!cfg.databaseURL||!cfg.projectId){$('configStatus').textContent='Firebase not configured yet. Complete firebase-config.js and publish via HTTPS.';return false}
 if(typeof firebase==='undefined'){ $('configStatus').textContent='Firebase libraries did not load. Check internet access.';return false}
 try{firebase.initializeApp(cfg);db=firebase.database();auth=firebase.auth();await auth.signInAnonymously();uid=auth.currentUser.uid;$('configStatus').textContent='Connected to Firebase. Choose Host or Join.';db.ref('.info/connected').on('value',s=>{online=!!s.val();if(role==='host'&&!online)stopAuto();if(role)notice(online?'Connected':'Connection lost. Calling and claims are paused.')});return true}catch(e){$('configStatus').textContent='Firebase setup error: '+e.message;return false}}
const ready=startFirebase();
$('joinMode').onclick=()=>hide('joinForm',true);
$('createRoom').onclick=async()=>{if(!await ready||!db){notice('Still connecting to Firebase');return}try{const hostName=cleanName($('hostName').value);if($('hostPlaying').checked&&!hostName){notice('Enter your name to play as host');return}hostIsPlaying=$('hostPlaying').checked;hostDisplayName=hostName||'Host';if(window.refreshHostTabs)refreshHostTabs();room=String(rand(900000)+100000);const r=db.ref(gamePath());gameMode='standard';tournamentLength=10;hostSelection=1;$('hostNextQty').value=String(hostSelection);const initial={mode:gameMode,tournamentLength,tournament:{ended:false,gameNumber:0,balances:{},prizes:{}},owner:uid,game:{epoch:0,history:[],revealedCount:0,pool:Array.from({length:90},(_,i)=>i+1),stage:0,paused:false,finished:false},created:firebase.database.ServerValue.TIMESTAMP};const result=await r.transaction(current=>current===null?initial:undefined);if(!result.committed){notice('Room code collision; press Host again');return}role='host';if(hostIsPlaying)await db.ref(gamePath('joins/'+uid)).set({name:hostDisplayName,requested:hostSelection,confirmed:0,joined:firebase.database.ServerValue.TIMESTAMP});hide('setup',false);hide('host',true);$('hostCode').textContent=room;subscribeHost()}catch(e){notice(e.message)}};
$('joinButton').onclick=async()=>{if(!await ready||!db){notice('Still connecting to Firebase; please try Join again.');return}const name=cleanName($('nickname').value),code=$('joinCode').value.trim();if(!name||!/^[0-9]{6}$/.test(code)){notice('Enter a nickname and six-digit code');return}room=code;try{const snap=await db.ref(gamePath('owner')).once('value');if(!snap.exists())throw Error('Room not found');await db.ref(gamePath('joins/'+uid)).set({name,requested:1,confirmed:0,joined:firebase.database.ServerValue.TIMESTAMP});role='player';hide('setup',false);hide('player',true);$('playerName').textContent=name;$('playerCode').textContent=room;$('playerQty').value='1';subscribePlayer()}catch(e){notice(e.message)}};
function subscribeHost(){subscribeTournament();db.ref(gamePath('game')).on('value',s=>{roomData=s.val()||{};catchUpDabs();renderHost();renderHostTicket();renderTicketNav();renderWinners()});db.ref(gamePath('tickets')).on('value',s=>{tickets=s.val()||{};myTicket=hostIsPlaying?(tickets[uid]||null):null;allMyTickets=normalizeTickets(myTicket);if(myTicket&&lastGame!==myTicket.epoch){lastGame=myTicket.epoch;localDabs={};ticketIndex=0}if(autoDab)queueMicrotask(catchUpDabs);renderHost();renderHostTicket();renderTicketNav()});db.ref(gamePath('winners')).on('value',s=>{winnerData=s.val()||{};renderWinners()});db.ref(gamePath('dabs/'+uid)).on('value',s=>{const d=s.val();if(role==='host'&&d&&d.epoch===lastGame)localDabs=d.marks||{};renderHostTicket()});db.ref(gamePath('claims')).on('value',s=>{claims=s.val()||{};handleClaims().catch(e=>notice(e.message))});}
let assigning=false, ticketBank=[],hostIsPlaying=false,hostDisplayName='Host',winnerData={},revealNumber=null,revealTimer=null;
async function allocateTickets(){if(assigning||!role||role!=='host')return;assigning=true;try{const current=(await db.ref(gamePath('tickets')).once('value')).val()||{};const fresh=Object.keys(players).filter(id=>!current[id]);if(!fresh.length)return;const used=new Set(Object.values(current).map(x=>JSON.stringify(x.grid)));for(const id of fresh){if(!ticketBank.length)ticketBank=makeStrip();let grid=ticketBank.pop();while(used.has(JSON.stringify(grid))){if(!ticketBank.length)ticketBank=makeStrip();grid=ticketBank.pop()}used.add(JSON.stringify(grid));await db.ref(gamePath('tickets/'+id)).set({grid,epoch:roomData.epoch||1})}}finally{assigning=false}}
function renderHost(){if(role!=='host')return;const g=roomData||{},h=revealedHistory(g);const latest=h.length?h[h.length-1]:null;const visible=latest;$('hostBall').textContent=visible||'?';$('hostCurrentBall').textContent=visible||'?';$('hostPhrase').textContent=visible?CALLS[visible]:'Ready to play?';$('calledCount').textContent=h.length;$('remainingCount').textContent=90-h.length;$('callHistory').replaceChildren(...h.slice().reverse().map(n=>{const s=document.createElement('span');s.className='historyChip';s.textContent=n;return s}));$('hostStage').textContent=STAGES[g.stage||0]||'FINISHED';$('hostStatus').textContent=!online?'Offline: calling paused':g.finished?'Game complete':g.paused?'Claim under review / paused':h.length+' called · '+(90-h.length)+' remaining';$('playerCount').textContent=Object.keys(players).length;$('playersList').replaceChildren(...Object.entries(players).map(([id,p])=>{const d=document.createElement('div');d.className='player';d.textContent=p.name+(tickets[id]?' · Ticket allocated':' · Waiting for ticket');return d}));$('hostBoard').replaceChildren(...Array.from({length:90},(_,i)=>{const d=document.createElement('span');d.textContent=i+1;if(h.includes(i+1))d.className='hit';if(h.at(-1)===i+1)d.classList.add('latest');return d}));$('draw').disabled=!!revealNumber||!online||!g.epoch||g.paused||g.finished||h.length===90;$('auto').disabled=!!revealNumber||!online||!g.epoch||g.paused||g.finished||h.length===90;$('pause').textContent=g.paused?'Resume':'Pause';}
async function updateGame(patch){if(!online)throw Error('Host offline');const updates={};for(const [k,v] of Object.entries(patch))updates[gamePath('game/'+k)]=v;await db.ref().update(updates)}
let drawBusy=false;
async function draw(){if(drawBusy||!online||role!=='host'||roomData.paused||roomData.finished)return;drawBusy=true;try{let drawn=null;await db.ref(gamePath('game')).transaction(g=>{if(!g||g.paused||g.finished||!Array.isArray(g.pool)||!g.pool.length)return;const pool=shuffle(g.pool.slice());drawn=pool.pop();g.pool=pool;g.history=(g.history||[]).concat(drawn);g.revealedCount=Number(g.revealedCount||0);return g});if(drawn!==null){revealNumber=drawn;renderHost();revealBall(drawn)}}catch(e){notice('Draw failed: '+e.message);stopAuto()}finally{drawBusy=false}}
let reelInterval=null,reelEnd=null;
function clearReel(){if(reelInterval!==null)clearInterval(reelInterval);if(reelEnd!==null)clearTimeout(reelEnd);reelInterval=reelEnd=null;$('ballReel').classList.add('hidden')}
function revealBall(n){
 clearReel();if(revealTimer){clearTimeout(revealTimer);revealTimer=null}
 const finish=async()=>{try{await db.ref(gamePath('game')).transaction(g=>{if(!g||!g.history)return;const i=Number(g.revealedCount||0);if(g.history[i]!==n)return;g.revealedCount=i+1;return g});}catch(e){notice('Reveal failed: '+e.message);stopAuto();return}revealNumber=null;clearReel();renderHost();say(n)};
 if($('delay').value==='0'||!$('animations').checked||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return}
 const overlay=$('ballReel');overlay.classList.remove('hidden');let i=0;
 const options=(roomData.pool||[]).filter(v=>v!==n);
 reelInterval=setInterval(()=>{overlay.textContent=options.length?options[(i++*7)%options.length]:n},75);
 revealTimer=setTimeout(()=>{clearInterval(reelInterval);reelInterval=null;overlay.textContent=n;revealTimer=setTimeout(finish,350)},650);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearReel();stopAuto()}});
function stopAuto(){if(autoTimer!==null){clearTimeout(autoTimer);autoTimer=null}$('auto').textContent='Start Auto'}
$('draw').onclick=draw;$('auto').onclick=()=>{if(autoTimer!==null){stopAuto();return}if(!online||!roomData.epoch||roomData.paused||roomData.finished)return;draw();scheduleAuto();$('auto').textContent='Stop Auto'};$('pause').onclick=()=>{stopAuto();updateGame({paused:!roomData.paused}).catch(e=>notice(e.message))};
$('newGame').onclick=async()=>{
 if(gameLock||role!=='host'||!online)return;gameLock=true;
 try{
 const current=(await db.ref(gamePath()).once('value')).val()||{};
 const mode=current.mode||'standard',tr=current.tournament||{},length=Number(current.tournamentLength)||0;
 if(mode==='tournament'&&(tr.ended||(length>0&&(tr.gameNumber||0)>=length))){notice('Tournament ended. Use Change Mode / New Tournament to restart in this room.');return}
 if(current.game&&current.game.epoch>0&&!current.game.finished){notice('Finish the current game before starting another.');return}
 const joined=current.joins||{},ids=Object.keys(joined),up={},next=(current.game?.epoch||0)+1;
 if(!ids.length){notice('No players have joined');return}
 if(ids.some(id=>joined[id].confirmed!==next)){notice('All players must confirm tickets for game '+next);return}
 const qty=Object.fromEntries(ids.map(id=>[id,Math.max(0,Math.min(3,Number(joined[id].requested)||0))]));
 const count=Object.values(qty).reduce((a,b)=>a+b,0);if(!count){notice('At least one ticket is required');return}
 if(!confirm('Start game '+next+' with '+count+' tickets across '+ids.length+' players?'))return;
 const balances={...(tr.balances||{})};const start=length>0?length*15:0;
 if(mode==='tournament')for(const id of ids){if(!(id in balances))balances[id]=start;
 const allowance=length===0?15:0,cost=qty[id]*5;
 if(balances[id]+allowance<cost)throw Error((joined[id].name||'Player')+' cannot afford tickets');
 balances[id]+=allowance-cost;
 }
 const bank=[];while(bank.length<count)bank.push(...makeStrip());shuffle(bank);
 let offset=0;const allocations={};for(const id of ids){const grids=bank.slice(offset,offset+qty[id]);offset+=qty[id];allocations[id]={epoch:next,grids};}
 const pot=mode==='tournament'?count*5:0,prizes={0:Math.floor(pot*.2),1:Math.floor(pot*.3)};prizes[2]=pot-prizes[0]-prizes[1];
 up[gamePath('gameRollback')]={epoch:next,previousEpoch:Number(current.game?.epoch||0),tournament:tr};
 up[gamePath('game')]={epoch:next,history:[],revealedCount:0,pool:Array.from({length:90},(_,i)=>i+1),stage:0,paused:false,finished:false};
 up[gamePath('tickets')]=allocations;up[gamePath('winners')]=null;up[gamePath('dabs')]=null;up[gamePath('claims')]=null;up[gamePath('results')]=null;
 up[gamePath('tournament')]={...tr,gameNumber:next,balances,prizes,pot,ended:false};
 await db.ref().update(up);stopAuto();clearReel();ticketIndex=0;notice('Game '+next+' started: '+count+' tickets');
 }catch(e){notice('New Game: '+e.message)}finally{gameLock=false}
};
$('endGame').onclick=async()=>{
 if(role!=='host'||!online||gameLock)return;
 if(!roomData.epoch||roomData.finished){notice('No active game to cancel.');return}
 if(!confirm('Cancel this game completely? All ticket costs, allowances, points won and results will be reversed. This game will not count.'))return;
 gameLock=true;stopAuto();clearReel();if(revealTimer){clearTimeout(revealTimer);revealTimer=null}revealNumber=null;
 if('speechSynthesis' in window)try{speechSynthesis.cancel()}catch(e){}
 try{
 const snapshot=(await db.ref(gamePath()).once('value')).val()||{};
 const rollback=snapshot.gameRollback;
 if(!rollback||Number(rollback.epoch)!==Number(snapshot.game?.epoch))throw Error('No matching pre-game snapshot; cancellation refused to protect points.');
 const prior=Number(rollback.previousEpoch||0),updates={};
 updates[gamePath('game')]={epoch:prior,history:[],revealedCount:0,pool:Array.from({length:90},(_,i)=>i+1),stage:0,paused:false,finished:prior>0};
 updates[gamePath('tournament')]=rollback.tournament||{ended:false,gameNumber:0,balances:{},prizes:{},pot:0};
 for(const key of ['tickets','dabs','claims','results','winners','gameRollback'])updates[gamePath(key)]=null;
 for(const id of Object.keys(snapshot.joins||{}))updates[gamePath('joins/'+id+'/confirmed')]=0;
 await db.ref().update(updates);localDabs={};allMyTickets=[];myTicket=null;ticketIndex=0;notice('Game cancelled. Previous points restored. Everyone must confirm tickets again.');
 }catch(e){notice('End Game: '+e.message)}finally{gameLock=false}
};
$('endTournament').onclick=async()=>{if(!confirm('End this tournament?'))return;await db.ref(gamePath('tournament/ended')).set(true)};

function subscribePlayer(){subscribeTournament();db.ref(gamePath('game')).on('value',s=>{roomData=s.val()||{};catchUpDabs();renderPlayer();renderWinners()});db.ref(gamePath('tickets/'+uid)).on('value',s=>{myTicket=s.val()||null;allMyTickets=normalizeTickets(myTicket);if(myTicket&&lastGame!==myTicket.epoch){lastGame=myTicket.epoch;localDabs={};ticketIndex=0;}if(autoDab)queueMicrotask(catchUpDabs);renderPlayer();renderTicketNav()});db.ref(gamePath('dabs/'+uid)).on('value',s=>{const d=s.val();if(d&&d.epoch===lastGame)localDabs=d.marks||{};renderPlayer();renderTicketNav()});db.ref(gamePath('winners')).on('value',s=>{winnerData=s.val()||{};renderWinners()});db.ref(gamePath('results/'+uid)).on('value',s=>{const x=s.val();if(x&&x.epoch===roomData.epoch)notice(x.message)})}
function renderPlayer(){if(role!=='player')return;const g=roomData||{},h=revealedHistory(g),stage=g.stage||0;$('playerBall').textContent=h.length?h[h.length-1]:'?';$('playerStage').textContent=STAGES[stage]||'FINISHED';$('claim').textContent=(STAGES[stage]||'GAME OVER')+'!';$('claim').disabled=!online||!myTicket||!allMyTickets.length||!g.epoch||myTicket.epoch!==g.epoch||g.paused||g.finished||(g.history||[]).length!==revealedHistory(g).length;
 $('playerStatus').textContent=!online?'Offline: dabs remain available, claims paused':!myTicket?'Waiting for host to press New Game':g.finished?'Game complete':g.paused?'Claim under review':h.length+' balls called · '+(90-h.length)+' remaining';
 const grid=allMyTickets[ticketIndex];if(!grid||!validateTicket(grid)){$('ticket').replaceChildren();renderTicketNav();return}const nodes=[];grid.forEach(row=>row.forEach(n=>{const b=document.createElement(n?'button':'div');b.className='cell'+(!n?' blank':localDabs[ticketIndex+':'+n]?' dab':'');if(n){b.type='button';b.textContent=n;b.setAttribute('aria-pressed',localDabs[ticketIndex+':'+n]?'true':'false');b.onclick=()=>{localDabs[ticketIndex+':'+n]=!localDabs[ticketIndex+':'+n];renderPlayer();if(online)db.ref(gamePath('dabs/'+uid)).set({epoch:lastGame,marks:{...localDabs,_ready:true}}).catch(e=>notice(e.message))}}nodes.push(b)}));$('ticket').replaceChildren(...nodes);renderTicketNav()}
$('claim').onclick=async()=>{if(!online||!myTicket||roomData.paused||roomData.finished)return;try{const ref=db.ref(gamePath('claims/'+uid));await ref.set({epoch:roomData.epoch,stage:roomData.stage||0,ticketIndex,at:firebase.database.ServerValue.TIMESTAMP,nonce:Date.now()});notice('Claim sent. Waiting for host validation.')}catch(e){notice(e.message)}};
let reviewing=null;
let gameMode='standard', tournamentLength=10, tournament={}, selections={},ticketIndex=0,autoDab=false, allMyTickets=[], activeSelectionEpoch=0, hostSelection=1, gameLock=false;
async function handleClaims(){if(role!=='host'||reviewing||!online)return;const g=roomData||{};const entries=Object.entries(claims).filter(([id,c])=>c&&c.epoch===g.epoch&&c.stage===g.stage&&tickets[id]&&players[id]).sort((a,b)=>(a[1].at||0)-(b[1].at||0)||a[0].localeCompare(b[0]));if(!entries.length)return;
 for(const [id,c] of entries){if(reviewing)return;const check=validClaim((tickets[id].grids||[tickets[id].grid])[Math.max(0,Math.min(Number(c.ticketIndex)||0,(tickets[id].grids||[tickets[id].grid]).length-1))],revealedHistory(g),g.stage||0);if(!check.valid){await db.ref().update({[gamePath('claims/'+id)]:null,[gamePath('results/'+id)]:{epoch:g.epoch,message:'Invalid '+STAGES[g.stage||0]+' claim. Uncalled ticket numbers: '+check.missing.join(', ')}});continue}
 reviewing={id,check,claim:c};stopAuto();await updateGame({paused:true});$('claimDetail').textContent=(players[id].name||'Player')+' has a VALID '+STAGES[g.stage||0]+' claim. Completed rows: '+check.complete.map((v,i)=>v?i+1:null).filter(Boolean).join(', ');hide('hostClaim',true);$('accept').disabled=false;return}}
$('accept').onclick=async()=>{if(!reviewing)return;const id=reviewing.id;try{const stage=roomData.stage||0,finish=stage===2;const award=gameMode==='tournament'?Number(tournament.prizes?.[stage]||0):0;const scoreUpdates=gameMode==='tournament'?{[gamePath('tournament/balances/'+id)]:(Number(tournament.balances?.[id])||0)+award}:{};await db.ref().update({...scoreUpdates,[gamePath('game/stage')]:finish?3:stage+1,[gamePath('game/paused')]:finish,[gamePath('game/finished')]:finish,[gamePath('claims')]:null,[gamePath('winners/'+stage)]:{name:players[id].name||'Player',uid:id,epoch:roomData.epoch},[gamePath('results/'+id)]:{epoch:roomData.epoch,message:'Congratulations! Your '+STAGES[stage]+' claim was accepted.'}});reviewing=null;hide('hostClaim',false);notice(finish?'Full House! Game complete.':'Winner accepted. Next prize: '+STAGES[stage+1])}catch(e){notice(e.message)}};
$('reject').onclick=async()=>{if(!reviewing)return;const id=reviewing.id;try{await db.ref().update({[gamePath('claims/'+id)]:null,[gamePath('results/'+id)]:{epoch:roomData.epoch,message:'Host rejected the claim.'},[gamePath('game/paused')]:false});reviewing=null;hide('hostClaim',false);handleClaims()}catch(e){notice(e.message)}};

// V3.3 six-screen dot navigation and swipe.
(function initHostTabs(){
 const tabs=Array.from(document.querySelectorAll('[data-host-tab]'));
 const views=Array.from(document.querySelectorAll('[data-host-view]'));
 let active='caller',x0=null,y0=null;
 function show(key){if(key==='ticket'&&!hostIsPlaying)return;
  active=key;tabs.forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.hostTab===key));b.hidden=b.dataset.hostTab==='ticket'&&!hostIsPlaying});
  views.forEach(v=>v.classList.toggle('hidden',v.dataset.hostView!==key));
 }
 tabs.forEach(b=>b.addEventListener('click',()=>show(b.dataset.hostTab)));
 const host=$('host');host.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
 host.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;y0=null;
 if(Math.abs(dx)<65||Math.abs(dx)<Math.abs(dy)*1.5)return;
 const keys=tabs.filter(b=>b.dataset.hostTab!=='ticket'||hostIsPlaying).map(b=>b.dataset.hostTab);
 const i=keys.indexOf(active);show(keys[Math.max(0,Math.min(keys.length-1,i+(dx<0?1:-1)))])},{passive:true});
 window.refreshHostTabs=()=>show(active);show('caller');
})();
function renderWinners(){document.querySelectorAll('[data-winners]').forEach(el=>{
 el.replaceChildren(...['LINE','TWO LINES','HOUSE'].map((label,i)=>{
 const d=document.createElement('div'),w=winnerData[i];d.className='winnerRow';d.textContent=label+': '+(w&&w.epoch===roomData.epoch?w.name:'Awaiting winner');return d;
 }));});}
function renderHostTicket(){if(role!=='host')return;
 const area=$('hostTicket'),g=roomData||{},t=myTicket&&myTicket.epoch===g.epoch?myTicket:null;
 $('hostTicketStatus').textContent=!hostIsPlaying?'Host not playing':!t?'Waiting for New Game':'Ticket for '+hostDisplayName;
 $('hostTicketClaim').disabled=!online||!t||!allMyTickets.length||g.paused||g.finished||(g.history||[]).length!==revealedHistory(g).length;
 $('hostTicketClaim').textContent=(STAGES[g.stage||0]||'GAME OVER')+'!';
 if(!t||!allMyTickets.length){area.replaceChildren();return}
 const nodes=[];allMyTickets[ticketIndex].forEach(row=>row.forEach(n=>{
 const b=document.createElement(n?'button':'div');b.className='cell'+(!n?' blank':localDabs[ticketIndex+':'+n]?' dab':'');
 if(n){b.type='button';b.textContent=n;b.setAttribute('aria-pressed',String(!!localDabs[ticketIndex+':'+n]));b.addEventListener('click',()=>{localDabs[ticketIndex+':'+n]=!localDabs[ticketIndex+':'+n];renderHostTicket();if(online)db.ref(gamePath('dabs/'+uid)).set({epoch:lastGame,marks:{...localDabs,_ready:true}}).catch(e=>notice(e.message))})}nodes.push(b);
 }));area.replaceChildren(...nodes);renderTicketNav();
}
$('hostTicketClaim').addEventListener('click',async()=>{
 if(!hostIsPlaying||!myTicket||myTicket.epoch!==roomData.epoch||roomData.paused||roomData.finished)return;
 try{await db.ref(gamePath('claims/'+uid)).set({epoch:roomData.epoch,stage:roomData.stage||0,ticketIndex,at:firebase.database.ServerValue.TIMESTAMP,nonce:Date.now()});notice('Your claim submitted for normal host review.')}catch(e){notice(e.message)}
});

// V3.5 invitation link: room code is a convenience, never an authentication token.
(function initInvitations(){
 const code=new URLSearchParams(window.location.search).get('room');
 if(code&&/^[0-9]{6}$/.test(code)){
  $('joinCode').value=code;
  hide('joinForm',true);
  const note=document.createElement('p');note.className='status';note.textContent='Invitation received for room '+code+'. Enter your name, then tap Join room.';
  $('joinForm').prepend(note);
 }
 function invite(){const code=$('hostCode').textContent.trim();if(!/^[0-9]{6}$/.test(code))throw Error('Create a room first');
  const url=new URL(window.location.href);url.search='';url.hash='';url.searchParams.set('room',code);
  return "🎱 You're invited to Andy's Bouncing Balls!\nJoin my 90-ball bingo room: "+code+"\n"+url.toString()+"\nEnter your name and tap Join room.";
 }
 $('shareWhatsApp').addEventListener('click',()=>{try{const message=invite();window.open('https://api.whatsapp.com/send?text='+encodeURIComponent(message),'_blank','noopener,noreferrer')}catch(e){notice(e.message)}});
 $('copyInvite').addEventListener('click',async()=>{try{const message=invite();if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(message)}else{const t=document.createElement('textarea');t.value=message;document.body.append(t);t.select();if(!document.execCommand('copy'))throw Error('Clipboard unavailable');t.remove()}notice('Invitation copied')}catch(e){notice('Copy failed: '+e.message)}});
})();

function scheduleAuto(){if(autoTimer!==null)clearTimeout(autoTimer);
 const v=Number($('delay').value);const ms=v===0?500:Math.max(1000,Math.min(10000,v*1000));
 autoTimer=setTimeout(async()=>{
  if(!online||!roomData.epoch||roomData.paused||roomData.finished||(roomData.history||[]).length>=90){stopAuto();return}
  if(revealNumber){scheduleAuto();return}
  await draw();if(autoTimer!==null)scheduleAuto();
 },ms);
}
(function initInterval(){const slider=$('delay'),out=$('delayValue');
 try{const v=Number(localStorage.getItem('bingoCallInterval'));if(Number.isInteger(v)&&v>=0&&v<=10)slider.value=String(v)}catch(e){}
 function update(){out.textContent=slider.value==='0'?'Fast (0.5 sec)':slider.value+' seconds';try{localStorage.setItem('bingoCallInterval',slider.value)}catch(e){}}
 slider.addEventListener('input',update);slider.value='5';update();
})();

function subscribeTournament(){
 db.ref(gamePath('mode')).on('value',s=>{gameMode=s.val()||'standard';if(role==='host'){$('nextRoomMode').value=gameMode;$('roomMode').value=gameMode;}renderTournament()});
 db.ref(gamePath('tournamentLength')).on('value',s=>{tournamentLength=Number(s.val())||0;if(role==='host')$('roomLength').value=String(tournamentLength);renderTournament()});
 db.ref(gamePath('tournament')).on('value',s=>{tournament=s.val()||{};renderTournament()});
 db.ref(gamePath('joins')).on('value',s=>{players=s.val()||{};renderTournament();renderHost()});
}
function renderTournament(){
 document.querySelectorAll('[data-tournament-panel]').forEach(p=>{p.hidden=gameMode!=='tournament';if(gameMode!=='tournament')return;
 const n=tournament.gameNumber||0,balances=tournament.balances||{};
 p.querySelector('[data-tournament-info]').textContent='Game '+n+'/'+(tournamentLength||'Unlimited')+' · Pot '+(tournament.pot||0)+' points'+(tournament.ended?' · ENDED':'');
 const rows=Object.entries(players).map(([id,v])=>({name:v.name||'Player',points:Number(balances[id]??(tournamentLength*15))})).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
 p.querySelector('[data-leaderboard]').replaceChildren(...rows.map((v,i)=>{const d=document.createElement('div');d.className='leaderRow';d.textContent=(i+1)+'. '+v.name+' · '+v.points+' points';return d}));
 });
   document.querySelectorAll('[data-tournament-setup]').forEach(el=>el.classList.toggle('hidden',gameMode!=='tournament'));
   $('endTournament').hidden=gameMode!=='tournament'||!!tournament.ended;$('newTournament').hidden=false;
}
async function confirmSelection(isHost){
 if(!online||!room)return;
 const id=isHost?'hostNextQty':'playerQty',status=isHost?'hostConfirmStatus':'confirmStatus';
 const qty=Number($(id).value),next=(roomData.epoch||0)+1;
 if(!Number.isInteger(qty)||qty<0||qty>3)return;
 const current=players[uid];if(!current){notice('Not registered in this room');return}
 const balance=Number(tournament.balances?.[uid]??(tournamentLength*15));
 if(gameMode==='tournament'&&balance+(tournamentLength===0?15:0)<qty*5){notice('Insufficient points');return}
 await db.ref(gamePath('joins/'+uid)).update({requested:qty,confirmed:next});
 $(status).textContent='Confirmed '+qty+' tickets for game '+next;
}
$('confirmTickets').onclick=()=>confirmSelection(false).catch(e=>notice(e.message));
$('hostConfirmTickets').onclick=()=>confirmSelection(true).catch(e=>notice(e.message));
function renderTicketNav(){
 const area=$(role==='host'?'hostTicket':'ticket');const panel=area.parentElement;
 const dots=panel.querySelector('[data-ticket-dots]');if(!dots)return;
 if(ticketIndex>=allMyTickets.length)ticketIndex=Math.max(0,allMyTickets.length-1);
 const counter=panel.querySelector('[data-ticket-counter]');
 counter.textContent=allMyTickets.length?'Ticket '+(ticketIndex+1)+' of '+allMyTickets.length:'Waiting for tickets';
 dots.replaceChildren(...allMyTickets.map((_,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Ticket '+(i+1));b.textContent=String(i+1);b.setAttribute('aria-pressed',String(ticketIndex===i));b.onclick=()=>{ticketIndex=i;renderTicketView()};return b}));
}
function renderTicketView(){if(role==='host')renderHostTicket();else renderPlayer()}
for(const id of ['ticket','hostTicket']){
 const panel=$(id).parentElement;
 let x=0,y=0;$(id).addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
 $(id).addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.5){ticketIndex=Math.max(0,Math.min(allMyTickets.length-1,ticketIndex+(dx<0?1:-1)));renderTicketView()}},{passive:true});
 panel.querySelector('[data-auto-dab]').onchange=e=>{autoDab=e.target.checked;document.querySelectorAll('[data-auto-dab]').forEach(x=>x.checked=autoDab);catchUpDabs();renderTicketView()};
}
let lastAutoSync='';
function autoDabDiagnostic(text){}
function catchUpDabs(){
 const historyRaw=revealedHistory(roomData);
 const called=Array.isArray(historyRaw)?historyRaw:Object.values(historyRaw);
 const calledSet=new Set(called.map(Number).filter(Number.isFinite));
 const epochOk=!!myTicket&&Number(myTicket.epoch)===Number(roomData.epoch);
 const matches=allMyTickets.reduce((sum,g)=>sum+g.flat().filter(n=>n&&calledSet.has(Number(n))).length,0);
 if(!autoDab){autoDabDiagnostic('Auto Dab OFF');return}
 if(!allMyTickets.length||!myTicket||!epochOk){
  autoDabDiagnostic('Auto Dab ON | tickets '+allMyTickets.length+' | called '+calledSet.size+' | epoch match '+epochOk+' | waiting for game data');return;
 }
 let changed=false;
 allMyTickets.forEach((g,i)=>g.flat().filter(Boolean).forEach(n=>{
  if(calledSet.has(Number(n))&&!localDabs[i+':'+n]){localDabs[i+':'+n]=true;changed=true}
 }));
 const marked=allMyTickets.reduce((sum,g,i)=>sum+g.flat().filter(n=>n&&calledSet.has(Number(n))&&localDabs[i+':'+n]).length,0);
 autoDabDiagnostic('Auto Dab ON | tickets '+allMyTickets.length+' | called '+calledSet.size+' | matches '+matches+' | marked '+marked+' | epoch OK');
 if(changed){renderTicketView();if(online)db.ref(gamePath('dabs/'+uid)).set({epoch:roomData.epoch,marks:{...localDabs,_ready:true}}).catch(e=>notice('Auto Dab save: '+e.message))}
}

(function setupNavigation(){
 const chooser=$('modeChooser'),host=$('hostSetup'),join=$('joinForm');
 function show(which){chooser.classList.toggle('hidden',which!=='choice');host.classList.toggle('hidden',which!=='host');join.classList.toggle('hidden',which!=='join')}
 $('hostMode').addEventListener('click',()=>show('host'));
 $('joinMode').onclick=()=>show('join');
 $('backToChoice').onclick=()=>show('choice');$('backFromJoin').onclick=()=>show('choice');
 const code=new URLSearchParams(location.search).get('room');
 if(code&&/^[0-9]{6}$/.test(code))show('join');else show('choice');
 window.showHostSetup=()=>show('host');
 // Host button initially opens the host setup; actual room creation uses Create Room.
})();

function normalizeTickets(t){if(!t)return[];const raw=t.grids??(t.grid?[t.grid]:[]);
 return (Array.isArray(raw)?raw:Object.keys(raw).sort((a,b)=>Number(a)-Number(b)).map(k=>raw[k])).filter(g=>Array.isArray(g)&&validateTicket(g));}

$('applyRoomSettings').onclick=async()=>{
 if(role!=='host'||!online)return;
 if(roomData.epoch&&!roomData.finished){notice('Finish the current game before changing settings.');return}
 const mode=$('roomMode').value,len=Number($('roomLength').value);
 if(mode===gameMode&&len===tournamentLength){notice('Game settings unchanged.');return}
 if(!confirm('Apply '+mode+' settings? This starts a fresh session, resets tournament scores, and requires all players to confirm tickets again.'))return;
 try{
 const joined=(await db.ref(gamePath('joins')).once('value')).val()||{};
 const updates={};updates[gamePath('mode')]=mode;updates[gamePath('tournamentLength')]=len;
 updates[gamePath('tournament')]={ended:false,gameNumber:0,balances:{},prizes:{},pot:0};
 updates[gamePath('game')]={epoch:0,history:[],revealedCount:0,pool:Array.from({length:90},(_,i)=>i+1),stage:0,paused:false,finished:false};
 for(const key of ['tickets','dabs','claims','results','winners'])updates[gamePath(key)]=null;
 for(const id of Object.keys(joined))updates[gamePath('joins/'+id+'/confirmed')]=0;
 await db.ref().update(updates);$('roomSetupStatus').textContent='Settings applied. Players must confirm their tickets.';notice('Settings updated. Confirm tickets before New Game.');
 }catch(e){notice('Settings: '+e.message)}
};
$('newTournament').onclick=async()=>{
 if(role!=='host'||!online)return;
 if(roomData.epoch&&!roomData.finished){notice('Finish the current game first');return}
 const mode=$('nextRoomMode').value;if(!confirm('Start a fresh '+mode+' session in this room? Existing scores and tickets will reset.'))return;
 try{
 const len=Number($('restartLength').value),ids=Object.keys(players),updates={};
 updates[gamePath('mode')]=mode;updates[gamePath('tournamentLength')]=len;
 updates[gamePath('tournament')]={ended:false,gameNumber:0,balances:{},prizes:{},pot:0};
 updates[gamePath('game')]={epoch:0,history:[],revealedCount:0,pool:Array.from({length:90},(_,i)=>i+1),stage:0,paused:false,finished:false};
 for(const path of ['tickets','dabs','claims','results','winners'])updates[gamePath(path)]=null;
 for(const id of ids){updates[gamePath('joins/'+id+'/confirmed')]=0}
 await db.ref().update(updates);notice('New '+mode+' session ready in the same room. All players must confirm tickets again.');
 }catch(e){notice(e.message)}
};

// V3.6.8: player tabs and contextual tournament settings.
(function init368(){
 const tabs=[...document.querySelectorAll('[data-player-tab]')];
 function show(key){tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.playerTab===key)));document.querySelectorAll('[data-player-view]').forEach(v=>v.classList.toggle('hidden',v.dataset.playerView!==key));}
 tabs.forEach(b=>b.addEventListener('click',()=>show(b.dataset.playerTab)));
 const mode=document.getElementById('roomMode'); const next=document.getElementById('nextRoomMode');
 function update(){document.querySelectorAll('[data-tournament-setup]').forEach(el=>el.classList.toggle('hidden',mode.value!=='tournament'));}
 mode.addEventListener('change',update);next.addEventListener('change',()=>{document.getElementById('restartLength').classList.toggle('hidden',next.value!=='tournament');});update();
})();
