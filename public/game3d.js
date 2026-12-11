import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

let renderer, scene, camera, clock, player, enemies=[], running=false, raf=0;
let hp=100, xp=0, kills=0, level=1, attackCooldown=0, skillCooldown=0, invuln=0;
const keys=new Set();
const move={x:0,z:0};
let joystickPointer=null;
const el=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function material(color,roughness=.8){return new THREE.MeshStandardMaterial({color,roughness});}
function box(w,h,d,color,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);scene.add(m);return m;}
function makeCharacter(){
  const g=new THREE.Group();
  const robe=new THREE.Mesh(new THREE.CylinderGeometry(.38,.48,1.15,8),material(0x5c42bd));robe.position.y=1.05;g.add(robe);
  const chest=new THREE.Mesh(new THREE.BoxGeometry(.55,.35,.35),material(0xf0c66e));chest.position.set(0,1.35,.02);g.add(chest);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.29,16,12),material(0xf0c49b));head.position.y=1.9;g.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.3,12,8),material(0x29213b));hair.scale.set(1,.55,1);hair.position.set(0,2.08,0);g.add(hair);
  const cape=new THREE.Mesh(new THREE.ConeGeometry(.42,.85,8),material(0x25234d));cape.position.set(0,1.0,-.29);cape.rotation.x=-.12;g.add(cape);
  const armMat=material(0xf0c49b);
  for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.45,4,8),armMat);arm.position.set(side*.43,1.22,0);arm.rotation.z=side*-.18;g.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.48,4,8),material(0x292a50));leg.position.set(side*.17,.38,0);g.add(leg);}
  const sword=new THREE.Mesh(new THREE.BoxGeometry(.09,.85,.12),material(0xddeaff,.3));sword.position.set(.57,1.15,.18);sword.rotation.z=-.35;g.add(sword);g.userData.sword=sword;
  scene.add(g);return g;
}
function makeEnemy(x,z,index){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.SphereGeometry(.55,18,14),new THREE.MeshStandardMaterial({color:index%3===0?0x9a62e8:0x42c6a2,roughness:.55}));body.scale.y=.8;body.position.y=.48;g.add(body);
  const eyeMat=new THREE.MeshStandardMaterial({color:0x17152a});
  for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),eyeMat);eye.position.set(side*.18,.58,.43);g.add(eye);}
  g.position.set(x,0,z);g.userData={hp:40,maxHp:40,attack:0,phase:Math.random()*6};scene.add(g);return g;
}
function spawnEnemies(){
  enemies.forEach(e=>scene.remove(e));enemies=[];
  for(let i=0;i<7;i++){const a=i*Math.PI*2/7;enemies.push(makeEnemy(Math.cos(a)*(7+Math.random()*3),Math.sin(a)*(7+Math.random()*3),i));}
}
function buildWorld(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x9bc8df);scene.fog=new THREE.Fog(0x9bc8df,24,75);
  scene.add(new THREE.HemisphereLight(0xdceeff,0x566044,2.1));
  const sun=new THREE.DirectionalLight(0xffe5b3,2.3);sun.position.set(-12,22,9);sun.castShadow=true;scene.add(sun);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),material(0x567c4d));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const path=new THREE.Mesh(new THREE.PlaneGeometry(9,70),material(0xb49a71));path.rotation.x=-Math.PI/2;path.position.set(0,.015,-9);scene.add(path);
  // Ruined fantasy shrine
  for(let i=-2;i<=2;i++){box(.45,3.8,.45,0x887c91,i*1.25,1.9,-19);}
  box(7,.45,1.2,0xd8bc79,0,3.85,-19);box(5,.4,1.2,0x6b4f91,0,4.25,-19);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(4.6,2.1,4),material(0x59428c));roof.position.set(0,5.35,-19);roof.rotation.y=Math.PI/4;scene.add(roof);
  // Trees and rocks
  for(let i=0;i<38;i++){const a=Math.random()*Math.PI*2,r=13+Math.random()*24,x=Math.cos(a)*r,z=Math.sin(a)*r-4;if(Math.abs(x)<5&&z>-22&&z<8)continue;
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,1.8,7),material(0x65462f));trunk.position.set(x,.9,z);scene.add(trunk);
    const crown=new THREE.Mesh(new THREE.ConeGeometry(1.35,3.1,7),material(i%2?0x2c684e:0x387653));crown.position.set(x,2.9,z);scene.add(crown);
  }
  for(let i=0;i<18;i++){const x=(Math.random()-.5)*48,z=(Math.random()-.5)*48-5;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.6+Math.random()*.8,0),material(0x777b83));rock.position.set(x,.35,z);rock.scale.y=.55;scene.add(rock);}
  player=makeCharacter();player.position.set(0,0,4);camera=new THREE.PerspectiveCamera(65,1,.1,120);
  clock=new THREE.Clock();spawnEnemies();
}
function updateHud(){el('arenaHp').textContent=`${Math.max(0,Math.ceil(hp))}/100`;el('arenaXp').textContent=`${xp} XP`;el('arenaKills').textContent=kills;el('arenaLevel').textContent=`Lv.${level}`;}
function nearestEnemy(){let best=null,dist=Infinity;for(const e of enemies){const d=e.position.distanceTo(player.position);if(d<dist){dist=d;best=e;}}return best?{enemy:best,dist}:null;}
function damageEnemy(e,amount){e.userData.hp-=amount;e.scale.set(1.12,.88,1.12);setTimeout(()=>{if(e.parent)e.scale.set(1,1,1)},100);if(e.userData.hp<=0){scene.remove(e);enemies=enemies.filter(x=>x!==e);kills++;xp+=20; if(xp>=level*100){xp-=level*100;level++;el('battleMsg').textContent=`เลเวลอัป! ตอนนี้คุณอยู่เลเวล ${level}`;} updateHud(); if(enemies.length<4){for(let i=0;i<4;i++){const a=Math.random()*Math.PI*2;enemies.push(makeEnemy(player.position.x+Math.cos(a)*(9+Math.random()*4),player.position.z+Math.sin(a)*(9+Math.random()*4),i));}}}}
function attack(power=18,range=3.2){if(!running||attackCooldown>0)return;attackCooldown=power===18?.55:3;player.userData.sword.rotation.z=-1.4;setTimeout(()=>{if(player?.userData.sword)player.userData.sword.rotation.z=-.35},170);const n=nearestEnemy();if(n&&n.dist<range){damageEnemy(n.enemy,power);el('battleMsg').textContent=power>18?'ปล่อยสกิลเทพโจมตีโดนเป้าหมาย!':'โจมตีโดนมอนสเตอร์!';}else{el('battleMsg').textContent='ไม่มีมอนสเตอร์อยู่ในระยะโจมตี';}}
function bindControls(){
  window.addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.code==='Space')attack();if(e.code==='KeyQ')attack(42,4.5);});
  window.addEventListener('keyup',e=>keys.delete(e.code));
  el('attackBtn').onclick=()=>attack();el('skillBtn').onclick=()=>attack(42,4.5);
  const joy=el('joystick'),stick=el('stick');
  joy.addEventListener('pointerdown',e=>{joystickPointer=e.pointerId;joy.setPointerCapture(e.pointerId);setJoy(e,joy,stick)});
  joy.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointer)setJoy(e,joy,stick)});
  const reset=()=>{joystickPointer=null;move.x=move.z=0;stick.style.transform='translate(0,0)'};
  joy.addEventListener('pointerup',reset);joy.addEventListener('pointercancel',reset);
}
function setJoy(e,joy,stick){const r=joy.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=34,s=len>max?max/len:1;move.x=dx*s/max;move.z=dy*s/max;stick.style.transform=`translate(${dx*s}px,${dy*s}px)`;}
function resize(){if(!renderer)return;const host=el('game3d'),w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function loop(){if(!running)return;raf=requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.04);attackCooldown=Math.max(0,attackCooldown-dt);skillCooldown=Math.max(0,skillCooldown-dt);invuln=Math.max(0,invuln-dt);
  let x=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+move.x;let z=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)+move.z;const len=Math.hypot(x,z);if(len>1){x/=len;z/=len;}
  const speed=(keys.has('ShiftLeft')?9:6)*dt; if(len>.05){player.position.x+=x*speed;player.position.z+=z*speed;player.rotation.y=Math.atan2(x,z);player.position.x=clamp(player.position.x,-42,42);player.position.z=clamp(player.position.z,-42,42);}
  const target=new THREE.Vector3(player.position.x,2.4,player.position.z+5.7);camera.position.lerp(target,1-Math.pow(.001,dt));camera.lookAt(player.position.x,1.2,player.position.z-1.8);
  for(const e of enemies){e.userData.phase+=dt*2;e.position.y=Math.abs(Math.sin(e.userData.phase))*.12;const dx=player.position.x-e.position.x,dz=player.position.z-e.position.z,d=Math.hypot(dx,dz);if(d>1.35&&d<19){e.position.x+=(dx/d)*dt*1.15;e.position.z+=(dz/d)*dt*1.15;}if(d<1.35&&invuln<=0){hp-=8*dt;invuln=.18;updateHud();if(hp<=0){hp=100;player.position.set(0,0,4);el('battleMsg').textContent='พลังชีวิตหมดแล้ว คุณฟื้นคืนชีพที่จุดเริ่มต้น';updateHud();}}e.lookAt(player.position.x,0,player.position.z);}
  renderer.render(scene,camera);
}
function start(){const host=el('game3d');if(!host)return;if(!renderer){buildWorld();renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;host.appendChild(renderer.domElement);bindControls();window.addEventListener('resize',resize);}running=true;resize();clock.start();loop();}
function stop(){running=false;cancelAnimationFrame(raf);}
window.GODWORLD3D={start,stop};
