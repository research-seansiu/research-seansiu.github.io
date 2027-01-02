import {sole, sample} from './foot-load.js?v=2';

const ink='#19344d', blue='#1269c9', green='#00836b', orange='#f4591d';
const pivot=sole[1][0];

// A fixed overhead view shows the two layouts as the 3D camera moves.
function drawLayouts(canvas,states,board) {
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const dot=([x,y],r,fill,stroke='white')=>{
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fillStyle=fill;
    ctx.fill();
    ctx.lineWidth=2;
    ctx.strokeStyle=stroke;
    ctx.stroke();
  };
  for(const [i,state] of states.entries()){
    ctx.save();
    ctx.translate(132+i*480,110);
    ctx.scale(1.63,1.63);
    ctx.lineJoin='round';
    ctx.beginPath();
    if (board) ctx.roundRect(-62,-59,257,118,6);
    else {
      for(const p of sole) ctx.lineTo(...p);
      ctx.closePath();
    }
    ctx.fillStyle=board?'#fff2d1':'#ecf2f7';
    ctx.fill();
    ctx.lineWidth=2;
    ctx.strokeStyle=board?'#be843f':'#a3b5c4';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-52,0);
    ctx.lineTo(185,0);
    ctx.lineWidth=1.5;
    ctx.setLineDash([5,4]);
    ctx.strokeStyle='#7d93a7';
    ctx.stroke();
    ctx.setLineDash([]);
    if (state.includeToe) {
      // Ghosts of the original pair show which two dots the diamond replaces.
      ctx.beginPath();
      ctx.moveTo(...sole[0]);
      ctx.lineTo(...sole[4]);
      ctx.strokeStyle=green;
      ctx.lineWidth=2;
      ctx.stroke();
      for(const end of [sole[0],sole[4]]) dot(end,6,'white',green);
    } else {
      ctx.beginPath();
      ctx.moveTo(...sole[1]);
      ctx.lineTo(...sole[3]);
      ctx.strokeStyle=state.tilt ? orange : blue;
      ctx.lineWidth=2;
      ctx.stroke();
    }
    state.sites.forEach(([x,y],j)=>{
      const combined=i===1 && j===0;
      const r=9+8*Math.sqrt(state.shares[j]);
      if(combined) {
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(Math.PI/4);
        ctx.fillStyle=green;
        ctx.fillRect(-r*.82,-r*.82,r*1.64,r*1.64);
        ctx.restore();
      } else dot([x,y],r,blue);
    });
    // Keep the load mark distinct even when it coincides with a support.
    dot([state.x,0],6,orange);
    ctx.restore();
  }
}

// Orthographic fallback for devices without WebGL. Keep the slider functional.
function drawSide(canvas,states,board) {
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(const [i,{x,tilt,sites}] of states.entries()){
    ctx.save();
    ctx.translate(236+800*i,320);
    ctx.scale(2.5,2.5);
    ctx.fillStyle=blue;
    for(const [sx] of sites) {
      ctx.beginPath();
      ctx.moveTo(sx,0);
      ctx.lineTo(sx+10,25);
      ctx.lineTo(sx-10,25);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(pivot,0);
    ctx.rotate(tilt);
    ctx.translate(-pivot,0);
    ctx.fillStyle=board?'#f9b93f':ink;
    ctx.beginPath();
    ctx.roundRect(-65,-18,262,18,4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle=orange;
    const y=(x-pivot)*Math.sin(tilt)-23;
    ctx.fillRect(x-3,y-49,6,36);
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x-10,y-16);
    ctx.lineTo(x+10,y-16);
    ctx.fill();
    ctx.restore();
  }
}

export async function setup(dialog) {
  const el=id=>dialog.querySelector('#foot-'+id);
  const slider=el('scrub'), play=el('play'), canvas=el('3d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const loading=dialog.querySelector('.foot-loading');
  const modes=dialog.querySelectorAll('[data-object]');
  let scene, frame=0, progress=0, board=false, states, initial;
  function render() {
    if (scene) scene.render(...states);
    else drawSide(el('side'),states,board);
  }
  function label(id,text){
    const node=el(id);
    if(node.textContent!==text) node.textContent=text;
  }
  function update(){
    states=[sample(progress,false),sample(progress,true)];
    const tips=states[0].tilt>0;
    const part=board?'left end':'heel';
    const place=board?'right end':'toe';
    dialog.classList.toggle('missed',tips);
    slider.value=Math.round(progress*1000);
    slider.setAttribute('aria-valuetext',Math.round(100*progress)+'% toward the '+place);
    label('result',tips ? (board?'Left end lifts':'Heel lifts') : 'Flat');
    label('status',tips ? 'Same push. Only the left model tips.' : 'Both models can stay flat.');
    label('explain',tips ?
      'On the left, the weight passes the last support, so the '+part+' lifts. On the right, the green diamond stands for two equal pushes at the back. That frees one point to support the '+place+'.' :
      'Move the weight toward the '+place+'. The orange arrow shows where it presses down. The blue dots grow as they push back harder. Can they keep up with the arrow?');
    drawLayouts(el('map'),states,board);
    render();
  }
  function setPlay(playing) {
    play.classList.toggle('playing',playing);
    play.setAttribute('aria-label',playing ? 'Pause' : progress>=1 ? 'Replay' : 'Play');
    play.title=play.getAttribute('aria-label');
  }
  function pause(){
    cancelAnimationFrame(frame);
    frame=0;
    setPlay(false);
  }
  function animate(){
    if(progress>=1) progress=0;
    setPlay(true);
    let last=performance.now();
    function tick(now){
      if(!dialog.open || document.hidden) return pause();
      const duration=progress<.77?4900:8100;
      progress=Math.min(1,progress+Math.max(0,Math.min(100,now-last))/duration);
      last=now;
      update();
      if(progress>=1) pause();
      else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function seek(p){
    progress=p;
    pause();
    update();
  }
  function choose(isBoard){
    board=isBoard;
    if(scene) scene.view.board=board;
    for(const b of modes) b.setAttribute('aria-pressed',String((b.dataset.object==='ruler')===board));
    label('heading',board?'Why does the ruler tip?':'Why does the heel lift?');
    label('left',board?'No end support':'No toe support');
    label('right',board?'End supported':'Toe supported');
    dialog.querySelector('[data-jump="0"]').textContent=board?'Left end':'Heel';
    dialog.querySelector('[data-jump="1000"]').textContent=board?'Right end':'Toe';
    update();
  }
  for(const b of modes) b.onclick=()=>choose(b.dataset.object==='ruler');
  play.onclick=()=>frame ? pause() : animate();
  slider.oninput=()=>seek(slider.valueAsNumber/1000);
  for(const b of dialog.querySelectorAll('[data-jump]')) b.onclick=()=>seek(Number(b.dataset.jump)/1000);
  dialog.addEventListener('close',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});
  reduced.addEventListener('change',()=>{if(reduced.matches) pause();});

  const note=dialog.querySelector('details');
  note.ontoggle=()=>{if(note.open && dialog.open) note.scrollIntoView({block:'nearest'});};
  function fallback() {
    pause();
    scene=null;
    dialog.classList.add('foot-fallback');
    el('side').hidden=false;
    canvas.hidden=true;
    loading.hidden=false;
    const clip=document.createElement('a');
    clip.href='assets/foot-preview.mp4?v=2';
    clip.textContent='Watch the 3D preview';
    loading.replaceChildren('Interactive side view · ',clip);
    update();
  }
  try {
    const {createScene}=await import('./foot-scene.js?v=2');
    scene=createScene(canvas);
    const {view}=scene;
    initial={...view};
    let drag;
    function move(x,y){
      view.yaw-=x;
      view.pitch=Math.max(.06,Math.min(1.4,view.pitch+y));
      render();
    }
    function zoom(delta){
      view.zoom=Math.max(.7,Math.min(1.8,view.zoom*delta));
      render();
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      drag=e;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!drag || e.pointerId!==drag.pointerId) return;
      move((e.clientX-drag.clientX)*.009,(e.clientY-drag.clientY)*.009);
      drag=e;
    };
    el('in').onclick=()=>zoom(1.15);
    el('out').onclick=()=>zoom(1/1.15);
    el('reset').onclick=()=>{Object.assign(view,initial,{board});render();};
    canvas.onkeydown=e=>{
      const actions={ArrowLeft:()=>move(-.15,0),ArrowRight:()=>move(.15,0),
        ArrowUp:()=>move(0,.1),ArrowDown:()=>move(0,-.1),'+':()=>zoom(1.15),'-':()=>zoom(1/1.15)};
      if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]();}
    };
    new ResizeObserver(()=>{if(dialog.open && scene){scene.resize();render();}}).observe(canvas);
    canvas.addEventListener('webglcontextlost',fallback,{once:true});
    loading.hidden=true;
  } catch(error) {
    console.warn('Using the interactive side view',error);
    fallback();
  }
  return {start(){
    progress=reduced.matches ? 1 : .34;
    pause();
    note.open=false;
    if(scene) {
      Object.assign(scene.view,initial);
      scene.resize();
    }
    choose(false);
    if(!reduced.matches) animate();
  }};
}
