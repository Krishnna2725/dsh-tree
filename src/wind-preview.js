'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage'), tree = $('tree'), air = $('air');
// The canopy needs a displacement field, which Canvas2D cannot express (it can only
// stretch whole columns of a bitmap). WebGL is used for the tree; particles stay 2D.
const gl = tree.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:true});
const canopy = gl ? null : tree.getContext('2d'), sky = air.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const modes = {calm: '静止', wind: '阵风', rain: '下雨', snow: '下雪'};
const duration = {wind: 4.5, rain: 8.5, snow: 11};
const rows = [
  {name:'back', gain:.49, lag:.20, speed:.88},
  {name:'middle', gain:.74, lag:.12, speed:1.15},
  {name:'front', gain:1, lag:0, speed:1}
];
const embeddedImages = __CANOPY_TEXTURES__;
const layerImages = rows.map(row => { const img = new Image(); img.src = embeddedImages[row.name]; return img; });
const clamp = (v,a=0,b=1) => Math.max(a,Math.min(b,v));
const smooth = v => {const k=clamp(v);return k*k*(3-2*k);};
const random = () => Math.random();
const mix = (a,b,t) => a+(b-a)*t;
const frac = x => x-Math.floor(x);
let scene, loaded=false, dark=true, repeat=$('repeat').checked;
let detail=true;
let intensity=.64, density=.58, leaf=1.4, mode='calm', elapsed=0, playing=false, paused=false;
let sizeScale=2;let lastTime=0, request=0, timer=0, airDrawn=false, particles=[];
let previousBend=[NaN,NaN,NaN];
const sourceW=1618, sourceH=972, artDepth=836;

function resize(){
  const width=document.documentElement.clientWidth;
  const reserve=width>740 ? 140 : width>440 ? 92 : 86;
  // The band grows with the artwork instead of clipping it, so the canopy always shows whole.
  const scale=Math.min(innerHeight*.2*.755*sizeScale/artDepth,(width-reserve-16)/sourceW);
  const height=Math.round(artDepth*scale*1.07)+6;
  stage.style.height=height+'px';
  document.documentElement.style.setProperty('--stage-h',height+'px');
  stage.dataset.label='顶部 '+Math.round(100*artDepth*scale/innerHeight)+'%';
  const dpr=Math.min(devicePixelRatio||1,2);
  tree.width=Math.round(width*dpr); tree.height=Math.round(height*dpr);
  air.width=Math.round(width*dpr); air.height=Math.round(height*dpr);
  sky.setTransform(dpr,0,0,dpr,0,0);
  if(gl)gl.viewport(0,0,tree.width,tree.height);
  const w=sourceW*scale, h=sourceH*scale, depth=artDepth*scale;
  const x=width-reserve-w;
  scene={width,height,dpr,w,h,x,depth,airLeft:Math.max(0,x-w*.24),airRight:Math.min(width-reserve+12,x+w*1.02)};
  previousBend=[NaN,NaN,NaN];
  if(loaded) paint();
}

// One shared wind field travels across the canopy. Spring responses are sampled
// ahead of time so playback, pause, and the seek slider all use the same poses.
const windStep = 1/90;
const windChannels = [
  {frequency:3.1,damping:.88,lag:.13},
  {frequency:3.6,damping:.82,lag:.07},
  {frequency:4.1,damping:.77,lag:0},
  {frequency:6.4,damping:.76,lag:0}
];
const flightTime = 5.15, regrowthTime = 1.65;
const dropSpacing = .27, regrowthStagger = .035;
const horizontalLeafMotion = .84;

function gustShape(t,front){
  const age=t-front.start;
  return smooth(age/front.rise)*(1-smooth((age-front.rise-front.hold)/front.fall));
}

function localWind(wind,t,x){
  const localTime=t-(1-x)*.40;
  const envelope=smooth(localTime/.94)*(1-smooth((localTime-wind.fadeStart)/1.25));
  const texture=wind.knots;
  const k=clamp(localTime*1.4,0,texture.length-1.001);
  const i=Math.floor(k);
  const softWind=.095+.10*mix(texture[i],texture[i+1],smooth(k-i));
  let load=softWind;
  for(const front of wind.fronts)load+=front.amp*gustShape(localTime,front);
  return envelope*clamp(load,0,1.2);
}

function looseLeafSchedule(wind,amp,windEnd){
  const power=clamp(intensity/.64,0,1.5);
  const count=Math.round(44*smooth((amp*power-.21)/.66)*Math.pow(density/.58,.75));
  if(reduce.matches || count===0)return [];
  const step=.08, slots=[], sites=foregroundLayer.sites;
  let total=0;
  for(let t=.25;t<windEnd;t+=step){
    for(let site=0;site<sites.length;site++){
      const {x,y}=sites[site];
      const lag=.07+.10*(1-y);
      const force=localWind(wind,t-lag,x)*power;
      const before=localWind(wind,t-lag-.19,x)*power;
      const weight=Math.pow(Math.max(0,force-.32),1.65)*(.65+clamp((force-before)*4,0,1));
      if(weight===0)continue;
      total+=weight;
      slots.push({t,site,weight,total});
    }
  }
  if(total===0)return [];
  let slot=0;
  return Array.from({length:count},(_,i)=>{
    const mark=(i+random())/count*total;
    while(slots[slot].total<mark)slot++;
    const s=slots[slot];
    const release=s.t+(1-(s.total-mark)/s.weight)*step;
    return {release,source:s.site,phase:i*2.39+random(),glide:2*random()-1,
      turn:.75+.65*random(),sail:.70+.51*random(),terminal:69+44*random(),depth:.55+.42*random(),size:.78+.56*random(),
      dx:(random()-.5)*18,dy:(random()-.5)*16};
  }).sort((a,b)=>a.release-b.release);
}

function makeWind(){
  const amp=.53+random()*.38;
  const peak={start:.41+random()*.26,rise:1.07+random()*.57,hold:.08+random()*.35,fall:1.57+random()*.67,amp};
  const follower={start:peak.start+peak.rise+.36+random()*.72,rise:.85+random()*.51,hold:.10,fall:1.34+random()*.82,amp:.18+random()*.32};
  const fronts=[peak,follower];
  if(random()<.40)fronts.push({start:3.55+random()*.95,rise:.72,hold:.07,fall:1.46,amp:.13+random()*.14});
  const fadeStart=Math.max(...fronts.map(f=>f.start+f.rise+f.hold+f.fall))-.25;
  const wind={fronts,fadeStart,knots:Array.from({length:24},random),samples:[],flights:new Map(),dropStart:null,dropCount:0};
  const windEnd=fadeStart+1.65;
  const threshold=clamp(.67+(.64-intensity)*.40,.50,.86);
  let above=0;
  for(let t=0;t<windEnd;t+=windStep){
    const force=localWind(wind,t,.52)*clamp(intensity/.64,0,1.5);
    above=force>threshold ? above+windStep : 0;
    if(!reduce.matches && above>.22 && wind.dropStart===null){wind.dropStart=t;wind.dropCount=amp>.80?3:2;}
  }
  const lastRelease=wind.dropStart===null?0:wind.dropStart+(wind.dropCount-1)*dropSpacing;
  wind.restoreAt=Math.max(windEnd+.1,lastRelease+flightTime+.20);
  const leavesReady=wind.dropCount ? wind.restoreAt+regrowthTime+(wind.dropCount-1)*regrowthStagger+.1 : 0;
  wind.looseLeaves=looseLeafSchedule(wind,amp,windEnd);
  const looseEnd=wind.looseLeaves.length ? wind.looseLeaves.at(-1).release+flightTime : 0;
  wind.duration=Math.max(windEnd+2.35,leavesReady,looseEnd);
  const length=Math.ceil(wind.duration/windStep)+2;
  for(const {frequency,damping,lag} of windChannels){
    const track=[];
    for(let x=0;x<=4;x++){
      const data=new Float32Array(length);
      let angle=0, speed=0;
      for(let i=1;i<length;i++){
        const force=localWind(wind,i*windStep-lag,x/4);
        speed+=(frequency*frequency*(force-angle)-2*frequency*damping*speed)*windStep;
        angle+=speed*windStep;
        data[i]=angle;
      }
      track.push(data);
    }
    wind.samples.push(track);
  }
  return {kind:'wind',wind,pulses:[]};
}

function windResponse(t,index,x){
  if(!plan?.wind || t<=0)return 0;
  const track=plan.wind.samples[index];
  const v=clamp(x*4,0,3.999999), column=Math.floor(v);
  const frame=clamp(t/windStep,0,track[0].length-1.000001), row=Math.floor(frame);
  const a=mix(track[column][row],track[column][row+1],frame-row);
  const b=mix(track[column+1][row],track[column+1][row+1],frame-row);
  return mix(a,b,v-column);
}

function leafPressure(t,index){
  if(plan?.wind){
    const strength=windResponse(t-.055,index,.57);
    return clamp(Math.max(0,strength)*.91,0,1.3);
  }
  const {lag,speed}=rows[index];
  return clamp(Math.abs(weatherPressure((t-lag*1.5)*speed)),0,1.3);
}

let plan=null;
function makePlan(kind){
  if(kind==='wind')return makeWind();
  const pulses=[];
  if(kind==='rain'){
    for(let i=0;i<3;i++)pulses.push({t0:i*2.15+random()*1.3,rise:.9+random()*.8,fall:1.05+random()*.9,over:.05+random()*.1,amp:.13+random()*.09});
  }else if(kind==='snow'){
    pulses.push({t0:.35+random()*.8,rise:1.2+random()*.9,fall:1.3+random()*.9,over:.03+random()*.05,amp:.085+random()*.06});
    if(random()<.4)pulses.push({t0:4.2+random()*2.4,rise:1.1+random()*.8,fall:1.2+random()*.8,over:.02,amp:.06+random()*.05});
  }
  return {pulses,drift:random()*Math.PI*2};
}
function pulseAt(t,q){
  const d=t-q.t0;
  if(d<=0)return 0;
  const {rise,fall,over}=q;
  if(d<rise)return smooth(d/rise);
  if(d<rise+fall)return mix(1,-over,smooth((d-rise)/fall));
  if(d<rise+fall+.36)return mix(-over,over*.22,smooth((d-rise-fall)/.36));
  if(d<rise+fall+.94)return over*.22*(1-smooth((d-rise-fall-.36)/.58));
  return 0;
}
function weatherPressure(t){
  if(t<=0||!plan)return 0;
  let value=0;
  for(const pulse of plan.pulses)value+=pulse.amp*pulseAt(t,pulse);
  // A small wobble scaled by the current travel keeps two equal gusts from reading identical,
  // while rest stays perfectly still.
  const wobble=.03*Math.sin(t*6.3+plan.drift)*Math.sin(t*2.1+plan.drift*1.7);
  return value+Math.min(1,Math.abs(value)*4)*wobble;
}
function bendAt(t,index){
  if(plan?.wind)return windResponse(t,index,.52)*rows[index].gain*intensity*(reduce.matches?.29:1)*.17;
  const {lag,speed,gain}=rows[index];
  return weatherPressure((t-lag)*speed)*gain*intensity*(reduce.matches?.29:1)*.17;
}
function stretch(u,bend){return 1+(.50+.72*Math.pow(1-u,1.55))*bend;}

// ---------------------------------------------------------------------------
// Canopy renderer. Canvas2D can only slide and stretch whole vertical columns, so
// any finer motion it adds lands on the column grid and reads as jelly. WebGL
// samples the same three bitmaps through a smooth 2D displacement field instead:
// the sag and the swing keep their silhouette, and a second, smaller field travels
// through the leaf clusters, so the mass moves like foliage rather than a sheet.
// ---------------------------------------------------------------------------
const VS=`
attribute vec2 a_pos;
uniform vec4 u_rect;      // x,y,w,h of the layer in device pixels, top-left origin
uniform vec2 u_size;      // canvas size in device pixels
varying vec2 v_uv;
void main(){
  v_uv=a_pos;
  vec2 p=u_rect.xy+a_pos*u_rect.zw;
  gl_Position=vec4(p.x/u_size.x*2.0-1.0,1.0-p.y/u_size.y*2.0,0.0,1.0);
}`;
// Root and main forks traced on the three original PNGs in source pixels.
// Each point stores x, y and the radius of the part that moves as wood.
const woodPaths = [
  [
    [[1618,0,25],[1530,34,20],[1440,58,15],[1355,87,12],[1250,118,10],[1160,151,7]],
    [[1467,53,14],[1385,28,11],[1314,65,9],[1230,89,6]]
  ],
  [
    [[1602,-18,30],[1537,33,27],[1470,87,22],[1410,109,17],[1344,132,15],[1230,145,12],[1159,172,9]],
    [[1525,50,21],[1460,113,18],[1410,177,13],[1365,218,12],[1320,270,10],[1280,315,8]],
    [[1230,145,12],[1175,181,10],[1125,239,8],[1060,308,7]]
  ],
  [
    [[1632,-10,32],[1564,42,31],[1502,73,29],[1446,105,27],[1405,132,24],
      [1361,170,23],[1324,222,23],[1281,275,20],[1244,322,17],[1195,367,14]],
    [[1347,192,19],[1303,225,15],[1250,256,11],[1213,291,10],[1167,330,8],[1115,373,7]],
    [[1448,108,20],[1426,154,11],[1400,191,9],[1368,216,8],[1353,267,7],[1325,312,6]]
  ]
];
const woodSegments = woodPaths.map(paths=>paths.flatMap(path=>path.slice(1).map((p,i)=>[path[i],p])));

function foliageFlex(u,v,index){
  if(u<.63 || v>.46)return 1;
  const x=u*sourceW, y=v*sourceH;
  let flexibility=1;
  for (const [[ax,ay,ar],[bx,by,br]] of woodSegments[index]){
    const dx=bx-ax, dy=by-ay;
    const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));
    const distance=Math.hypot(x-ax-t*dx,y-ay-t*dy);
    flexibility=Math.min(flexibility,smooth((distance-mix(ar,br,t))/32));
  }
  return flexibility;
}

function woodMaskGLSL(){
  // Work in units of the source height to stay within fragment float precision.
  const vec=point=>'vec3('+point.map(n=>(n/sourceH).toFixed(7)).join(',')+')';
  const body=segments=>segments.map(([a,b])=>`    flex=min(flex,woodFalloff(p,${vec(a)},${vec(b)}));`).join('\n');
  return `
float woodFalloff(vec2 p,vec3 a,vec3 b){
  vec2 v=b.xy-a.xy;
  float t=clamp(dot(p-a.xy,v)/dot(v,v),0.0,1.0);
  float r=mix(a.z,b.z,t);
  return smoothstep(r,r+${(32/sourceH).toFixed(7)},length(p-a.xy-v*t));
}
float foliageFlex(vec2 uv,float layer){
  if(uv.x<0.63 || uv.y>0.46)return 1.0;
  vec2 p=vec2(uv.x*${(sourceW/sourceH).toFixed(7)},uv.y);
  float flex=1.0;
  if(layer<1.0){
${body(woodSegments[0])}
  }else if(layer<4.0){
${body(woodSegments[1])}
  }else{
${body(woodSegments[2])}
  }
  return flex;
}`;
}


const FS=`
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_bend;    // the same bend value the column renderer used
uniform float u_amp;     // leaf-cluster wobble, in layer-relative units
uniform float u_time;
uniform float u_seed;
uniform float u_detail;
${woodMaskGLSL()}
// Feathered local patches keep each selected cluster moving around its own
// attachment point while blending it back into the original painted layer.
vec2 patchTurn(vec2 uv, vec2 center, vec2 radius, vec2 pivot, float angle){
  vec2 q=(uv-center)/radius;
  float mask=1.0-smoothstep(.55,1.0,length(q));
  vec2 d=uv-pivot;
  d.x*=1.6646;
  float c=cos(angle), sn=sin(angle);
  vec2 r=vec2(c*d.x-sn*d.y,sn*d.x+c*d.y);
  r.x/=1.6646;
  return (r-(uv-pivot))*mask;
}
void main(){
  vec2 uv=v_uv;
  // Bend around the rooted upper-right end. Moving the image vertically,
  // instead of stretching each column, keeps the painted leaves in shape.
  float free=clamp(1.0-uv.x,0.0,1.0);
  vec2 src=uv;
  src.y-=u_bend*0.55*pow(free,1.4);
  // Very small, varied secondary motion keeps foliage from moving in lockstep.
  // This is deliberately subtle because branches and leaves share the bitmap.
  float flex=foliageFlex(src,u_seed);
  float amp=u_amp*pow(free,1.2)*flex;
  float w1=sin(uv.y*11.0+u_time*2.2+uv.x*6.0+u_seed);
  float w2=sin(uv.y*19.0-u_time*2.9+uv.x*10.0+u_seed*1.7);
  float w3=cos(uv.y*12.0+u_time*1.7-uv.x*9.0+u_seed*0.6);
  src.x+=(w1*0.65+w2*0.35)*amp*${horizontalLeafMotion};
  src.y+=w3*0.3*amp;
  // Small leaf-cluster regions distributed across all three existing layers.
  // Each region has its own phase and pivots; the branch root remains restrained.
  vec2 cellSize=vec2(.095,.125);
  vec2 cell=floor(src/cellSize);
  vec2 center=(cell+0.5)*cellSize;
  float seed=fract(sin(dot(cell+u_seed*7.0,vec2(127.1,311.7)))*43758.5453);
  float phase=seed*6.28318+u_seed;
  float gust=u_detail*clamp(u_amp/0.0032,0.0,1.6)*pow(free,.65)*flex;
  float pulse=sin(u_time*(3.8+seed*1.3)+phase);
  float flutter=sin(u_time*(7.0+seed*2.0)+phase*1.7);
  float angle=gust*(.12*pulse+.025*flutter);
  vec2 pivot=center+vec2(.025,-.018);
  src+=patchTurn(src,center,cellSize*.72,pivot,angle)*vec2(${horizontalLeafMotion},1.0);
  // A slight local shift adds a second, softer movement to the leaf clusters.
  vec2 q=(src-center)/(cellSize*.72);
  float mask=1.0-smoothstep(.45,1.0,length(q));
  src+=mask*gust*vec2(.0025*flutter*${horizontalLeafMotion},.0015*pulse);
  gl_FragColor=texture2D(u_tex,clamp(src,0.0,1.0));
}`;
let gpu=null, textures=[];
if(gl){
  try{
    const compile=(type,source)=>{
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program=gl.createProgram();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,VS));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FS));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    const corner=gl.getAttribLocation(program,'a_pos');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);   // matches premultiplied output
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    const U={};
    for(const name of ['u_rect','u_size','u_tex','u_bend','u_amp','u_time','u_seed','u_detail'])U[name]=gl.getUniformLocation(program,name);
    gpu={program,U};
  }catch(error){console.warn('WebGL canopy unavailable',error);gpu=null;}
}
stage.dataset.renderer=gpu?'webgl':'canvas2d';

function uploadCanopyTextures(){
  if(!gpu)return;
  layerImages.forEach(img=>{
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    textures.push(texture);
  });
}
function drawCanopyGL(bends,press){
  const {x,w,h,dpr}=scene, U=gpu.U;
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.u_size,tree.width,tree.height);
  gl.uniform1i(U.u_tex,0);
  gl.activeTexture(gl.TEXTURE0);
  layerImages.forEach((img,index)=>{
    gl.bindTexture(gl.TEXTURE_2D,textures[index]);
    gl.uniform4f(U.u_rect,x*dpr,0,w*dpr,h*dpr);
    gl.uniform1f(U.u_bend,bends[index]);
    gl.uniform1f(U.u_amp,0.0032*press[index]*leaf);
    gl.uniform1f(U.u_time,elapsed);
    gl.uniform1f(U.u_seed,index*2.7);
    gl.uniform1f(U.u_detail,detail?1:0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  });
}

function drawCanopy(bends,press){
  const still=bends.every((value,i)=>Math.abs(value-previousBend[i])<.00018);
  if(still&&(!gpu||press.every(value=>value<.005)))return;
  previousBend=bends;
  if(gpu){drawCanopyGL(bends,press);return;}
  if(!canopy)return;   // WebGL context exists but its program failed: nothing to fall back to
  const {x,w,h,width,height,dpr}=scene;
  canopy.clearRect(0,0,width,height);
  layerImages.forEach((img,index)=>{
    const bend=bends[index];
    if(Math.abs(bend)<.00018){canopy.drawImage(img,x,0,w,h);return;}
    // Vertical bands keep their own x and their top edge, then stretch downward: the
    // canopy hangs from the trunk instead of shearing flat.
    const from=Math.round(x*dpr), to=Math.round((x+w)*dpr), step=Math.round(2*dpr);
    for(let p=from;p<to;p+=step){
      const end=Math.min(p+step,to), u=(p-from)/(to-from), span=(end-p)/(to-from);
      canopy.drawImage(img,sourceW*u,0,sourceW*span,sourceH,p/dpr,0,(end-p)/dpr+.7,h*stretch(u+span*.5,bend));
    }
  });
}
function count(){
  const max=mode==='rain'?102:mode==='snow'?84:0;
  return Math.round(max*density*(reduce.matches?.45:1));
}
function makeParticles(){
  return Array.from({length:110},()=>({x:random(),y:random(),z:random(),phase:random()*Math.PI*2}));
}
function drawAir(){
  const {width,height,airLeft,airRight}=scene;
  const n=count(), show=(playing||paused)&&n>0&&mode!=='calm';
  if(!show&&!airDrawn)return;
  sky.clearRect(0,0,width,height);
  airDrawn=show;
  if(!show)return;
  const life=smooth(elapsed/(mode==='rain'?.42:.75))*smooth((duration[mode]-elapsed)/1.55);
  const span=airRight-airLeft;
  for(let i=0;i<n;i++){
    const {x:sx,y:sy,z,phase}=particles[i];
    const rain=mode==='rain', motion=reduce.matches?.54:1;
    const vy=(rain?210+180*z:23+27*z)*motion;
    const yy=frac(sy+elapsed*vy/(height+25))*(height+25)-19;
    const xx=airLeft+span*frac(sx+(rain?-.10*yy/Math.max(1,span):Math.sin(elapsed*1.6+phase)*(.012+z*.025)));
    const fade=smooth((height-yy)/(height*.31))*smooth((yy+9)/(height*.12));
    const spread=smooth((xx-airLeft)/Math.min(span*.22,64))*smooth((airRight-xx)/Math.min(span*.19,57));
    sky.globalAlpha=life*fade*spread*(rain?.33+z*.46:.48+z*.48);
    if(rain){
      const l=7+13*z;
      sky.strokeStyle=dark?'#b9daee':'#53738d';sky.lineWidth=.65+.62*z;sky.lineCap='round';
      sky.beginPath();sky.moveTo(xx,yy);sky.lineTo(xx-l*.23,yy+l);sky.stroke();
    }else{
      sky.fillStyle=dark?'#eef6ff':'#8295ab';
      sky.beginPath();sky.arc(xx,yy,.7+1.8*z,0,2*Math.PI);sky.fill();
    }
  }
  sky.globalAlpha=1;
}
function paint(){
  drawAir();
  const live=(playing||paused)&&plan;
  const bends=rows.map((_,i)=>live?bendAt(elapsed,i):0);
  const press=rows.map((_,i)=>live?leafPressure(elapsed,i):0);
  stage.dataset.motion=bends.map(v=>v.toFixed(3)).join(',');
  drawCanopy(bends,press);
  foregroundLayer.paint(bends,press);
}
function showProgress(){
  $('seek').value=elapsed;
  const label=elapsed.toFixed(1)+'s';
  if($('seek-value').value!==label)$('seek-value').value=label;
}
function updateControls(){
  $('seek').disabled=!loaded||mode==='calm';
  $('seek').max=duration[mode]||5;
  showProgress();
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  $('replay').disabled=!loaded||mode==='calm';
  $('pause').disabled=!playing&&!paused;
  $('pause').textContent=paused?'继续':'暂停';
  $('theme').setAttribute('aria-pressed',!dark);
  $('status').textContent=!loaded?'正在载入枫枝素材…':mode==='calm'?'静止 · 手动模拟':`${modes[mode]} · ${paused?'已暂停':playing?'播放中':repeat?'等待下次播放':'播放完毕'}`;
}
function scheduleNext(){
  clearTimeout(timer);timer=0;
  if(repeat&&mode!=='calm'&&!playing&&!paused){
    timer=setTimeout(()=>start(mode),20000+random()*20000);
  }
}
function start(next){
  if(!loaded)return;
  clearTimeout(timer);timer=0;cancelAnimationFrame(request);
  mode=next;elapsed=0;lastTime=0;paused=false;playing=mode!=='calm';
  plan=mode==='calm'?null:makePlan(mode);
  if(plan?.wind)duration.wind=plan.wind.duration;
  if(playing)particles=makeParticles();
  paint();updateControls();
  if(playing)request=requestAnimationFrame(tick);
}
function tick(now){
  if(!playing)return;
  if(lastTime)elapsed+=Math.min(.05,(now-lastTime)/1000);
  lastTime=now;
  if(elapsed>=duration[mode]){elapsed=duration[mode];playing=false;updateControls();scheduleNext();}
  else showProgress();
  paint();
  if(playing)request=requestAnimationFrame(tick);
}

document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>start(b.dataset.mode)));
$('replay').onclick=()=>start(mode);
$('pause').onclick=()=>{
  if(paused){
    if(elapsed>=duration[mode]){start(mode);return;}
    paused=false;playing=true;lastTime=0;request=requestAnimationFrame(tick);
  }else{paused=true;playing=false;cancelAnimationFrame(request);}
  updateControls();
};
$('seek').oninput=e=>{
  clearTimeout(timer);timer=0;cancelAnimationFrame(request);
  elapsed=e.target.valueAsNumber;paused=true;playing=false;
  updateControls();paint();
};
$('theme').onclick=()=>{dark=!dark;document.documentElement.dataset.theme=dark?'dark':'light';paint();updateControls();};
$('repeat').onchange=e=>{repeat=e.target.checked;updateControls();scheduleNext();};
$('guide').onchange=e=>stage.classList.toggle('guide',e.target.checked);
$('detail').onchange=e=>{detail=e.target.checked;previousBend=[NaN,NaN,NaN];paint();};
$('size').oninput=e=>{
  sizeScale=e.target.valueAsNumber/100;
  $('size-value').value=sizeScale.toFixed(1)+'×';
  resize();
};
for(const [id,fn] of [['sway',v=>{intensity=v;}],['leaf',v=>{leaf=v;}],['density',v=>{density=v;}]]){
  $(id).oninput=e=>{const val=e.target.value;$(id+'-value').value=val+'%';fn(val/100);if(loaded){previousBend=[NaN,NaN,NaN];paint();}};
}
const foregroundLayer = (() => {
  const canvas = $('foreground-layer');
  const ctx = canvas.getContext('2d');
  const art = new Image();
  const artworkWidth = 1000;
  const artworkHeight = artworkWidth*sourceH/sourceW;
  const originalScale = artworkWidth/sourceW;
  const root = {x:artworkWidth,y:0};
  const sprites = {
  fork:  [420,0,421,429,793,83],
  twig:  [841,0,420,429,1221,80],
  gold:  [0,429,420,387,393,491],
  amber: [420,429,421,387,799,497],
  red:   [841,429,420,387,1234,490],
  leafRed:   [0,816,420,431,336,892],
  leafGold:  [420,816,421,431,754,892],
  leafAmber: [841,816,420,431,1187,888]
};
const nodes = [], renderOrder = [];
function node(kind, parent, sprite, attach, sx, sy, rest = 0, flex = 1){
  const result = {kind,parent,sprite:sprites[sprite],attach,sx,sy,rest,flex,
    x:0,y:0,worldAngle:0,phase:nodes.length*2.37,windX:parent===trunk?attach[0]/sourceW:parent.windX};
  nodes.push(result);
  return result;
}
const trunk = root;
// Anchor each foreground branch to a position on the original painting.
const rows = [
  ['fork',[620,611],.52,.23,.16,1.1,[
    ['amber',741,136,-.04],['red',664,208,.04],
    ['red',574,280,.23],['red',501,309,.26]]],
  ['twig',[803,706],.45,.24,.07,1.02,[
    ['amber',1162,123,.08],['red',1091,167,.12],
    ['red',1017,217,.18],['red',950,262,.11]]],
  ['fork',[1083,514],.48,.25,.10,.95,[
    ['red',745,127,.07],['amber',673,197,.08],
    ['red',604,249,.15],['red',539,298,.21]]],
  ['twig',[1301,306],.38,.26,-.20,.94,[
    ['amber',1168,114,-.12],['red',1099,155,.02],
    ['red',1042,191,.12],['red',972,248,.05]]],
  ['twig',[963,391],.41,.19,.09,.84,[
    ['amber',1163,122,.1],['amber',1090,164,.06],
    ['gold',1020,213,.15],['amber',957,258,.17]]]
];
const leafNames = {gold:'leafGold',amber:'leafAmber',red:'leafRed'};
const leafSockets = {gold:[[79,660],[158,699]],amber:[[498,651],[561,703]],red:[[928,664],[1015,714]]};
// These values are based on the painted leaf size, not the sprite sheet cell size.
const clusterScale = {gold:.185, amber:.176, red:.169};
const leafScale = {gold:.061, amber:.060, red:.063};
const neighborhoodScale = [1.07, 1.04, 1, .94, .96];
rows.forEach(([sprite,attach,sx,sy,rest,flex,clusters], row) => {
  const twig = node('twig',trunk,sprite,attach,sx,sy,rest,flex);
  renderOrder.push(twig);
  let leafIndex=0;
  clusters.forEach(([name,x,y,angle], index) => {
    const size = clusterScale[name]*neighborhoodScale[row];
    const cluster = node('cluster',twig,name,[x,y],size,size,angle,.70 + ((row*3+index*5)%7)*.09);
    renderOrder.push(cluster);
    if (index < 1 || (row+index)%3 === 0) return;
    const leafSize = leafScale[name]*neighborhoodScale[row];
    const leaf = node('leaf',cluster,leafNames[name],leafSockets[name][(row+index)%2],leafSize,leafSize,(row%3-1)*.32);
    leaf.dropOrder = leafIndex*rows.length+row;
    leafIndex++;
    renderOrder.push(leaf);
  });
});

  // Leaf clusters sampled from the actual paintings, from the far left tips to
  // the upper and outer right edge, including the rear gold and middle layers.
  const canopySites = [
    [[160,445,'gold'],[406,378,'gold'],[625,280,'gold'],[770,223,'gold'],
      [953,177,'amber'],[1108,119,'amber'],[1285,88,'amber'],[1448,52,'red']],
    [[196,617,'red'],[330,502,'amber'],[445,460,'amber'],[720,444,'amber'],
      [1155,343,'amber'],[1280,315,'red'],[1427,274,'red']],
    [[170,620,'red'],[295,602,'amber'],[389,748,'red'],[521,768,'red'],
      [688,797,'red'],[900,725,'red'],[1015,650,'amber'],[1160,549,'red'],
      [1396,332,'red'],[1480,312,'red']]
  ].flatMap((points,layer)=>points.map(([px,py,color])=>{
    const size=leafScale[color]*(.78+.11*layer);
    return {px,py,layer,sprite:sprites[leafNames[color]],sx:size,sy:size};
  }));





  const fract = x => x-Math.floor(x);
  const edge = (a,b,x) => smooth((x-a)/(b-a));

  // The original fragment shader maps the screen position back to the texture.
  // Solve that map in reverse to attach the new twigs to the moving painting.
  function anchor(px,py,bend,pressure,time,layer=2){
    const tx=px/sourceW, ty=py/sourceH;
    if (!gpu) return [tx*artworkWidth,ty*artworkHeight*stretch(tx,bend)];
    const layerSeed=layer*2.7, layerAmp=.0032*pressure*leaf;
    let x=tx, y=ty;
    for(let i=0;i<4;i++){
      const free=clamp(1-x);
      const baseY=y-bend*.55*Math.pow(free,1.4);
      const flex=foliageFlex(x,baseY,layer);
      const amp=layerAmp*Math.pow(free,1.2)*flex;
      let u=x+(Math.sin(y*11+time*2.2+x*6+layerSeed)*.65+
        Math.sin(y*19-time*2.9+x*10+layerSeed*1.7)*.35)*amp*horizontalLeafMotion;
      let v=baseY+Math.cos(y*12+time*1.7-x*9+layerSeed*.6)*.3*amp;
      if(detail && amp>0){
        const col=Math.floor(u/.095), row=Math.floor(v/.125);
        const cx=(col+.5)*.095, cy=(row+.5)*.125;
        const salt=fract(Math.sin((col+layerSeed*7)*127.1+(row+layerSeed*7)*311.7)*43758.5453);
        const phase=salt*6.28318+layerSeed;
        const gust=clamp(layerAmp/.0032,0,1.6)*Math.pow(free,.65)*flex;
        const pulse=Math.sin(time*(3.8+salt*1.3)+phase);
        const flutter=Math.sin(time*(7+salt*2)+phase*1.7);
        const angle=gust*(.12*pulse+.025*flutter);
        const dx=(u-cx-.025)*1.6646, dy=v-cy+.018;
        const radius=()=>Math.hypot((u-cx)/(.095*.72),(v-cy)/(.125*.72));
        const mask=1-edge(.55,1,radius());
        const c=Math.cos(angle), s=Math.sin(angle);
        u+=((c*dx-s*dy-dx)/1.6646)*mask*horizontalLeafMotion;
        v+=(s*dx+c*dy-dy)*mask;
        const shift=(1-edge(.45,1,radius()))*gust;
        u+=shift*.0025*flutter*horizontalLeafMotion;
        v+=shift*.0015*pulse;
      }
      x+=tx-u;
      y+=ty-v;
    }
    return [x*artworkWidth,y*artworkHeight];
  }

  function pose(n,time,bend,pressure){
    const p=n.parent;
    const lag=n.kind==='twig'?.15:n.kind==='cluster'?.21:.24;
    const force=plan?.wind ? windResponse(time-lag,n.kind==='twig'?2:3,n.windX) : weatherPressure(time-lag);
    const weight=reduce.matches?.29:1;
    const fine=n.kind==='leaf'?.043:n.kind==='cluster'?.022:.012;
    const flutter=plan?.wind ? Math.max(0,force) : pressure;
    const local=-.083*force*n.flex*intensity*weight+fine*Math.sin(time*7+n.phase)*flutter*leaf*weight;
    if(p===trunk){
      const [px,py]=n.attach;
      [n.x,n.y]=anchor(px,py,bend,pressure,time);
      const [ax,ay]=anchor(px-24,py+7,bend,pressure,time);
      const tilt=Math.atan2(n.y-ay,n.x-ax)-Math.atan2(-7,24);
      n.worldAngle=n.rest+clamp(tilt,-.19,.19)+local;
      return;
    }
    const dx=(n.attach[0]-p.sprite[4])*p.sx, dy=(n.attach[1]-p.sprite[5])*p.sy;
    const c=Math.cos(p.worldAngle), s=Math.sin(p.worldAngle);
    n.x=p.x+c*dx-s*dy;
    n.y=p.y+s*dx+c*dy;
    n.worldAngle=p.worldAngle+n.rest+local;
  }

  function draw(n,x,y,angle,opacity=1,fold=1,size=1){
    const [sx,sy,w,h,px,py]=n.sprite;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(n.sx*fold*size,n.sy*size);
    ctx.globalAlpha=opacity;
    ctx.drawImage(art,sx,sy,w,h,sx-px,sy-py,w,h);
    ctx.restore();
  }

  function poseAtRelease(n,time){
    const bend=bendAt(time,2), pressure=leafPressure(time,2);
    pose(n.parent.parent,time,bend,pressure);
    pose(n.parent,time,bend,pressure);
    pose(n,time,bend,pressure);
    return {x:n.x,y:n.y,angle:n.worldAngle};
  }

  const airStep=1/45;
  function launchPose(n,time,profile){
    if(!profile)return poseAtRelease(n,time);
    const {px,py,layer}=n;
    const [x,y]=anchor(px,py,bendAt(time,layer),leafPressure(time,layer),time,layer);
    return {x,y,angle:Math.sin(profile.phase)*.85};
  }

  function makeFlight(wind,n,release,profile){
    const start=launchPose(n,release,profile);
    const before=launchPose(n,release-windStep,profile);
    const phase=profile?.phase??n.phase;
    const sail=profile?.sail??(1+.13*Math.cos(phase));
    const terminal=profile?.terminal??(93+15*Math.sin(phase));
    const glide=profile?.glide??Math.sin(phase);
    const power=clamp(intensity/.64,0,1.5);
    let x=start.x+(profile?.dx??0), y=start.y+(profile?.dy??0), angle=start.angle;
    let vx=(start.x-before.x)/windStep, vy=(start.y-before.y)/windStep, turnSpeed=0;
    const flight=[[x,y,angle,1]];
    for(let i=1;i<=Math.ceil(flightTime/airStep);i++){
      const age=i*airStep;
      const depth=clamp((y-400)/480);
      const time=release+age-depth*.18;
      const gust=localWind(wind,time,clamp(x/artworkWidth))*power*(1-.30*depth);
      const flutter=Math.sin(age*(profile?.turn??1)*4.5+phase);
      // Drag follows the wind at the leaf's current position. Lift eases as the
      // gust passes, so the same leaves slow sideways and resume falling.
      const wake=.62*Math.sin(x*.011+y*.008-time*1.6)+.38*Math.sin(x*.007-y*.012+time*1.1);
      const airX=-108*sail*gust+(84+46*depth)*gust*wake+glide*(20+23*gust)+flutter*(12+12*gust);
      const airY=terminal*(.93+.13*Math.abs(flutter))-68*sail*gust+18*wake*gust+15*flutter;
      vx+=(airX-vx)*Math.min(1,4.3*airStep);
      vy+=(airY-vy)*Math.min(1,3.4*airStep);
      turnSpeed+=((.42+.66*gust+.68*flutter)*Math.cos(phase)-turnSpeed)*5*airStep;
      x+=vx*airStep;
      y+=vy*airStep;
      angle+=turnSpeed*airStep;
      const fold=1-edge(0,.42,age)*.61*Math.abs(flutter);
      flight.push([x,y,angle,fold]);
    }
    return flight;
  }

  function drawFlight(wind,n,release,scale,profile){
    const age=elapsed-release;
    if(age<0 || age>=flightTime)return;
    const key=profile??n;
    if(!wind.flights.has(key))wind.flights.set(key,makeFlight(wind,n,release,profile));
    const path=wind.flights.get(key);
    const frame=age/airStep, i=Math.floor(frame), phase=frame-i;
    const [x,y,a,fold]=path[i].map((value,k)=>mix(value,path[i+1][k],phase));
    const fade=(1-edge(.46,.68,y*scale/innerHeight))*(1-edge(3.8,flightTime,age));
    const opacity=profile ? profile.depth*edge(0,.15,age)*fade : fade;
    const size=(profile?.size??1)*(1+.27*edge(0,.41,age));
    if(opacity>0)draw(n,x,y,a,opacity,fold,size);
  }

  function paintForeground(bends,press){
    const {x,w,dpr,width}=scene;
    const height=Math.ceil(innerHeight*.70);
    if(canvas.width!==Math.round(width*dpr) || canvas.height!==Math.round(height*dpr)){
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    if(!$('foreground').checked || !art.naturalWidth)return;
    const scale=w/artworkWidth;
    ctx.translate(x,0);
    ctx.scale(scale,scale);
    const airborne=[];
    const wind=plan?.wind;
    for (const n of renderOrder){
      pose(n,elapsed,bends[2],press[2]);
      if(wind && n.kind==='leaf' && n.dropOrder>=0 && n.dropOrder<wind.dropCount){
        const release=wind.dropStart+n.dropOrder*dropSpacing;
        if(elapsed>=release && elapsed<release+flightTime){airborne.push({n,release});continue;}
        if(elapsed>=release+flightTime){
          const growth=smooth((elapsed-wind.restoreAt-n.dropOrder*regrowthStagger)/regrowthTime);
          if(growth>0)draw(n,n.x,n.y,n.worldAngle,growth,1,.78+.22*growth);
          continue;
        }
      }
      draw(n,n.x,n.y,n.worldAngle);
    }
    if(!wind)return;
    for(const {n,release} of airborne)drawFlight(wind,n,release,scale);
    for(const leaf of wind.looseLeaves){
      if(leaf.release>elapsed)break;
      drawFlight(wind,canopySites[leaf.source],leaf.release,scale,leaf);
    }
  }
  art.onload=()=>{if(loaded)paint();};
  art.src=__FOREGROUND_ATLAS__;
  return {paint:paintForeground,sites:canopySites.map(site=>({x:site.px/sourceW,y:site.py/sourceH}))};
})();
$('foreground').onchange=paint;
window.addEventListener('resize',resize);
reduce.addEventListener('change',()=>{if(loaded)paint();});
resize();
// onload rather than decode(): a backgrounded tab defers decode() and the scene would
// sit on "loading" forever while the artwork is actually ready.
let waiting=layerImages.length;
const artworkReady=()=>{
  if(--waiting>0)return;
  if(gl&&!gpu){$('status').textContent='树枝绘制初始化失败，请尝试用其他浏览器打开。';return;}
  try { if(gpu)uploadCanopyTextures(); }
  catch(error){console.error('树枝素材加载失败',error);$('status').textContent='树枝素材加载失败，请尝试用其他浏览器打开。';return;}
  loaded=true;paint();updateControls();
};
layerImages.forEach(img=>{
  if(img.complete&&img.naturalWidth){artworkReady();return;}
  img.onload=artworkReady;
  img.onerror=()=>{$('status').textContent='素材未载入：请确认三张枫枝图片仍在网页旁边。';};
});
