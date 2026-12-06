import * as THREE from 'three';
import { gsap } from 'gsap';
import { Observer } from 'gsap/Observer';
import { Flip } from 'gsap/Flip';
import { galleryLayout, cameraPose, entryStateAt, ENTRY } from './data.js';
import { getTheme, materialCanvas, floorCanvas } from './themes.js';
import { createSpotBeam, aimSpotBeam } from './spotBeam.js';
gsap.registerPlugin(Observer, Flip);
export { gsap, Observer, Flip };

export async function createGallery(stage, works, tone) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.NoToneMapping;
  stage.prepend(renderer.domElement);
  const camera=new THREE.PerspectiveCamera(42,1,.1,150);
  camera.rotation.set(0,0,0); // Always parallel to one wall; never use lookAt or camera controls.
  const state = {t: 0, ...entryStateAt(0)};
  const centerY = 2.6;
  let spacing = 7.5;
  const dimensions=works.map(w=>({width:2.8,height:2.8/w.ratio}));
  const artworkGroups = [];
  const frameMaterials = [];
  const artworkGlows = [];
  let activeTheme=getTheme(tone);
  let distance=6, reserve=0, bottom=0, width=1,height=1, frames=0;
  let scheduled=false;
  let overviewX = 0, overviewDistance = 6;
  let layout;
  function draw() {
    scheduled = false;
    const {x, z} = cameraPose(layout, state);
    const lift = layout.overviewLift || 0, near = layout.distance, far = layout.overviewDistance;
    camera.position.set(x, centerY + lift * Math.max(0, Math.min(1, (z - near) / Math.max(.001, far - near))), z);
    renderer.render(scene, camera);
    frames++;
  }
  function invalidate(){if(!scheduled){scheduled=true;requestAnimationFrame(draw);}}
  const tTo=gsap.quickTo(state,'t',{duration:1,ease:'power3.out',onUpdate:invalidate});
  let wallMaterial=new THREE.MeshBasicMaterial();
  let floorMaterial=new THREE.MeshBasicMaterial({color:0xffffff});
  const wall=new THREE.Mesh(new THREE.PlaneGeometry(1,1),wallMaterial);scene.add(wall);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(1,1),floorMaterial);floor.rotation.x=-Math.PI/2;scene.add(floor);
  let sideMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  let ceilingMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const sides=[-1,1].map(()=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),sideMaterial);scene.add(mesh);return mesh;});
  const ceiling=new THREE.Mesh(new THREE.PlaneGeometry(1,1),ceilingMaterial);ceiling.rotation.x=Math.PI/2;scene.add(ceiling);
  const basicRoomMaterials={wall:wallMaterial,floor:floorMaterial,side:sideMaterial,ceiling:ceilingMaterial};
  const litRoomMaterials=Object.fromEntries(Object.keys(basicRoomMaterials).map(key=>[key,
    new THREE.MeshStandardMaterial({name:`M134 ${key}`,roughness:.92,metalness:0,dithering:true,
      side:basicRoomMaterials[key].side})]));
  // OpenMuseum's fixed SpotLight pool / coverage-distance approach (M133 verified MIT).
  // This is a local implementation using the Three.js API, without copied project code.
  const pinLights=works.map((_,i)=>{
    const light=new THREE.SpotLight('#FFF1DC',0,0,Math.PI/6,.55,2);
    light.name=`M134 work ${i+1} spotlight`;light.castShadow=false;light.visible=false;
    scene.add(light,light.target);return light;
  });
  const pinAmbient=new THREE.HemisphereLight('#FFFFFF','#FFFFFF',Math.PI);
  pinAmbient.name='M134 room ambient';pinAmbient.visible=false;scene.add(pinAmbient);
  const spotBeams=works.map(()=>{const beam=createSpotBeam();scene.add(beam);return beam;});
  // NeutralToneMapping also lowers dark colours. Invert only its low-range offset
  // for the ambient base, keeping the original dark-room palette outside the spots.
  // r180: src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js
  function preserveNeutralBase(color){
    const targetMin=Math.min(color.r,color.g,color.b);
    const inputMin=targetMin<.04?Math.sqrt(targetMin/6.25):targetMin+.04;
    return color.addScalar(inputMin-targetMin);
  }
  function neutralTextureTint(color){
    const base=new THREE.Color(color),lifted=preserveNeutralBase(base.clone());
    return new THREE.Color(lifted.r/base.r,lifted.g/base.g,lifted.b/base.b);
  }
  const base=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0xa7a69a,transparent:true,opacity:.18}));scene.add(base);
  function canvasTexture(canvas){const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;}
  function surfaceTexture(color,kind){
    const t=canvasTexture(materialCanvas(color,kind,512,activeTheme.id==='7'));
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    return t;
  }
  const seamCanvas=document.createElement('canvas');seamCanvas.width=2;seamCanvas.height=64;
  const seamContext=seamCanvas.getContext('2d'),seamGradient=seamContext.createLinearGradient(0,0,0,64);
  seamGradient.addColorStop(0,'#88847600');seamGradient.addColorStop(.5,'#88847628');seamGradient.addColorStop(1,'#88847600');
  seamContext.fillStyle=seamGradient;seamContext.fillRect(0,0,2,64);
  const seam=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:canvasTexture(seamCanvas),transparent:true,depthWrite:false}));scene.add(seam);
  const poolCanvas=document.createElement('canvas');poolCanvas.width=poolCanvas.height=256;
  const poolContext=poolCanvas.getContext('2d'),poolGradient=poolContext.createRadialGradient(128,100,0,128,128,128);
  poolGradient.addColorStop(0,'#fff7ddD0');poolGradient.addColorStop(.4,'#fff7dd85');poolGradient.addColorStop(.75,'#fff7dd30');poolGradient.addColorStop(1,'#fff7dd00');
  poolContext.fillStyle=poolGradient;poolContext.fillRect(0,0,256,256);
  const poolMaterial=new THREE.MeshBasicMaterial({map:canvasTexture(poolCanvas),transparent:true,depthWrite:false,opacity:.55});
  const pools=works.map(()=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),poolMaterial);scene.add(mesh);return mesh;});
  const edgeMaterial=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide});
  const edges=[-1,1].map(()=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),edgeMaterial);scene.add(mesh);return mesh;});
  const ceilingAccent=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));scene.add(ceilingAccent);
  const slit=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));scene.add(slit);
  // Wall-sized light maps remain visible both across the room and beside work 1.
  const wallLightCanvas=document.createElement('canvas');wallLightCanvas.width=2048;wallLightCanvas.height=512;
  const wallLight=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:canvasTexture(wallLightCanvas),transparent:true,depthWrite:false}));scene.add(wallLight);
  const ceilingPanels=works.map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#FFFFFF',side:THREE.DoubleSide}));m.rotation.x=Math.PI/2;scene.add(m);return m;});
  const spotHeads=works.map(()=>{const m=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:'#1C1E22'}));scene.add(m);return m;});
  const spotLenses=works.map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#FFE5B7',side:THREE.DoubleSide}));scene.add(m);return m;});
  const floorPools=works.map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:poolMaterial.map,color:'#FFE0AA',transparent:true,opacity:.2,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);return m;});
  // [claude 12-06] Theme 7 room joints (동업자 「천장 · 벽 · 바닥 그 경계가 살짝 어색」): a real baseboard and
  // cornice (OpenMuseum Room.ts idea: BASEBOARD_HEIGHT .14 m, CORNICE) + soft contact shadows where the
  // planes meet, instead of a bare colour change. Lit Standard materials with dithering.
  const aoCanvas=document.createElement('canvas');aoCanvas.width=4;aoCanvas.height=512;
  {const x=aoCanvas.getContext('2d'),g=x.createLinearGradient(0,0,0,512);
   g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.35,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,4,512);}
  const aoTexture=canvasTexture(aoCanvas);
  const aoMaterial=new THREE.MeshBasicMaterial({map:aoTexture,transparent:true,depthWrite:false,dithering:true,color:'#000000'});
  aoMaterial.color.set('#ffffff');
  const wallAoBottom=new THREE.Mesh(new THREE.PlaneGeometry(1,1),aoMaterial);wallAoBottom.rotation.z=Math.PI;scene.add(wallAoBottom);
  const wallAoTop=new THREE.Mesh(new THREE.PlaneGeometry(1,1),aoMaterial);scene.add(wallAoTop);
  const floorAo=new THREE.Mesh(new THREE.PlaneGeometry(1,1),aoMaterial);floorAo.rotation.x=-Math.PI/2;scene.add(floorAo);
  const baseboardMaterial=new THREE.MeshStandardMaterial({color:'#3B3330',roughness:.6,dithering:true});
  const corniceMaterial=new THREE.MeshStandardMaterial({color:'#352D2A',roughness:.9,dithering:true});
  const baseboard=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),baseboardMaterial);scene.add(baseboard);
  const baseboardLip=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:'#5A4C44',roughness:.5,dithering:true}));scene.add(baseboardLip);
  const cornice=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),corniceMaterial);scene.add(cornice);
  const joints=[wallAoBottom,wallAoTop,floorAo,baseboard,baseboardLip,cornice];
  let floorKey='';
  function paintWallLight(roomWidth,roomHeight){
    const x=wallLightCanvas.getContext('2d'),w=wallLightCanvas.width,h=wallLightCanvas.height,id=activeTheme.id;
    x.clearRect(0,0,w,h);
    if(id==='1'||id==='6'){
      const g=x.createLinearGradient(0,0,0,h*(id==='6'?.95:.42));
      g.addColorStop(0,id==='6'?'#FFF2DADB':'#FFDA969C');g.addColorStop(.3,id==='6'?'#FFF6E6A0':'#FFE3AC48');g.addColorStop(1,'#FFF4E000');
      x.fillStyle=g;x.fillRect(0,0,w,h);
    }
    if(id==='4'){
      // Several broad, feathered diagonal shafts; no rays are painted on the floor.
      x.save();x.filter='blur(9px)';
      const spacing=w*4.5/roomWidth,shift=w*roomHeight*.42/roomWidth;
      for(let u=-spacing;u<w+shift;u+=spacing){
        x.save();x.transform(1,0,-shift/h,1,u,0);
        const band=spacing*.32,g=x.createLinearGradient(0,0,band,0);
        g.addColorStop(0,'#E4AD5700');g.addColorStop(.18,'#E4AD574F');g.addColorStop(.5,'#FFD58B73');g.addColorStop(.83,'#E4AD574F');g.addColorStop(1,'#E4AD5700');
        x.fillStyle=g;x.fillRect(0,-20,band,h+40);x.restore();
      }x.restore();
    }
    if(id==='5'){
      layout.positions.forEach((position,i)=>{
        const cx=(position-layout.wallLeft)/roomWidth*w,top=(layout.ceilingY-centerY-dimensions[i].height*.9)/roomHeight*h;
        const spread=dimensions[i].width*1.25/roomWidth*w;
        x.save();x.filter='blur(7px)';
        const g=x.createLinearGradient(0,top,0,h);
        g.addColorStop(0,'#E8AD5566');g.addColorStop(.5,'#F6D0984A');
        g.addColorStop(1,'#FFF0CE00');
        x.fillStyle=g;x.beginPath();x.moveTo(cx-spread*.08,top);x.lineTo(cx+spread*.08,top);x.lineTo(cx+spread,h);x.quadraticCurveTo(cx,h+18,cx-spread,h);x.closePath();x.fill();x.restore();
      });
    }
    wallLight.material.map.needsUpdate=true;
  }
  function updateFloor(roomWidth,roomDepth){
    const r=activeTheme.room,key=`${activeTheme.id}:${roomWidth}:${roomDepth}`;
    if(key===floorKey)return;floorKey=key;
    if(activeTheme.id==='7'){
      // A uniform charcoal base avoids baked sheen/grain under the actual lights.
      floorMaterial.map?.dispose();floorMaterial.map=null;floorMaterial.color.set(r.floor);
      preserveNeutralBase(floorMaterial.color);
      floorMaterial.needsUpdate=true;return;
    }
    const canvas=floorCanvas(r.floor,r.ground,roomWidth,roomDepth);
    floorMaterial.map?.dispose();floorMaterial.map=canvasTexture(canvas);floorMaterial.needsUpdate=true;
  }
  function placeAccents(){
    if(!layout)return;
    const r=activeTheme.room,{floorY,ceilingY,wallLeft,wallRight}=layout;
    const roomWidth=wallRight-wallLeft,roomHeight=ceilingY-floorY,roomX=(wallRight+wallLeft)/2;
    const id=activeTheme.id,roomDepth=1.8*overviewDistance+distance;
    updateFloor(roomWidth,roomDepth);
    wallMaterial.map.repeat.set(roomWidth/5,roomHeight/5);
    sideMaterial.map.repeat.set(Math.min(spacing*.65,overviewDistance*.25)/5,roomHeight/5);
    edges.forEach((edge,i)=>{edge.scale.set(id==='2'?.26:id==='4'?.18:.065,roomHeight,1);edge.position.set(i?wallRight-.05:wallLeft+.05,(floorY+ceilingY)/2,-.13);edge.rotation.y=id==='4'?(i?-.5:.5):0;edge.visible=id!=='3'&&id!=='7';});
    const beam=id==='2'||id==='5';
    ceilingAccent.rotation.x=0;
    ceilingAccent.scale.set(roomWidth,beam?(id==='2'?.24:.10):.22,1);
    ceilingAccent.position.set(roomX,ceilingY-(beam?.32:.13),-.12);
    if(id==='7'){
      // Put the same track above the works, forward of the wall for a 30-degree aim.
      ceilingAccent.rotation.x=Math.PI/2;
      ceilingAccent.scale.set(roomWidth,.10,1);
      ceilingAccent.position.set(roomX,ceilingY-.13,Math.max(1,(ceilingY-.58-centerY)*Math.tan(Math.PI/6)));
    }
    ceilingAccent.visible=['1','2','5','6','7'].includes(id);
    slit.scale.set(roomWidth*.97,.27,1);slit.position.set(roomX,ceilingY-.19,-.11);slit.visible=id==='4';
    wallLight.scale.set(roomWidth,roomHeight,1);wallLight.position.set(roomX,(floorY+ceilingY)/2,-.145);
    wallLight.visible=id!=='7';
    paintWallLight(roomWidth,roomHeight);
    base.scale.set(roomWidth,id==='2'?.22:id==='5'?.08:id==='3'?.025:.035,1);
    base.position.set(roomX,floorY+(id==='2'?.11:id==='5'?.04:.015),-.12);
    base.material.opacity=id==='2'||id==='5'?1:id==='3'?.62:.3;
    joints.forEach(m=>{m.visible=id==='7';});
    if(id==='7'){
      const wallZ=-.16,bbH=.24,bbD=.035;
      baseboard.scale.set(roomWidth,bbH,bbD);baseboard.position.set(roomX,floorY+bbH/2,wallZ+bbD/2);
      baseboardLip.scale.set(roomWidth,.012,bbD+.006);baseboardLip.position.set(roomX,floorY+bbH-.006,wallZ+bbD/2+.003);
      cornice.scale.set(roomWidth,.2,.07);cornice.position.set(roomX,ceilingY-.1,wallZ+.035);
      // contact shadows: wall just above the baseboard, wall under the cornice, floor in front of the wall
      wallAoBottom.scale.set(roomWidth,1.1,1);wallAoBottom.position.set(roomX,floorY+bbH+.55,wallZ+.004);
      wallAoTop.scale.set(roomWidth,1.4,1);wallAoTop.position.set(roomX,ceilingY-.2-.7,wallZ+.004);
      floorAo.scale.set(roomWidth,1.6,1);floorAo.position.set(roomX,floorY+.004,wallZ+.8);
    }
    base.visible=id!=='7';seam.visible=id!=='7';
    ceilingPanels.forEach((p,i)=>{p.visible=id==='3';p.scale.set(1.6,1.6,1);p.position.set(layout.positions[i],ceilingY-.025,2);});
    spotHeads.forEach((p,i)=>{p.visible=id==='5'||id==='7';p.scale.set(.22,.32,.35);p.position.set(layout.positions[i],ceilingY-.48,.12);});
    spotLenses.forEach((p,i)=>{p.visible=id==='5'||id==='7';p.scale.set(.13,.12,1);p.position.set(layout.positions[i],ceilingY-.58,.303);});
    floorPools.forEach(p=>{p.visible=false;});
    pinLights.forEach((light,i)=>{
      light.visible=id==='7';spotBeams[i].visible=id==='7';
      if(id!=='7'){light.intensity=0;return;}
      const trackZ=Math.max(1,(ceilingY-.58-centerY)*Math.tan(Math.PI/6));
      light.position.set(layout.positions[i],ceilingY-.58,trackZ);
      light.target.position.set(layout.positions[i],centerY,-.16);
      const targetDistance=light.position.distanceTo(light.target.position);
      // Cover the frame as well as the image; inverse-square compensation survives resize.
      const coverage=Math.max(dimensions[i].width*.8,dimensions[i].height*.72);
      light.angle=Math.atan(coverage/targetDistance);
      light.intensity=2.4*targetDistance*targetDistance;
      spotHeads[i].position.z=trackZ;
      spotHeads[i].lookAt(light.target.position);
      spotLenses[i].position.copy(light.position);
      spotLenses[i].lookAt(light.target.position);
      aimSpotBeam(spotBeams[i],light,-.16);
    });
    if(id!=='7'){
      spotHeads.forEach(p=>p.rotation.set(0,0,0));
      spotLenses.forEach(p=>p.rotation.set(0,0,0));
    }
    pools.forEach((pool,i)=>{
      pool.visible=['1','5'].includes(id);
      pool.scale.set(dimensions[i].width*(id==='7'?1.8:2.1),dimensions[i].height*(id==='7'?1.65:1.9),1);
      pool.position.set(layout.positions[i],centerY+.22,-.13);
    });
  }
  function setTone(value) {
    activeTheme=getTheme(value);
    const r=activeTheme.room;
    wallMaterial.map?.dispose();
    sideMaterial.map?.dispose();ceilingMaterial.map?.dispose();
    const lit=activeTheme.id==='7',materials=lit?litRoomMaterials:basicRoomMaterials;
    wallMaterial=materials.wall;floorMaterial=materials.floor;
    sideMaterial=materials.side;ceilingMaterial=materials.ceiling;
    wall.material=wallMaterial;floor.material=floorMaterial;ceiling.material=ceilingMaterial;
    sides.forEach(s=>{s.material=sideMaterial;});
    renderer.toneMapping=lit?THREE.NeutralToneMapping:THREE.NoToneMapping;
    pinAmbient.visible=lit;
    wallMaterial.map = surfaceTexture(r.wall,r.surface);
    wallMaterial.needsUpdate = true;
    sideMaterial.color.set('#ffffff');sideMaterial.map=surfaceTexture(r.side,r.surface);sideMaterial.needsUpdate=true;
    ceilingMaterial.color.set('#ffffff');ceilingMaterial.map=surfaceTexture(r.ceiling,'plaster');ceilingMaterial.needsUpdate=true;
    if(lit){
      wallMaterial.color.copy(neutralTextureTint(r.wall));
      sideMaterial.color.copy(neutralTextureTint(r.side));
      ceilingMaterial.color.copy(neutralTextureTint(r.ceiling));
    }
    edgeMaterial.color.set(r.trim);base.material.color.set(r.trim);base.material.opacity=value==='7'?.4:.2;
    ceilingAccent.material.color.set(['track','pin'].includes(r.lighting)?r.trim:r.light);
    slit.material.color.set(r.light);poolMaterial.color.set(r.light);poolMaterial.opacity=r.lighting==='pin'?.36:.55; // [claude 12-06] 7: less spot light (동업자 「빛 줄이고」)
    // Same quiet frame on all 4 works; the lighter fillet separates the dark work 2 from a dark wall.
    const frameBase = new THREE.Color(r.frame), frameLight = new THREE.Color(r.light);
    frameMaterials.forEach(pair => {
      const m=lit?pair.lit:pair.basic;
      pair.frame.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const key=Object.keys(pair.basic).find(k=>mesh.material===pair.basic[k]||mesh.material===pair.lit[k]);
        mesh.material=m[key];
      });
      // outer moulding = darker than the theme frame colour; inner liner = a warm lighter wood
      m.top.color.copy(frameBase).multiplyScalar(.72);
      m.side.color.copy(frameBase).multiplyScalar(.62);
      m.bottom.color.copy(frameBase).multiplyScalar(.5);
      m.liner.color.copy(frameBase).lerp(frameLight, .2);
      m.linerTop.color.copy(frameBase).lerp(frameLight, .14);
      m.fillet.color.copy(frameBase).lerp(frameLight, .32);
      if(lit)Object.values(m).forEach(material=>preserveNeutralBase(material.color));
    });
    artworkGlows.forEach(g=>{g.visible=false;});
    scene.background = new THREE.Color(r.wall);
    placeAccents();
    invalidate();
  }
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=256;const sx=shadowCanvas.getContext('2d');sx.shadowColor='#282820';sx.shadowBlur=16;sx.shadowOffsetY=8;sx.fillStyle='#282820';sx.fillRect(27,25,202,202);const shadowTexture=canvasTexture(shadowCanvas);
  const textures=await Promise.all(works.map(w=>new THREE.TextureLoader().loadAsync(w.image)));
  textures.forEach((texture, i) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    const d = dimensions[i];
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(d.width + .4, d.height + .4),
      new THREE.MeshBasicMaterial({map: shadowTexture, transparent: true, opacity: .14, depthWrite: false})
    );
    shadow.position.set(.025, -.04, -.10);
    // [claude 12-06] Hung-in-a-frame look (동업자 「액자에 걸리는듯한 느낌 … 너무 눈에 틔지않는걸로」).
    // Two-tone (동업자 「겉부분을 더 진하게 · 투톤 · 테두리 겉이랑 안 색 달라야」): dark outer moulding,
    // lighter inner liner one step back, thin fillet next to the painting.
    const frame = new THREE.Group();
    const outer = .085, liner = .05, depth = .07, fillet = .014;
    const mats = {top: new THREE.MeshBasicMaterial(), side: new THREE.MeshBasicMaterial(),
      bottom: new THREE.MeshBasicMaterial(), liner: new THREE.MeshBasicMaterial(),
      linerTop: new THREE.MeshBasicMaterial(), fillet: new THREE.MeshBasicMaterial()};
    const addBar = (w, h, x, y, z, dz, m) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, dz), m);
      mesh.position.set(x, y, z);
      frame.add(mesh);
    };
    const ring = (w, h, t, z, dz, top, side, bottom) => {
      addBar(w + 2 * t, t, 0, h / 2 + t / 2, z, dz, top);
      addBar(w + 2 * t, t, 0, -h / 2 - t / 2, z, dz, bottom);
      addBar(t, h, -w / 2 - t / 2, 0, z, dz, side);
      addBar(t, h, w / 2 + t / 2, 0, z, dz, side);
    };
    const W0 = d.width + 2 * fillet, H0 = d.height + 2 * fillet;
    const W1 = W0 + 2 * liner, H1 = H0 + 2 * liner;
    ring(W0, H0, liner, -.008, depth * .7, mats.linerTop, mats.liner, mats.liner);
    ring(W1, H1, outer, 0, depth, mats.top, mats.side, mats.bottom);
    const filletMesh = new THREE.Mesh(new THREE.PlaneGeometry(W0, H0), mats.fillet);
    filletMesh.position.z = depth / 2 - .02;
    frame.add(filletMesh);
    frame.position.z = -.015;
    const litMats=Object.fromEntries(Object.keys(mats).map(key=>[key,
      new THREE.MeshStandardMaterial({name:`M134 frame ${key}`,roughness:.9,metalness:0,dithering:true})]));
    frameMaterials.push({frame,basic:mats,lit:litMats});
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(d.width+.3,d.height+.3),new THREE.MeshBasicMaterial({map:poolMaterial.map,color:'#FFF1DC',transparent:true,opacity:.5,depthWrite:false}));
    glow.position.z=-.12;glow.visible=false;artworkGlows.push(glow);
    const painting = new THREE.Mesh(
      new THREE.PlaneGeometry(d.width, d.height),
      new THREE.MeshBasicMaterial({map: texture, toneMapped: false})
    );
    painting.name=`M134 painting ${i+1}`;
    painting.position.z = .018;
    group.add(glow, shadow, frame, painting);
    scene.add(group);
    artworkGroups.push(group);
  });
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const desktop = matchMedia('(min-width:900px) and (orientation:landscape)').matches;
    layout = galleryLayout(works, width, height, desktop);
    const {top, freeH, worldPerPixel, offsetX} = layout;
    ({reserve, bottom, distance, spacing, overviewX, overviewDistance} = layout);
    // One viewing distance and the same 64% contain framing for every work.
    dimensions.forEach((d, i) => {
      const pixelHeight = layout.sizes[i].height;
      const scale = pixelHeight * worldPerPixel / (2.8 / works[i].ratio);
      d.width = 2.8 * scale;
      d.height = 2.8 / works[i].ratio * scale;
      artworkGroups[i].scale.set(scale, scale, 1);
    });
    artworkGroups.forEach((group, i) => group.position.set(layout.positions[i], centerY, 0));
    const {floorY, ceilingY, wallLeft, wallRight} = layout;
    const roomWidth=wallRight-wallLeft,roomHeight=ceilingY-floorY,roomX=(wallRight+wallLeft)/2;
    const roomDepth=1.8*overviewDistance+distance;
    wall.scale.set(roomWidth,roomHeight,1);wall.position.set(roomX,(floorY+ceilingY)/2,-.16);
    floor.scale.set(roomWidth,roomDepth,1);floor.position.set(roomX,floorY,roomDepth/2-.16);
    ceiling.scale.set(roomWidth,roomDepth,1);ceiling.position.set(roomX,ceilingY,roomDepth/2-.16);
    const sideDepth=Math.min(spacing*.65,overviewDistance*.25);
    sides.forEach((side,i)=>{side.rotation.y=i===0?Math.PI/2:-Math.PI/2;side.scale.set(sideDepth,roomHeight,1);side.position.set(i===0?wallLeft:wallRight,(floorY+ceilingY)/2,sideDepth/2-.16);});
    base.scale.set(roomWidth,.025,1);base.position.set(roomX,floorY+.014,-.145);
    seam.scale.set(roomWidth,.085,1);seam.position.set(roomX,ceilingY-.02,-.145);
    pools.forEach((pool,i)=>{pool.scale.set(dimensions[i].width*1.8,dimensions[i].height*1.65,1);pool.position.set(layout.positions[i],centerY+.25,-.15);});
    placeAccents();
    camera.aspect = width / height;
    camera.setViewOffset(width, height, offsetX, (bottom - top) / 2, width, height);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    invalidate();
  }
  new ResizeObserver(resize).observe(stage);setTone(tone);resize();stage.classList.add('webgl');
  return {
    setTone, resize, state,
    go(index, instant = false, automatic = false) {
      if (instant) {
        tTo.tween.pause();
        state.t = index;
        invalidate();
        return Promise.resolve();
      }
      tTo(index);
      const tween = tTo.tween.duration(automatic ? 2.5 : 1);
      return tween.then();
    },
    entryAt(seconds) {
      Object.assign(state,entryStateAt(seconds));
      invalidate();
    },
    approach(duration = 1.6) {
      tTo.tween.pause();
      state.truck=state.entry=state.door=1;
      if(!duration){Object.assign(state,entryStateAt(ENTRY.total));invalidate();return Promise.resolve();}
      return gsap.to(state, {overview: 0, duration, ease: 'power2.out', onUpdate: invalidate}).then();
    },
    measure() {
      camera.updateMatrixWorld();
      // Inspect actual active materials in connected Chrome without another render pass.
      const materialList=new Map(),lights=[];
      scene.traverseVisible(object=>{
        if(object.isLight)lights.push({name:object.name,type:object.type,intensity:object.intensity,
          castShadow:object.castShadow,decay:object.decay,penumbra:object.penumbra});
        if(!object.isMesh)return;
        const m=object.material,key=`${m.name||m.type}:${m.type}:${m.toneMapped}`;
        if(!materialList.has(key))materialList.set(key,{name:m.name||m.type,type:m.type,
          toneMapped:m.toneMapped,dithering:m.dithering,roughness:m.roughness,
          depthWrite:m.depthWrite,meshes:0});
        materialList.get(key).meshes++;
      });
      const rect = stage.getBoundingClientRect();
      const corners = dimensions.map((d, i) => {
        const pts = [[-d.width / 2, -d.height / 2], [d.width / 2, d.height / 2]]
          .map(([x, y]) => new THREE.Vector3(x + layout.positions[i], y + centerY, .018).project(camera));
        return {id: i + 1, left: (pts[0].x + 1) * width / 2,
          top: (1 - pts[1].y) * height / 2, right: (pts[1].x + 1) * width / 2,
          bottom: (1 - pts[0].y) * height / 2};
      });
      return {state: {...state}, rotation: camera.rotation.toArray().slice(0, 3),
        position: camera.position.toArray(), fov: camera.fov, distance, frames,
        stage: {x: rect.x, y: rect.y, width, height}, reserve, bottom,
        overviewX, overviewDistance, door:state.door, truck:state.truck,
        positions:[...layout.positions],wallEnds:[layout.wallLeft,layout.wallRight],
        floorY:layout.floorY,ceilingY:layout.ceilingY,corners,
        lighting:{theme:activeTheme.id,toneMapping:renderer.toneMapping,lights,
          materials:[...materialList.values()],shadowMap:renderer.shadowMap.enabled}};
    }
  };
}
