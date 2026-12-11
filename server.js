const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const db = new Database('godworld.sqlite');
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL,
 email TEXT UNIQUE, password_hash TEXT NOT NULL,
 level INTEGER DEFAULT 1, gold INTEGER DEFAULT 100, gems INTEGER DEFAULT 10,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS gifts (
 id INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT NOT NULL,
 recipient TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);`);
app.use(express.json());
app.use(session({
 secret: process.env.SESSION_SECRET || 'CHANGE_THIS_TO_A_LONG_RANDOM_SECRET_BEFORE_HOSTING',
 resave:false, saveUninitialized:false,
 store:new SQLiteStore({ db:'sessions.sqlite', dir:'.' }),
 cookie:{ httpOnly:true, sameSite:'lax', secure:process.env.NODE_ENV === 'production', maxAge:7*24*60*60*1000 }
}));
app.use(express.static(path.join(__dirname,'public')));

const ADMIN_EMAIL = '07515@srp2.ac.th';
const userByName = name => db.prepare('SELECT id,username,email,level,gold,gems FROM users WHERE username=?').get(name);
app.post('/api/register', async (req,res) => {
 const {username,password,email} = req.body || {};
 if (!username || username.length < 3 || !password || password.length < 8) return res.status(400).json({error:'ชื่อผู้เล่นอย่างน้อย 3 ตัว และรหัสผ่านอย่างน้อย 8 ตัว'});
 if (email && email.toLowerCase() === ADMIN_EMAIL) return res.status(403).json({error:'อีเมลนี้สงวนไว้สำหรับผู้ดูแลระบบ'});
 try {
  const hash = await bcrypt.hash(password,12);
  const info = db.prepare('INSERT INTO users(username,email,password_hash) VALUES(?,?,?)').run(username,email||null,hash);
  req.session.user = username;
  res.json({ok:true,player:userByName(username)});
 } catch(e) { res.status(409).json({error:'ชื่อผู้เล่นหรืออีเมลนี้ถูกใช้แล้ว'}); }
});
app.post('/api/login', async (req,res) => {
 const {username,password} = req.body || {};
 const row = db.prepare('SELECT * FROM users WHERE username=?').get(username||'');
 if (!row || !(await bcrypt.compare(password||'',row.password_hash))) return res.status(401).json({error:'ชื่อผู้เล่นหรือรหัสผ่านไม่ถูกต้อง'});
 req.session.user = row.username;
 res.json({ok:true,player:userByName(row.username)});
});
app.post('/api/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/me',(req,res)=>res.json({player:req.session.user?userByName(req.session.user):null}));
app.post('/api/reward',(req,res)=>{
 if(!req.session.user) return res.sendStatus(401);
 db.prepare('UPDATE users SET gold=gold+25 WHERE username=?').run(req.session.user);
 res.json({player:userByName(req.session.user)});
});
app.post('/api/gift',(req,res)=>{
 if(!req.session.user) return res.sendStatus(401);
 const {recipient,kind,amount}=req.body||{};
 const n=Number(amount);
 if(!recipient || !['gold','gems'].includes(kind) || !Number.isInteger(n) || n<1 || n>10000) return res.status(400).json({error:'ข้อมูลของขวัญไม่ถูกต้อง'});
 const target=userByName(recipient), sender=userByName(req.session.user);
 if(!target || target.username===sender.username) return res.status(400).json({error:'ไม่พบผู้รับ หรือส่งให้ตัวเองไม่ได้'});
 const col=kind;
 if(sender[col]<n) return res.status(400).json({error:'ทรัพยากรไม่เพียงพอ'});
 const tx=db.transaction(()=>{
  db.prepare(`UPDATE users SET ${col}=${col}-? WHERE username=?`).run(n,sender.username);
  db.prepare(`UPDATE users SET ${col}=${col}+? WHERE username=?`).run(n,target.username);
  db.prepare('INSERT INTO gifts(sender,recipient,kind,amount) VALUES(?,?,?,?)').run(sender.username,target.username,kind,n);
 });
 tx();
 io.emit('gift',{recipient, sender:sender.username,kind,amount:n});
 res.json({ok:true,player:userByName(sender.username)});
});
app.get('/api/gifts',(req,res)=>{
 if(!req.session.user) return res.sendStatus(401);
 res.json(db.prepare('SELECT sender,kind,amount,created_at FROM gifts WHERE recipient=? ORDER BY id DESC LIMIT 30').all(req.session.user));
});
app.post('/api/admin/grant',(req,res)=>{
 if(!req.session.user) return res.sendStatus(401);
 const admin=db.prepare('SELECT email FROM users WHERE username=?').get(req.session.user);
 if(!admin || (admin.email||'').toLowerCase()!==ADMIN_EMAIL) return res.sendStatus(403);
 const {target,kind,amount}=req.body||{};
 if(!['gold','gems','level'].includes(kind) || !Number.isInteger(Number(amount)) || Number(amount)<1) return res.status(400).json({error:'ข้อมูลไม่ถูกต้อง'});
 const col=kind;
 db.prepare(`UPDATE users SET ${col}=${col}+? WHERE username=?`).run(Number(amount),target);
 res.json({ok:true});
});
io.on('connection',socket=>{
 socket.on('chat',msg=>{
  const clean=String(msg||'').trim().slice(0,250);
  if(clean) io.emit('chat',{message:clean,at:new Date().toISOString()});
 });
});
const port=process.env.PORT||3000;
server.listen(port,'0.0.0.0',()=>console.log('GOD WORLD running on '+port));
