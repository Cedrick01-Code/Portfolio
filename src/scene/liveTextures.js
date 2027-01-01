import * as THREE from 'three';

const screens = [];
let lastUpdate = -1;
export function createLiveTexture(title, accent = '#00f0ff', subtitle = 'WORLD ONLINE') {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 288;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screen = { canvas, ctx, texture, title, accent, subtitle, phase: Math.random() * 10 };
  screens.push(screen);
  draw(screen, 0);
  return texture;
}
function draw(s, time) {
  const { ctx:c } = s;
  c.setTransform(2/3,0,0,2/3,0,0);
  c.fillStyle = '#07111d'; c.fillRect(0,0,768,432);
  c.fillStyle = s.accent; c.fillRect(0,0,768,5);
  c.font = '600 18px monospace'; c.fillStyle = '#7f9bad'; c.fillText('NSG // TECH HOUSE', 34, 42);
  c.font = '700 30px monospace'; c.fillStyle = '#eaf8ff'; c.fillText(s.title, 34, 100);
  c.font = '16px monospace'; c.fillStyle = s.accent; c.fillText(s.subtitle, 34, 132);
  c.strokeStyle = '#183044'; c.lineWidth = 1;
  for(let y=170;y<380;y+=42){c.beginPath();c.moveTo(34,y);c.lineTo(734,y);c.stroke()}
  c.strokeStyle = s.accent; c.lineWidth = 3; c.beginPath();
  for(let x=34;x<734;x+=5){const y=278+Math.sin(x*.025+time*1.8+s.phase)*30+Math.sin(x*.009-time)*15;x===34?c.moveTo(x,y):c.lineTo(x,y)}
  c.stroke();
  c.fillStyle = '#9bb6c7'; c.font = '14px monospace';
  c.fillText('SYSTEM LOAD', 36, 198); c.fillText('NETWORK ACTIVITY', 270, 198); c.fillText('SECURE', 600, 198);
  c.fillStyle = s.accent; c.fillRect(36,215,Math.max(12,180+Math.sin(time*1.4+s.phase)*28),7);
  c.fillStyle = '#10b981'; c.beginPath();c.arc(615,235,7,0,Math.PI*2);c.fill();
  c.fillStyle = '#d4e6ef'; c.font='15px monospace';c.fillText('LIVE TELEMETRY  /  60 FPS TARGET',36,398);
  if(Math.floor(time*2)%2===0){c.fillStyle=s.accent;c.fillRect(704,28,12,18)}
  s.texture.needsUpdate = true;
}
export function updateLiveTextures(time) {
  if(lastUpdate >= 0 && time-lastUpdate < .15) return;
  lastUpdate = time;
  for (const screen of screens) draw(screen, time);
}
export function disposeLiveTextures() {
  for (const screen of screens) screen.texture.dispose();
  screens.length = 0;
}
