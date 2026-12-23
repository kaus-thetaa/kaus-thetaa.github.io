import {requestFrame,cancelFrame} from './frame.js?v=portfolio-polish-1';
// Small stable-fluid grid: advection, vorticity confinement, pressure projection.
export async function startLiquid(figure,reduced){
  if(reduced.matches)return;
  const canvas=document.createElement('canvas');canvas.className='liquid-portrait';canvas.setAttribute('aria-hidden','true');
  // Use Canvas 2D on touch-first devices so the photo and its mask
  // are composited together before Safari overlays them on the portrait.
  const touchFirst=matchMedia('(hover: none) and (pointer: coarse)').matches;
  const gl=touchFirst?null:canvas.getContext('webgl',{
    alpha:true,antialias:false,premultipliedAlpha:true,depth:false,stencil:false
  });
  const context2d=gl?null:canvas.getContext('2d',{alpha:true});
  if(!gl&&!context2d)return;
  const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Shader unavailable');return s;};
  let program, photoScale;
  if(gl){
    try{
      const vertexSource='attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
      const fragmentSource=`
        precision mediump float;
        varying vec2 uv;
        uniform sampler2D field;
        uniform sampler2D photo;
        uniform vec2 photoScale;
        void main(){
          float density = texture2D(field, uv).r;
          vec2 photoUV = (vec2(uv.x, 1. - uv.y) - .5) * photoScale + .5;
          vec3 color = texture2D(photo, photoUV).rgb;
          float alpha = smoothstep(.02, .28, density);
          gl_FragColor = vec4(color * alpha, alpha);
        }
      `;
      program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource));
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
    }catch{return;}
  }
  const image=new Image();image.src='/assets/photos/coding-workspace.webp';try{await image.decode();}catch{return;}
  const n=48,size=n*n;
  let fieldCanvas,fieldContext,fieldImage;
  let croppedPhoto, photoContext;
  if(gl){
    gl.useProgram(program);
    photoScale=gl.getUniformLocation(program,'photoScale');
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const location=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
    function texture(unit){gl.activeTexture(gl.TEXTURE0+unit);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
    texture(1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.uniform1i(gl.getUniformLocation(program,'photo'),1);texture(0);gl.uniform1i(gl.getUniformLocation(program,'field'),0);
  }else{
    fieldCanvas=document.createElement('canvas');fieldCanvas.width=n;fieldCanvas.height=n;
    fieldContext=fieldCanvas.getContext('2d');
    croppedPhoto=document.createElement('canvas');
    photoContext=croppedPhoto.getContext('2d');
    if(!fieldContext||!photoContext)return;
    fieldImage=fieldContext.createImageData(n,n);
  }
  const u=new Float32Array(size),v=new Float32Array(size),density=new Float32Array(size),pressure=new Float32Array(size),div=new Float32Array(size),curl=new Float32Array(size),bytes=new Uint8Array(size);
  const at=(x,y)=>Math.max(0,Math.min(n-1,y))*n+Math.max(0,Math.min(n-1,x));
  function sample(a,x,y){x=Math.max(0,Math.min(n-1.001,x));y=Math.max(0,Math.min(n-1.001,y));const i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j;return a[at(i,j)]*(1-s)*(1-t)+a[at(i+1,j)]*s*(1-t)+a[at(i,j+1)]*(1-s)*t+a[at(i+1,j+1)]*s*t;}
  const oldU=new Float32Array(size),oldV=new Float32Array(size),oldD=new Float32Array(size);
  let frame=0,visible=false,last=0,until=0,pointer=null;
  function draw(now){frame=0;if(!visible||document.hidden||reduced.matches)return;const dt=Math.min(1.5,(now-last)/16.67||1);last=now;
    oldU.set(u);oldV.set(v);oldD.set(density);
    for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){const i=at(x,y),a=x-oldU[i]*dt,b=y-oldV[i]*dt;u[i]=sample(oldU,a,b)*.985;v[i]=sample(oldV,a,b)*.985;density[i]=sample(oldD,a,b)*Math.pow(.975,dt);curl[i]=(oldV[i+1]-oldV[i-1]-oldU[i+n]+oldU[i-n])*.5;}
    for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){const i=at(x,y),cx=Math.abs(curl[i+1])-Math.abs(curl[i-1]),cy=Math.abs(curl[i+n])-Math.abs(curl[i-n]),length=Math.hypot(cx,cy)+.001;u[i]+=cy/length*curl[i]*.08;v[i]-=cx/length*curl[i]*.08;div[i]=(u[i+1]-u[i-1]+v[i+n]-v[i-n])*.5;pressure[i]=0;}
    for(let k=0;k<12;k++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){const i=at(x,y);pressure[i]=(pressure[i-1]+pressure[i+1]+pressure[i-n]+pressure[i+n]-div[i])*.25;}
    for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){const i=at(x,y);u[i]-=(pressure[i+1]-pressure[i-1])*.5;v[i]-=(pressure[i+n]-pressure[i-n])*.5;}
    if(gl){
      for(let i=0;i<size;i++)bytes[i]=Math.min(255,density[i]*255);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,n,n,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,bytes);gl.drawArrays(gl.TRIANGLES,0,6);
    }else{
      const pixels=fieldImage.data;
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const i=at(x,n-1-y),p=(y*n+x)*4,t=Math.max(0,Math.min(1,(density[i]-.02)/.26));
        pixels[p+3]=Math.round(t*t*(3-2*t)*255);
      }
      const {width,height}=canvas;
      fieldContext.putImageData(fieldImage,0,0);
      context2d.clearRect(0,0,width,height);
      context2d.drawImage(croppedPhoto,0,0);
      context2d.globalCompositeOperation='destination-in';
      context2d.drawImage(fieldCanvas,0,0,width,height);
      context2d.globalCompositeOperation='source-over';
    }
    if(now<until)frame=requestFrame(draw);
  }
  function wake(){if(!frame&&visible&&!reduced.matches)frame=requestFrame(draw);}
  figure.addEventListener('pointermove',event=>{const r=canvas.getBoundingClientRect(),x=(event.clientX-r.left)/r.width*n,y=(1-(event.clientY-r.top)/r.height)*n;if(x<0||x>=n||y<0||y>=n||!Number.isFinite(x+y))return;const dx=pointer?x-pointer.x:0,dy=pointer?y-pointer.y:0;pointer={x,y};for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const weight=Math.exp(-((i-x)**2+(j-y)**2)/12),index=at(i,j);u[index]+=Math.max(-2,Math.min(2,dx)) *weight;v[index]+=Math.max(-2,Math.min(2,dy))*weight;density[index]=Math.min(1,density[index]+weight*.7);}until=performance.now()+5000;wake();});
  function clearPointer(){pointer=null;}
  figure.addEventListener('pointerleave',clearPointer);
  figure.addEventListener('pointercancel',clearPointer);
  figure.addEventListener('pointerup',clearPointer);
  const portrait=figure.querySelector('img');
  const resize=new ResizeObserver(()=>{
    const width=portrait.clientWidth,height=portrait.clientHeight;
    if(!width||!height)return;
    canvas.width=width;
    canvas.height=height;
    // Keep the laptop at its native proportions and crop to the portrait frame.
    const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
    const photoWidth=image.naturalWidth*scale;
    const photoHeight=image.naturalHeight*scale;
    if(gl){
      gl.viewport(0,0,width,height);
      gl.uniform2f(photoScale,width/photoWidth,height/photoHeight);
    }else{
      croppedPhoto.width=width;
      croppedPhoto.height=height;
      photoContext.drawImage(image,(width-photoWidth)/2,(height-photoHeight)/2,photoWidth,photoHeight);
    }
    wake();
  });
  figure.append(canvas);resize.observe(portrait);new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)wake();else{cancelFrame(frame);frame=0;}},{threshold:.05}).observe(figure);
  reduced.addEventListener('change',()=>{canvas.hidden=reduced.matches;wake();});if(gl)canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();canvas.hidden=true;cancelFrame(frame);frame=0;});
}
