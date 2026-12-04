import {requestFrame as requestAnimationFrame,cancelFrame as cancelAnimationFrame} from './frame.js';
export function startConstellation(canvas,reduced){
  const context=canvas.getContext('2d');
  if(!context)return;
  const stage=canvas.closest('.constellation-stage');
  const nodes=[...stage.querySelectorAll('.constellation-node')];
  const preview=document.querySelector('#network-preview');
  const previewContent=preview.querySelector('[data-preview-content]');
  const previews=document.querySelector('#network-project-previews').content;
  const hub=nodes.findIndex(node=>node.hasAttribute('data-hub'));
  const branchRoutes=new Map();
  const routes=nodes.map((node,index)=>{
    const branch=node.dataset.branch;
    if(!branch)return [index];
    const route=[...(branchRoutes.get(branch)||[hub]),index];
    branchRoutes.set(branch,route);
    return route;
  });
  let selected=-1,highlighted=-1;
  let width=0,height=0,frame=0,visible=false,pointer=null,pulseStart=-Infinity;
  let positions=[],edges=[],pulsePath=[];

  function measure(){
    const bounds=stage.getBoundingClientRect();
    width=bounds.width;
    height=bounds.height;
    const fixedLayout=reduced.matches||width<620;
    if(fixedLayout)pointer=null;
    nodes.forEach(node=>{node.style.setProperty('--node-dx','0px');node.style.setProperty('--node-dy','0px');});
    positions=nodes.map((node,index)=>{
      const rect=node.getBoundingClientRect();
      const phase=index*2.399;
      const restX=fixedLayout?0:Math.sin(phase*1.3)*Math.min(width*.018,16);
      const restY=fixedLayout?0:Math.cos(phase*1.8)*Math.min(height*.02,14);
      node.style.setProperty('--node-dx',`${restX}px`);
      node.style.setProperty('--node-dy',`${restY}px`);
      return{x:rect.left-bounds.left+rect.width/2,y:rect.top-bounds.top+rect.height/2,restX,restY,dx:restX,dy:restY,vx:0,vy:0};
    });
    const pairs=new Set();
    positions.forEach((point,index)=>{
      const nearest=positions.map((candidate,candidateIndex)=>({candidateIndex,distance:Math.hypot(candidate.x+candidate.dx-point.x-point.dx,candidate.y+candidate.dy-point.y-point.dy)}))
        .filter(item=>item.candidateIndex!==index)
        .sort((a,b)=>a.distance-b.distance)
        .slice(0,2);
      nearest.forEach(item=>pairs.add([Math.min(index,item.candidateIndex),Math.max(index,item.candidateIndex)].join(':')));
      if(positions.length>1){
        const next=(index+1)%positions.length;
        pairs.add([Math.min(index,next),Math.max(index,next)].join(':'));
      }
    });
    const branches=new Map();
    nodes.forEach((node,index)=>{
      const branch=node.dataset.branch;
      if(!branch)return;
      const previous=branches.get(branch)??hub;
      if(previous>=0)pairs.add([Math.min(previous,index),Math.max(previous,index)].join(':'));
      branches.set(branch,index);
    });
    edges=[...pairs].map(pair=>pair.split(':').map(Number));
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    context.setTransform(dpr,0,0,dpr,0,0);
    schedule();
  }

  function pulseNetwork(route){
    if(reduced.matches||!route||route.length<2)return;
    pulsePath=route;
    pulseStart=performance.now();
    schedule();
  }

  function draw(now){
    frame=0;
    if(!visible)return;
    context.clearRect(0,0,width,height);
    let moving=false;
    const points=positions.map((point,index)=>{
      let targetX=point.restX,targetY=point.restY;
      const holdingNode=nodes[index].matches(':hover,:focus-visible');
      if(holdingNode){
        targetX=point.dx;targetY=point.dy;point.vx*=.25;point.vy*=.25;
      }else if(pointer&&!reduced.matches){
        const dx=point.x+point.dx-pointer.x,dy=point.y+point.dy-pointer.y,distance=Math.hypot(dx,dy)||1;
        const force=Math.max(0,1-distance/360)*34;
        targetX+=dx/distance*force;
        targetY+=dy/distance*force;
      }
      point.vx=(point.vx+(targetX-point.dx)*.05)*.78;
      point.vy=(point.vy+(targetY-point.dy)*.05)*.78;
      point.dx+=point.vx;point.dy+=point.vy;
      if(Math.abs(targetX-point.dx)+Math.abs(targetY-point.dy)>.25)moving=true;
      const x=point.x+point.dx,y=point.y+point.dy;
      nodes[index].style.setProperty('--node-dx',`${point.dx.toFixed(2)}px`);
      nodes[index].style.setProperty('--node-dy',`${point.dy.toFixed(2)}px`);
      return{x,y};
    });
    const controlPoint=(a,b,index)=>{
      const dx=b.x-a.x,dy=b.y-a.y,distance=Math.hypot(dx,dy)||1;
      const bend=Math.sin(now*.00045+index*1.7)*Math.min(width,height)*.035;
      return{x:(a.x+b.x)/2-dy/distance*bend,y:(a.y+b.y)/2+dx/distance*bend};
    };
    const phase=reduced.matches?1:(now-pulseStart)/1900;
    const pulsing=pulsePath.length>1&&phase>=0&&phase<1;
    context.lineWidth=.85;
    edges.forEach(([from,to],index)=>{
      const a=points[from],b=points[to];
      const control=controlPoint(a,b,index);
      const proximity=pointer?Math.max(0,1-Math.hypot((a.x+b.x)/2-pointer.x,(a.y+b.y)/2-pointer.y)/280):0;
      context.beginPath();
      context.moveTo(a.x,a.y);
      context.quadraticCurveTo(control.x,control.y,b.x,b.y);
      const route=routes[highlighted<0?selected:highlighted]||[];
      const fromPosition=route.indexOf(from),toPosition=route.indexOf(to);
      const connected=fromPosition>=0&&toPosition>=0&&Math.abs(fromPosition-toPosition)===1;
      context.strokeStyle=`rgba(156,220,254,${connected?.68:.12+proximity*.42})`;
      context.lineWidth=connected?1.5:.75+proximity*.7;
      context.stroke();
    });
    if(pulsing){
      const step=phase*(pulsePath.length-1);
      const edge=Math.min(pulsePath.length-2,Math.floor(step));
      const amount=step-edge;
      const a=points[pulsePath[edge]],b=points[pulsePath[edge+1]];
      const from=pulsePath[edge],to=pulsePath[edge+1];
      const edgeIndex=edges.findIndex(([x,y])=>x===Math.min(from,to)&&y===Math.max(from,to));
      const control=from<to?controlPoint(a,b,edgeIndex):controlPoint(b,a,edgeIndex);
      const inverse=1-amount;
      const x=inverse*inverse*a.x+2*inverse*amount*control.x+amount*amount*b.x;
      const y=inverse*inverse*a.y+2*inverse*amount*control.y+amount*amount*b.y;
      context.beginPath();
      context.arc(x,y,3,0,Math.PI*2);
      context.fillStyle='#b9e9ba';
      context.shadowColor='#b9e9ba';
      context.shadowBlur=14;
      context.fill();
      context.shadowBlur=0;
    }
    points.forEach((point,index)=>{
      const proximity=pointer?Math.max(0,1-Math.hypot(point.x-pointer.x,point.y-pointer.y)/150):0;
      context.beginPath();
      context.arc(point.x,point.y,2.4+proximity*2.6,0,Math.PI*2);
      context.fillStyle=pulsing&&pulsePath.includes(index)?'#d8e6cc':proximity>.15?'#9cdcfe':'#99aa8e';
      context.fill();
    });
    if(moving||pulsing||pointer)schedule();
  }

  function schedule(){if(!frame&&visible)frame=requestAnimationFrame(draw);}
  function move(event){
    if(reduced.matches||width<620||event.pointerType==='touch')return;
    const bounds=stage.getBoundingClientRect();
    pointer={x:event.clientX-bounds.left,y:event.clientY-bounds.top};
    schedule();
  }
  function leave(){pointer=null;schedule();}
  function scroll(){pointer=null;schedule();}
  function visibility(){visible=!document.hidden&&stage.getBoundingClientRect().bottom>0&&stage.getBoundingClientRect().top<innerHeight;if(visible)schedule();else{cancelAnimationFrame(frame);frame=0;}}
  function preference(){if(reduced.matches){pointer=null;pulseStart=-Infinity;}measure();}

  const resizeObserver=new ResizeObserver(measure);
  const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting&&!document.hidden;if(visible)schedule();else{cancelAnimationFrame(frame);frame=0;}});
  resizeObserver.observe(stage);
  intersection.observe(stage);
  stage.addEventListener('pointermove',move);
  stage.addEventListener('pointerleave',leave);
  window.addEventListener('scroll',scroll,{passive:true});
  nodes.forEach((node,index)=>{
    const highlight=()=>{highlighted=index;schedule();};
    const clear=()=>{if(!node.matches(':hover,:focus-visible')){highlighted=-1;schedule();}};
    node.addEventListener('pointerenter',highlight);
    node.addEventListener('focus',highlight);
    node.addEventListener('pointerleave',clear);
    node.addEventListener('blur',clear);
    const slug=node.getAttribute('href')?.match(/^\/projects\/([^/]+)\/$/)?.[1];
    const project=slug&&previews.querySelector(`[data-project-preview="${slug}"]`);
    if(!project)return;
    node.setAttribute('aria-controls',preview.id);
    node.setAttribute('aria-expanded','false');
    node.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      nodes[selected]?.setAttribute('aria-expanded','false');
      selected=index;
      node.setAttribute('aria-expanded','true');
      previewContent.replaceChildren(project.cloneNode(true));
      preview.hidden=false;
      pulseNetwork(routes[index]);
      schedule();
      preview.querySelector('h3').focus({preventScroll:true});
      preview.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
    });
  });
  preview.querySelector('.network-back').addEventListener('click',()=>{
    const node=nodes[selected];
    if(!node)return;
    node.setAttribute('aria-expanded','false');
    selected=-1;
    preview.hidden=true;
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
    schedule();
  });
  document.addEventListener('visibilitychange',visibility);
  reduced.addEventListener('change',preference);
  const pulseTimer=window.setInterval(()=>{
    if(visible&&!document.hidden&&!reduced.matches)pulseNetwork(routes[selected]||routes.findLast(route=>route.length>3));
  },6000);
  measure();
  return()=>{
    clearInterval(pulseTimer);
    resizeObserver.disconnect();
    intersection.disconnect();
    cancelAnimationFrame(frame);
    stage.removeEventListener('pointermove',move);
    stage.removeEventListener('pointerleave',leave);
    window.removeEventListener('scroll',scroll);
    document.removeEventListener('visibilitychange',visibility);
    reduced.removeEventListener('change',preference);
  };
}
