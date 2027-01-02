import { sole, pathAt, sample } from './foot-load.js';

function siteLetter(p) {
  return 'ABCDE'[sole.indexOf(p)] ?? 'V';
}

// A true top view keeps the position error visible at any camera angle.
function drawMap(canvas, state, virtual) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.translate(223,200);
  ctx.scale(2.62,2.62);
  ctx.lineJoin = 'round';
  const {sites, target, achieved, error} = state;
  const blue = '#1169c3', teal = '#008272', ink = '#102b46';
  function polygon(points, fill, stroke) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  function circle([x,y],radius,fill,stroke,width) {
    ctx.beginPath();
    ctx.arc(x,y,radius,0,Math.PI*2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  polygon(sole,error > 0 ? '#ffeadf' : '#f2f6fa','#9aacbe');
  polygon(sites,virtual ? '#cbf0e9' : '#cee5ff',virtual ? teal : blue);
  ctx.beginPath();
  for (const p of [0,.5,.78,1]) ctx.lineTo(...pathAt(p));
  ctx.setLineDash([5,4]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#435d78';
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [i,p] of sites.entries()) {
    const [x,z]=p;
    const color = virtual && i===0 ? teal : blue;
    // Labels remain fixed to the diagram, independent of the 3D camera.
    ctx.fillStyle=color;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='bold 16px Arial, sans-serif';
    ctx.fillText(siteLetter(p),x === 137 ? x : x + (x>137 ? 20 : -19),
      x === 137 ? z + Math.sign(z)*13 : z);
    if (state.forces[i]>0) circle(p,6+state.forces[i]/22,color+'27','transparent',1);
    if (virtual && i===0) polygon([[0,-9],[9,0],[0,9],[-9,0]],teal,'#fff');
    else circle(p,5.6,blue,'white',1.5);
  }
  if (error>0) {
    ctx.beginPath();
    ctx.moveTo(...achieved);
    ctx.lineTo(...target);
    ctx.strokeStyle = '#ee642e';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  circle(target,8,'white','#ee642e',3.2);
  circle(achieved,4.3,ink,'white',1);
}

export async function setup(dialog) {
  const el = id => dialog.querySelector('#foot-'+id);
  const canvas = el('3d');
  const slider = el('scrub');
  const modes = dialog.querySelectorAll('button[data-foot]');
  const play = el('play');
  const loading = dialog.querySelector('.foot-loading');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const bars = Array.from({length:4}, () => {
    const row = document.createElement('div');
    row.append(document.createElement('span'),document.createElement('i'),document.createElement('b'));
    el('bars').append(row);
    return row;
  });
  let scene, progress=0, virtual=false, frame=0;
  let state=sample(0);
  const label = (elem, str) => {
    if(elem.textContent !== str) elem.textContent = str;
  };
  function render() {
    scene?.render(state,virtual);
  }
  function update() {
    state=sample(progress,virtual);
    const missed = state.error > 1e-6;
    const names = virtual ? ['Virtual','Left toe','Tip','Right toe'] :
      ['Left heel','Left toe','Right toe','Right heel'];
    const units = state.forces.map(Math.round);
    // Display a consistent 400 N even when individual values round up or down.
    const max = units.indexOf(Math.max(...units));
    units[max] += 400 - units.reduce((a,b)=>a+b,0);
    bars.forEach((row,i)=>{
      row.classList.toggle('virtual',virtual && i===0);
      const site = siteLetter(state.sites[i]);
      if (row.firstChild.dataset.site !== site) row.firstChild.dataset.site = site;
      label(row.firstChild,names[i]);
      label(row.lastChild,units[i]+' N');
      row.style.setProperty('--share',(state.forces[i]/4)+'%');
    });
    slider.value = Math.round(progress*1000);
    const mm=state.error.toFixed(1)+' mm';
    const torque=state.torque.toFixed(1)+' N·m';
    label(el('error'),mm);
    label(el('torque'),torque);
    slider.setAttribute('aria-valuetext',Math.round(progress*100)+'% of the transfer, '+mm+' position error, '+torque+' torque error');
    dialog.classList.toggle('missed',missed);
    label(el('status'),virtual ? 'The virtual point frees a slot for the tip' :
      missed ? 'The front edge limits the torque' : 'The target is inside the support area');
    label(el('explain'),virtual ?
      'The green diamond represents a force shared across the sole. With one point at the ankle and three along the toe, the dark dot can follow the orange ring all the way around the tip.' :
      missed ? 'The toe points now carry all 400 N. To move the center of pressure past the blue edge, the heels would have to pull down. The ground can only push up.' :
      'The four blue points share a 400 N load. The orange ring is the requested center of pressure. The dark dot can only follow it inside the shaded area. Watch what happens at the tip.');
    drawMap(el('map'),state,virtual);
    render();
  }
  function setPlay(playing) {
    play.classList.toggle('playing',playing);
    play.setAttribute('aria-label',playing ? 'Pause' : progress>=1 ? 'Replay' : 'Play');
    play.title = play.getAttribute('aria-label');
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame=0;
    setPlay(false);
  }
  function selectModel(value) {
    virtual=value;
    for (const b of modes) b.setAttribute('aria-pressed',String((b.dataset.foot==='virtual')===virtual));
  }
  function animate(compare=false) {
    if (compare || progress>=1) progress=0;
    if (compare) selectModel(false);
    setPlay(true);
    let last=performance.now(), elapsed=progress*8500;
    function tick(now) {
      if(!dialog.open || document.hidden) return pause();
      elapsed+=Math.max(0,Math.min(80,now-last));
      last=now;
      // Hold the same load on both sides of the model change.
      const tipTime=.78*8500;
      const hold=compare ? Math.min(4800,Math.max(0,elapsed-tipTime)) : 0;
      const next=hold>0 && hold<4800 ? .78 : Math.min(1,(elapsed-hold)/8500);
      const swap=compare && hold>=2600 && !virtual;
      if (swap) selectModel(true);
      if(next!==progress || swap) {
        progress=next;
        update();
      }
      if(progress===1) pause();
      else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function seek(p) {
    progress=p;
    pause();
    update();
  }
  el('compare').onclick=()=>{pause();animate(true);};
  play.onclick=()=>frame ? pause() : animate();
  slider.oninput=()=>seek(slider.valueAsNumber/1000);
  for(const b of dialog.querySelectorAll('[data-jump]')) b.onclick=()=>seek(Number(b.dataset.jump)/1000);
  for(const b of modes) b.onclick=()=>{
    pause();
    selectModel(b.dataset.foot==='virtual');
    update();
  };
  dialog.addEventListener('close',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  update();
  try {
    const {createScene}=await import('./foot-scene.js');
    scene=createScene(canvas);
    const {view}=scene;
    const initial={...view};
    let drag;
    function move(x,y) {
      view.yaw -= x;
      view.pitch=Math.max(.08,Math.min(1.4,view.pitch+y));
      render();
    }
    function zoom(delta) {
      view.zoom=Math.max(.7, Math.min(1.8,view.zoom*delta));
      render();
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      drag=e;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture=()=>{drag=null};
    canvas.onpointermove=e=>{
      if(!drag || e.pointerId!==drag.pointerId) return;
      move((e.clientX-drag.clientX)*.009,(e.clientY-drag.clientY)*.009);
      drag=e;
    };
    el('in').onclick=()=>zoom(1.15);
    el('out').onclick=()=>zoom(1/1.15);
    const hide=el('hide');
    function setHidden(value) {
      view.isolate=value;
      hide.setAttribute('aria-pressed',String(value));
      hide.textContent=value?'Show foot':'Hide foot';
      render();
    }
    hide.onclick=()=>setHidden(!view.isolate);
    el('reset').onclick=()=>{ Object.assign(view,initial); setHidden(false); };
    canvas.onkeydown=e=>{
      const actions = {ArrowLeft:()=>move(-.15,0),ArrowRight:()=>move(.15,0),
        ArrowUp:()=>move(0,.1),ArrowDown:()=>move(0,-.1),'+':()=>zoom(1.15),'-':()=>zoom(1/1.15)};
      if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]();}
    };
    new ResizeObserver(()=>{if(dialog.open){scene.resize();render();}}).observe(canvas);
    loading.hidden=true;
  } catch(error) {
    console.warn('3D view unavailable',error);
    dialog.classList.add('foot-fallback');
    const clip = document.createElement('a');
    clip.href = 'assets/foot-preview.mp4';
    clip.textContent = 'Watch the 3D preview';
    loading.replaceChildren('WebGL is unavailable. ', clip, ' or use the interactive top view below.');
    canvas.hidden=true;
  }
  return {start() {
    pause();
    selectModel(false);
    scene?.resize();
    dialog.querySelector('details').open=false;
    if (scene) el('reset').click();
    progress = reduced.matches ? .78 : 0;
    update();
    if(!reduced.matches) animate(true);
  }};
}
