const $=id=>document.getElementById(id); let player=null, chosen='นักรบ';
const socket=io();
function say(t){$('authmsg').textContent=t}
function show(p){player=p;$('auth').classList.add('hidden');$('game').classList.remove('hidden');$('welcome').textContent='ยินดีต้อนรับ '+p.username;$('stats').innerHTML=`<span>ระดับ ${p.level}</span><span>🪙 ${p.gold} Gold</span><span>💎 ${p.gems} Gems</span>`}
async function api(url,data){const r=await fetch(url,{method:data?'POST':'GET',headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'เกิดข้อผิดพลาด');return j}
$('register').onclick=async()=>{try{const j=await api('/api/register',{username:$('username').value,email:$('email').value,password:$('password').value});show(j.player)}catch(e){say(e.message)}};
$('login').onclick=async()=>{try{const j=await api('/api/login',{username:$('username').value,password:$('password').value});show(j.player)}catch(e){say(e.message)}};
$('logout').onclick=async()=>{await api('/api/logout',{});location.reload()};
$('reward').onclick=async()=>{try{show((await api('/api/reward',{})).player)}catch(e){alert(e.message)}};
document.querySelectorAll('[data-class]').forEach(b=>b.onclick=()=>{$('classmsg').textContent='เลือกอาชีพ: '+b.dataset.class+' • สกิลตัวอย่าง: โจมตี, ป้องกัน, พลังพิเศษ, ท่าไม้ตาย';});
$('sendgift').onclick=async()=>{try{const j=await api('/api/gift',{recipient:$('recipient').value,kind:$('kind').value,amount:Number($('amount').value)});show(j.player);alert('ส่งของขวัญแล้ว')}catch(e){alert(e.message)}};
$('loadgifts').onclick=async()=>{try{const j=await api('/api/gifts');$('gifts').innerHTML=j.map(x=>`<li>${x.sender} ส่ง ${x.amount} ${x.kind}</li>`).join('')||'<li>ยังไม่มีของขวัญ</li>'}catch(e){alert(e.message)}};
$('sendchat').onclick=()=>{socket.emit('chat',$('chattext').value);$('chattext').value=''};
socket.on('chat',x=>{$('chatlog').innerHTML+=`<div>${new Date(x.at).toLocaleTimeString('th-TH')} — ${x.message.replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c]))}</div>`;$('chatlog').scrollTop=$('chatlog').scrollHeight});
socket.on('gift',x=>{if(player&&x.recipient===player.username)alert('ได้รับของขวัญจาก '+x.sender)});
$('voice').onclick=()=>{const u=new SpeechSynthesisUtterance('โอ้ ยินดีต้อนรับเข้าสู่ GOD WORLD เด้ออ้าย โลกแห่งเทพเจ้าเปิดต้อนรับเจ้าแล้ว มื้อนี้พร้อมออกผจญภัยแล้วบ่ ไปโลด');u.lang='th-TH';speechSynthesis.speak(u)};
api('/api/me').then(j=>{if(j.player)show(j.player)}).catch(()=>{});
