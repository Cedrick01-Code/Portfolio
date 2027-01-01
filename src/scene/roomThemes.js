import * as THREE from 'three';

export const ROOM_THEMES = {
  atrium: { wall:0x0b0f19, accent:0x00f0ff, secondary:0xe2e8f0 },
  command: { wall:0x0f172a, accent:0x00f0ff, secondary:0x38bdf8 },
  engineering: { wall:0x121417, accent:0x10b981, secondary:0xf59e0b },
  gallery: { wall:0x1e1e24, accent:0x8b5cf6, secondary:0xf8fafc },
  vision: { wall:0x1e1b4b, accent:0xfbbf24, secondary:0xfde68a },
  connection: { wall:0x291d1e, accent:0xfb7185, secondary:0xfb923c }
};
const materialCache = new Map();
function emissive(color, intensity=1.2) {
  const key = color + ':' + intensity;
  if(!materialCache.has(key)) materialCache.set(key,new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.35,metalness:.35}));
  return materialCache.get(key);
}
export function applyRoomTheme(scene, roomKey, center, size=12) {
  const theme=ROOM_THEMES[roomKey], group=new THREE.Group(); group.name='NSG_THEME_'+roomKey; scene.add(group);
  const wallMat=new THREE.MeshStandardMaterial({color:theme.wall,roughness:.82,metalness:.12,side:THREE.DoubleSide});
  const trim=emissive(theme.accent,.85);
  const y=4.92, half=size/2-.18;
  for(const side of ['north','south','east','west']){
    const horizontal=side==='north'||side==='south';
    const wall=new THREE.Mesh(new THREE.BoxGeometry(horizontal?size-.35: .12,4.8,horizontal?.12:size-.35),wallMat);
    wall.position.set(center[0],2.5,center[1]); 
    if(horizontal) wall.position.z += side==='north'?-half:half; else wall.position.x += side==='west'?-half:half;
    group.add(wall);
    const strip=new THREE.Mesh(new THREE.BoxGeometry(horizontal?size-.5:.045,.045,horizontal?.045:size-.5),trim);
    strip.position.set(center[0],.16,center[1]);
    if(horizontal)strip.position.z += side==='north'?-half:half;else strip.position.x += side==='west'?-half:half;
    group.add(strip);
    const crown=strip.clone(); crown.position.y=4.72; group.add(crown);
  }
  const wash=new THREE.PointLight(theme.accent,3.2,15,2);wash.position.set(center[0],3.7,center[1]);group.add(wash);
  const fill=new THREE.PointLight(theme.secondary,1.4,10,2);fill.position.set(center[0]+3,2.7,center[1]-2);group.add(fill);
  return group;
}
export function createAccentMaterial(color,intensity=1.5){return emissive(color,intensity)}
