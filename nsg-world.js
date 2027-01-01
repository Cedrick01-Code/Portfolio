import * as THREE from 'three';
import { buildRoomInteriors, updateRoomInteriors, getInteriorHotspots } from './src/scene/interiorProps.js';
import { updateLiveTextures } from './src/scene/liveTextures.js';
const $=id=>document.getElementById(id);
const ui={intro:$('intro'),enter:$('enter'),room:$('room-name'),sub:$('room-sub'),prompt:$('prompt'),badge:$('interact-badge'),panel:$('room-panel'),title:$('panel-title'),text:$('panel-text'),kicker:$('panel-kicker'),links:$('panel-links'),tour:$('tour-banner'),tourLabel:$('tour-label'),tourNext:$('tour-next'),tourExit:$('tour-exit'),sound:$('sound'),fallback:$('fallback')};
const rooms={
command:{name:'COMMAND CENTER',subtitle:'IDENTITY / ORIGIN',title:'The Command Center',text:'Every system begins with a point of view. This room introduces Cedrick Mupenzi: the builder, the curiosity and the intention behind the work.',position:[0,0],links:[['My story','#story'],['GitHub profile','https://github.com/Cedrick01-Code']]},
engineering:{name:'ENGINEERING LAB',subtitle:'TOOLS / SYSTEMS',title:'The Engineering Lab',text:'The workshop behind the experience: frontend interfaces, backend services, databases, cloud infrastructure and the engineering decisions that connect them.',position:[-15,0],links:[['AHub source code','https://github.com/Cedrick01-Code/Ahub'],['KTDS source code','https://github.com/Cedrick01-Code/KTDS']]},
gallery:{name:'INNOVATION GALLERY',subtitle:'SELECTED WORK / BUILT IDEAS',title:'The Innovation Gallery',text:'A collection of products and experiments across agriculture, education, finance and communication. Each display opens a real project or a conversation about the idea.',position:[15,0],links:[['AHub','https://github.com/Cedrick01-Code/Ahub'],['Goodrich Poultry Farm','https://goodrich-farm.onrender.com'],['KTDS','https://github.com/Cedrick01-Code/KTDS'],['Loan Processing System','mailto:mupenzicedrick587@gmail.com?subject=Loan%20Processing%20System'],['M45','mailto:mupenzicedrick587@gmail.com?subject=M45']]},
vision:{name:'VISION ROOM',subtitle:'PRINCIPLES / WHAT IS NEXT',title:'The Vision Room',text:'Think beyond the screen. Build technology with context, learn through iteration and keep exploring new possibilities without losing sight of the people who use the product.',position:[0,-15],links:[['Explore GitHub','https://github.com/Cedrick01-Code']]},
connection:{name:'CONNECTION HUB',subtitle:'COLLABORATE / CONNECT',title:'The Connection Hub',text:'Have a challenge, an opportunity or an idea worth building? Start a conversation and let us find out what we can make possible together.',position:[0,15],links:[['Send an email','mailto:mupenzicedrick587@gmail.com'],['GitHub','https://github.com/Cedrick01-Code']]}
};
let scene,camera,renderer,clock,player,avatar,worldReady=false,activeRoom='atrium',nearRoom=null,entered=false,yaw=0,pitch=-.16,keys={},touchKeys={},velocity=new THREE.Vector3(),tourIndex=0,tourActive=false,lookPointer=null,audioCtx=null,soundOn=false;
const colliders=[],portals=[],doors=[],solidMeshes=[],raycaster=new THREE.Raycaster();
function mat(color,roughness=.55,metalness=.15,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
function box(w,h,d,material,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function glowLine(a,b,color=0x36dfff){const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a),new THREE.Vector3(...b)]);scene.add(new THREE.Line(g,new THREE.LineBasicMaterial({color,transparent:true,opacity:.7})))}
function addSolid(w,h,d,material,x,y,z,parent=scene){const m=box(w,h,d,material,x,y,z,parent);solidMeshes.push(m);colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});return m}
function makeDoor(x,z,side,roomName){
 const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=side==='east'?Math.PI/2:side==='west'?-Math.PI/2:side==='south'?Math.PI:0;scene.add(group);
 const frame=mat(0x17465c,.35,.5),panel=mat(0x0b2638,.3,.55,{emissive:0x052638,emissiveIntensity:.5}),trim=mat(0x32dfff,.25,.6,{emissive:0x087e9d,emissiveIntensity:1.1});
 box(3.15,.18,.34,frame,0,3.55,0,group);box(.16,3.55,.34,frame,-1.5,1.77,0,group);box(.16,3.55,.34,frame,1.5,1.77,0,group);
 const leaves=[];
 for(const sign of [-1,1]){const hinge=new THREE.Group();hinge.position.set(sign*1.4,.12,0);group.add(hinge);const leaf=box(1.38,3.35,.16,panel,-sign*.69,1.675,0,hinge);box(.055,3.1,.045,trim,-sign*.69,1.675,.095,hinge);const handle=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),mat(0x9befff,.2,.7));handle.position.set(-sign*.18,1.65,.13);hinge.add(handle);leaves.push({hinge,sign})}
 const door={x,z,side,roomName,group,leaves,open:false,target:0,progress:0};doors.push(door);return door;
}
function makeRoom(x,z,label,color=0x25cfff){
 const wallPalette={'COMMAND CENTER':0x263b5d,'ENGINEERING LAB':0x35403b,'INNOVATION GALLERY':0x494052,'VISION ROOM':0x33315e,'CONNECTION HUB':0x573b3a}[label]||0x283746;
 const glass=new THREE.MeshPhysicalMaterial({color:wallPalette,roughness:.22,metalness:.42,transparent:true,opacity:.32,side:THREE.DoubleSide});
 box(12,.35,12,mat(wallPalette,.48,.38),x,-.2,z);
 const inward={ 'COMMAND CENTER':['north','south','east','west'],'ENGINEERING LAB':['east'],'INNOVATION GALLERY':['west'],'VISION ROOM':['south'],'CONNECTION HUB':['north'] }[label]||[];
 const sides=[['north',z-6],['south',z+6],['west',x-6],['east',x+6]];
 for(const [side,edge] of sides){
  const alongX=side==='north'||side==='south';const wallY=2.5;
  if(!inward.includes(side)){if(alongX)addSolid(12,5,.22,glass,x,wallY,edge);else addSolid(.22,5,12,glass,edge,wallY,z);continue}
  if(alongX){addSolid(4.7,5,.22,glass,x-3.65,wallY,edge);addSolid(4.7,5,.22,glass,x+3.65,wallY,edge);makeDoor(x,edge,side,label)}
  else{addSolid(.22,5,4.7,glass,edge,wallY,z-3.65);addSolid(.22,5,4.7,glass,edge,wallY,z+3.65);makeDoor(edge,z,side,label)}
 }
 for(let i=-5;i<=5;i+=2){glowLine([x+i,.02,z-5.8],[x+i,.02,z+5.8],color);glowLine([x-5.8,.02,z+i],[x+5.8,.02,z+i],color)}
 const labelSprite=makeText(label,color);labelSprite.position.set(x,4.45,z-5.75);scene.add(labelSprite);box(3,.12,.35,mat(color,.25,.5,{emissive:color,emissiveIntensity:1.5}),x,4.1,z-5.7);return {x,z}
}
function makeText(text,color){const c=document.createElement('canvas');c.width=1024;c.height=128;const ctx=c.getContext('2d');ctx.clearRect(0,0,1024,128);ctx.font='bold 54px monospace';ctx.fillStyle='#b9f4ff';ctx.shadowColor='#00bfff';ctx.shadowBlur=18;ctx.fillText(text,22,82);const tex=new THREE.CanvasTexture(c);const m=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));m.scale.set(9,1.12,1);return m}
function makeTerminal(room){const [x,z]=room.position;const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);box(2.5,.22,1.2,mat(0x0a2639,.3,.6),0,1,-2,group);box(2.25,1.35,.1,mat(0x073d58,.25,.4,{emissive:0x007da8,emissiveIntensity:.6}),0,1.85,-2.48,group);const screen=makeText(room.name,0x42dfff);screen.position.set(0,2,-2.4);screen.scale.set(2,0.28,1);group.add(screen);box(.18,1.3,.18,mat(0x1a536a),-1.05,.65,-2,group);box(.18,1.3,.18,mat(0x1a536a),1.05,.65,-2,group);portals.push({id:Object.keys(rooms).find(k=>rooms[k]===room),position:new THREE.Vector3(x,0,z-3.1),terminal:group})}
function createAvatar(){
 avatar=new THREE.Group();
 const material=(c,r=.62,m=.08)=>mat(c,r,m);
 const skin=material(0x986348,.78),skinMid=material(0xb47759,.72),skinHi=material(0xc68a6a,.7),shadowSkin=material(0x704633,.82);
 const hair=material(0x11151b,.82),hairHi=material(0x252a31,.8),brow=material(0x17191d,.86);
 const suit=material(0x172b3c,.5,.22),suitLight=material(0x24465a,.48,.25),shirt=material(0xe1e6e8,.55),tie=material(0x0a1824,.4,.22),pants=material(0x172635,.68,.12),shoe=material(0x080d14,.4,.35),sole=material(0x64727c,.55,.12);
 const eyeWhite=material(0xe8e5dc,.34),iris=material(0x493329,.32),pupil=material(0x090b0d,.22),lip=material(0x754b40,.75),accent=mat(0x31c9eb,.28,.55,{emissive:0x087b9c,emissiveIntensity:.35});
 const add=(geo,ma,x,y,z,parent=avatar)=>{const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
 const ball=(ma,x,y,z,sx,sy,sz,parent=avatar)=>{const o=add(new THREE.SphereGeometry(1,32,24),ma,x,y,z,parent);o.scale.set(sx,sy,sz);return o};
 const capsule=(ma,a,b,r1,r2,parent=avatar)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);const o=add(new THREE.CylinderGeometry(r2,r1,d.length(),16,1),ma,...p.clone().add(q).multiplyScalar(.5).toArray(),parent);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());ball(ma,...p.toArray(),r1,r1,r1,parent);ball(ma,...q.toArray(),r2,r2,r2,parent);return o};
 const legs=[],arms=[];
 // Natural shoe shape, trouser legs and subtle tailoring.
 for(const s of [-1,1]){
  const leg=new THREE.Group();leg.position.set(s*.19,1.05,0);avatar.add(leg);legs.push(leg);
  capsule(pants,[0,-.02,0],[0,-.77,.015],.145,.105,leg);
  ball(pants,0,-.73,.015,.115,.13,.12,leg);
  const crease=add(new THREE.BoxGeometry(.012,.48,.012),suitLight,s*.035,-.37,.108,leg);
  const shoeGroup=new THREE.Group();shoeGroup.position.set(0,-.88,.08);leg.add(shoeGroup);
  ball(shoe,0,-.015,.075,.16,.105,.285,shoeGroup);
  ball(shoe,0,-.045,.24,.145,.075,.13,shoeGroup);
  add(new THREE.BoxGeometry(.3,.035,.48),sole,0,-.105,.09,shoeGroup);
  for(let k=0;k<3;k++)add(new THREE.BoxGeometry(.12,.009,.012),suitLight,0,.035,.02+k*.045,shoeGroup);
 }
 // Waist, shirt, tailored jacket and lapels.
 ball(pants,0,1.02,0,.34,.19,.22);
 add(new THREE.CylinderGeometry(.285,.34,.72,24,1),suit,0,1.72,0);
 add(new THREE.BoxGeometry(.39,.68,.055),shirt,0,1.75,.205);
 const lapelL=add(new THREE.BufferGeometry(),suitLight,0,0,0);lapelL.geometry.setAttribute('position',new THREE.Float32BufferAttribute([-.18,2.08,.25,-.025,1.82,.255,-.22,1.48,.235],3));lapelL.geometry.setIndex([0,1,2]);lapelL.geometry.computeVertexNormals();
 const lapelR=add(new THREE.BufferGeometry(),suitLight,0,0,0);lapelR.geometry.setAttribute('position',new THREE.Float32BufferAttribute([.18,2.08,.25,.22,1.48,.235,.025,1.82,.255],3));lapelR.geometry.setIndex([0,1,2]);lapelR.geometry.computeVertexNormals();
 const tieMesh=add(new THREE.ConeGeometry(.075,.36,4),tie,0,1.78,.255);tieMesh.rotation.x=Math.PI;
 add(new THREE.BoxGeometry(.06,.07,.035),accent,0,2.05,.25);
 // Jacket seams, buttons, pocket and pocket square.
 for(const y of [1.58,1.76,1.94])ball(accent,0,y,.235,.018,.018,.012);
 add(new THREE.BoxGeometry(.17,.012,.02),suitLight,.21,1.58,.22);
 add(new THREE.BoxGeometry(.065,.09,.02),accent,.21,1.64,.235);
 // Neck and articulated arms with hands.
 add(new THREE.CylinderGeometry(.105,.13,.2,20),skin,0,2.22,0);
 for(const s of [-1,1]){
  const shoulder=ball(suitLight,s*.37,1.99,0,.19,.2,.19);
  const arm=new THREE.Group();arm.position.set(s*.39,1.94,0);avatar.add(arm);arms.push(arm);
  capsule(suitLight,[0,-.04,0],[s*.055,-.53,.015],.115,.09,arm);
  ball(suitLight,s*.055,-.53,.015,.095,.11,.1,arm);
  capsule(shirt,[s*.055,-.55,.015],[s*.07,-.68,.02],.085,.08,arm);
  const cuff=add(new THREE.TorusGeometry(.085,.012,8,20),suitLight,s*.07,-.68,.02,arm);cuff.rotation.x=Math.PI/2;
  capsule(skin,[s*.07,-.69,.02],[s*.075,-.88,.045],.075,.06,arm);
  ball(skinMid,s*.075,-.89,.05,.075,.09,.065,arm);
  for(let f=0;f<4;f++){const fx=s*.075+(f-1.5)*.035;capsule(skinMid,[fx,-.94,.06],[fx,-1.045,.07],.014,.011,arm)}
  capsule(skinMid,[s*.14,-.88,.05],[s*.17,-.96,.08],.018,.014,arm);
 }
 // Head: tapered jaw, cheek planes, ears and believable facial silhouette.
 ball(skin,0,2.53,0,.255,.33,.235);
 ball(skinMid,0,2.39,.035,.205,.17,.205);
 ball(skin,0,2.61,.02,.24,.22,.22);
 for(const s of [-1,1]){
  ball(skinMid,s*.205,2.51,.012,.065,.095,.075);
  ball(shadowSkin,s*.225,2.51,.055,.027,.052,.025);
  ball(skinHi,s*.235,2.52,.06,.012,.028,.012);
  // Cheeks and under-eye shading.
  ball(skinMid,s*.145,2.47,.155,.095,.07,.065);
  ball(shadowSkin,s*.095,2.555,.194,.078,.046,.028);
  // Eye socket, sclera, iris, pupil and catchlight.
  ball(skinHi,s*.095,2.57,.199,.083,.052,.035);
  ball(eyeWhite,s*.095,2.57,.221,.057,.027,.018);
  ball(iris,s*.095,2.57,.237,.022,.024,.012);
  ball(pupil,s*.095,2.57,.247,.011,.015,.007);
  ball(eyeWhite,s*.087,2.581,.254,.006,.006,.004);
  const browLine=add(new THREE.CapsuleGeometry(.018,.085,4,10),brow,s*.095,2.65,.218);browLine.rotation.z=s*.13;
  // Upper eyelid and fine lower lid.
  const lid=add(new THREE.CapsuleGeometry(.012,.085,4,10),skinMid,s*.095,2.596,.236);lid.rotation.z=s*.05;
  const lower=add(new THREE.CapsuleGeometry(.009,.075,4,10),skinHi,s*.095,2.541,.231);lower.rotation.z=-s*.04;
 }
 // Nose bridge, rounded tip, nostrils and shaped lips.
 capsule(skinMid,[0,2.59,.215],[0,2.465,.255],.034,.038);
 ball(skinHi,0,2.455,.267,.052,.036,.045);
 for(const s of [-1,1])ball(shadowSkin,s*.028,2.438,.292,.012,.008,.009);
 ball(shadowSkin,0,2.385,.222,.09,.025,.025);
 ball(lip,0,2.39,.242,.073,.014,.018);
 ball(skinHi,0,2.366,.237,.06,.009,.012);
 // Hairline, short textured curls and side fade.
 ball(hair,0,2.775,-.018,.265,.16,.235);
 ball(hairHi,0,2.84,-.005,.235,.085,.2);
 for(let i=0;i<11;i++){const x=(i-5)*.043;const tuft=ball(i%3===0?hairHi:hair,x,2.835,.145,.04,.055,.055);tuft.rotation.z=-x*.5}
 for(const s of [-1,1]){
  ball(hair,s*.235,2.69,-.005,.045,.14,.18);
  for(let k=0;k<3;k++)ball(hairHi,s*(.235-k*.012),2.62-k*.035,.045,.025,.035,.12);
 }
 // Ears, neck shirt collar, watch and discreet studio ID pin.
 for(const s of [-1,1]){
  const collar=add(new THREE.BufferGeometry(),shirt,0,0,0);collar.geometry.setAttribute('position',new THREE.Float32BufferAttribute([s*.12,2.16,.19,0,2.03,.25,s*.025,2.12,.25],3));collar.geometry.setIndex([0,1,2]);collar.geometry.computeVertexNormals();
 }
 const watch=add(new THREE.TorusGeometry(.065,.012,8,20),accent,-.32,1.25,0);watch.rotation.x=Math.PI/2;
 const pin=ball(accent,.24,1.91,.23,.025,.025,.012);
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(.4,40),new THREE.MeshBasicMaterial({color:0x06131e,transparent:true,opacity:.42}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.018;avatar.add(shadow);
 avatar.userData.limbs=arms;avatar.userData.legs=legs;scene.add(avatar);return avatar
}
function setup(){try{scene=new THREE.Scene();scene.background=new THREE.Color(0x030912);scene.fog=new THREE.FogExp2(0x030912,.018);camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,160);renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(innerWidth,innerHeight);renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&entered){lookPointer={x:e.clientX,y:e.clientY};renderer.domElement.style.cursor='grabbing';renderer.domElement.setPointerCapture(e.pointerId)}});renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;$('world').appendChild(renderer.domElement);clock=new THREE.Clock();scene.add(new THREE.HemisphereLight(0x9bdfff,0x07111c,1.8));const key=new THREE.DirectionalLight(0xbceeff,2.2);key.position.set(-10,20,12);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);const cyan=new THREE.PointLight(0x00bfff,75,38);cyan.position.set(0,7,0);scene.add(cyan);const ground=box(65,.4,65,mat(0x07111d,.82,.15),0,-.5,0);const hub=box(13,.3,13,mat(0x0b2637,.35,.5),0,-.18,0);for(let i=-30;i<=30;i+=3){glowLine([i,-.28,-30],[i,-.28,30],0x0c4963);glowLine([-30,-.28,i],[30,-.28,i],0x0c4963)}makeRoom(-15,0,'ENGINEERING LAB');makeRoom(15,0,'INNOVATION GALLERY');makeRoom(0,-15,'VISION ROOM');makeRoom(0,15,'CONNECTION HUB');makeRoom(0,0,'COMMAND CENTER');for(const [x,z] of [[-7.5,0],[7.5,0],[0,-7.5],[0,7.5]]){box(3,.15,4,mat(0x0a3148,.3,.5),x,.0,z);for(let i=0;i<3;i++)box(.06,2,.06,mat(0x28cfff,.2,.3,{emissive:0x00a9d9,emissiveIntensity:1}),x-1+i,1,z)}for(const room of Object.values(rooms))makeTerminal(room);buildRoomInteriors(scene,rooms);player=new THREE.Group();scene.add(player);createAvatar();player.position.set(0,0,4);worldReady=true;resize();animate()}catch(e){console.error(e);ui.fallback.classList.add('show')}}
function resize(){if(!camera||!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
function roomAt(){let best=null,dist=Infinity;for(const [id,r] of Object.entries(rooms)){const d=Math.hypot(player.position.x-r.position[0],player.position.z-r.position[1]);if(d<8&&d<dist){dist=d;best=id}}return best}
function openRoom(id){const r=rooms[id];if(!r)return;activeRoom=id;ui.room.textContent=r.name;ui.sub.textContent=r.subtitle;ui.kicker.textContent='NSG / ROOM 0'+(Object.keys(rooms).indexOf(id)+1);ui.title.textContent=r.title;ui.text.textContent=r.text;ui.links.innerHTML='';r.links.forEach(([name,url])=>{const a=document.createElement('a');a.href=url;a.textContent=name+' ↗';if(!url.startsWith('mailto:')){a.target='_blank';a.rel='noopener'}ui.links.appendChild(a)});ui.panel.classList.add('open');ui.panel.setAttribute('aria-hidden','false')}
function closePanel(){ui.panel.classList.remove('open');ui.panel.setAttribute('aria-hidden','true')}
function nearestDoor(){let found=null,d=3.15;for(const door of doors){const n=Math.hypot(player.position.x-door.x,player.position.z-door.z);if(n<d){d=n;found=door}}return found}
function nearest(){let found=null,d=Infinity;for(const p of getInteriorHotspots()){const n=player.position.distanceTo(p.position);if(n<p.radius&&n<d){d=n;found=p}}return found}
function interact(){if(ui.panel.classList.contains('open')){closePanel();return}const door=nearestDoor();if(door){door.target=door.target>0.5?0:1;door.open=door.target===1;playTone(door.open?680:360,.16);return}const p=nearest();if(p)openRoom(p.id==='atrium'?'command':p.id)}
function updateDoors(dt){for(const door of doors){door.progress=THREE.MathUtils.damp(door.progress,door.target,5,dt);for(const leaf of door.leaves)leaf.hinge.rotation.y=leaf.sign*door.progress*1.28;door.blocked=door.progress<.72}}
function updateHotspotBadge(hotspot){if(!ui.badge)return;if(!hotspot){ui.badge.classList.remove('show');ui.badge.setAttribute('aria-hidden','true');return}const projected=hotspot.position.clone().project(camera);const visible=projected.z>-1&&projected.z<1;ui.badge.style.left=((projected.x*.5+.5)*innerWidth)+'px';ui.badge.style.top=((-projected.y*.5+.5)*innerHeight)+'px';ui.badge.textContent='[E] INSPECT '+hotspot.title.toUpperCase();ui.badge.classList.toggle('show',visible);ui.badge.setAttribute('aria-hidden',visible?'false':'true')}\nfunction move(dt){if(!entered)return;let f=(keys.KeyW||keys.ArrowUp||touchKeys.forward?1:0)-(keys.KeyS||keys.ArrowDown||touchKeys.back?1:0);let s=(keys.KeyD||keys.ArrowRight||touchKeys.right?1:0)-(keys.KeyA||keys.ArrowLeft||touchKeys.left?1:0);const moving=f!==0||s!==0;if(moving){const dir=new THREE.Vector3(s,0,-f).normalize();dir.applyAxisAngle(new THREE.Vector3(0,1,0),yaw);const speed=keys.ShiftLeft?7.5:4.2;const step=dir.clone().multiplyScalar(speed*dt);const radius=.43;const blocked=(x,z)=>colliders.some(c=>x+radius>c.minX&&x-radius<c.maxX&&z+radius>c.minZ&&z-radius<c.maxZ)||doors.some(d=>d.blocked&&Math.abs(x-d.x)<(d.side==='east'||d.side==='west'?.5:1.45)&&Math.abs(z-d.z)<(d.side==='east'||d.side==='west'?1.45:.5));let nx=THREE.MathUtils.clamp(player.position.x+step.x,-27,27),nz=THREE.MathUtils.clamp(player.position.z+step.z,-27,27);if(!blocked(nx,player.position.z))player.position.x=nx;if(!blocked(player.position.x,nz))player.position.z=nz;const target=Math.atan2(dir.x,dir.z);const angleDelta=Math.atan2(Math.sin(target-avatar.rotation.y),Math.cos(target-avatar.rotation.y));avatar.rotation.y+=angleDelta*(1-Math.exp(-10*dt));const t=clock.elapsedTime;avatar.userData.limbs.forEach((l,i)=>{l.rotation.x=Math.sin(t*8+i*Math.PI)*.42});avatar.userData.legs.forEach((l,i)=>{l.rotation.x=Math.sin(t*8+i*Math.PI)*.48})}else{avatar.userData.limbs.forEach(l=>l.rotation.x=THREE.MathUtils.damp(l.rotation.x,0,8,dt));avatar.userData.legs.forEach(l=>l.rotation.x=THREE.MathUtils.damp(l.rotation.x,0,8,dt))}const offset=new THREE.Vector3(Math.sin(yaw)*7,4.1,Math.cos(yaw)*7);const target=player.position.clone().add(offset);target.y+=Math.sin(pitch)*-5;const look=player.position.clone().add(new THREE.Vector3(0,1.45,0));const cameraDir=target.clone().sub(look);const cameraDistance=cameraDir.length();cameraDir.normalize();raycaster.set(look,cameraDir);const cameraHit=raycaster.intersectObjects(solidMeshes,false).find(hit=>hit.distance<cameraDistance);if(cameraHit)target.copy(look).addScaledVector(cameraDir,Math.max(1,cameraHit.distance-.38));camera.position.lerp(target,1-Math.exp(-5*dt));look.x+=Math.sin(yaw)*-1.5;look.z+=Math.cos(yaw)*-1.5;camera.lookAt(look);const p=nearest();nearRoom=p?.id||null;ui.prompt.textContent=nearestDoor()?(nearestDoor().open?'E · CLOSE DOOR':'E · OPEN DOOR'):(p?'E · INSPECT '+p.title.toUpperCase():'E · INTERACT');ui.prompt.classList.toggle('show',!!(p||nearestDoor())&&!ui.panel.classList.contains('open'));updateHotspotBadge(p&&!ui.panel.classList.contains('open')?p:null)}
function updateTour(dt){if(!tourActive)return;const order=['command','engineering','gallery','vision','connection'];const id=order[tourIndex];const pos=rooms[id].position;const target=new THREE.Vector3(pos[0],0,pos[1]+3.4);const delta=target.clone().sub(player.position);if(delta.length()>.8){const dir=delta.normalize();player.position.addScaledVector(dir,dt*3.1);avatar.rotation.y=Math.atan2(dir.x,dir.z)}else{tourActive=false;openRoom(id);ui.tourNext.textContent=tourIndex===order.length-1?'FINISH TOUR':'NEXT ROOM →'}}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);updateDoors(dt);move(dt);updateTour(dt);if(entered&&nearRoom){const id=nearRoom;document.querySelectorAll('.map-hud button').forEach(b=>b.classList.toggle('active',b.dataset.room===id))}if(avatar&&entered){avatar.position.copy(player.position);const t=clock.elapsedTime;avatar.position.y=Math.sin(t*2)*.025}updateRoomInteriors(clock.elapsedTime,dt);updateLiveTextures(clock.elapsedTime);renderer.render(scene,camera)}
function start(){if(!worldReady)return;entered=true;ui.intro.classList.add('hidden');document.querySelector('.map-hud').style.opacity='1';if(innerWidth>760){renderer.domElement.style.cursor='grab'}playTone(440,.12)}
function playTone(freq,duration){if(!soundOn)return;try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=freq;o.type='sine';g.gain.setValueAtTime(.035,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch{}}
function tourStart(){tourIndex=0;tourActive=true;ui.tour.classList.add('show');ui.tourLabel.textContent='GUIDED TOUR · 01 / 05';closePanel();player.position.set(0,0,4);ui.intro.classList.add('hidden');entered=true}
function tourNext(){if(tourIndex===4){tourActive=false;ui.tour.classList.remove('show');openRoom('connection');return}tourIndex++;tourActive=true;closePanel();ui.tourLabel.textContent='GUIDED TOUR · 0'+(tourIndex+1)+' / 05'}
document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyE'){interact();playTone(620,.09)}if(e.code==='Escape'&&ui.panel.classList.contains('open'))closePanel()});document.addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('pointermove',e=>{if(!entered||e.pointerType!=='mouse')return;if(document.pointerLockElement){yaw-=e.movementX*.0035;pitch=THREE.MathUtils.clamp(pitch+e.movementY*.0025,-.5,.5);return}if(!lookPointer)return;const dx=e.clientX-lookPointer.x;const dy=e.clientY-lookPointer.y;lookPointer={x:e.clientX,y:e.clientY};yaw-=dx*.004;pitch=THREE.MathUtils.clamp(pitch+dy*.003,-.5,.5)});document.addEventListener('pointerup',()=>{lookPointer=null;if(renderer)renderer.domElement.style.cursor='grab'});
$('enter').addEventListener('click',start);$('close-panel').addEventListener('click',closePanel);$('tour-start').addEventListener('click',tourStart);ui.tourNext.addEventListener('click',tourNext);ui.tourExit.addEventListener('click',()=>{tourActive=false;ui.tour.classList.remove('show');closePanel()});ui.sound.addEventListener('click',()=>{soundOn=!soundOn;ui.sound.textContent=soundOn?'SOUND ON':'SOUND OFF';playTone(520,.1)});
document.querySelectorAll('.map-hud button').forEach(b=>b.addEventListener('click',()=>{if(!entered)start();const id=b.dataset.room;const [x,z]=rooms[id].position;player.position.set(x,0,z+3.6);avatar.position.copy(player.position);yaw=0;openRoom(id);playTone(520,.1)}));
document.querySelectorAll('.mobile-pad button').forEach(b=>{const key=b.dataset.key;const on=e=>{e.preventDefault();touchKeys[key]=true},off=e=>{e.preventDefault();touchKeys[key]=false};b.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,off))});
addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden)keys={}});setup();
