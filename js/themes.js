// M130 material palette. This is the only theme specification table.
export const THEMES = [
  {id:'1', label:'1 · 백자 한지 미닫이', short:'1 · 백자 한지',
    door:{mode:'slide', material:'hanji', frame:'#9C7A54', panel:'#FAF7F2', glass:.76, depth:10},
    room:{wall:'#FAF7F2',floor:'#DFD3C3',ceiling:'#FDFCFA',side:'#E8E0D4',frame:'#9C7A54',trim:'#9C7A54',light:'#FFF2D6',surface:'hanji',ground:'ash',lighting:'cove',roughness:.65},
    page:{paper:'#FDFCFA',ink:'#1B1917',muted:'#625B52',line:'#D7CFC3'}},
  {id:'2', label:'2 · 한옥 포털', short:'2 · 한옥 포털',
    door:{mode:'slide',material:'glass',frame:'#5C4028',panel:'#F4F3EF',glass:.12,depth:26},
    room:{wall:'#F4F3EF',floor:'#C89B6A',ceiling:'#FBFAF7',side:'#E6E2D9',frame:'#5C4028',trim:'#2C2520',light:'#FFFAF0',surface:'plaster',ground:'pine',lighting:'track',roughness:.58},
    page:{paper:'#FBFAF7',ink:'#2C2520',muted:'#635B51',line:'#D8CFC1'}},
  {id:'3', label:'3 · 화이트 큐브', short:'3 · 화이트 큐브',
    door:{mode:'slide',material:'glass',frame:'#151515',panel:'#F5F5F3',glass:.18,depth:3},
    room:{wall:'#F5F5F3',floor:'#BDBAB3',ceiling:'#FBFBFA',side:'#E4E4E0',frame:'#D6D5D0',trim:'#D2D0CA',light:'#FFFFFF',surface:'plaster',ground:'concrete',lighting:'panel',roughness:.95},
    page:{paper:'#FFFFFF',ink:'#151515',muted:'#60605D',line:'#DADAD6'}},
  {id:'4', label:'4 · 시간의 빛', short:'4 · 시간의 빛',
    door:{mode:'recede',material:'limestone',frame:'#9D8657',panel:'#F2EDE4',glass:1,depth:3},
    room:{wall:'#F2EDE4',floor:'#DDD6CA',ceiling:'#F7F3EC',side:'#DAD1C2',frame:'#9D8657',trim:'#C4B7A0',light:'#FFF4E0',surface:'limestone',ground:'travertine',lighting:'clerestory',roughness:.9},
    page:{paper:'#FAF7F1',ink:'#17140F',muted:'#645B4E',line:'#D7CDBB'}},
  {id:'5', label:'5 · 북촌 유리문', short:'5 · 북촌 유리문',
    door:{mode:'swing',material:'glass',frame:'#1C1E22',panel:'#FAF6F0',glass:.035,depth:3,handle:'#C9A24E'},
    room:{wall:'#FAF6F0',floor:'#6B4E36',ceiling:'#F7F3EB',side:'#E5DED2',frame:'#C9A24E',trim:'#1C1E22',light:'#FFD7A0',surface:'hanji',ground:'walnut',lighting:'track',roughness:.85},
    page:{paper:'#FAF6F0',ink:'#1C1E22',muted:'#65594B',line:'#D5C9B7'}},
  {id:'6', label:'6 · 흙과 돌', short:'6 · 흙과 돌',
    door:{mode:'passage',material:'earth',frame:'#6F685E',panel:'#EAE3D5',glass:0,depth:10},
    room:{wall:'#EAE3D5',floor:'#8F887D',ceiling:'#F3EFE6',side:'#D3C9B8',frame:'#6F685E',trim:'#6F685E',light:'#FFF5E6',surface:'earth',ground:'stone',lighting:'wash',roughness:.92},
    page:{paper:'#F3EFE6',ink:'#26221C',muted:'#5D5549',line:'#CFC4B2'}},
  {id:'7', label:'7 · 사유의 방 (어두운 방)', short:'7 · 사유의 방',
    door:{mode:'passage',material:'dark',frame:'#110E0E',panel:'#171413',glass:1,depth:28},
    room:{wall:'#2C1E1B',floor:'#171413',ceiling:'#110E0E',side:'#1B1311',frame:'#3A2A22',trim:'#171413',light:'#FFF1DC',surface:'earth',ground:'charcoal',lighting:'pin',roughness:1},
    page:{paper:'#171413',ink:'#F5EADC',muted:'#C7B9A6',line:'#5F4A3C'}}
];
export const getTheme = id => THEMES.find(t=>t.id===id) || THEMES[0];

// Deterministic surfaces. World-sized repeats keep the fibres legible at overview.
export function materialCanvas(color, kind, size=512, smoothDark=false) {
  const c=document.createElement('canvas');c.width=c.height=size;
  const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,size,size);
  const dark=(parseInt(color.slice(1,3),16)+parseInt(color.slice(3,5),16)+parseInt(color.slice(5,7),16))/3<70;
  // M134: only the lit room-7 surfaces opt in; legacy door/wood textures stay exact.
  if (dark && smoothDark) return c;
  let seed=73;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  const fiber=kind==='hanji',earth=kind==='earth';
  for(let i=0;i<(fiber?6500:11000);i++){
    const px=random()*size,py=random()*size;
    x.strokeStyle=i%2?(dark?'#FFFFFF04':'#FFFFFF18'):(dark?'#00000007':'#20180E0A');x.fillStyle=x.strokeStyle;
    if(fiber){x.strokeStyle=i%2?'#FFFFFF6B':'#8D785C30';x.lineWidth=.65+random()*.8;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+random()*9-4,py+7,px+random()*18-9,py+8+random()*20);x.stroke();}
    else x.fillRect(px,py,earth?1.6:1,earth?1.3:1);
  }
  if(['ash','pine','walnut'].includes(kind)){
    // Wide boards run across the wall, never as strong converging camera stripes.
    for(let y=0;y<size;y+=size/4){x.fillStyle='#241B1309';x.fillRect(0,y,size,1);
      for(let n=0;n<35;n++){const gy=y+random()*size/4;x.strokeStyle='#241B1305';x.beginPath();x.moveTo(0,gy);x.bezierCurveTo(size/3,gy-2,size*2/3,gy+2,size,gy);x.stroke();}}
  }
  if(kind==='travertine'){
    x.strokeStyle='#5A51410F';x.lineWidth=1;
    for(let v=0;v<size;v+=size/2){x.beginPath();x.moveTo(v,0);x.lineTo(v,size);x.moveTo(0,v);x.lineTo(size,v);x.stroke();}
  }
  if(['stone','limestone','concrete','earth','charcoal','travertine'].includes(kind)){
    for(let i=0;i<45;i++){const px=random()*size,py=random()*size,r=20+random()*70;
      const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,i%2?'#FFFFFF07':'#30271C05');g.addColorStop(1,'#00000000');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}
  }
  if(earth && !dark){ // [claude 12-06] theme 7 (dark) keeps the smooth pre-M132 wall (동업자 「수정전이 좋아 … 벽 무늬가 너무이상해」)
    // Broad overlapping trowel strokes, rather than pixel noise alone.
    for(let i=0;i<95;i++){
      const px=random()*size,py=random()*size,w=40+random()*130,h=12+random()*36;
      x.save();x.translate(px,py);x.rotate((random()-.5)*.8);
      const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,dark?'#C89A6610':'#FFFFFF3B');g.addColorStop(.65,'#00000000');g.addColorStop(1,dark?'#0000000A':'#6F60451B');
      x.fillStyle=g;x.beginPath();x.ellipse(0,0,w,h,0,0,Math.PI*2);x.fill();x.restore();
    }
  }
  return c;
}

// One non-repeating floor map. Canvas top = the wall after the plane's -PI/2 rotation.
// All plank grain runs left/right. No long joints aimed at the camera.
export function floorCanvas(color,kind,worldWidth,worldDepth,size=2048) {
  const c=document.createElement('canvas');c.width=size;c.height=size/2;
  const x=c.getContext('2d'),h=c.height;
  const rgb=color.match(/[\da-f]{2}/gi).map(v=>parseInt(v,16));
  const mix=(target,a)=>'#'+rgb.map((v,i)=>Math.round(v+(target[i]-v)*a).toString(16).padStart(2,'0')).join('');
  const dark=kind==='charcoal',near=mix([255,249,238],dark?.075:.035),far=mix([0,0,0],dark?.015:.045);
  const g=x.createLinearGradient(0,0,0,h-1);g.addColorStop(0,near);g.addColorStop(.22,color);g.addColorStop(1,far);
  x.fillStyle=g;x.fillRect(0,0,size,h);
  let seed=217;const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  // Leave the two endpoint rows clean for repeatable sRGB measurements.
  x.save();x.beginPath();x.rect(0,1,size,h-2);x.clip();
  if(['ash','pine','walnut'].includes(kind)){
    const board=Math.max(5,h*.42/worldDepth);
    for(let y=board;y<h;y+=board){
      x.fillStyle=kind==='walnut'?'#21140D2A':'#59402424';x.fillRect(0,y,size,1.3);
      x.fillStyle='#FFFFFF12';x.fillRect(0,y+1.3,size,.7);
      for(let n=0;n<7;n++){
        const gy=y+random()*board;x.strokeStyle=n%2?'#FFFFFF0C':'#30201413';x.lineWidth=.55;
        x.beginPath();x.moveTo(0,gy);x.bezierCurveTo(size/3,gy-1,size*2/3,gy+1,size,gy);x.stroke();
      }
    }
  }else if(kind==='travertine'){
    // Square 2.6m tiles: short, staggered vertical joins end at each cross-wall joint.
    const tw=size*2.6/worldWidth,th=h*2.6/worldDepth;
    x.strokeStyle='#76684F28';x.lineWidth=1.15;
    for(let y=0,row=0;y<h;y+=th,row++){
      x.beginPath();x.moveTo(0,y);x.lineTo(size,y);x.stroke();
      for(let u=(row%2)*tw*.5;u<size;u+=tw){x.beginPath();x.moveTo(u,y+1);x.lineTo(u,y+th-1);x.stroke();}
    }
  }else if(kind==='stone'){
    const th=h*2.2/worldDepth,tw=size*3.3/worldWidth;
    for(let y=-th,row=0;y<h;y+=th,row++){
      let u=-tw*(row%2)*.6;
      while(u<size){
        const w=tw*(.7+random()*.7),j=th*(random()-.5)*.22;
        const pts=[[u,y+j],[u+w*.86,y+th*.04],[u+w,y+th*.83],[u+w*.08,y+th+j]];
        x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath();
        x.fillStyle=row%2?'#F5E8D510':'#302C2210';x.fill();x.strokeStyle='#3C372D45';x.lineWidth=1.8;x.stroke();u+=w;
      }
    }
  }
  if(['concrete','travertine','stone','charcoal'].includes(kind)){
    const count=kind==='concrete'?70:95;
    for(let i=0;i<count;i++){
      const px=random()*size,py=random()*h,rx=size*(.025+random()*.065),ry=h*(.02+random()*.08);
      x.save();x.translate(px,py);x.scale(rx,ry);
      const cloud=x.createRadialGradient(0,0,0,0,0,1);
      cloud.addColorStop(0,i%2?(dark?'#DCD6CB06':'#FFFFFF2B'):(dark?'#00000008':'#554D3E18'));
      cloud.addColorStop(1,'#00000000');x.fillStyle=cloud;x.fillRect(-1,-1,2,2);x.restore();
    }
  }
  if(dark){
    const sheen=x.createLinearGradient(0,0,0,h*.12);sheen.addColorStop(0,'#CEC4B41A');sheen.addColorStop(1,'#CEC4B400');
    x.fillStyle=sheen;x.fillRect(0,1,size,h*.12);
  }
  x.restore();
  c.dataset.floorColor=color;c.dataset.nearWall=near;c.dataset.nearCamera=far;
  return c;
}

const doorTextures=new Map();
export function applyTheme(id, root=document.documentElement) {
  const t=getTheme(id),d=t.door,r=t.room,p=t.page;
  root.dataset.tone=t.id;root.dataset.door=d.material;root.dataset.opening=d.mode;
  const vars={wall:r.wall,floor:r.floor,ceiling:r.ceiling,paper:p.paper,ink:p.ink,muted:p.muted,line:p.line,
    'door-frame':d.frame,'door-panel':d.panel,'door-glass':d.glass,'door-depth':`${d.depth}px`,'light':r.light,'frame':r.frame,'handle':d.handle||d.frame};
  for(const [key,value] of Object.entries(vars))root.style.setProperty(`--${key}`,value);
  if(!doorTextures.has(id))doorTextures.set(id,`url("${materialCanvas(d.panel,d.material,d.material==='hanji'?512:256).toDataURL()}")`);
  root.style.setProperty('--door-texture',doorTextures.get(id));
  if(!doorTextures.has(id+'frame'))doorTextures.set(id+'frame',`url("${materialCanvas(d.frame,'pine',256).toDataURL()}")`);
  root.style.setProperty('--wood-frame',doorTextures.get(id+'frame'));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',r.wall);
  return t;
}
