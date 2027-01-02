import {poseAt,stops} from './motion.js';

const el=id=>document.getElementById(id);
const play=el('play');
const slider=el('time');
const buttons=[...document.querySelectorAll('[data-step]')];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=el('robot');
const end=stops.at(-1);
let scene,frame=0,limit=end,time=0,pose=poseAt(0),lastPose;

function setText(id,str) {
  const node=el(id);
  if(node.textContent!==str) node.textContent=str;
}

function explain() {
  const {state,chapter,combined,landed}=pose;
  const free=combined&&!landed;
  setText('count',free?'3 in use · 1 free':'4 of 4 points in use');
  el('count').classList.toggle('free',free);
  setText('result',state.tilt?'Heel lifts':'Flat');
  el('result').classList.toggle('flat',!state.tilt);
  const captions=[
    ['No point is left for the toe.',
      'The orange arrow presses down past points 2 and 3. The model tips because it has no way to push back under the toe.'],
    ['Two equal pushes can act as one.',
      'Bring the weight back to the middle. Points 1 and 4 now push up equally. One virtual point at their midpoint can carry both shares.'],
    ['Point 4 moves to the toe.',
      'The purple ring carries no weight while it moves. V holds the heel, and points 2 and 3 stay in place.'],
    ['The toe can now push back.',
      'Apply the same push again. Point 4 supports the toe, so the foot stays flat. The simulator still uses only four points.']
  ];
  if(chapter===1 && combined){
    captions[1]=['One point now carries both shares.',
      'The virtual point V carries 50% of the weight. Point 4 is free.'];
  }
  setText('headline',captions[chapter][0]);
  setText('copy',captions[chapter][1]);
  buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===chapter)));
}

function drawSole(){
  const {merge,emerge,progress,combined,landed,state}=pose;
  const [rear,,,fourth]=state.sites;
  // Map the same four coordinates as the 3D model into the underside view.
  function move(id,[x,z],scale) {
    el(id).setAttribute('transform','translate('+(192+2*x)+' '+(175+2*z)+') scale('+scale+')');
  }
  const shrink=1-Math.max(0,(merge-.52)/.48);
  // With the push halfway between the two rows, each heel carries a quarter.
  const matched=time>=480 && time<=1310;
  const offset=Math.max(20,76*(1-merge));
  el('upper-share').setAttribute('transform','translate(166 '+(175-offset)+')');
  el('lower-share').setAttribute('transform','translate(166 '+(175+offset)+')');
  el('halves').setAttribute('opacity',matched && !combined ? shrink : 0);
  el('total').setAttribute('opacity',matched && combined ? 1 : 0);
  move('one',rear,shrink);
  move('virtual',rear,combined?1:0);
  move('four',fourth,combined?emerge:shrink);
  el('virtual').setAttribute('opacity',Number(combined));
  el('four').classList.toggle('free',combined&&!landed);
  el('ghost').setAttribute('opacity',merge);
  el('empty').setAttribute('opacity',landed?0:1);
  el('inward').setAttribute('opacity',time>425 && merge<.22 ? 1 : 0);
  const route=el('route');
  route.setAttribute('d','M88 175H'+(88+474*progress));
  route.setAttribute('opacity',combined && !landed ? .9 : 0);
}

function renderFoot(){
  const {state}=pose;
  if(scene) return scene.render(state);
  // Same motion in profile if the browser has no 3D context.
  el('bar').setAttribute('transform','rotate('+(state.tilt*180/Math.PI)+' 231 169)');
  el('push').setAttribute('transform','translate('+(94+state.x)+' '+(142+(state.x-137)*Math.sin(state.tilt))+')');
  [...el('rests').children].forEach((mark,i)=>{
    const [x,z]=state.sites[i];
    mark.setAttribute('transform','translate('+(94+x+z*.09)+' 169)');
    mark.setAttribute('fill',i===3?'#7b42d6':state.includeToe&&i===0?'#00836e':'#1768c6');
    mark.setAttribute('opacity',state.inTransit===i ? .25 : 1);
  });
}

function paint(t) {
  time=t;
  pose=poseAt(t);
  const key=[pose.chapter,pose.state.x,pose.merge,pose.progress,time>425,time>=480,time>1310].join('/');
  if(key!==lastPose){
    lastPose=key;
    drawSole();
    renderFoot();
    explain();
  }
  slider.value=Math.round(time);
  const clock='0:'+String(Math.floor(time/100)).padStart(2,'0');
  setText('clock',clock+' / 0:16');
  slider.setAttribute('aria-valuetext',clock+' · '+el('headline').textContent);
}

function setIcon() {
  const icon=frame?'pause':time>=end?'replay':'start';
  const label={pause:'Pause',replay:'Replay',start:'Play'}[icon]+' animation';
  play.dataset.icon=icon;
  play.setAttribute('aria-label',label);
  play.title=label;
}

function pause(){
  cancelAnimationFrame(frame);
  frame=0;
  setIcon();
}

function run(stop=end){
  pause();
  limit=stop;
  if(time>=limit) paint(0);
  let last=performance.now();
  function tick(now){
    const delta=Math.min(100,Math.max(0,now-last));
    last=now;
    const next=Math.min(limit,time+delta/10);
    paint(next);
    if(time>=limit) pause();
    else frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
  setIcon();
}

play.onclick=()=>frame?pause():run();
slider.oninput=()=>{paint(slider.valueAsNumber);pause();};
buttons.forEach((button,i)=>{
  button.onclick=()=>{
    pause();
    const stop=i===3?end:stops[i+1]-1;
    // A single click plays just this change, then holds its result.
    if(i===0 || reduce.matches){
      paint(stop);
      setIcon();
    } else {
      paint(stops[i]);
      run(stop);
    }
  };
});
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
window.addEventListener('pagehide',pause);
reduce.addEventListener('change',()=>{if(reduce.matches) pause();});

async function loadModel(){
  try {
    const {createScene}=await import('../assets/foot-scene.js?v=3');
    const model=createScene(canvas);
    const {view}=model;
    const initial={...view};
    let drag;
    function orbit(dx,dy) {
      view.yaw+=dx;
      view.pitch=Math.max(.045,Math.min(1.3,view.pitch+dy));
      el('reset').hidden=false;
      renderFoot();
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      drag=e;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!drag || e.pointerId!==drag.pointerId) return;
      orbit((drag.clientX-e.clientX)*.009,(e.clientY-drag.clientY)*.009);
      drag=e;
    };
    function reset(){
      Object.assign(view,initial);
      el('reset').hidden=true;
      renderFoot();
    }
    el('reset').onclick=reset;
    canvas.onkeydown=e=>{
      const actions={ArrowLeft:()=>orbit(.15,0),ArrowRight:()=>orbit(-.15,0),
        ArrowUp:()=>orbit(0,.1),ArrowDown:()=>orbit(0,-.1),Home:reset};
      if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]();}
    };
    scene=model;
    canvas.hidden=false;
    el('side').setAttribute('hidden','');
    const observer=new ResizeObserver(()=>{model.resize();renderFoot();});
    observer.observe(canvas);
    canvas.addEventListener('webglcontextlost',()=>{
      observer.disconnect();
      fallback();
    },{once:true});
    model.resize();
    renderFoot();
  } catch {
    fallback();
  }
}
function fallback(){
  scene=null;
  canvas.hidden=true;
  el('reset').hidden=true;
  el('side').removeAttribute('hidden');
  renderFoot();
}

paint(reduce.matches?stops[1]-1:0);
setIcon();
document.querySelector('.controls').hidden=false;
document.querySelector('.chapters').hidden=false;
loadModel();
if(!reduce.matches && !document.hidden) run();
