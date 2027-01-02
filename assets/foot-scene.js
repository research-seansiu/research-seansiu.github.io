// Original teaching model. One scene unit is a millimeter. +x points to the toe.
import * as T from './vendor/three.module.min.js';
import {sole} from './foot-load.js?v=2';

const Y = new T.Vector3(0, 1, 0);
const lift = 46;
const pivot = sole[1][0];
const PI = Math.PI;

function finish(color, metalness = .28, roughness = .39) {
  return new T.MeshStandardMaterial({color, metalness, roughness});
}
function flat(color, opacity = 1) {
  return new T.MeshBasicMaterial({color, transparent: opacity < 1, opacity,
    depthWrite: opacity === 1, toneMapped: false, side: T.DoubleSide});
}
function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = !!mat.isMeshStandardMaterial;
  parent.add(m);
  return m;
}
function block(parent, mat, x, y, z, a, b, c, r = 1.5) {
  return part(parent, new T.RoundedBoxGeometry(a,b,c,2,r), mat,x,y,z);
}
function disc(parent, mat, x, y, z, radius, height, axis = 'y', n = 56) {
  const m = part(parent,new T.CylinderGeometry(radius,radius,height,n),mat,x,y,z);
  if (axis === 'z') m.rotation.x = PI / 2;
  if (axis === 'x') m.rotation.z = PI / 2;
  return m;
}
function strut(parent, mat, a, b, radius, endRadius = radius) {
  const p = new T.Vector3(...a);
  const v = new T.Vector3(...b).sub(p);
  const m = part(parent,new T.CylinderGeometry(endRadius,radius,v.length(),20),mat);
  m.position.copy(p).addScaledVector(v,.5);
  m.quaternion.setFromUnitVectors(Y,v.normalize());
  return m;
}
// Fillet the polygon before beveling the two rims of the extrusion.
function plate(parent, mat, points, offset, thickness, radius, bevel, horizontal = true) {
  const outline = new T.Shape();
  const vertices = points.map(([x,y]) => [x,horizontal ? -y : y]);
  const toward = (a,b) => {
    const dx=b[0]-a[0], dy=b[1]-a[1];
    const f=Math.min(.48,radius/Math.hypot(dx,dy));
    return [a[0]+f*dx, a[1]+f*dy];
  };
  vertices.forEach((p,i) => {
    const from=toward(p,vertices[(i+vertices.length-1)%vertices.length]);
    const to=toward(p,vertices[(i+1)%vertices.length]);
    if (i) outline.lineTo(...from);
    else outline.moveTo(...from);
    outline.quadraticCurveTo(...p,...to);
  });
  outline.closePath();
  const m=part(parent,new T.ExtrudeGeometry(outline,{depth:thickness,bevelEnabled:bevel>0,
    bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:5}),mat);
  if (horizontal) { m.rotation.x=-PI/2; m.position.y=offset; }
  else m.position.z=offset;
  return m;
}

function robot(scene) {
  const base=new T.Group();
  base.position.y=lift;
  scene.add(base);
  const ceramic=finish(0xe4eaf0,.32,.28);
  const silver=finish(0xaab9c8,.76,.29);
  const steel=finish(0x56697d,.83,.29);
  const black=finish(0x142135,.52,.37);
  const graphite=finish(0x29394d,.67,.34);
  const rubber=finish(0x101827,.03,.75);
  const gold=finish(0xff8229,.48,.29);
  const blue=finish(0x1677db,.55,.25);
  const light=flat(0x69f6fc);
  const bolt=(g,x,y,z,axis='y',s=1) => {
    const side=axis==='z'?Math.sign(z):1;
    disc(g,black,x,y,z,2.7*s,.7,axis,20);
    disc(g,silver,x,y+(axis==='y'?.5:0),z+(axis==='z'?side*.5:0),2.08*s,.8,axis,20);
    disc(g,black,x,y+(axis==='y'?1:0),z+(axis==='z'?side:0),1.1*s,.35,axis,6);
  };
  // Rubber outsole, separated pad faces and a machined aluminum carrier.
  const outline=[[-57,-42],[136,-59],[148,-54],[189,-9],[189,9],[148,54],[136,59],[-57,42]];
  const scale=(kx,kz)=>outline.map(([x,z])=>[66+(x-66)*kx,z*kz]);
  for (const [x,z] of sole) disc(base,rubber,x,1,z,6.1,2);
  plate(base,rubber,outline,3,5,8,1.5);
  plate(base,steel,scale(.99,.99),9,2,8,1);
  plate(base,black,scale(.97,.94),12,7,8,1.2);
  plate(base,ceramic,scale(.985,.975),20,5.8,9,2);
  plate(base,graphite,scale(.915,.85),28,1.4,10,1);
  // A separate forefoot shield with inset longitudinal grip channels.
  plate(base,silver,[[87,-43],[135,-49],[178,-6],[178,6],[135,49],[87,43]],30,2,6,1.25);
  plate(base,ceramic,[[91,-40],[134,-46],[174,-5],[174,5],[134,46],[91,40]],33,3,5,1.4);
  for (let i=-2;i<=2;i++) {
    const length=42-7*Math.abs(i);
    block(base,steel,128-1.8*Math.abs(i),37.25,8*i,length,1,3.8,1);
    block(base,black,128-1.8*Math.abs(i),37.7,8*i,length-1,1,2.35,1);
  }
  for (let side of [-1,1]) {
    for (let i=0;i<12;i++) {
      const x=-45+i*15.6;
      const z=side*(38+(x+57)*.084);
      block(base,graphite,x,15.2,z,10,4.4,3,.65).rotation.y=-side*.086;
    }
    block(base,blue,101,22,side*55,59,3.5,3,1).rotation.y=-side*.086;
    block(base,light,119,22,side*58,16,1.3,1.6,.55).rotation.y=-side*.086;
    for (const x of [100,132]) bolt(base,x,37.65,side*(x===100?32:36));
    // Bearing housings, actuator covers and concentric motor/encoder face.
    const shell=[[-49,32],[-40,51],[-26,80],[-9,90],[12,88],[30,72],[48,48],[78,34],[78,31]];
    plate(base,ceramic,shell,side>0?22:-33,11,6,1.8,false);
    const layer=(material,r,z,w)=>disc(base,material,0,61,side*z,r,w,'z');
    layer(black,31,34,8);
    layer(silver,28.5,38,4);
    layer(graphite,26.8,40,3);
    layer(steel,21,41.7,1.2);
    layer(black,19,42.2,2.8);
    layer(blue,16.3,43.8,1.4);
    layer(graphite,14,44.7,1.6);
    layer(silver,9.2,45.8,2);
    layer(black,7.3,46.8,1);
    layer(steel,6.4,47.3,1.3);
    for (let i=0;i<10;i++) {
      const a=2*PI*i/10;
      bolt(base,23.7*Math.cos(a),61+23.7*Math.sin(a),side*41.65,'z',.68);
    }
    block(base,gold,0,86,side*42.3,2,6,1.5,.4);
    for (let j=0;j<4;j++) block(base,graphite,40+5*j,38,side*34.9,2.5,10-j,1,.5).rotation.z=-.34;
    strut(base,graphite,[29,50,side*19],[82,32,side*24],5);
    strut(base,silver,[35,48,side*20],[62,39,side*23],5.3);
    strut(base,gold,[61,39,side*23],[64,38,side*23],5.9);
    block(base,graphite,80,32,side*22,14,7,12,2);
    bolt(base,80,36,side*22);
    bolt(base,-41,31,side*34);
  }
  disc(base,black,0,61,0,26,56,'z');
  block(base,steel,62,34,0,36,5,25);
  block(base,black,62,36.35,0,30,2,20);
  for (let j=0;j<3;j++) block(base,j===0?light:blue,54+j*7,37.8,0,3,1,13,.4);

  // The shank pivots about the ankle. A telescoping member connects it to the heel.
  const shin=new T.Group(); base.add(shin);shin.position.y=61;
  disc(shin,graphite,0,12,0,19,44);
  for(let j=0;j<4;j++) disc(shin,rubber,0,29+j*3.6,0,21.5,2.7);
  disc(shin,steel,0,45,0,23,9);
  disc(shin,gold,0,49,0,23.5,2.8);
  disc(shin,black,0,73,0,22,48);
  const panels=[[-24,54],[21,54],[30,69],[28,99],[-25,99],[-27,67]];
  plate(shin,ceramic,panels,-16,32,6,3,false);
  for(const side of [-1,1]){
    plate(shin,graphite,[[-15,59],[13,59],[20,72],[17,95],[-15,95]],side>0?19:-21,2,4,.7,false);
    for(const x of [-8,0,8]) block(shin,steel,x,77,side*21.6,3.4,25,1.6,.7);
    for(const x of [-12,14]) bolt(shin,x,91,side*22,'z',.65);
  }
  disc(shin,black,0,103,0,26,6);
  disc(shin,silver,0,107,0,24,3);
  disc(shin,graphite,0,109,0,20,2);
  disc(shin,black,0,110,0,14,1.5);
  disc(shin,steel,0,111,0,10,1.5,'y',6);
  for (let i=0;i<8;i++) bolt(shin,17*Math.cos(PI*i/4),110.4,17*Math.sin(PI*i/4),'y',.55);
  const lower=new T.Vector3(-42,36,0);
  const rod=disc(base,silver,0,0,0,5,1);
  const sleeve=disc(base,black,0,0,0,9,34);
  const band=disc(base,gold,0,0,0,9.6,3);
  disc(base,graphite,-42,36,0,10,27,'z');
  const upper=new T.Vector3(-17,58,0);
  disc(shin,steel,...upper.toArray(),9,33,'z');
  return (state, hidden)=>{
    base.visible=!hidden;
    if (hidden) return;
    balance(base, state.tilt);
    shin.rotation.z=.035-.38*state.x/185;
    const arm=upper.clone().applyQuaternion(shin.quaternion).add(shin.position).sub(lower);
    rod.scale.y=arm.length();
    const dir=arm.clone().normalize();
    for (const [piece,d] of [[rod,arm.length()/2],[sleeve,17],[band,33]]) {
      piece.position.copy(lower).addScaledVector(dir,d);
      piece.quaternion.setFromUnitVectors(Y,dir);
    }
  };
}

function ground(scene) {
  const size=1024;
  const c=document.createElement('canvas'); c.width=c.height=size;
  const ctx=c.getContext('2d');
  ctx.translate(512,512);
  ctx.fillStyle='#f5f8fb';
  ctx.fillRect(-512,-512,size,size);
  ctx.strokeStyle='#d6e1ea';ctx.lineWidth=.7;
  for(let i=-20;i<=20;i++){
    ctx.beginPath();
    ctx.moveTo(-512,i*25);ctx.lineTo(512,i*25);
    ctx.moveTo(i*25,-512);ctx.lineTo(i*25,512);ctx.stroke();
  }
  let bg=ctx.createRadialGradient(0,0,94,0,0,310);
  bg.addColorStop(0,'rgba(245,248,251,0)');
  bg.addColorStop(1,'#f5f8fb');
  ctx.fillStyle=bg;ctx.fillRect(-512,-512,size,size);
  ctx.scale(1,.52);
  bg=ctx.createRadialGradient(0,3,15,0,3,178);
  bg.addColorStop(0,'rgba(37,67,92,.29)');
  bg.addColorStop(.65,'rgba(37,67,92,.11)');
  bg.addColorStop(1,'rgba(37,67,92,0)');
  ctx.fillStyle=bg;ctx.fillRect(-220,-210,440,420);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  const floor=part(scene,new T.PlaneGeometry(1024,1024),new T.MeshBasicMaterial({
    map:texture,toneMapped:false}),65,-1,0);
  floor.rotation.x=-PI/2;
}

function makeArrow(scene,material) {
  const g=new T.Group();scene.add(g);
  const shaft=disc(g,material,0,0,0,3.1,1);
  const tip=part(g,new T.CylinderGeometry(0,8.2,1,32),material);
  return (x,y,z,height,down=false)=>{
    g.visible=height>.18;
    if (down) g.renderOrder=40;
    if(!g.visible)return;
    g.position.set(x,y,z);
    g.rotation.z=down?PI:0;
    const cone=Math.min(14,height*.58);
    shaft.scale.y=height-cone;
    shaft.position.y=shaft.scale.y/2;
    tip.position.y=height-cone/2;
    tip.scale.y=cone;
    g.scale.x=g.scale.z=Math.min(1,height/19);
  };
}

// Rotate about the line joining the front pair. The toe is on the far
// side of the pivot, so the rear rises while the toe moves down.
function balance(group,angle) {
  group.rotation.z=-angle;
  group.position.set(pivot*(1-Math.cos(angle)),lift+pivot*Math.sin(angle),0);
}

function ruler(scene) {
  const body = new T.Group();
  scene.add(body);
  const ink=finish(0x66401f,.02,.65);
  const brass=finish(0xffb73b,.16,.38);
  const stripe=finish(0xffda77,.05,.55);
  const red=finish(0xff581d,.29,.28);
  block(body,brass,66,7,0,263,14,122,3);
  block(body,stripe,66,14,0,259,1.2,117,1);
  const ticks = new T.CanvasTexture(makeTicks());
  ticks.colorSpace=T.SRGBColorSpace;
  const face=part(body,new T.PlaneGeometry(256,112),
    new T.MeshBasicMaterial({map:ticks,transparent:true,toneMapped:false}),66,14.8,0);
  face.rotation.x=-PI/2;
  const weight=new T.Group();body.add(weight);
  disc(weight,ink,0,16,0,15,2);
  disc(weight,red,0,20,0,17,6);
  disc(weight,red,0,33,0,15.5,20);
  disc(weight,brass,0,38,0,15.9,2);
  disc(weight,red,0,44,0,12,3);
  disc(weight,red,0,49,0,7,9);
  disc(weight,red,0,54,0,10,4);
  return (state, visible) => {
    body.visible=visible;
    if (!visible) return;
    balance(body,state.tilt);
    weight.position.x=state.x;
  };
}

function makeTicks() {
  const c=document.createElement('canvas');
  c.width=1024;c.height=448;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#74471b';
  for(let i=0;i<=50;i++) {
    const h=i%5===0?78:36;
    ctx.fillRect(10+20*i,0,5,h);
    ctx.fillRect(10+20*i,448-h,5,h);
  }
  return c;
}

// Blue markers are the simulated supports. The green one stands for a
// pair. The lengths of the vertical arrows follow the shared load.
function supports(scene) {
  const blue=flat(0x1169d5), mint=flat(0x008574), pale=flat(0xffffff);
  const orange=flat(0xf4591d);
  const violet=flat(0x7b42d6);
  const seats=[0,1,2,3].map(()=>{
    const group=new T.Group();scene.add(group);
    const base=disc(group,blue,0,2,0,12,4);
    const rim=disc(group,pale,0,4.2,0,10,.7);
    const glass=disc(group,flat(0x146cd3,.12),0,lift/2,0,9,lift-6);
    const cap=part(group,new T.SphereGeometry(5.2,32,16),blue,0,lift-5.2,0);
    const up=makeArrow(group,blue),combined=makeArrow(group,mint);
    // A reassigned marker travels without touching or loading the sole.
    const floating=part(group,new T.TorusGeometry(9,2.2,10,36),violet,0,13,0);
    floating.rotation.x=PI/2;
    return ([x,z],share,virtual,tracked,inTransit)=>{
      group.position.set(x,0,z);
      floating.visible=inTransit;
      base.visible=rim.visible=cap.visible=glass.visible=!inTransit;
      const mat=virtual?mint:tracked?violet:blue;
      base.material=cap.material=mat;
      glass.material.color.copy(mat.color);
      rim.scale.x=rim.scale.z=1-share*.28;
      const size=share>0 ? 33*Math.sqrt(share) : 0;
      up(0,5,0,virtual?0:size);
      combined(0,5,0,virtual?size:0);
    };
  });
  // A dashed line marks the initial height of the lifted heel.
  const gap = new T.Group();scene.add(gap);
  const dash=flat(0xe05b30,.75);
  for (let x=-55;x<120;x+=14) strut(gap,dash,[x,lift,44],[x+7,lift,44],.85);
  const measure=flat(0xb94d24);
  const rise=disc(gap,measure,-44,0,50,1.15,1);
  const cap=block(gap,measure,-44,0,50,12,2,2,.6);
  block(gap,measure,-44,lift,50,12,2,2,.6);
  const down=orange.clone();
  down.transparent=true;
  down.depthTest=down.depthWrite=false;
  const press=makeArrow(scene,down);
  return (state,board)=>{
    state.sites.forEach((point,i)=>seats[i](point,state.shares[i],state.includeToe&&i===0,
      state.tracked===i,state.inTransit===i));
    const {x,tilt}=state;
    gap.visible=tilt>0;
    const heightGap=(pivot+44)*Math.sin(tilt);
    rise.position.y=lift+heightGap/2;
    rise.scale.y=Math.max(.01,heightGap);
    cap.position.y=lift+heightGap;
    const y=lift+(pivot-x)*Math.sin(tilt);
    const height=board ? 56 : 69;
    // Keep the applied force vertical as the schematic pose changes.
    const offset=board ? 63 : 49;
    press(board ? pivot+(x-pivot)*Math.cos(tilt)+Math.sin(tilt)*offset : x,
      y+height+offset*Math.cos(tilt),0,height,true);
  };
}

export function createScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  const scene=new T.Scene();
  scene.background=new T.Color(0xf5f8fb);
  const camera=new T.OrthographicCamera(-160,160,160,-160,1,2400);
  const env=new T.RoomEnvironment();
  const pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(env,.032).texture;
  scene.environmentIntensity=.68;
  env.dispose();pmrem.dispose();
  renderer.toneMapping=T.NeutralToneMapping;
  renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const key=new T.DirectionalLight(0xfff6e9,2.28);
  key.position.set(180,510,265);
  key.target.position.set(55,70,0);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-190,right:190,bottom:-190,top:190,near:50,far:920});
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias=.32;
  key.shadow.bias=-.00024;
  const rim=new T.DirectionalLight(0xc7e3ff,2.5);
  rim.position.set(-200,140,-250);
  scene.add(key,key.target,rim,new T.HemisphereLight(0xf6faff,0xb1c2db,.54));
  const pose=robot(scene);
  const plank=ruler(scene);
  ground(scene);
  const showForces=supports(scene);
  const view={yaw:.30, pitch:.18, zoom:1, board:false};
  let w=0,h=0;
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!h||!w)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setSize(w,h,false);
  }
  // Share a camera and renderer so both versions always show the same view.
  function render(...states) {
    if(!w||!h)return;
    const {yaw,zoom,board}=view;
    const pitch=board ? Math.min(view.pitch+.15,1.4) : view.pitch;
    const width=w/states.length;
    const size=Math.max(326*h/width,board?226:290)/zoom;
    camera.left=-size*width/h/2;camera.right=-camera.left;
    camera.top=size/2;camera.bottom=-camera.top;
    const target=new T.Vector3(63,board ? 78 : 114,0);
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(850).add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    renderer.setScissorTest(true);
    states.forEach((state,i)=>{
      renderer.setViewport(i*width,0,width,h);
      renderer.setScissor(i*width,0,width,h);
      pose(state,board);
      plank(state,board);
      showForces(state,board);
      renderer.render(scene,camera);
    });
    renderer.setScissorTest(false);
  }
  return {resize,render,view};
}
