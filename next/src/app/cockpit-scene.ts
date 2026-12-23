import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type ViewName = "driver" | "seat" | "door";
export type LeatherPattern = "quilt" | "smooth";
export type CockpitControls = {
  view: (name: ViewName) => void;
  leather: (tone: string, pattern: LeatherPattern) => void;
  look: (dx: number, dy: number) => void;
  dispose: () => void;
};

function leatherTexture(quilt: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  let seed = 127;
  const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const image = ctx.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) {
    const shade = Math.floor(218 + next() * 24);
    image.data[i] = image.data[i + 1] = image.data[i + 2] = shade;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  if (quilt) {
    for (let x = -64; x < 320; x += 64) {
      for (let y = -64; y < 320; y += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y - 32); ctx.lineTo(x + 32, y); ctx.lineTo(x, y + 32); ctx.lineTo(x - 32, y); ctx.closePath();
        ctx.fillStyle = "rgba(255,255,255,.13)"; ctx.fill();
        ctx.strokeStyle = "rgba(65,54,47,.48)";ctx.lineWidth = 4;ctx.stroke();
        ctx.strokeStyle = "rgba(255,243,223,.75)";ctx.lineWidth = 1.4;ctx.setLineDash([2,4]);ctx.stroke();ctx.setLineDash([]);
        ctx.beginPath();ctx.arc(x,y-32,1.6,0,Math.PI*2);ctx.fillStyle="#777066";ctx.fill();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 2;
  return texture;
}

function screenTexture(instrument: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = instrument ? 640 : 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#080f17"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const shade = ctx.createLinearGradient(0,0,0,320);shade.addColorStop(0,"#142d40");shade.addColorStop(1,"#070c12");
  ctx.fillStyle=shade;ctx.fillRect(8,8,canvas.width-16,304);
  const text=(label:string,x:number,y:number,size:number,color="#ecf5fa",align:CanvasTextAlign="center")=> {
    ctx.textAlign=align;ctx.fillStyle=color;ctx.font= "600 " + size + "px Arial";ctx.fillText(label,x,y);
  };
  if (instrument) {
    for (const x of [150,490]) {
      const y=158, r=116;
      ctx.strokeStyle="#59778d";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,r,0.75*Math.PI,2.25*Math.PI);ctx.stroke();
      ctx.strokeStyle="#62bddc";ctx.lineWidth=7;ctx.beginPath();ctx.arc(x,y,r,.75*Math.PI,1.21*Math.PI);ctx.stroke();
      for(let i=0;i<=12;i++){const a=.75*Math.PI+i/12*1.5*Math.PI;ctx.strokeStyle=i%3===0?"#e6eef4":"#7b91a2";ctx.lineWidth=i%3===0?3:1;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.lineTo(x+Math.cos(a)*(r-(i%3===0?17:9)),y+Math.sin(a)*(r-(i%3===0?17:9)));ctx.stroke();}
      ctx.strokeStyle="#f1b079";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(.76*Math.PI)*92,y+Math.sin(.76*Math.PI)*92);ctx.stroke();
      ctx.fillStyle="#d5e6eb";ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();
    }
    text("0",320,148,57);text("km/h",320,182,20,"#78b6d9");text("P",320,230,25,"#a3d6ee");
    text("ICE • CONCEPT",320,33,15,"#8398a8");text("AVTOCHEXOL",320,294,17,"#c8dceb");
  } else {
    text("AVTOCHEXOL.UZ",256,54,26,"#d4edff");text("INTERAKTIV SALON",256,82,14,"#8cb3cb");
    ctx.strokeStyle="#3b7496";ctx.lineWidth=2;ctx.strokeRect(42,106,428,138);
    ctx.strokeStyle="#65bce9";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(150,208);ctx.lineTo(145,161);ctx.quadraticCurveTo(145,135,170,135);ctx.lineTo(202,135);ctx.quadraticCurveTo(216,135,220,167);ctx.lineTo(220,218);ctx.lineTo(158,218);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.moveTo(291,208);ctx.lineTo(286,161);ctx.quadraticCurveTo(286,135,311,135);ctx.lineTo(343,135);ctx.quadraticCurveTo(357,135,361,167);ctx.lineTo(361,218);ctx.lineTo(299,218);ctx.closePath();ctx.stroke();
    text("MATERIAL  /  TIKUV  /  DETAL",256,280,18,"#9abacb");
  }
  const texture = new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

const views: Record<ViewName, { pos: [number,number,number]; target: [number,number,number] }> = {
  driver: { pos: [-.55,1.47,.36], target: [-.3,1.03,-1.7] },
  seat: { pos: [-.12,1.43,-.86], target: [.8,.91,.65] },
  door: { pos: [-.25,1.46,.08], target: [-1.54,1.03,-.2] },
};

export function createCockpit(host: HTMLElement, onLost: () => void): CockpitControls {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setClearColor("#152834");
  const canvas = renderer.domElement;
  canvas.className = "cockpit-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#253945");
  const camera = new THREE.PerspectiveCamera(59, 1, .035, 32);
  camera.rotation.order = "YXZ";

  const leatherGrain = leatherTexture(false);
  const quilt = leatherTexture(true);
  const instrumentMap = screenTexture(true);
  const centralMap = screenTexture(false);
  const mat = (color: string, roughness=.7, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
  const black=mat("#151c21",.72), rubber=mat("#111719",.92), carpet=mat("#292b2a",.95), graphite=mat("#303b42",.63), dark=mat("#20272a",.82), trim=mat("#bec4c5",.32,.65), bronze=mat("#9b7150",.44,.45);
  const main = new THREE.MeshPhysicalMaterial({ color:"#a66d46", roughness:.66, clearcoat:.11, map:leatherGrain, bumpMap:leatherGrain, bumpScale:.009 });
  const insert = new THREE.MeshPhysicalMaterial({ color:"#a66d46",roughness:.72,clearcoat:.06,map:quilt,bumpMap:quilt,bumpScale:.022 });
  const seams = mat("#e4c8a5",.85);
  const lit = new THREE.MeshStandardMaterial({color:"#52b2e4",emissive:"#258dc8",emissiveIntensity:2.1,roughness:.5});
  const warm = new THREE.MeshStandardMaterial({color:"#e1b07c",emissive:"#b77935",emissiveIntensity:.75});
  const glass = new THREE.MeshPhysicalMaterial({color:"#b3d9ed", transparent:true, opacity:.07, roughness:.25,metalness:.05,depthWrite:false,side:THREE.DoubleSide});
  const geometryCache = new Map<string, THREE.BufferGeometry>();
  const place = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x=0,y=0,z=0) => {
    const obj = new THREE.Mesh(geometry,material);
    obj.position.set(x,y,z);parent.add(obj);return obj;
  };
  function round(w:number,h:number,d:number,r:number, material:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D=scene) {
    const radius=Math.min(r,w*.46,h*.46,d*.46),key=[w,h,d,radius].join("/");
    let g=geometryCache.get(key);
    if(!g){g=new RoundedBoxGeometry(w,h,d,3,radius);geometryCache.set(key,g);}
    return place(g,material,parent,x,y,z);
  }
  function tube(a: [number,number,number],b: [number,number,number],r:number, material:THREE.Material,parent:THREE.Object3D=scene){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const object=place(new THREE.CylinderGeometry(r,r,delta.length(),10),material,parent);
    object.position.copy(start).add(end).multiplyScalar(.5);
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    return object;
  }
  function cord(points: [number,number,number][],r:number,material:THREE.Material,parent:THREE.Object3D=scene) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return place(new THREE.TubeGeometry(curve,Math.max(12,points.length*4),r,6,false),material,parent);
  }
  function stitch(points: [number,number,number][], parent:THREE.Object3D) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const len=curve.getLength(), n=Math.max(4,Math.floor(len/.047));
    for(let i=0;i<n;i++){
      const a=curve.getPointAt(i/n),b=curve.getPointAt((i+.58)/n);
      tube([a.x,a.y,a.z],[b.x,b.y,b.z],.006,seams,parent);
    }
  }
  function screen(w:number,h:number,x:number,y:number,z:number,texture:THREE.Texture,parent:THREE.Object3D=scene) {
    const frame=round(w+.08,h+.08,.085,.035,black,x,y,z-.035,parent);
    const display=place(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture}),parent,x,y,z+.013);
    return {frame,display};
  }

  // Studio surroundings viewed through the car's original, generic silhouette.
  const studioFloor = place(new THREE.PlaneGeometry(30,30),mat("#455257",.72),scene,0,-.13,0);studioFloor.rotation.x=-Math.PI/2;
  round(16,5,.24,.03,mat("#455a65",.9),0,2.3,-7.5);
  round(12,.12,.07,.02,lit,0,3.1,-7.28);
  round(12,.05,.07,.02,warm,0,.9,-7.28);
  for(const x of [-5,5]) {
    round(.12,5,8,.02,mat("#374c59",.9),x,2.1,-2);
    for(const z of [-5,-2,1]) round(.075,2.5,.10,.025,lit,x*.97,2.1,z);
  }
  round(3.65,.31,4.9,.16,carpet,0,.00,.24);
  round(3.5,.14,1.5,.06,graphite,0,.61,-2.95); // bonnet glimpsed through windshield
  round(3.5,.11,4.9,.06,black,0,2.22,.27);
  round(3.18,.08,3.75,.04,dark,0,2.12,.45);
  round(1.8,.037,.1,.018,warm,0,2.067,-.1);

  // Doors and window frame, angular arms, inserts, speakers, ambient trim.
  for(const side of [-1,1]) {
    const sx=side*1.69;
    round(.22,.82,3.4,.07,black,sx,.57,.05);
    round(.19,.28,3.45,.08,graphite,side*1.6,1.08,.0);
    round(.15,.50,2.32,.067,main,side*1.559,.76,.12);
    round(.075,.29,1.86,.034,insert,side*1.461,.78,.18);
    round(.16,.10,1.40,.04,black,side*1.43,.91,.24);
    round(.04,.048,2.6,.014,bronze,side*1.493,1.045,.0);
    round(.025,.018,2.5,.005,lit,side*1.476,1.016,.0);
    round(.13,.075,.32,.03,trim,side*1.40,1.02,-.55);
    round(.135,.12,.48,.035,rubber,side*1.40,.90,.52);
    for(let i=0;i<3;i++)round(.025,.035,.055,.008,trim,side*1.32,.93,.39+i*.12);
    const speaker=place(new THREE.CylinderGeometry(.155,.155,.065,28),dark,scene,side*1.54,.42,-.68);speaker.rotation.z=Math.PI/2;
    for(let i=0;i<5;i++)round(.012,.012,.21,.004,trim,side*1.49,.36+i*.032,-.68);
    // A-pillars lean back, B-pillars frame the side openings.
    tube([side*1.58,1.12,-2.03],[side*1.46,2.15,-.96],.085,graphite);
    tube([side*1.57,1.14,1.01],[side*1.53,2.16,1.01],.068,black);
    tube([side*1.47,2.14,-.98],[side*1.53,2.14,1.95],.075,graphite);
    tube([side*1.55,1.09,-2.0],[side*1.59,1.09,1.90],.065,black);
    const window=place(new THREE.PlaneGeometry(2.75,.94),glass,scene,side*1.63,1.62,.44);window.rotation.y=Math.PI/2;
  }
  const windshield = place(new THREE.PlaneGeometry(3.03,1.40),glass,scene,0,1.66,-1.51);windshield.rotation.x=.71;
  // Rear view mirror and rear upholstery.
  tube([0,2.08,-1.22],[0,1.91,-1.3],.025,black);
  round(.50,.15,.07,.04,black,0,1.89,-1.26);
  round(.44,.10,.021,.02,trim,0,1.89,-1.209);
  round(2.85,.25,1.05,.12,main,0,.32,1.77);
  round(2.87,.72,.32,.13,main,0,.78,2.14);
  round(2.06,.63,.045,.02,insert,0,.79,1.958);
  for(const x of [-.82,0,.82]) round(.51,.31,.24,.09,main,x,1.29,2.12);

  // Sculpted front bucket seats with contrasting bolsters, piping and stitch lines.
  function seat(x:number) {
    const group=new THREE.Group();group.position.x=x;scene.add(group);
    round(.78,.14,.78,.04,black,0,.22,.27,group);
    round(.94,.22,1.14,.10,main,0,.43,.25,group);
    round(.58,.06,.79,.028,insert,0,.558,.14,group);
    for(const s of [-1,1]) {
      round(.20,.24,.96,.095,main,s*.37,.535,.22,group);
      cord([[s*.27,.591,-.21],[s*.31,.605,.05],[s*.31,.606,.35],[s*.27,.58,.58]],.012,black,group);
      stitch([[s*.247,.595,-.25],[s*.285,.612,.04],[s*.285,.612,.35],[s*.247,.59,.58]],group);
    }
    const back=new THREE.Group();back.position.set(0,.91,.73);back.rotation.x=.13;group.add(back);
    round(.88,.89,.28,.13,main,0,0,0,back);
    round(.52,.70,.053,.025,insert,0,-.015,-.158,back);
    for(const s of [-1,1]){
      round(.20,.79,.26,.089,main,s*.35,0,-.075,back);
      cord([[s*.257,-.34,-.197],[s*.265,-.12,-.205],[s*.265,.14,-.205],[s*.235,.34,-.190]],.011,black,back);
      stitch([[s*.231,-.33,-.193],[s*.242,-.08,-.207],[s*.243,.17,-.207],[s*.218,.335,-.184]],back);
      tube([s*.15,.40,.03],[s*.15,.59,.03],.021,trim,back);
    }
    round(.53,.30,.28,.12,main,0,.62,.01,back);
    round(.33,.18,.045,.02,insert,0,.62,-.15,back);
    stitch([[-.25,.60,-.11],[-.19,.745,-.13],[.19,.745,-.13],[.25,.60,-.11]],back);
  }
  seat(-.81);seat(.81);
  // Footwell and dashboard with two raised zones and subtle contours.
  for(const x of [-.83,.83]){
    round(.89,.045,1.2,.018,rubber,x,.19,-1.28);
    for(let i=0;i<5;i++)round(.68,.017,.025,.006,graphite,x,.22,-1.75+i*.16);
  }
  round(3.26,.42,.70,.18,black,0,1.065,-1.91);
  round(3.13,.16,.62,.07,graphite,0,1.305,-1.93);
  round(2.96,.32,.105,.047,main,0,1.08,-1.555);
  round(2.95,.060,.075,.025,bronze,0,1.235,-1.489);
  round(2.96,.016,.04,.006,lit,0,1.194,-1.45);
  round(1.08,.36,.31,.12,black,-.78,1.36,-1.55);
  screen(.91,.29,-.78,1.377,-1.37,instrumentMap);
  round(.78,.50,.22,.05,black,.18,1.29,-1.43);
  screen(.68,.38,.18,1.30,-1.285,centralMap);
  for(const x of [-1.41, .75,1.37]){
    round(.34,.18,.12,.04,rubber,x,1.24,-1.42);
    for(let i=0;i<4;i++)round(.27,.017,.016,.008,trim,x,1.18+i*.04,-1.347);
  }
  round(.64,.19,.14,.04,black,.15,.975,-1.39);
  for(const x of [.02,.29]){
    const knob=place(new THREE.CylinderGeometry(.07,.07,.04,20),trim,scene,x,.985,-1.293);knob.rotation.x=Math.PI/2;
    const center=place(new THREE.CylinderGeometry(.045,.045,.045,18),rubber,scene,x,.985,-1.265);center.rotation.x=Math.PI/2;
  }
  // Steering wheel, 3-spoke design, hub, accent stitching.
  const wheel=new THREE.Group();wheel.position.set(-.80,1.095,-1.05);wheel.rotation.x=-.17;scene.add(wheel);
  const ring=place(new THREE.TorusGeometry(.359,.053,12,64),black,wheel);
  ring.rotation.z=Math.PI/2;
  const outer=place(new THREE.TorusGeometry(.368,.010,8,64),main,wheel,0,0,.049);
  outer.rotation.z=Math.PI/2;
  for(let i=0;i<24;i++){
    const a=i*Math.PI*2/24,b=a+.07;
    tube([.35*Math.cos(a),.35*Math.sin(a),.060],[.35*Math.cos(b),.35*Math.sin(b),.061],.006,seams,wheel);
  }
  for(const a of [Math.PI*.05,Math.PI*.95,Math.PI*1.5]){
    const spoke=round(.125,.28,.08,.025,graphite,Math.cos(a)*.16,Math.sin(a)*.16,0,wheel);spoke.rotation.z=a-Math.PI/2;
    const accent=round(.026,.18,.025,.008,trim,Math.cos(a)*.19,Math.sin(a)*.19,.05,wheel);accent.rotation.z=a-Math.PI/2;
  }
  round(.28,.22,.12,.07,black,0,0,.038,wheel);
  round(.14,.022,.025,.009,lit,0,.01,.108,wheel);
  round(.11,.022,.02,.009,bronze,0,-.035,.11,wheel);
  tube([-.8,1.05,-1.46],[-.8,1.07,-1.12],.09,rubber);

  // Raised center tunnel: shifter, cupholders and leather armrest.
  round(.51,.48,2.05,.12,dark,0,.43,-.24);
  round(.46,.075,1.58,.032,main,0,.708,-.19);
  round(.42,.049,1.03,.025,black,0,.762,-.61);
  round(.32,.035,.37,.014,bronze,0,.796,-.84);
  tube([0,.79,-.84],[0,.965,-.91],.037,trim);
  round(.15,.13,.16,.055,black,0,.985,-.91);
  for(const z of [-.38,-.06]){
    place(new THREE.CylinderGeometry(.13,.13,.021,30),trim,scene,0,.786,z);
    place(new THREE.CylinderGeometry(.107,.107,.025,30),rubber,scene,0,.801,z);
  }
  round(.47,.15,.71,.065,main,0,.81,.58);
  stitch([[-.19,.88,.28],[-.19,.887,.54],[-.19,.884,.86]],scene);
  stitch([[.19,.88,.28],[.19,.887,.54],[.19,.884,.86]],scene);

  // Soft directional studio light, cabin fill and controlled warm highlights.
  scene.add(new THREE.HemisphereLight("#d6e6f2","#756052",2.2));
  const key=new THREE.DirectionalLight("#d7e9ff",2.1);key.position.set(-2.2,5,-3.1);scene.add(key);
  const fill=new THREE.DirectionalLight("#ffd6aa",1.35);fill.position.set(3,3,1.2);scene.add(fill);
  const interior=new THREE.PointLight("#e7f4ff",8,6,2);interior.position.set(.2,1.93,-.2);scene.add(interior);
  const outside=new THREE.PointLight("#66c7fc",13,8,2);outside.position.set(-1.4,2.8,-3.2);scene.add(outside);

  const bounds=host.getBoundingClientRect();
  let visible=bounds.bottom>=0&&bounds.top<=window.innerHeight, disposed=false, pending=0, anchorYaw=0, anchorPitch=0;
  const draw=()=>{
    if(disposed||!visible||document.hidden||pending)return;
    pending=window.requestAnimationFrame(()=>{
      pending=0;if(disposed||!visible||document.hidden)return;
      const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
      const ratio=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(1200000/(w*h)));
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      const size=renderer.getSize(new THREE.Vector2());
      if(size.x!==w||size.y!==h)renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.fov=w<h?72:w/h<1.5?66:59;camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    });
  };
  const shiftView=(name:ViewName)=>{
    const state=views[name];camera.position.set(...state.pos);camera.lookAt(new THREE.Vector3(...state.target));
    anchorYaw=camera.rotation.y;anchorPitch=camera.rotation.x;draw();
  };
  const visibility=new IntersectionObserver((entries)=>{visible=entries.some(e=>e.isIntersecting);if(!visible&&pending){cancelAnimationFrame(pending);pending=0;}else draw();},{threshold:0});
  visibility.observe(host);
  const resize=new ResizeObserver(draw);resize.observe(host);
  const onVisibility=()=>{if(!document.hidden)draw();};document.addEventListener("visibilitychange",onVisibility);
  const onContextLost=(event:Event)=>{event.preventDefault();onLost();};canvas.addEventListener("webglcontextlost",onContextLost);
  shiftView("driver");
  return {
    view:shiftView,
    leather(tone, pattern){main.color.set(tone);insert.color.set(tone);insert.map=pattern==="quilt"?quilt:leatherGrain;insert.bumpMap=insert.map;insert.bumpScale=pattern==="quilt"?.022:.009;insert.needsUpdate=true;draw();},
    look(dx,dy){camera.rotation.y=THREE.MathUtils.clamp(camera.rotation.y+dx,anchorYaw-1.32,anchorYaw+1.32);camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x+dy,Math.max(-1.15,anchorPitch-.52),Math.min(1.05,anchorPitch+.52));draw();},
    dispose(){
      if(disposed)return;disposed=true;if(pending)cancelAnimationFrame(pending);
      visibility.disconnect();resize.disconnect();document.removeEventListener("visibilitychange",onVisibility);canvas.removeEventListener("webglcontextlost",onContextLost);
      const geometries=new Set<THREE.BufferGeometry>();const materials=new Set<THREE.Material>();
      scene.traverse((obj)=>{if(obj instanceof THREE.Mesh){geometries.add(obj.geometry);for(const m of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(m);}});
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());[leatherGrain,quilt,instrumentMap,centralMap].forEach(t=>t.dispose());renderer.dispose();renderer.forceContextLoss();canvas.remove();
    },
  };
}
