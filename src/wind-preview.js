'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage'), tree = $('tree'), air = $('air');
// The canopy needs a displacement field, which Canvas2D cannot express (it can only
// stretch whole columns of a bitmap). WebGL is used for the tree; particles stay 2D.
const gl = tree.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:true});
const canopy = gl ? null : tree.getContext('2d'), sky = air.getContext('2d');
const lighting = createCanopyLight($('canopy-light-air'), $('canopy-light-leaves'), tree, $('foreground-layer'));
const rainWash = createRainWash($('rain-wash'));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const modes = {clear: '晴朗', calm: '静止', wind: '阵风', rain: '下雨', rainLegacy: '旧版雨', snow: '下雪', snowLegacy: '旧版雪', dusk: '晚霞', night: '月夜'};
const duration = {clear: 180, wind: 4.5, rain: rainSeekWindow, rainLegacy: rainTestDuration, snow: snowSeekWindow, snowLegacy: snowTestDuration, dusk: 180, night: 180};
const endlessModes = new Set(['clear', 'rain', 'snow', 'dusk', 'night']);
const rows = [
  {name:'back', gain:.49, lag:.20, speed:.88},
  {name:'middle', gain:.74, lag:.12, speed:1.15},
  {name:'front', gain:1, lag:0, speed:1}
];
const trees = __TREES__;
const sharedWashSrc = __SHARED_WASH__;
const sharedWashImage = new Image();
sharedWashImage.src = sharedWashSrc;
const weatherCache = new Map();
const baseCache = new Map();
let currentTree = 'maple';
let weatherArt = trees[currentTree].weather;
let activeArtwork, defaultArtwork;
let selection=0, pendingMode=null, artworkError='';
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
let previousArtwork, previousBrush=false;
let brushLast=0, brushAccumulator=0;
// User placement, saved by the plugin. nx/ny are normalised so the tree stays inside
// the main conversation column (or the viewport when no host column is known) when
// the window or a sidebar changes size. null means the default canopy spot.
let treeLayoutScale=1, treeLayoutNX=null, treeLayoutNY=null;
// Horizontal bounds of the DSH main conversation column, in viewport pixels.
// null in the standalone preview, where the whole viewport is the stage.
let treeArea=null;
const brush=createCanopyBrush(7);
const bambooRig=gl?createBambooRig(gl):null;
let mapleQuadBuf=null;
const sourceW=1618, sourceH=972, artDepth=836;

function applyTreeArea(next){
  if(next && Number.isFinite(next.left) && Number.isFinite(next.right) && next.right>next.left){
    treeArea={left:next.left,right:next.right};
  }else{
    treeArea=null;
  }
}

function resize(){
  const width=document.documentElement.clientWidth;
  const viewportHeight=innerHeight;
  const reserve=width>740 ? 140 : width>440 ? 92 : 86;
  const areaLeft=treeArea ? clamp(treeArea.left,0,width) : 0;
  const areaRight=treeArea ? clamp(treeArea.right,areaLeft,width) : width;
  const areaWidth=areaRight-areaLeft;
  // Keep clear of the window controls only when the main column reaches the
  // window edge; with a right sidebar open the tree hugs the column instead.
  const rightGap=currentTree==='bamboo'
    ? 0
    : (treeArea ? Math.max(12,reserve-(width-areaRight)) : reserve);
  const treeDepth=currentTree==='bamboo' ? 915 : artDepth;
  const widthBudget=Math.max(80,areaWidth-rightGap-(currentTree==='bamboo'?0:16));
  const baseScale=Math.min(viewportHeight*.2*.755*sizeScale/artDepth,widthBudget/sourceW);
  // Never let an enlarged or moved tree leave the main conversation area.
  const fitScale=Math.max(.04,Math.min(Math.max(80,areaWidth-12)/sourceW,(viewportHeight-12)/sourceH));
  const layoutScale=clamp(treeLayoutScale,.45,Math.max(1,fitScale/Math.max(.0001,baseScale)));
  // The band grows with the artwork instead of clipping it, so the canopy always shows whole.
  const scale=baseScale*layoutScale;
  const w=sourceW*scale, h=sourceH*scale, depth=treeDepth*scale;
  const defaultHeight=Math.round(treeDepth*baseScale*1.07)+6;
  const naturalX=areaRight-rightGap-w;
  const maxX=Math.max(0,areaWidth-w), maxY=Math.max(0,viewportHeight-h);
  const x=treeLayoutNX===null
    ? clamp(naturalX,areaLeft,areaLeft+maxX)
    : clamp(areaLeft+treeLayoutNX*maxX,areaLeft,areaLeft+maxX);
  const y=treeLayoutNY===null ? 0 : clamp(treeLayoutNY*maxY,0,maxY);
  const height=Math.max(defaultHeight,Math.round(y+treeDepth*scale*1.07)+6);
  stage.style.height=height+'px';
  document.documentElement.style.setProperty('--stage-h',height+'px');
  stage.dataset.label='顶部 '+Math.round(100*treeDepth*scale/viewportHeight)+'%';
  const dpr=Math.min(devicePixelRatio||1,2);
  tree.width=Math.round(width*dpr); tree.height=Math.round(height*dpr);
  air.width=Math.round(width*dpr); air.height=Math.round(height*dpr);
  sky.setTransform(dpr,0,0,dpr,0,0);
  if(gl)gl.viewport(0,0,tree.width,tree.height);
  scene={width,height,dpr,w,h,x,y,depth,layoutScale:scale/baseScale,areaLeft,areaWidth,airLeft:Math.max(0,x-w*.24),airRight:Math.min(width-reserve+12,x+w*1.02)};
  previousBend=[NaN,NaN,NaN];
  brush.clear();
  bambooRig?.clear();
  if(loaded) paint();
}

function applyTreeLayout(next){
  if(next && Number.isFinite(next.scale))treeLayoutScale=clamp(next.scale,.45,2.4);
  if(next && Number.isFinite(next.nx) && Number.isFinite(next.ny)){
    treeLayoutNX=clamp(next.nx,0,1);
    treeLayoutNY=clamp(next.ny,0,1);
  }else if(next===null){
    treeLayoutScale=1; treeLayoutNX=null; treeLayoutNY=null;
  }
  resize();
}

function treeFrame(){
  if(!scene)return null;
  return {
    x:scene.x,y:scene.y,width:scene.w,height:scene.h,
    areaLeft:scene.areaLeft,areaWidth:scene.areaWidth,
    viewportWidth:scene.width,viewportHeight:innerHeight,scale:scene.layoutScale,
  };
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
const leafStep = .08;
// Expected loose leaves per sampled unit of (wind force × leaf exposure).
// The scheduler samples the wind integral, so leaf count follows wind strength linearly.
const windLeafFlux = .055;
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
  const softWind=(wind.breeze??.095)+(wind.texture??.10)*mix(texture[i],texture[i+1],smooth(k-i));
  let load=softWind;
  for(const front of wind.fronts)load+=front.amp*gustShape(localTime,front);
  return envelope*clamp(load,0,1.2);
}

function leafFactor(){
  return (treeConfigs[currentTree].looseLeafScale??1)*density/.58*intensity/.64;
}
// Outer, higher sprays face the breeze first; the exposure term only reweights
// where a leaf lets go, it does not change the linear wind → leaf relationship.
function leafExposure(x,y){
  return (.45+.55*clamp(x))*(1-.22*clamp(y));
}

function looseLeafSchedule(wind,windEnd){
  if(reduce.matches)return [];
  const slots=[], sites=foregroundLayer.sites;
  let total=0;
  for(let t=.2;t<windEnd;t+=leafStep){
    for(let site=0;site<sites.length;site++){
      const {x,y}=sites[site];
      const lag=.07+.10*(1-y);
      const force=Math.max(0,localWind(wind,t-lag,x));
      const weight=force*leafExposure(x,y);
      if(weight===0)continue;
      total+=weight;
      slots.push({t,site,weight,total});
    }
  }
  const count=Math.round(windLeafFlux*leafFactor()*total);
  if(!count)return [];
  let slot=0;
  return Array.from({length:count},(_,i)=>{
    const mark=(i+random())/count*total;
    while(slots[slot].total<mark)slot++;
    const s=slots[slot];
    const release=s.t+(1-(s.total-mark)/s.weight)*leafStep;
    return {release,source:s.site,phase:i*2.39+random(),glide:2*random()-1,
      turn:.75+.65*random(),sail:.70+.51*random(),terminal:69+44*random(),depth:.55+.42*random(),size:.78+.56*random(),
      dx:(random()-.5)*18,dy:(random()-.5)*16};
  }).sort((a,b)=>a.release-b.release);
}

// Each cell describes one natural air movement. Calm cells keep a barely-there
// breath, breeze cells carry only a shallow swell, and strong cells are the rare
// gusts whose larger forcing both bends the crown and releases a real leaf-fall.
function makeWind(withLeaves=true,role='gust'){
  let fronts=[], breeze, texture;
  if(role==='calm'){
    breeze=.003+random()*.003;
    texture=0;
  }else if(role==='breeze'){
    breeze=.009+random()*.006;
    texture=.010;
    fronts.push({start:.38+random()*.4,rise:1+random()*.6,hold:.08+random()*.25,fall:1.5+random()*.7,amp:.045+random()*.05});
  }else{
    let peakAmp,followerAmp,thirdAmp=0;
    if(role==='moderate'){
      breeze=.014+random()*.01;
      texture=.025;
      peakAmp=.22+random()*.10;
      followerAmp=.06+random()*.06;
    }else if(role==='strong'){
      breeze=.035+random()*.02;
      texture=.045;
      peakAmp=.92+random()*.10;
      followerAmp=.24+random()*.12;
      if(random()<.7)thirdAmp=.05+random()*.05;
    }else{
      breeze=.085+random()*.04;
      texture=.09;
      peakAmp=.53+random()*.38;
      followerAmp=.18+random()*.32;
      if(random()<.4)thirdAmp=.13+random()*.14;
    }
    const peak={start:.41+random()*.26,rise:1.07+random()*.57,hold:.08+random()*.35,fall:1.57+random()*.67,amp:peakAmp};
    const follower={start:peak.start+peak.rise+.36+random()*.72,rise:.85+random()*.51,hold:.10,fall:1.34+random()*.82,amp:followerAmp};
    fronts.push(peak,follower);
    if(thirdAmp)fronts.push({start:3.55+random()*.95,rise:.72,hold:.07,fall:1.46,amp:thirdAmp});
  }
  const fadeStart=fronts.length?Math.max(...fronts.map(f=>f.start+f.rise+f.hold+f.fall))-.25:1.1+random()*.7;
  const wind={fronts,breeze,texture,fadeStart,knots:Array.from({length:24},random),samples:[],flights:new Map()};
  const windEnd=fadeStart+1.65;
  wind.looseLeaves=withLeaves ? looseLeafSchedule(wind,windEnd) : [];
  const looseEnd=wind.looseLeaves.length ? wind.looseLeaves.at(-1).release+flightTime : 0;
  wind.duration=Math.max(windEnd+2.35,looseEnd);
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

// A long ambient loop: mostly calm or light air, a couple of smaller swells, and
// one real gust whose random position keeps the big leaf-fall from feeling timed.
// Every cell runs the same leaf-flux sampler; nothing suppresses leaves per cell.
function makeAmbientWind(withLeaves=true){
  const count=15+Math.floor(random()*4);
  const strongAt=4+Math.floor(random()*Math.max(1,count-8));
  const moderateAt=(strongAt+3+Math.floor(random()*(count-6)))%count;
  const roles=Array.from({length:count},(_,i)=>i===strongAt?'strong':i===moderateAt?'moderate':
    (random()<.36?'breeze':'calm'));
  const parts=roles.map(role=>makeWind(withLeaves,role).wind);
  let seconds=0;
  const offsets=parts.map(part=>{const at=seconds;seconds+=part.duration;return at;});
  const frames=Math.ceil(seconds/windStep)+2;
  const samples=parts[0].samples.map((channel,row)=>channel.map((_,column)=>{
    const data=new Float32Array(frames);
    parts.forEach((part,i)=>{
      const at=Math.round(offsets[i]/windStep);
      const source=part.samples[row][column];
      data.set(source.subarray(0,Math.min(source.length,frames-at)),at);
    });
    return data;
  }));
  const looseLeaves=[];
  parts.forEach((part,i)=>{
    for(const leaf of part.looseLeaves){
      looseLeaves.push({...leaf,release:leaf.release+offsets[i]});
    }
  });
  looseLeaves.sort((a,b)=>a.release-b.release);
  return {...parts[0],samples,looseLeaves,flights:new Map(),loopLength:seconds,duration:seconds,
    strongAt,moderateAt};
}

const pointerWind={fronts:[],leafDebt:0,lastTime:0,lastX:0,lastY:0,lastMoveTime:0,
  strokeDir:0,strokeDistance:0,strokeTime:0,legSpeed:0,reversals:[],lastTrigger:-Infinity};
// Agent activity shares this wind path: a short gust when a run opens, then
// a steady breeze scaled to how much the model is thinking. Wind-driven bend
// and leaf flux already carry through to rain and snow.
const agentWind={target:0,level:0,fronts:[]};

// A very light air current never fully leaves the crown. It sits far below a
// real gust, rises gently after a scene starts, and keeps drifting through the
// leaves after the last strong front is gone, so wind fades into a living breeze
// instead of a freeze. The spatial phase lets the tips breathe a beat behind the
// trunk while the three slow waves keep the result from ticking like a metronome.
function restWindAt(t,x){
  if(t<=0)return 0;
  const local=t-(1-clamp(x))*.32;
  const rise=smooth(local/3.4);
  if(rise<=0)return 0;
  const drift=.026+.011*Math.sin(local*.11+x*1.1+.9);
  const swell=.62*Math.sin(local*.37+x*2.1+.35)
    +.26*Math.sin(local*.61-x*3.0+1.3)
    +.12*Math.sin(local*1.04+x*1.2+.8);
  return rise*drift*(.44+.56*(.5+.5*swell));
}

function liveWindAt(t,x){
  if(t<=0)return 0;
  const localTime=t-(1-clamp(x))*.28;
  let force=restWindAt(t,x);
  for(const front of pointerWind.fronts)force+=front.amp*gustShape(localTime,front);
  for(const front of agentWind.fronts)force+=front.amp*gustShape(localTime,front);
  if(agentWind.level>0){
    const breathe=.86+.09*Math.sin(localTime*1.9+x*1.5)+.05*Math.sin(localTime*3.3-x*2.2);
    force+=agentWind.level*Math.max(0,breathe);
  }
  return clamp(force,0,1.25);
}

function setAgentWind(level){
  const value=Number.isFinite(level)?clamp(level,0,1.25):0;
  if(value===agentWind.target)return;
  agentWind.target=value;
  if(playing)wake();
}

function triggerAgentGust(strength){
  const amp=Number.isFinite(strength)?clamp(strength,0,1.2):0;
  if(amp<=0)return;
  agentWind.fronts.push({start:elapsed+.04,rise:.26,hold:.30,fall:1.85,amp});
  if(agentWind.fronts.length>4)agentWind.fronts.shift();
  if(playing)wake();
}

function resetStroke(state=pointerWind){
  state.strokeDir=0;
  state.strokeDistance=0;
  state.strokeTime=0;
  state.legSpeed=0;
  state.reversals.length=0;
  state.lastMoveTime=0;
}

function pointerWindForget(){
  pointerWind.lastTime=0;
  resetStroke();
}

function clearPointerWindState(){
  pointerWind.fronts.length=0;
  pointerWind.leafDebt=0;
  pointerWind.lastTrigger=-Infinity;
  agentWind.level=0;
  agentWind.fronts.length=0;
  pointerWindForget();
}

function pointerPathHitsCanopy(x0,y0,x1,y1){
  if(!scene||!activeArtwork?.hit)return false;
  const steps=Math.max(1,Math.min(8,Math.ceil(Math.hypot(x1-x0,y1-y0)/24)));
  for(let i=0;i<=steps;i++){
    const u=(mix(x0,x1,i/steps)-scene.x)/scene.w;
    const v=(mix(y0,y1,i/steps)-scene.y)/scene.h;
    if(u>=0&&u<=1&&v>=0&&v<=1&&activeArtwork.hit(u,v))return true;
  }
  return false;
}

function triggerPointerWind(time,pace){
  const start=elapsed+.03;
  pointerWind.fronts.push({start,rise:.22,hold:.42,fall:2.15,amp:.98+.22*pace});
  pointerWind.fronts.push({start:start+.82,rise:.55,hold:.22,fall:2.05,amp:.30+.12*pace});
  pointerWind.lastTrigger=time;
}

// A gust is a hand-driven reversal: quick enough, mostly sideways, touching the
// crown itself, and turning back within the same short pass. A slow drag across
// the leaves still moves them through the brush spring, it just is not a gust.
function pointerWindMove(x,y,time){
  if(!loaded||!playing||paused||reduce.matches||document.hidden||!activeArtwork||!scene)return false;
  const state=pointerWind;
  const dt=time-state.lastTime,prevX=state.lastX,prevY=state.lastY;
  state.lastX=x;
  state.lastY=y;
  state.lastTime=time;
  if(!Number.isFinite(dt)||dt<=0||dt>180){resetStroke(state);return false;}
  const dx=x-prevX,dy=y-prevY,dist=Math.hypot(dx,dy);
  if(dist<2)return false;
  if(time-state.lastMoveTime>220)resetStroke(state);
  state.lastMoveTime=time;
  if(!pointerPathHitsCanopy(prevX,prevY,x,y))return false;
  const speed=dist/dt;
  if(speed<.30||Math.abs(dx)<Math.abs(dy)*1.15)return false;
  const direction=dx>0?1:-1;
  if(direction!==state.strokeDir){
    const reversal=state.strokeDir!==0&&state.strokeDistance>=18&&time-state.strokeTime<200;
    if(reversal)state.reversals.push({time,speed:Math.max(speed,state.legSpeed)});
    state.strokeDir=direction;
    state.strokeDistance=dist;
    state.strokeTime=time;
    state.legSpeed=speed;
    if(time-state.lastTrigger>1150){
      state.reversals=state.reversals.filter(r=>time-r.time<=1050);
      if(state.reversals.length>=2){
        const speeds=state.reversals.map(r=>r.speed);
        const pace=clamp((speeds.reduce((a,b)=>a+b,0)/speeds.length-.30)/.80);
        triggerPointerWind(time,pace);
        state.reversals.length=0;
        state.strokeDir=0;
        state.strokeDistance=0;
        state.legSpeed=0;
        return true;
      }
    }
  }else{
    state.strokeDistance+=dist;
    state.strokeTime=time;
    state.legSpeed=speed;
  }
  return pointerWind.fronts.length>0;
}

function windResponse(t,index,x){
  if(!plan?.wind || t<=0)return 0;
  if(plan.wind.loopLength)t=t%plan.wind.loopLength;
  const track=plan.wind.samples[index];
  const v=clamp(x*4,0,3.999999), column=Math.floor(v);
  const frame=clamp(t/windStep,0,track[0].length-1.000001), row=Math.floor(frame);
  const a=mix(track[column][row],track[column][row+1],frame-row);
  const b=mix(track[column+1][row],track[column+1][row+1],frame-row);
  return mix(a,b,v-column);
}

function leafPressure(t,index){
  const {lag,speed}=rows[index];
  let base=Math.abs(weatherPressure((t-lag*1.5)*speed));
  // In heavier rain, raindrops striking foliage add subtle organic wet leaf-shiver.
  if(plan?.continuousRain){
    const fall=continuousRainfallAt(t,plan.seed);
    const impact=smooth((fall-.28)/.55)*(.022+.032*fall)*(.55+.45*Math.sin(t*3.1+index*2.1));
    base+=impact;
  }
  if(plan?.wind)base+=Math.max(0,windResponse(t-.055,index,.57))*.91;
  base+=Math.max(0,liveWindAt(t,.57))*.91;
  return clamp(base,0,1.3);
}

let plan=null;
function makePlan(kind){
  if(kind==='wind')return makeWind();
  if(kind==='rain'){
    // Rain moves leaves through drops and weight, not through a wind-gust loop.
    return {continuousRain:true,seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  if(kind==='snow'){
    // Snow settles and slowly weighs leaves down; gusts have no place in this loop.
    return {continuousSnow:true,seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  if(kind==='dusk'){
    return {continuousDusk:true,wind:makeAmbientWind(),seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  if(kind==='night'){
    return {continuousNight:true,wind:makeAmbientWind(),seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  const pulses=[];
  if(kind==='rainLegacy'){
    for(let i=0;i<3;i++)pulses.push({t0:i*2.15+random()*1.3,rise:.9+random()*.8,fall:1.05+random()*.9,over:.05+random()*.1,amp:.13+random()*.09});
  }else if(kind==='snowLegacy'){
    pulses.push({t0:.35+random()*.8,rise:1.2+random()*.9,fall:1.3+random()*.9,over:.03+random()*.05,amp:.085+random()*.06});
    if(random()<.4)pulses.push({t0:4.2+random()*2.4,rise:1.1+random()*.8,fall:1.2+random()*.8,over:.02,amp:.06+random()*.05});
  }
  return {pulses,drift:random()*Math.PI*2,...(kind==='clear'?{wind:makeAmbientWind()}:{})};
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
  if(plan.kind==='wind')return 0;
  if(plan.continuousRain){
    const fall=continuousRainfallAt(t,plan.seed);
    // Water-weight sag: heavier rain gently weighs down soaked flexible tips.
    const wetSag=(.018+.062*fall)*smooth(t/2.6);
    // Slow, unhurried damp breeze swells coupled to shower intensity.
    const breezeAmp=.022+.090*fall;
    const wave=.58*Math.sin(t*.36+plan.drift)+.27*Math.sin(t*.68+plan.drift*1.7)+.15*Math.sin(t*1.18-plan.drift*.6);
    const gust=smooth(Math.sin(t*.11+plan.drift*.8)*.75+.25);
    const sway=smooth(t/2.4)*breezeAmp*(.35+.65*gust)*(.50+.50*wave);
    const tremor=.010*(.3+.7*fall)*Math.sin(t*3.2+plan.drift)*Math.sin(t*1.1+plan.drift*1.3);
    return wetSag+sway+tremor;
  }
  if(plan.continuousSnow){
    const fall=continuousSnowfallAt(t,plan.seed);
    const cover=snowCoverAt(t,plan.seed);
    // Settled snow weight gently lowers flexible boughs as snow accumulates.
    const snowSag=(.012+.054*cover)*smooth(t/2.4);
    const breezeAmp=.016+.056*fall;
    const wave=.60*Math.sin(t*.28+plan.drift)+.26*Math.sin(t*.53+plan.drift*1.6)+.14*Math.sin(t*.94-plan.drift*.5);
    const gust=smooth(Math.sin(t*.09+plan.drift*.7)*.75+.25);
    const sway=smooth(t/2.4)*breezeAmp*(.35+.65*gust)*(.48+.52*wave);
    return snowSag+sway;
  }
  if(plan.continuousDusk){
    const breezeAmp=.035+.060*(.5+.5*Math.sin(t*.09+plan.drift));
    const wave=.58*Math.sin(t*.34+plan.drift)+.28*Math.sin(t*.62+plan.drift*1.5)+.14*Math.sin(t*1.08-plan.drift*.7);
    const gust=smooth(Math.sin(t*.12+plan.drift*.8)*.7+.3);
    return smooth(t/2.2)*breezeAmp*(.35+.65*gust)*(.48+.52*wave);
  }
  if(plan.continuousNight){
    const breezeAmp=.020+.035*(.5+.5*Math.sin(t*.07+plan.drift));
    const wave=.62*Math.sin(t*.26+plan.drift)+.25*Math.sin(t*.49+plan.drift*1.4)+.13*Math.sin(t*.86-plan.drift*.6);
    const gust=smooth(Math.sin(t*.08+plan.drift*.6)*.7+.3);
    return smooth(t/2.4)*breezeAmp*(.35+.65*gust)*(.48+.52*wave);
  }
  let value=0;
  for(const pulse of plan.pulses)value+=pulse.amp*pulseAt(t,pulse);
  // A small wobble scaled by the current travel keeps two equal gusts from reading identical,
  // while rest stays perfectly still.
  const wobble=.03*Math.sin(t*6.3+plan.drift)*Math.sin(t*2.1+plan.drift*1.7);
  return value+Math.min(1,Math.abs(value)*4)*wobble;
}
function bendAt(t,index){
  const {lag,speed,gain}=rows[index];
  let value=weatherPressure((t-lag)*speed);
  if(plan?.wind)value+=windResponse(t,index,.52);
  value+=liveWindAt(t,.52);
  return value*gain*intensity*(reduce.matches?.29:1)*.17;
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
// Per-tree geometry, wood protection paths, brush ellipses, and foreground rigging.
const treeConfigs = {
  maple: {
    label: '秋枫',
    looseLeafScale: 1,
    freqScale: 1,
    woodPaths: [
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
    ],
    brushBranches: mapleBrushBranches,
    sprites: {
      fork:  [420,0,421,429,793,83],
      twig:  [841,0,420,429,1221,80],
      gold:  [0,429,420,387,393,491],
      amber: [420,429,421,387,799,497],
      red:   [841,429,420,387,1234,490],
      leafRed:   [0,816,420,431,336,892],
      leafGold:  [420,816,421,431,754,892],
      leafAmber: [841,816,420,431,1187,888]
    },
    twigRows: [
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
    ],
    leafSockets: {gold:[[79,660],[158,699]],amber:[[498,651],[561,703]],red:[[928,664],[1015,714]]},
    clusterScale: {gold:.185, amber:.176, red:.169},
    leafScale: {gold:.061, amber:.060, red:.063},
    neighborhoodScale: [1.07, 1.04, 1, .94, .96],
    canopySites: [
      [[160,445,'gold'],[406,378,'gold'],[625,280,'gold'],[770,223,'gold'],
        [953,177,'amber'],[1108,119,'amber'],[1285,88,'amber'],[1448,52,'red']],
      [[196,617,'red'],[330,502,'amber'],[445,460,'amber'],[720,444,'amber'],
        [1155,343,'amber'],[1280,315,'red'],[1427,274,'red']],
      [[170,620,'red'],[295,602,'amber'],[389,748,'red'],[521,768,'red'],
        [688,797,'red'],[900,725,'red'],[1015,650,'amber'],[1160,549,'red'],
        [1396,332,'red'],[1480,312,'red']]
    ],
  },
  bamboo: {
    label: '青竹',
    looseLeafScale: .42,
    freqScale: 1.18,
    woodPaths: [[[[1580,0,20],[1400,200,15]]],[[[1580,0,20],[1400,200,15]]],[[[1580,0,20],[1400,200,15]]]],
    brushBranches: normalizeBrushBranches([[[580,250],[310,395],[220,78]]]),
    sprites: {
      fork:      [0,0,298,308,273,24],
      twig:      [298,0,298,308,551,30],
      gold:      [0,0,298,308,273,24],
      amber:     [298,0,298,308,551,30],
      red:       [596,0,298,308,869,27],
      leafGold:  [0,308,298,308,249,340],
      leafSage:  [298,308,298,308,550,343],
      leafAmber: [596,308,298,308,850,340],
      leafRed:   [894,308,298,308,1143,337]
    },
    twigRows: [],
    leafSockets: {gold:[[100,100]],amber:[[100,100]],red:[[100,100]]},
    clusterScale: {gold:.22, amber:.22, red:.22},
    leafScale: {gold:.22, amber:.22, red:.22},
    neighborhoodScale: [1],
    canopySites: [
      [[300,380,'gold'],[480,310,'gold'],[730,240,'amber'],[1010,220,'red'],[1070,540,'amber']]
    ],
  }
};
for (const cfg of Object.values(treeConfigs)) {
  cfg.woodSegments = cfg.woodPaths.map(paths => paths.flatMap(path => path.slice(1).map((p, i) => [path[i], p])));
}
// Legacy photographed rain plate has its own painted forks.
const legacyRainWoodPaths = [
  [[1615,0,25],[1571,35,24],[1496,88,22],[1441,124,20],[1388,160,18],
    [1321,228,17],[1266,289,15],[1211,338,13],[1146,385,10],[1082,431,7]],
  [[1504,83,12],[1406,116,10],[1332,138,9],[1241,145,8],[1179,173,7],[1048,236,6]],
  [[1178,167,8],[1115,228,7],[1073,279,6],[1022,323,5],[981,341,5],[903,331,4]]
];
const legacyRainWood = legacyRainWoodPaths.flatMap(path=>path.slice(1).map((p,i)=>[path[i],p]));

function foliageFlex(u,v,index,legacyRain=false,treeId=currentTree){
  if(u<(legacyRain?.52:.63) || v>.46)return 1;
  const x=u*sourceW, y=v*sourceH;
  let flexibility=1;
  const segs = legacyRain ? legacyRainWood : treeConfigs[treeId].woodSegments[index];
  for (const [[ax,ay,ar],[bx,by,br]] of segs){
    const dx=bx-ax, dy=by-ay;
    const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));
    const distance=Math.hypot(x-ax-t*dx,y-ay-t*dy);
    flexibility=Math.min(flexibility,smooth((distance-mix(ar,br,t))/32));
  }
  return flexibility;
}

function woodMaskGLSL(woodSegs){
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
  if(uv.x<(u_legacy>0.5?0.52:0.63) || uv.y>0.46)return 1.0;
  vec2 p=vec2(uv.x*${(sourceW/sourceH).toFixed(7)},uv.y);
  float flex=1.0;
  if(u_legacy>0.5){
${body(legacyRainWood)}
  }else if(layer<1.0){
${body(woodSegs[0])}
  }else if(layer<4.0){
${body(woodSegs[1])}
  }else{
${body(woodSegs[2])}
  }
  return flex;
}`;
}


function buildCanopyFS(treeId) {
  const cfg = treeConfigs[treeId];
  return `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_dryTex;
uniform float u_bend;    // the same bend value the column renderer used
uniform float u_amp;     // leaf-cluster wobble, in layer-relative units
uniform float u_time;
uniform float u_seed;
uniform float u_detail;
uniform float u_rain;
uniform float u_legacy;
uniform float u_snowMode;
uniform float u_snowCover;
uniform float u_dusk;
uniform float u_night;
uniform float u_lightOn;
${branchBrushGLSL(cfg.brushBranches)}
${woodMaskGLSL(cfg.woodSegments)}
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
  // Move the weather-deformed crown with one shared branch displacement.
  // Applying it before the texture lookup keeps overlapping plates together.
  if (u_brushing > .5) uv-=branchPush(uv);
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
  src=clamp(src,0.0,1.0);
  vec4 col=texture2D(u_tex,src);
  if (u_snowMode > 0.5) {
    // Gradual physical snow accumulation + per-branch interactive snow shedding (拂枝抖雪).
    // Thick snow ridges settle slightly earlier; brushing sheds snow cleanly down to cool winter leaves.
    vec4 dryCol=texture2D(u_dryTex,src);
    vec3 coolDry=vec3(dryCol.r*0.94,dryCol.g*0.91,min(dryCol.a,dryCol.b*1.09+0.025*dryCol.a));
    float whiteness=clamp((min(col.r,min(col.g,col.b))-coolDry.b)*1.65+clamp(col.a-dryCol.a,0.0,1.0)*0.75,0.0,1.0);
    float shed=branchSnowShed(src);
    float effCover=clamp(u_snowCover*(1.0-shed*0.90),0.0,1.0);
    float ridge=smoothstep(0.15,0.95,whiteness);
    float isSnow=smoothstep(0.08,0.30,whiteness);
    float snowAmt=smoothstep(0.0,0.96,effCover*(0.72+0.42*ridge))*smoothstep(0.0,0.14,effCover);
    float settle=mix(0.35+0.65*effCover,snowAmt,isSnow);
    col=mix(vec4(coolDry,dryCol.a),col,settle);
  } else if (u_rain > 0.01 && col.a > 0.02) {
    // Restrained dynamic overcast sky-sheen on rain-facing upper rims and moving leaf planes.
    // Paper-grained and motion-coupled so dampness breathes without harsh static gloss.
    float aboveA=texture2D(u_tex,clamp(src-vec2(0.0,0.0042),0.0,1.0)).a;
    float topRim=clamp(col.a-aboveA,0.0,1.0);
    float breezeWave=sin(src.x*15.0-u_time*1.35+src.y*8.5+u_seed);
    float tiltCatch=smoothstep(-0.35,0.85,breezeWave*0.55+pulse*0.45*clamp(gust*2.2,0.2,1.0));
    float grain=0.65+0.35*fract(sin(dot(floor(src*vec2(260.0,156.0)),vec2(12.9898,78.233)))*43758.5453);
    float depthScale=u_seed<1.0?0.42:(u_seed<4.0?0.78:1.0);
    float sheen=u_rain*depthScale*grain*(topRim*(0.11+0.13*tiltCatch)+0.028*tiltCatch*flex);
    vec3 skyTint=vec3(0.74,0.83,0.95);
    col.rgb=min(vec3(col.a),col.rgb+skyTint*sheen*col.a);
  } else if (u_dusk > 0.5 && col.a > 0.01) {
    // Low-angle sunset lighting from upper-left: warm translucent amber/coral rim light
    // and plum-sepia shadows matching the dusk concept painting.
    vec3 rgb=col.rgb/col.a;
    float sunAboveA=texture2D(u_tex,clamp(src+vec2(-0.0048,-0.0024),0.0,1.0)).a;
    float sunEdge=clamp(col.a-sunAboveA,0.0,1.0);
    float sunExposure=smoothstep(0.95,0.10,src.x*0.78+src.y*0.26);
    float breezeWave=sin(src.x*13.0-u_time*1.2+src.y*7.0+u_seed);
    float shimmer=smoothstep(-0.35,0.90,breezeWave*0.55+pulse*0.45*clamp(gust*2.0,0.2,1.0));
    float depthScale=u_seed<1.0?0.55:(u_seed<4.0?0.82:1.0);
    vec3 shadowTone=vec3(rgb.r*0.84+0.04,rgb.g*0.64+0.01,rgb.b*0.74+0.05);
    vec3 litTone=mix(shadowTone,vec3(min(1.0,rgb.r*1.12+0.06),min(1.0,rgb.g*0.95+0.03),rgb.b*0.74),sunExposure);
    vec3 rimGlow=vec3(1.0,0.72,0.40)*(sunEdge*(0.24+0.18*shimmer)+0.065*shimmer*flex)*sunExposure*depthScale;
    vec3 subsurface=vec3(0.96,0.48,0.24)*(0.12*flex*sunExposure*(0.65+0.35*shimmer));
    vec3 outRgb=mix(shadowTone,litTone+rimGlow+subsurface,u_lightOn);
    col.rgb=clamp(outRgb,0.0,1.0)*col.a;
  } else if (u_night > 0.5 && col.a > 0.01) {
    // Moonlit autumn night from upper-left: hushed wine-crimson & bronze foliage
    // with cool pale silver-celadon rim highlights on upper-left edges and bark ridges.
    vec3 rgb=col.rgb/col.a;
    float moonAboveA=texture2D(u_tex,clamp(src+vec2(-0.0048,-0.0030),0.0,1.0)).a;
    float moonEdge=clamp(col.a-moonAboveA,0.0,1.0);
    float moonExposure=smoothstep(0.96,0.08,src.x*0.72+src.y*0.42);
    float breezeWave=sin(src.x*14.0-u_time*1.05+src.y*8.0+u_seed);
    float glint=smoothstep(-0.30,0.88,breezeWave*0.50+pulse*0.50*clamp(gust*2.0,0.2,1.0));
    float depthScale=u_seed<1.0?0.48:(u_seed<4.0?0.78:1.0);
    vec3 nightBase=vec3(rgb.r*0.54+0.02,rgb.g*0.48+0.03,rgb.b*0.64+0.08);
    vec3 nightShadow=mix(nightBase,vec3(0.08,0.12,0.22),0.36*(1.0-moonExposure));
    vec3 silverRim=vec3(0.74,0.86,0.98)*(moonEdge*(0.28+0.20*glint)+0.055*glint*flex)*moonExposure*depthScale;
    vec3 coolSheen=vec3(0.46,0.62,0.84)*(0.06*flex*moonExposure);
    vec3 outRgb=mix(nightShadow,nightShadow+silverRim+coolSheen,u_lightOn);
    col.rgb=clamp(outRgb,0.0,1.0)*col.a;
  }
  gl_FragColor=col;
}`;
}
const gpuPrograms={};
let gpu=null;
function compileCanopyProgram(treeId){
  if(gpuPrograms[treeId])return gpuPrograms[treeId];
  const compile=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source); gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,VS));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,buildCanopyFS(treeId)));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const corner=gl.getAttribLocation(program,'a_pos');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
  const U={};
  for(const name of ['u_rect','u_size','u_tex','u_dryTex','u_bend','u_amp','u_time','u_seed','u_detail',
    'u_branches[0]','u_snowShed[0]','u_brushing','u_rain','u_legacy','u_snowMode','u_snowCover','u_dusk','u_night','u_lightOn'])U[name]=gl.getUniformLocation(program,name);
  gpuPrograms[treeId]={program,U};
  return gpuPrograms[treeId];
}
function useCanopyProgram(treeId){
  if(!gl)return;
  gpu=compileCanopyProgram(treeId);
  gl.useProgram(gpu.program);
  if(mapleQuadBuf){
    gl.bindBuffer(gl.ARRAY_BUFFER,mapleQuadBuf);
    const corner=gl.getAttribLocation(gpu.program,'a_pos');
    if(corner>=0){gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);}
  }
}
if(gl){
  try{
    mapleQuadBuf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,mapleQuadBuf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);   // matches premultiplied output
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    useCanopyProgram(currentTree);
  }catch(error){console.warn('WebGL canopy unavailable',error);gpu=null;}
}
stage.dataset.renderer=gpu?'webgl':'canvas2d';

function uploadCanopyTextures(images){
  if(!gpu)return [];
  return images.map(img=>{
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    return texture;
  });
}

function uploadNearestTexture(img){
  if(!gl)return null;
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  return texture;
}

function loadImageAsset(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('素材图层读取失败'));
    image.src=src;
  });
}

function loadBaseArtwork(treeId){
  if(baseCache.has(treeId))return baseCache.get(treeId);
  const cfg=trees[treeId];
  if(cfg.modular){
    const promise=Promise.all([
      loadImageAsset(cfg.mist),
      loadImageAsset(cfg.culms),
      loadImageAsset(cfg.sprigs),
      loadImageAsset(cfg.leaves),
    ]).then(([mistImg,culmsImg,sprigsImg,leavesImg])=>{
      if(culmsImg.naturalWidth!==sourceW||culmsImg.naturalHeight!==sourceH)throw new Error('竹竿底图尺寸不一致');
      const [mistTex,culmsTex,sprigsTex,leavesTex]=uploadCanopyTextures([mistImg,culmsImg,sprigsImg,leavesImg]);
      const sites=bambooRig?bambooRig.getDripSites():scanCanopyWeather([culmsImg],sourceW,sourceH,915,()=>1,false,10);
      return {
        modular:true,
        images:[culmsImg],
        textures:[culmsTex],
        mistTex,culmsTex,sprigsTex,leavesTex,
        hit:sites.hit,snowSites:sites,
      };
    });
    baseCache.set(treeId,promise);
    promise.catch(()=>baseCache.delete(treeId));
    return promise;
  }
  if(cfg.canopy){
    const promise=Promise.all([
      loadImageAsset(cfg.canopy),
      cfg.twigMasks?loadImageAsset(cfg.twigMasks):Promise.resolve(null),
    ]).then(([img,maskImg])=>{
      if(img.naturalWidth!==sourceW||img.naturalHeight!==sourceH)throw new Error('树冠底图尺寸不一致');
      const sites=scanCanopyWeather([img],sourceW,sourceH,915,()=>1,false,10);
      const [canopyTex]=uploadCanopyTextures([img]);
      return {
        images:[img],textures:[canopyTex],canopyTex,
        twigMaskTex:maskImg?uploadNearestTexture(maskImg):null,
        hit:sites.hit,snowSites:sites,
      };
    });
    baseCache.set(treeId,promise);
    promise.catch(()=>baseCache.delete(treeId));
    return promise;
  }
  const paths=cfg.layers;
  const promise=Promise.all(rows.map(row=>loadImageAsset(paths[row.name]))).then(images=>{
    if(images.some(image=>image.naturalWidth!==sourceW||image.naturalHeight!==sourceH)){
      throw new Error('树冠底图尺寸不一致');
    }
    const sites=scanCanopyWeather(images,sourceW,sourceH,artDepth,(u,v,layer)=>foliageFlex(u,v,layer,false,treeId));
    return {
      images,
      textures:uploadCanopyTextures(images),
      hit:sites.hit,
      snowSites:sites,
    };
  });
  baseCache.set(treeId,promise);
  promise.catch(()=>baseCache.delete(treeId));
  return promise;
}

function loadWeatherArtwork(treeId,kind){
  const cacheKey=`${treeId}:${kind}`;
  if(weatherCache.has(cacheKey))return weatherCache.get(cacheKey);
  const paths=trees[treeId].weather[kind];
  const rain=kind==='rain'||kind==='rainLegacy';
  const snow=kind==='snow';
  const legacy=kind==='rainLegacy';
  if(paths.shaderOnly){
    const promise=loadBaseArtwork(treeId).then(base=>{
      const sites=bambooRig?bambooRig.getDripSites():base.snowSites;
      const dripCb=bambooRig?(ev)=>{
        if(ev.type==='release')bambooRig.onRainDropRelease(ev.site,ev.power);
        else if(ev.type==='loads')bambooRig.setRainTipLoads(ev.loads);
      }:null;
      return {
        ...base,
        atlas:null,
        wash:rain?sharedWashImage:null,
        snowTex:false,
        rain:rain?createCanopyWeather($('weather-layer'),sites,false,dripCb,2.8):null,
        snow:null,
      };
    });
    weatherCache.set(cacheKey,promise);
    promise.catch(()=>weatherCache.delete(cacheKey));
    return promise;
  }
  if(paths.culms&&paths.sprigs&&paths.leaves){
    const promise=Promise.all([
      loadImageAsset(paths.culms),
      loadImageAsset(paths.sprigs),
      loadImageAsset(paths.leaves),
    ]).then(([culmsImg,sprigsImg,leavesImg])=>{
      const [culmsTex,sprigsTex,leavesTex]=uploadCanopyTextures([culmsImg,sprigsImg,leavesImg]);
      const sites=bambooRig?bambooRig.getDripSites():scanCanopyWeather([culmsImg],sourceW,sourceH,915,()=>1,false,10);
      return {
        modular:true,
        images:[culmsImg],
        atlas:null,
        wash:sharedWashImage,
        textures:[culmsTex],
        culmsTex,sprigsTex,leavesTex,
        snowTex:snow,
        hit:sites.hit,
        rain:null,
        snow:snow?createCanopySnow($('weather-layer'),sites):null,
      };
    });
    weatherCache.set(cacheKey,promise);
    promise.catch(()=>weatherCache.delete(cacheKey));
    return promise;
  }
  if(paths.canopy){
    const promise=Promise.all([
      loadImageAsset(paths.canopy),
      loadImageAsset(paths.atlas),
    ]).then(([img,atlas])=>{
      if(img.naturalWidth!==sourceW||img.naturalHeight!==sourceH||
        atlas.naturalWidth!==1261||atlas.naturalHeight!==1247){
        throw new Error('天气图层尺寸与原画坐标不一致');
      }
      const sites=scanCanopyWeather([img],sourceW,sourceH,915,()=>1,rain,10);
      const [canopyTex]=uploadCanopyTextures([img]);
      return {
        images:[img],atlas,wash:rain?sharedWashImage:null,textures:[canopyTex],canopyTex,snowTex:snow,hit:sites.hit,
        rain:rain?createCanopyWeather($('weather-layer'),sites,legacy):null,
        snow:snow?createCanopySnow($('weather-layer'),sites):null,
      };
    });
    weatherCache.set(cacheKey,promise);
    promise.catch(()=>weatherCache.delete(cacheKey));
    return promise;
  }
  const promise=Promise.all([
    Promise.all(rows.map(row=>loadImageAsset(paths[row.name]))),
    loadImageAsset(paths.atlas),
  ]).then(([pieces,atlas])=>{
    if(pieces.some(image=>image.naturalWidth!==sourceW||image.naturalHeight!==sourceH)||
      atlas.naturalWidth!==1261||atlas.naturalHeight!==1247){
      throw new Error('天气图层尺寸与原画坐标不一致');
    }
    const sites=scanCanopyWeather(pieces,sourceW,sourceH,artDepth,(u,v,layer)=>foliageFlex(u,v,layer,legacy,treeId),rain,legacy?5:10);
    return {
      images:pieces,atlas,wash:rain?sharedWashImage:null,textures:uploadCanopyTextures(pieces),snowTex:snow,hit:sites.hit,
      rain:rain?createCanopyWeather($('weather-layer'),sites,legacy):null,
      snow:snow?createCanopySnow($('weather-layer'),sites):null,
    };
  });
  weatherCache.set(cacheKey,promise);
  promise.catch(()=>weatherCache.delete(cacheKey));
  return promise;
}

function drawCanopyGL(bends,press){
  if(currentTree==='bamboo'&&bambooRig&&defaultArtwork?.modular){
    const rainFlow=mode==='rain'?continuousRainfallAt(elapsed,plan?.seed||0):0;
    const rainWet=mode==='rain'?((playing||paused)?(.28+.72*rainFlow):.30):0;
    const snowCover=mode==='snow'?snowCoverAt(elapsed,plan?.seed||0):0;
    bambooRig.renderGL(scene,activeArtwork,defaultArtwork,{
      bends,press,elapsed,mode,snowCover,rainWet,
      lightOn:$('light').checked,dark,
      windFn:plan?.wind?windResponse:null,
      weatherFn:plan?weatherPressure:null,
      pointerWindFn:liveWindAt,
      intensity,leafAmt:leaf,reduceMotion:reduce.matches,
    });
    return;
  }
  const {x,y,w,h,dpr}=scene, U=gpu.U;
  gl.useProgram(gpu.program);
  if(mapleQuadBuf){
    gl.bindBuffer(gl.ARRAY_BUFFER,mapleQuadBuf);
    const corner=gl.getAttribLocation(gpu.program,'a_pos');
    if(corner>=0){gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);}
  }
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.u_size,tree.width,tree.height);
  gl.uniform1i(U.u_tex,0);
  gl.uniform1i(U.u_dryTex,1);
  const legacyRain=mode==='rainLegacy';
  const rainFlow=mode==='rain'?continuousRainfallAt(elapsed,plan?.seed||0):0;
  const rainWet=mode==='rain'?((playing||paused)?(.26+.74*rainFlow):.28):0;
  const isNewSnow=mode==='snow';
  const snowCover=isNewSnow?snowCoverAt(elapsed,plan?.seed||0):0;
  gl.uniform1f(U.u_rain,rainWet);
  gl.uniform1f(U.u_legacy,Number(legacyRain));
  gl.uniform1f(U.u_snowMode,Number(isNewSnow));
  gl.uniform1f(U.u_snowCover,snowCover);
  gl.uniform1f(U.u_dusk,Number(mode==='dusk'));
  gl.uniform1f(U.u_night,Number(mode==='night'));
  gl.uniform1f(U.u_lightOn,Number($('light').checked));
  gl.uniform1f(U.u_brushing,Number(brush.painted));
  gl.uniform3fv(U['u_branches[0]'],brush.paintedAngles);
  gl.uniform3fv(U['u_snowShed[0]'],brush.snowShed);
  activeArtwork.textures.forEach((texture,index)=>{
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,defaultArtwork.textures[index]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform4f(U.u_rect,x*dpr,y*dpr,w*dpr,h*dpr);
    gl.uniform1f(U.u_bend,bends[index]);
    gl.uniform1f(U.u_amp,0.0032*press[index]*leaf);
    gl.uniform1f(U.u_time,elapsed);
    gl.uniform1f(U.u_seed,legacyRain?5.4:index*2.7);
    gl.uniform1f(U.u_detail,detail?1:0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  });
}

function drawCanopy(bends,press){
  const isBamboo=currentTree==='bamboo'&&bambooRig&&defaultArtwork?.modular;
  const brushActive=isBamboo?bambooRig.active:brush.painted;
  const snowShed=isBamboo?bambooRig.hasSnowShed:brush.hasSnowShed;
  const still=bends.every((value,i)=>Math.abs(value-previousBend[i])<.00018);
  const sameArtwork=activeArtwork===previousArtwork;
  const weatherLive=(mode==='rain'||mode==='snow'||mode==='dusk'||mode==='night')&&(playing||paused||snowShed);
  if(still&&sameArtwork&&!weatherLive&&!brushActive&&!previousBrush&&(!gpu||press.every(value=>value<.005)))return;
  previousBend=bends;
  previousArtwork=activeArtwork;
  previousBrush=brushActive;
  if(gpu){drawCanopyGL(bends,press);return;}
  if(!canopy)return;   // WebGL context exists but its program failed: nothing to fall back to
  const {x,y,w,h,width,height,dpr}=scene;
  canopy.setTransform(dpr,0,0,dpr,0,0);
  canopy.clearRect(0,0,width,height);
  function drawLayer(img,bend){
    if(Math.abs(bend)<.00018){canopy.drawImage(img,x,y,w,h);return;}
    // Vertical bands keep their own x and their top edge, then stretch downward: the
    // canopy hangs from the trunk instead of shearing flat.
    const from=Math.round(x*dpr), to=Math.round((x+w)*dpr), step=Math.round(2*dpr);
    for(let p=from;p<to;p+=step){
      const end=Math.min(p+step,to), u=(p-from)/(to-from), span=(end-p)/(to-from);
      const iw=img.width, ih=img.height;
      canopy.drawImage(img,iw*u,0,iw*span,ih,p/dpr,y,(end-p)/dpr+.7,h*stretch(u+span*.5,bend));
    }
  }
  activeArtwork.images.forEach((img,index)=>drawLayer(img,bends[index]));
}
function count(){
  const max=mode==='rain'?96:mode==='rainLegacy'?70:mode==='snow'?92:mode==='snowLegacy'?84:mode==='dusk'?36:mode==='night'?24:0;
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
  const isRain=mode==='rain'||mode==='rainLegacy';
  const legacyRain=mode==='rainLegacy';
  const isNewSnow=mode==='snow';
  const isDusk=mode==='dusk', isNight=mode==='night';
  const weatherFlow=mode==='rain'?continuousRainfallAt(elapsed,plan?.seed||0):
    isNewSnow?continuousSnowfallAt(elapsed,plan?.seed||0):
    (isDusk||isNight)?smooth(elapsed/1.4):
    legacyRain?rainfallAt(elapsed):smooth(elapsed/.75)*smooth((duration[mode]-elapsed)/1.55);
  const rail=document.querySelector('.rail');
  const railEdge=rail?rail.getBoundingClientRect().right:0;
  const left=(mode==='rain'||isNewSnow||isDusk||isNight)?Math.min(airLeft,railEdge+28):airLeft;
  const span=airRight-left;
  const duskLeft=Math.max(railEdge+24,scene.x-scene.w*.14);
  const duskSpan=Math.max(120,Math.min(airRight-duskLeft,scene.w*.92));
  const activeLeft=isDusk?duskLeft:left;
  const activeSpan=isDusk?duskSpan:span;
  const activeRight=activeLeft+activeSpan;
  for(let i=0;i<n;i++){
    const {x:sx,y:sy,z,phase}=particles[i];
    const rain=isRain, motion=reduce.matches?.54:1;
    let presence=weatherFlow;
    if(mode==='rain'||isNewSnow){
      const gate=Math.max(0,z*.70+(i/Math.max(1,n))*.28-.14);
      presence=smooth((weatherFlow-gate)/.22);
      if(presence<.01)continue;
    }
    const vy=(rain?(legacyRain?(210+180*z):(175+195*z)):isNewSnow?(17+24*z):isDusk?-(4+7*z):isNight?(3+5*z):(23+27*z))*motion;
    const spanH=height+25;
    const yy=isDusk
      ?(height*.06+frac(sy+elapsed*vy/(height*.80))*(height*.80))
      :(frac(sy+elapsed*vy/spanH)*spanH-19);
    const xx=activeLeft+activeSpan*frac(sx+(rain?-.11*yy/Math.max(1,activeSpan):
      isNewSnow?(-.038*yy/Math.max(1,activeSpan)+Math.sin(elapsed*(1.1+.4*z)+phase)*(.011+z*.020)):
      isDusk?(elapsed*(.007+.005*z)+Math.sin(elapsed*(.75+.35*z)+phase)*(.016+z*.022)):
      isNight?(Math.sin(elapsed*(.65+.30*z)+phase)*(.014+z*.020)):
      Math.sin(elapsed*1.6+phase)*(.012+z*.025)));
    const fade=isDusk
      ?(smooth((height*.88-yy)/(height*.26))*smooth((yy-height*.04)/(height*.12)))
      :(smooth((height-yy)/(height*.31))*smooth((yy+9)/(height*.12)));
    const spread=smooth((xx-activeLeft)/Math.min(activeSpan*.22,64))*smooth((activeRight-xx)/Math.min(activeSpan*.19,57));
    const twinkle=(isDusk||isNight)?(.52+.48*Math.sin(elapsed*(1.2+.9*z)+phase*1.7)):1;
    const baseVis=rain?(legacyRain?.17+z*.28:(dark?.19+z*.27:.26+z*.34)):
      isNewSnow?(dark?.38+z*.46:.54+z*.40):
      isDusk?(dark?.44+z*.42:.42+z*.38):
      isNight?(.30+z*.40):
      .48+z*.48;
    sky.globalAlpha=presence*fade*spread*baseVis*twinkle;
    if(rain){
      const length=legacyRain?(10+32*z):(11+26*z);
      const endX=xx-length*.11;
      const endY=yy+length;
      const pigment=legacyRain?(dark?'195,205,223':'118,136,165'):(dark?'168,192,222':'70,92,122');
      const stroke=sky.createLinearGradient(xx,yy,endX,endY);
      stroke.addColorStop(0,`rgba(${pigment},0)`);
      stroke.addColorStop(.42,`rgba(${pigment},${legacyRain?.83:.86})`);
      stroke.addColorStop(.73,`rgba(${pigment},${legacyRain?.54:.52})`);
      stroke.addColorStop(1,`rgba(${pigment},0)`);
      sky.strokeStyle=stroke;sky.lineWidth=legacyRain?(.50+.64*z):(.42+.52*z);sky.lineCap='round';
      sky.beginPath();sky.moveTo(xx,yy);sky.lineTo(endX,endY);sky.stroke();
    }else if(isNewSnow){
      // Soft radially-feathered watercolor snow pearl with subtle cool halo on light paper.
      const r=1.2+2.3*z;
      const grad=sky.createRadialGradient(xx,yy,r*.08,xx,yy,r);
      if(dark){
        grad.addColorStop(0,'rgba(245,250,255,.96)');
        grad.addColorStop(.45,'rgba(222,235,252,.62)');
        grad.addColorStop(1,'rgba(195,215,240,0)');
      }else{
        grad.addColorStop(0,'rgba(255,255,255,1)');
        grad.addColorStop(.46,'rgba(244,248,254,.85)');
        grad.addColorStop(.78,'rgba(132,156,186,.32)');
        grad.addColorStop(1,'rgba(132,156,186,0)');
      }
      sky.fillStyle=grad;
      sky.beginPath();sky.arc(xx,yy,r,0,2*Math.PI);sky.fill();
    }else if(isDusk||isNight){
      const r=isDusk?(1.3+2.3*z):(1.4+2.6*z);
      const grad=sky.createRadialGradient(xx,yy,r*.06,xx,yy,r);
      if(isDusk){
        grad.addColorStop(0,'rgba(255,238,198,.96)');
        grad.addColorStop(.45,'rgba(255,184,114,.58)');
        grad.addColorStop(1,'rgba(240,134,96,0)');
      }else{
        grad.addColorStop(0,'rgba(234,244,255,.95)');
        grad.addColorStop(.46,'rgba(176,208,248,.52)');
        grad.addColorStop(1,'rgba(130,168,224,0)');
      }
      sky.fillStyle=grad;
      sky.beginPath();sky.arc(xx,yy,r,0,2*Math.PI);sky.fill();
    }else{
      sky.fillStyle=dark?'#eef6ff':'#8295ab';
      sky.beginPath();sky.arc(xx,yy,.7+1.8*z,0,2*Math.PI);sky.fill();
    }
  }
  sky.globalAlpha=1;
}
function canAnimateBrush(){
  if(currentTree==='bamboo'&&bambooRig)return bambooRig.active||foregroundLayer.hasBrushLeaves;
  return brush.active||foregroundLayer.hasBrushLeaves;
}
function canAnimateAmbient(){
  const snowActive=currentTree==='bamboo'&&bambooRig
    ?(Boolean(activeArtwork?.snow?.hasPuffs)||bambooRig.hasSnowShed)
    :(Boolean(activeArtwork?.snow?.hasPuffs)||brush.hasSnowShed);
  return canAnimateBrush()||
    ((mode==='rain'||mode==='snow'||mode==='dusk'||mode==='night')&&rainWash.hasWakes)||
    (mode==='snow'&&snowActive);
}

function rainStatusText(){
  const flow=continuousRainfallAt(elapsed,plan?.seed||0);
  return flow<.32?'微雨':flow<.52?'小雨':flow<.76?'中雨':'大雨';
}

function snowStatusText(){
  const flow=continuousSnowfallAt(elapsed,plan?.seed||0);
  const cover=snowCoverAt(elapsed,plan?.seed||0);
  const stage=flow<.34?'小雪':flow<.70?'瑞雪':'风雪渐紧';
  const coat=cover<.38?'薄霜初凝':cover<.78?'积雪渐厚':'积雪盈枝';
  return `${stage} · ${coat}`;
}

function weatherLiveStatus(){
  return mode==='rain'?rainStatusText():mode==='snow'?snowStatusText():mode==='dusk'?'余晖微风':mode==='night'?'月色微风':'播放中';
}

function paint(){
  if(!loaded||!activeArtwork)return;
  const live=(playing||paused)&&plan;
  const legacyRain=mode==='rainLegacy';
  const weatherSeed=plan?.seed||0;
  const weatherFlow=mode==='rain'?continuousRainfallAt(elapsed,weatherSeed):
    mode==='snow'?continuousSnowfallAt(elapsed,weatherSeed):rainfallAt(elapsed);
  const snowCover=mode==='snow'?snowCoverAt(elapsed,weatherSeed):0;
  const bends=rows.map((_,i)=>live?bendAt(elapsed,legacyRain?2:i):0);
  const press=rows.map((_,i)=>live?leafPressure(elapsed,legacyRain?2:i):0);
  const washImg=activeArtwork.wash||((mode==='snow'||mode==='dusk'||mode==='night')&&sharedWashImage.complete?sharedWashImage:null);
  rainWash.paint(washImg,scene,dark,{
    mode,elapsed,active:Boolean(live),wind:bends[2],seed:weatherSeed,flow:weatherFlow,
  });
  drawAir();
  stage.dataset.motion=bends.map(v=>v.toFixed(3)).join(',');
  drawCanopy(bends,press);
  foregroundLayer.paint(bends,press,snowCover);
  lighting.paint(scene,$('light').checked?mode:null,dark,$('foreground').checked,Boolean(live)||canAnimateBrush(),elapsed);
  const isBamboo=currentTree==='bamboo'&&bambooRig;
  const posFn=isBamboo?(site)=>bambooRig.weatherPosition(site,scene):foregroundLayer.weatherPosition;
  activeArtwork.rain?.paint(scene,{
    mode,elapsed,density,dark,reduced:reduce.matches,position:posFn,seed:weatherSeed,
  });
  activeArtwork.snow?.paint(scene,{
    mode,elapsed,density,dark,reduced:reduce.matches,position:posFn,
    seed:weatherSeed,cover:snowCover,wind:bends[2],
    bursts:mode==='snow'?(isBamboo?bambooRig.takeSnowBursts():brush.takeSnowBursts()):null,playing,
  });
}
function showProgress(){
  const max=duration[mode]||5;
  $('seek').value=endlessModes.has(mode)?(elapsed%max):elapsed;
  const label=elapsed.toFixed(1)+'s';
  if($('seek-value').value!==label)$('seek-value').value=label;
  if(endlessModes.has(mode)&&playing&&!pendingMode&&!artworkError){
    const text=`${modes[mode]} · ${weatherLiveStatus()}`;
    if($('status').textContent!==text)$('status').textContent=text;
  }
}
function updateControls(){
  $('seek').disabled=!loaded||!duration[mode];
  $('seek').max=duration[mode]||5;
  showProgress();
  document.querySelectorAll('[data-tree]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tree===currentTree));
  document.querySelectorAll('[data-mode]').forEach(b=>{
    b.setAttribute('aria-pressed',b.dataset.mode===mode);
    if(b.dataset.mode==='rainLegacy'||b.dataset.mode==='snowLegacy')b.hidden=!weatherArt[b.dataset.mode];
  });
  $('replay').disabled=!loaded||!duration[mode];
  $('pause').disabled=!playing&&!paused;
  $('pause').textContent=paused?'继续':'暂停';
  $('theme').setAttribute('aria-pressed',!dark);
  $('light-option').hidden=!canopyLighting[mode];
  const h1=document.querySelector('.workspace h1');
  if(h1)h1.textContent=`${treeConfigs[currentTree].label}风动预览`;
  $('status').textContent=!loaded?'正在载入枝叶素材…':pendingMode?'正在载入'+modes[pendingMode]+'图层…':
    artworkError||(!duration[mode]?modes[mode]+' · 原画':
      `${modes[mode]} · ${paused?'已暂停':playing?weatherLiveStatus():repeat?'等待下次播放':'播放完毕'}`);
}
function scheduleNext(){
  clearTimeout(timer);timer=0;
  if(repeat&&duration[mode]&&!playing&&!paused&&!pendingMode){
    const next=mode;
    timer=setTimeout(()=>start(next),20000+random()*20000);
  }
}
async function start(next){
  if(!loaded)return;
  const wanted=++selection;
  clearTimeout(timer);
  timer=0;
  artworkError='';
  let artwork=defaultArtwork;
  if(weatherArt[next]){
    pendingMode=next;
    updateControls();
    try{
      artwork=await loadWeatherArtwork(currentTree,next);
    }catch(error){
      if(wanted!==selection)return;
      pendingMode=null;
      artworkError=modes[next]+'素材读取失败';
      updateControls();
      console.error(error);
      return;
    }
  }else if(next==='snow'){
    defaultArtwork.snow||=createCanopySnow($('weather-layer'),defaultArtwork.snowSites);
  }
  if(wanted!==selection)return;
  pendingMode=null;
  if(activeArtwork!==artwork){
    const overlays=$('weather-layer');
    overlays.getContext('2d').clearRect(0,0,overlays.width,overlays.height);
    activeArtwork?.snow?.clear();
    brush.clear();
    bambooRig?.clear();
    rainWash.clearWakes();
    foregroundLayer.clearBrushLeaves();
  }
  activeArtwork=artwork;
  mode=next;
  previousBend=[NaN,NaN,NaN];
  foregroundLayer.clearWindLeaves();
  clearPointerWindState();
  document.documentElement.dataset.weather=(mode==='rain'||mode==='snow'||mode==='dusk'||mode==='night')?mode:'';
  elapsed=0;
  lastTime=0;
  paused=false;
  playing=Boolean(duration[mode]);
  plan=playing?makePlan(mode):null;
  if(plan?.wind)duration.wind=plan.wind.duration;
  if(playing)particles=makeParticles();
  if(mode==='night'&&!dark)setTheme(true);
  paint();
  updateControls();
  if(playing||canAnimateAmbient())wake();
}
async function selectTree(treeId,targetMode=mode){
  if(!loaded||treeId===currentTree||!trees[treeId])return;
  const wanted=++selection;
  clearTimeout(timer);timer=0;
  artworkError='';
  pendingMode=targetMode;
  updateControls();
  let nextBase;
  try{
    nextBase=await loadBaseArtwork(treeId);
  }catch(error){
    if(wanted!==selection)return;
    pendingMode=null;
    artworkError=treeConfigs[treeId].label+'素材读取失败';
    updateControls();
    console.error(error);
    return;
  }
  if(wanted!==selection)return;
  pendingMode=null;
  currentTree=treeId;
  weatherArt=trees[treeId].weather;
  defaultArtwork=nextBase;
  activeArtwork=null;
  const cfg=treeConfigs[treeId];
  useCanopyProgram(treeId);
  brush.setTree(cfg.brushBranches,cfg.freqScale);
  bambooRig?.clear();
  foregroundLayer.setTree(cfg,trees[treeId].atlas);
  let nextMode=targetMode;
  if((nextMode==='rainLegacy'||nextMode==='snowLegacy')&&!weatherArt[nextMode]){
    nextMode=nextMode==='rainLegacy'?'rain':'snow';
  }
  await start(nextMode);
  resize();
}
function wake(){
  if(!request&&!document.hidden)request=requestAnimationFrame(tick);
}
function tick(now){
  request=0;
  const bambooWeatherLive=currentTree==='bamboo'&&bambooRig&&(mode==='rain'||mode==='snow')&&playing;
  if(canAnimateBrush()||bambooWeatherLive){
    brushAccumulator+=brushLast?Math.min(.06,(now-brushLast)/1000):1/120;
    brushLast=now;
    while(brushAccumulator>=1/120){
      if(currentTree==='bamboo'&&bambooRig){
        if(mode==='rain'&&playing)bambooRig.stepRainImpacts(1/120,continuousRainfallAt(elapsed,plan?.seed||0),density);
        if(mode==='snow')bambooRig.updateWeatherLoads(snowCoverAt(elapsed,plan?.seed||0),false,true);
        bambooRig.step(1/120);
      }else brush.step(1/120);
      brushAccumulator-=1/120;
    }
  }
  if(!canAnimateBrush()&&!bambooWeatherLive){brushLast=0;brushAccumulator=0;}
  if(playing){
    const dt=lastTime?Math.min(.05,(now-lastTime)/1000):0;
    if(lastTime)elapsed+=dt;
    lastTime=now;
    if(dt>0)foregroundLayer.stepWind(dt);
    if(mode==='snow'&&dt>0){
      if(currentTree==='bamboo'&&bambooRig&&bambooRig.hasSnowShed)bambooRig.stepSnow(dt,.45+continuousSnowfallAt(elapsed,plan?.seed||0));
      else if(brush.hasSnowShed)brush.stepSnow(dt,.45+continuousSnowfallAt(elapsed,plan?.seed||0));
    }
    if(!endlessModes.has(mode)&&elapsed>=duration[mode]){
      elapsed=duration[mode];playing=false;
      foregroundLayer.clearWindLeaves();
      clearPointerWindState();
      updateControls();scheduleNext();
    }
    else showProgress();
  }
  paint();
  if(playing||canAnimateAmbient())wake();
}

document.querySelectorAll('[data-tree]').forEach(b=>b.addEventListener('click',()=>selectTree(b.dataset.tree)));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>start(b.dataset.mode)));
$('replay').onclick=()=>start(mode);
$('pause').onclick=()=>{
  if(paused){
    if(!endlessModes.has(mode)&&elapsed>=duration[mode]){start(mode);return;}
    paused=false;playing=true;lastTime=0;wake();
  }else{paused=true;playing=false;}
  updateControls();
};
$('seek').oninput=e=>{
  clearTimeout(timer);timer=0;
  elapsed=e.target.valueAsNumber;paused=true;playing=false;
  clearPointerWindState();
  foregroundLayer.clearWindLeaves();
  updateControls();paint();
};
function setTheme(value){
  dark=value;
  document.documentElement.dataset.theme=dark?'dark':'light';
}
$('theme').onclick=()=>{
  setTheme(!dark);
  if(mode==='night'&&!dark)start('calm');
  else{paint();updateControls();}
};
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
  const trunk = root;
  const leafNames = {gold:'leafGold',amber:'leafAmber',red:'leafRed'};
  let sprites, nodes = [], renderOrder = [], legacyRainForeground = [], canopySites = [];

  function node(kind, parent, sprite, attach, sx, sy, rest = 0, flex = 1, brushSlot){
    const result = {kind,parent,sprite:sprites[sprite],attach,sx,sy,rest,flex,
      brushIndex:parent===trunk?brush.branchCount+brushSlot:parent.brushIndex,
      brushRoot:parent===trunk?null:parent.brushRoot??parent,
      x:0,y:0,worldAngle:0,phase:nodes.length*2.37,windX:parent===trunk?attach[0]/sourceW:parent.windX};
    nodes.push(result);
    return result;
  }

  function buildTreeRig(cfg) {
    sprites = cfg.sprites;
    nodes = [];
    renderOrder = [];
    cfg.twigRows.forEach(([sprite,attach,sx,sy,rest,flex,clusters], row) => {
      const twig = node('twig',trunk,sprite,attach,sx,sy,rest,flex,row);
      renderOrder.push(twig);
      clusters.forEach(([name,x,y,angle], index) => {
        const size = cfg.clusterScale[name]*cfg.neighborhoodScale[row];
        const cluster = node('cluster',twig,name,[x,y],size,size,angle,.70 + ((row*3+index*5)%7)*.09);
        renderOrder.push(cluster);
        if (index < 1 || (row+index)%3 === 0) return;
        const leafSize = cfg.leafScale[name]*cfg.neighborhoodScale[row];
        const leaf = node('leaf',cluster,leafNames[name],cfg.leafSockets[name][(row+index)%2],leafSize,leafSize,(row%3-1)*.32);
        renderOrder.push(leaf);
      });
    });
    legacyRainForeground = [
      ['cluster','amber',[599,297],.092,.07],
      ['cluster','red',[1204,422],.094,-.08],
      ['leaf','leafGold',[283,412],.048,-.08],
      ['leaf','leafAmber',[582,452],.052,.12],
      ['leaf','leafRed',[816,602],.051,-.16],
      ['leaf','leafRed',[1168,567],.054,.10],
      ['leaf','leafRed',[1449,353],.046,.06]
    ].map(([kind,name,attach,size,angle],index)=>node(kind,trunk,name,attach,size,size,angle,.78,index));
    canopySites = cfg.canopySites.flatMap((points,layer)=>points.map(([px,py,color])=>{
      const size=cfg.leafScale[color]*(.78+.11*layer);
      return {px,py,layer,sprite:sprites[leafNames[color]],sx:size,sy:size};
    }));
  }
  buildTreeRig(treeConfigs[currentTree]);





  const fract = x => x-Math.floor(x);
  const edge = (a,b,x) => smooth((x-a)/(b-a));

  // The original fragment shader maps the screen position back to the texture.
  // Solve that map in reverse to attach the new twigs to the moving painting.
  function anchor(px,py,bend,pressure,time,layer=2,includeBrush=true){
    const tx=px/sourceW, ty=py/sourceH;
    const legacyRain=mode==='rainLegacy';
    if (!gpu){
      const y=ty*stretch(tx,bend);
      const [x,v]=includeBrush?brush.position(tx,y):[tx,y];
      return [x*artworkWidth,v*artworkHeight];
    }
    const layerSeed=legacyRain?5.4:layer*2.7, layerAmp=.0032*pressure*leaf;
    let x=tx, y=ty;
    for(let i=0;i<4;i++){
      const free=clamp(1-x);
      const baseY=y-bend*.55*Math.pow(free,1.4);
      const flex=foliageFlex(x,baseY,layer,legacyRain);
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
    if(includeBrush&&brush.painted)[x,y]=brush.position(x,y);
    return [x*artworkWidth,y*artworkHeight];
  }

  function pose(n,time,bend,pressure,includeBrush=true){
    const p=n.parent;
    const lag=n.kind==='twig'?.15:n.kind==='cluster'?.21:.24;
    const gust=plan?.wind ? windResponse(time-lag,n.kind==='twig'?2:3,n.windX) : 0;
    const force=(plan?.wind ? 0 : weatherPressure(time-lag))+gust+liveWindAt(time-lag,n.windX);
    const weight=reduce.matches?.29:1;
    const fine=n.kind==='leaf'?.043:n.kind==='cluster'?.022:.012;
    const flutter=plan?.wind ? Math.max(0,gust+liveWindAt(time-lag,n.windX)) : pressure;
    const local=-.083*force*n.flex*intensity*weight+fine*Math.sin(time*7+n.phase)*flutter*leaf*weight;
    if(p===trunk){
      const [px,py]=n.attach;
      [n.x,n.y]=anchor(px,py,bend,pressure,time,2,includeBrush);
      const [ax,ay]=anchor(px-24,py+7,bend,pressure,time,2,includeBrush);
      const tilt=Math.atan2(n.y-ay,n.x-ax)-Math.atan2(-7,24);
      const direct=includeBrush?brush.angles[n.brushIndex]:0;
      n.worldAngle=n.rest+clamp(tilt,-.19,.19)+local+direct;
      return;
    }
    const dx=(n.attach[0]-p.sprite[4])*p.sx, dy=(n.attach[1]-p.sprite[5])*p.sy;
    const c=Math.cos(p.worldAngle), s=Math.sin(p.worldAngle);
    n.x=p.x+c*dx-s*dy;
    n.y=p.y+s*dx+c*dy;
    n.worldAngle=p.worldAngle+n.rest+local;
  }

  let currentSnowCover=0;
  function draw(n,x,y,angle,opacity=1,fold=1,size=1){
    const [sx,sy,w,h,px,py]=n.sprite;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(n.sx*fold*size,n.sy*size);
    const weatherOpacity=activeArtwork.atlas && n.kind==='cluster' ? .82 : 1;
    const baseAlpha=opacity*weatherOpacity;
    if(mode==='snow'&&activeArtwork.atlas&&art.naturalWidth){
      const shed=brush.shedAt(clamp(x/artworkWidth),clamp(y/artworkHeight));
      const cover=clamp(currentSnowCover*(1-shed*.90),0,1);
      if(cover<.98){
        ctx.globalAlpha=baseAlpha;
        ctx.drawImage(art,sx,sy,w,h,sx-px,sy-py,w,h);
      }
      if(cover>.02){
        ctx.globalAlpha=baseAlpha*cover;
        ctx.drawImage(activeArtwork.atlas,sx,sy,w,h,sx-px,sy-py,w,h);
      }
    }else{
      ctx.globalAlpha=baseAlpha;
      const spriteImg=mode==='dusk'&&tintedAtlas.dusk?tintedAtlas.dusk:
        mode==='night'&&tintedAtlas.night?tintedAtlas.night:(activeArtwork.atlas||art);
      ctx.drawImage(spriteImg,sx,sy,w,h,sx-px,sy-py,w,h);
    }
    ctx.restore();
  }

  function poseAtRelease(n,time){
    const bend=bendAt(time,2), pressure=leafPressure(time,2);
    pose(n.parent.parent,time,bend,pressure,false);
    pose(n.parent,time,bend,pressure,false);
    pose(n,time,bend,pressure,false);
    return {x:n.x,y:n.y,angle:n.worldAngle};
  }

  const airStep=1/45;
  function launchPose(n,time,profile){
    if(!profile)return poseAtRelease(n,time);
    const {px,py,layer}=n;
    const [x,y]=anchor(px,py,bendAt(time,layer),leafPressure(time,layer),time,layer,false);
    return {x,y,angle:Math.sin(profile.phase)*.85};
  }

  function bambooLeafTrajectory(start,velocity,profile,leafPhase,airflow){
    const phase=profile?.phase??leafPhase;
    const glidePeriod=2.3+1.0*Math.abs(Math.sin(phase*1.3));
    const glideFreq=2*Math.PI/glidePeriod;
    const sail=profile?.sail??.85;
    const terminal=profile?.terminal??(52+14*Math.abs(Math.cos(phase)));
    const swayAmp=profile?.swayAmp??(42+20*Math.abs(Math.sin(phase*.7)));
    let x=start.x, y=start.y, angle=start.angle;
    let [vx,vy]=velocity;
    const flight=[[x,y,angle,1]];
    for(let i=1;i<=Math.ceil(flightTime/airStep);i++){
      const age=i*airStep;
      const depth=clamp((y-380)/500);
      const {force:gust,direction}=airflow(x,y,age,depth);
      const sway=Math.sin(age*glideFreq+phase);
      const swayVel=Math.cos(age*glideFreq+phase);
      // Graceful low-frequency "之"字形 bamboo leaf slip: glides sideways, slows & banks at each apex.
      const airX=direction*(22+64*sail*gust)+swayAmp*sway;
      const airY=terminal*(.76+.34*Math.abs(swayVel))-22*sail*gust;
      vx+=(airX-vx)*Math.min(1,2.2*airStep);
      vy+=(airY-vy)*Math.min(1,2.0*airStep);
      x+=vx*airStep;
      y+=vy*airStep;
      // Align slender blade gently along its glide bank + slow rocking pendulum
      const bank=Math.atan2(vy,Math.max(18,Math.abs(vx)))*(vx>=0?-.32:.32);
      const targetAngle=clamp(bank,-.70,.70)+.34*sway;
      angle+=(targetAngle-angle)*Math.min(1,2.2*airStep);
      // Smooth 3D roll while never flattening to a jittery sliver
      const fold=.72+.28*Math.cos(age*glideFreq*.8+phase);
      flight.push([x,y,angle,fold]);
    }
    return flight;
  }

  function makeFlight(wind,n,release,profile){
    if(currentTree==='bamboo'&&bambooRig){
      const detached=bambooRig.detachHeroLeaf(performance.now(),n.sprayIdx??-1,n.heroIdx??-1);
      if(detached){
        const bp=bambooLeafProfile(detached.phase);
        if(profile){
          Object.assign(profile,bp,{
            attached:true,
            detachedSite:{sprite:detached.sprite,sx:detached.sx,sy:detached.sy,kind:'leaf'},
          });
        }
        const start={x:detached.x,y:detached.y,angle:detached.angle};
        const vel=[detached.vx-12,Math.max(10,detached.vy+10)];
        return bambooLeafTrajectory(start,vel,profile??bp,detached.phase,(x,y,age,depth)=>{
          const time=release+age-depth*.18;
          return {force:localWind(wind,time,clamp(x/artworkWidth))*clamp(intensity/.64,0,1.4)*(1-.25*depth),direction:-1,time};
        });
      }
      const s=bambooRig.sprays[n.sprayIdx??0];
      const start=s?{x:s.tipX/sourceW*artworkWidth,y:s.tipY/sourceH*artworkHeight,angle:s.worldAngle}:launchPose(n,release,profile);
      const vel=s?[s.tipVx*.45,Math.max(10,s.tipVy*.45+12)]:[-18,16];
      return bambooLeafTrajectory(start,vel,profile,n.phase??(profile?.phase||0),(x,y,age,depth)=>{
        const time=release+age-depth*.18;
        return {force:localWind(wind,time,clamp(x/artworkWidth))*clamp(intensity/.64,0,1.4)*(1-.25*depth),direction:-1,time};
      });
    }
    const start=launchPose(n,release,profile);
    const before=launchPose(n,release-windStep,profile);
    const velocity=[(start.x-before.x)/windStep,(start.y-before.y)/windStep];
    return leafTrajectory(start,velocity,profile, n.phase,(x,y,age,depth)=>{
      const time=release+age-depth*.18;
      return { force:localWind(wind,time,clamp(x/artworkWidth))*clamp(intensity/.64,0,1.5)*(1-.30*depth), direction:-1, time };
    });
  }

  function leafTrajectory(start,velocity,profile,leafPhase,airflow){
    const phase=profile?.phase??leafPhase;
    const sail=profile?.sail??(1+.13*Math.cos(phase));
    const terminal=profile?.terminal??(93+15*Math.sin(phase));
    const glide=profile?.glide??Math.sin(phase);
    let x=start.x+(profile?.dx??0), y=start.y+(profile?.dy??0), angle=start.angle;
    let [vx,vy]=velocity;
    let turnSpeed=0;
    const flight=[[x,y,angle,1]];
    for(let i=1;i<=Math.ceil(flightTime/airStep);i++){
      const age=i*airStep;
      const depth=clamp((y-400)/480);
      const { force:gust,direction,time }=airflow(x,y,age,depth);
      const flutter=Math.sin(age*(profile?.turn??1)*4.5+phase);
      // Drag follows the wind at the leaf's current position. Lift eases as the
      // gust passes, so the same leaves slow sideways and resume falling.
      const wake=.62*Math.sin(x*.011+y*.008-time*1.6)+.38*Math.sin(x*.007-y*.012+time*1.1);
      const airX=direction*108*sail*gust+(84+46*depth)*gust*wake+glide*(20+23*gust)+flutter*(12+12*gust);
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

  function drawFlight(wind,n,release,scale,profile,now=elapsed){
    const age=now-release;
    if(age<0 || age>=flightTime)return;
    const key=profile??n;
    if(!wind.flights.has(key))wind.flights.set(key,makeFlight(wind,n,release,profile));
    paintFlight(wind.flights.get(key),profile?.detachedSite||n,age,scale,profile);
  }

  function paintFlight(path,n,age,scale,profile){
    const frame=age/airStep, i=Math.floor(frame), phase=frame-i;
    const [x,y,a,fold]=path[i].map((value,k)=>mix(value,path[i+1][k],phase));
    const fade=(1-edge(.46,.68,y*scale/innerHeight))*(1-edge(3.8,flightTime,age));
    const enter=profile?.attached?1:edge(0,.18,age);
    const opacity=(profile?profile.depth:1)*enter*fade;
    const size=(profile?.size??1)*(profile?.attached?1:(1+.20*edge(0,.41,age)));
    if(opacity>0)draw(n,x,y,a,opacity,fold,size);
  }

  const brushLeaves=new Map();
  const gustLeaves=[];
  const velocities=new Map();
  let previousPoseTime;
  let weatherLeafDebt=0;

  // One leaf shape language; only the weather-bound properties differ.
  // Wet leaves are heavier and fall more steeply, snow-loaded leaves slip slowly.
  function leafProfile(phase){
    if(mode==='rain')return {phase,sail:.30,terminal:132+26*random(),glide:(random()-.5)*.22,turn:.40,depth:.94,size:.90+.18*random()};
    if(mode==='snow')return {phase,sail:.20,terminal:86+18*random(),glide:(random()-.5)*.22,turn:.32,depth:.95,size:.90+.20*random()};
    return {phase,sail:.70+.51*random(),terminal:69+44*random(),glide:2*random()-1,turn:.75+.65*random(),depth:.55+.42*random(),size:.78+.56*random()};
  }

  function bambooLeafProfile(phase){
    if(mode==='rain')return {phase,sail:.42,terminal:88+18*random(),swayAmp:20+8*Math.abs(Math.sin(phase)),depth:.94,size:1};
    if(mode==='snow')return {phase,sail:.28,terminal:42+12*random(),swayAmp:16+6*Math.abs(Math.sin(phase)),depth:.95,size:1};
    return {phase,sail:.85,terminal:52+14*random(),swayAmp:42+20*Math.abs(Math.sin(phase*.7)),depth:.96,size:1};
  }

  function leafWeatherSusceptibility(){
    if(mode==='rain')return .40+.24*continuousRainfallAt(elapsed,plan?.seed||0);
    if(mode==='snow')return .20+.34*snowCoverAt(elapsed,plan?.seed||0)+.08*continuousSnowfallAt(elapsed,plan?.seed||0);
    return 1;
  }

  function weatherLeafRate(){
    if(mode!=='rain'&&mode!=='snow')return 0;
    const seed=plan?.seed||0,factor=leafFactor();
    if(mode==='rain')return factor*.09*continuousRainfallAt(elapsed,seed);
    return factor*.045*(.75*snowCoverAt(elapsed,seed)+.25*continuousSnowfallAt(elapsed,seed));
  }

  function releasePointerLeaf(weight){
    if(currentTree==='bamboo'&&bambooRig){
      const bSites=bambooRig.getLiveSites();
      let mark=random()*weight, site=bSites[bSites.length-1];
      for(const c of bSites){
        const w=Math.max(0,liveWindAt(elapsed-(.06+.09*(1-c.y)),c.x))*leafExposure(c.x,c.y);
        if((mark-=w)<=0){site=c;break;}
      }
      const detached=bambooRig.detachHeroLeaf(performance.now(),site.sprayIdx,site.heroIdx);
      const profile={...bambooLeafProfile((detached?.phase??site.phase)+random()*.8),attached:Boolean(detached)};
      const start=detached?{x:detached.x,y:detached.y,angle:detached.angle}:{x:site.px/sourceW*artworkWidth,y:site.py/sourceH*artworkHeight,angle:0};
      const vel=detached?[detached.vx-16,Math.max(10,detached.vy+12)]:[-18,14];
      const leafSite=detached?{sprite:detached.sprite,sx:detached.sx,sy:detached.sy,kind:'leaf'}:site;
      const path=bambooLeafTrajectory(start,vel,profile,profile.phase,(x,y,age,depth)=>{
        const time=elapsed+age-depth*.16,u=clamp(x/artworkWidth);
        let force=liveWindAt(time,u);
        if(plan?.wind){
          const local=plan.wind.loopLength?time%plan.wind.loopLength:time;
          force+=localWind(plan.wind,local,u)*clamp(intensity/.64,0,1.4)*(1-.25*depth);
        }
        return {force,direction:-1,time};
      });
      gustLeaves.push({path,start:elapsed,site:leafSite,profile});
      return;
    }
    let mark=random()*weight;
    let site=canopySites[canopySites.length-1];
    for(const candidate of canopySites){
      const x=candidate.px/sourceW,y=candidate.py/sourceH;
      const w=Math.max(0,liveWindAt(elapsed-(.07+.10*(1-y)),x))*leafExposure(x,y);
      if((mark-=w)<=0){site=candidate;break;}
    }
    const profile=leafProfile(site.px*.028+random()*6.28);
    const start=launchPose(site,elapsed,profile);
    const before=launchPose(site,elapsed-windStep,profile);
    const velocity=[(start.x-before.x)/windStep,(start.y-before.y)/windStep];
    const path=leafTrajectory(start,velocity,profile,profile.phase,(x,y,age,depth)=>{
      const time=elapsed+age-depth*.18,u=clamp(x/artworkWidth);
      let force=liveWindAt(time,u);
      if(plan?.wind){
        const local=plan.wind.loopLength?time%plan.wind.loopLength:time;
        force+=localWind(plan.wind,local,u)*clamp(intensity/.64,0,1.5)*(1-.30*depth);
      }
      return {force,direction:-1,time};
    });
    gustLeaves.push({path,start:elapsed,site,profile});
  }

  function releaseWeatherLeaf(){
    const rain=mode==='rain',seed=plan?.seed||0;
    const fall=rain?continuousRainfallAt(elapsed,seed):continuousSnowfallAt(elapsed,seed);
    if(currentTree==='bamboo'&&bambooRig){
      const detached=bambooRig.detachHeroLeaf(performance.now());
      if(!detached)return;
      const profile={...bambooLeafProfile(detached.phase),attached:true};
      const start={x:detached.x,y:detached.y,angle:detached.angle};
      const velocity=rain?[-6-fall*10,22+random()*8]:[(random()-.5)*8,8+random()*4];
      const airflow=rain
        ?(x,y,age)=>{const force=(.06+.10*fall)*Math.exp(-age/1.8)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.45;return {force,direction:-1,time:elapsed+age};}
        :(x,y,age)=>{const force=.02*Math.exp(-age/2.2)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.32;return {force,direction:-1,time:elapsed+age};};
      const leafSite={sprite:detached.sprite,sx:detached.sx,sy:detached.sy,kind:'leaf'};
      gustLeaves.push({path:bambooLeafTrajectory(start,velocity,profile,detached.phase,airflow),start:elapsed,site:leafSite,profile});
      return;
    }
    const site=canopySites[Math.floor(random()*canopySites.length)];
    const phase=site.px*.028+random()*6.28,profile=leafProfile(phase);
    const {px,py,layer}=site;
    const [x,y]=anchor(px,py,bendAt(elapsed,layer),leafPressure(elapsed,layer),elapsed,layer,false);
    const start={x,y,angle:(random()-.5)*.36};
    const velocity=rain?[-6-fall*10,28+random()*10]:[(random()-.5)*10,8+random()*4];
    const airflow=rain
      ?(x,y,age)=>{const force=(.06+.10*fall)*Math.exp(-age/1.8)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.45;return {force,direction:-1,time:elapsed+age};}
      :(x,y,age)=>{const force=.02*Math.exp(-age/2.2)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.32;return {force,direction:-1,time:elapsed+age};};
    gustLeaves.push({path:leafTrajectory(start,velocity,profile,phase,airflow),start:elapsed,site,profile});
  }

  // All loose leaves are issued by a flux over time, never by a wall-clock timer.
  // In dry weather wind alone sets the flux; in rain/snow rainfall/snow load add
  // a background flux and change how readily a gust can take a leaf.
  function stepWind(dt){
    if(dt<=0||!playing||paused)return;
    // Engage eagerly, let go slowly. A longer release time constant gives the
    // final swell time to travel through the crown instead of collapsing at the
    // moment the thought (or session) stops driving the wind.
    const follow=1-Math.exp(-dt*(agentWind.target>agentWind.level?7:.55));
    agentWind.level+=(agentWind.target-agentWind.level)*follow;
    if(Math.abs(agentWind.target-agentWind.level)<.0002)agentWind.level=agentWind.target;
    if(reduce.matches||!plan)return;
    pointerWind.fronts=pointerWind.fronts.filter(front=>elapsed<front.start+front.rise+front.hold+front.fall+.16);
    agentWind.fronts=agentWind.fronts.filter(front=>elapsed<front.start+front.rise+front.hold+front.fall+.16);
    const hasWind=pointerWind.fronts.length>0||agentWind.fronts.length>0||agentWind.level>0;
    if(!hasWind)pointerWind.leafDebt=0;
    if(!$('foreground').checked)return;
    if(mode==='rain'||mode==='snow'){
      weatherLeafDebt+=weatherLeafRate()*dt;
      let emitted=0;
      while(weatherLeafDebt>=1&&emitted++<6){weatherLeafDebt-=1;releaseWeatherLeaf();}
    }else weatherLeafDebt=0;
    if(!hasWind)return;
    let weight=0;
    const activeSites=(currentTree==='bamboo'&&bambooRig)?bambooRig.getLiveSites():canopySites;
    for(const site of activeSites){
      const x=site.px/sourceW,y=site.py/sourceH;
      weight+=Math.max(0,liveWindAt(elapsed-(.07+.10*(1-y)),x))*leafExposure(x,y);
    }
    if(weight<=0)return;
    pointerWind.leafDebt+=windLeafFlux*leafFactor()*leafWeatherSusceptibility()*weight/leafStep*dt;
    let emitted=0;
    while(pointerWind.leafDebt>=1&&emitted++<8){pointerWind.leafDebt-=1;releasePointerLeaf(weight);}
  }

  function recordBrushRelease(now, bends, press, foreground) {
    const release=brush.takeRelease(now);
    if(!release)return;
    const {u,v,index,direction}=release;
    const distance=point=>Math.hypot(point[0]-u,(point[1]-v)*.9);
    let attached, nearest=.16;
    if($('foreground').checked && !plan?.wind){
      for(const n of foreground){
        if(n.kind!=='leaf'||brushLeaves.has(n))continue;
        const position=[n.x/artworkWidth,n.y/artworkHeight];
        if(index>=brush.branchCount ? n.brushIndex!==index : brush.branchAt(...position)!==index)continue;
        const d=distance(position);
        if(d<nearest){attached=n;nearest=d;}
      }
    }
    const position=n=>[n.px/sourceW,n.py/sourceH];
    const nearestSite=canopySites.reduce((best,site)=>
      distance(position(site))<distance(position(best))?site:best);
    const source=attached??{...nearestSite,px:u*sourceW,py:v*sourceH};

    let start, velocity;
    if(attached){
      start={x:attached.x,y:attached.y,angle:attached.worldAngle};
      velocity=velocities.get(attached)??[0,0];
    }else{
      const {px,py,layer}=source;
      const depth=mode==='rainLegacy'?2:layer;
      const [x,y]=anchor(px,py,bends[depth],press[depth],elapsed,depth);
      start={x,y,angle:Math.PI*.14*direction};
      velocity=[0,0];
    }
    const phase=attached?.phase??source.px*.028;
    const wet=mode==='rain';
    const profile=wet?{phase,sail:.52,terminal:122,glide:direction*.25,turn:.65}:null;
    const path=leafTrajectory(start,[clamp(velocity[0],-76,76)+direction*(wet?22:34),clamp(velocity[1],-55,55)+(wet?8:0)],profile,phase,
      (_x,_y,age)=>({force:(wet?.22:.35)*Math.exp(-age/1.2),direction,time:age}));
    brushLeaves.set(source,{path,started:now,attached:Boolean(attached)});
  }

  const atlasCoverage=new WeakMap();
  function foregroundHit(u,v){
    if(!$('foreground').checked)return;
    const image=activeArtwork.atlas||art;
    if(!image.naturalWidth)return;
    let coverage=atlasCoverage.get(image);
    if(!coverage){
      const surface=document.createElement('canvas');
      const width=surface.width=Math.ceil(image.naturalWidth/3);
      const height=surface.height=Math.ceil(image.naturalHeight/3);
      const probe=surface.getContext('2d',{willReadFrequently:true});
      probe.drawImage(image,0,0,width,height);
      const rgba=probe.getImageData(0,0,width,height).data;
      const alpha=new Uint8Array(width*height);
      for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];
      coverage={alpha,width,height};
      atlasCoverage.set(image,coverage);
    }

    const group=mode==='rainLegacy'?legacyRainForeground:renderOrder;
    for(let i=group.length-1;i>=0;i--){
      const n=group[i];
      if(brushLeaves.has(n))continue;
      const [sx,sy,w,h,px,py]=n.sprite;
      const dx=u*artworkWidth-n.x,dy=v*artworkHeight-n.y;
      const c=Math.cos(n.worldAngle),s=Math.sin(n.worldAngle);
      const x=px+(c*dx+s*dy)/n.sx, y=py+(c*dy-s*dx)/n.sy;
      if(x<sx||x>=sx+w||y<sy||y>=sy+h)continue;
      const a=Math.floor(x*coverage.width/image.naturalWidth);
      const b=Math.floor(y*coverage.height/image.naturalHeight);
      if(coverage.alpha[b*coverage.width+a]<97)continue;
      const root=n.brushRoot??n;
      return {index:n.brushIndex,pivot:[root.x*sourceW/artworkWidth,root.y*sourceH/artworkHeight]};
    }
  }

  function paintForeground(bends,press,snowCover=0){
    currentSnowCover=snowCover;
    const {x,y,w,dpr,width}=scene;
    const height=Math.max(1,Math.ceil(innerHeight));
    if(canvas.width!==Math.round(width*dpr) || canvas.height!==Math.round(height*dpr)){
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
    }
    canvas.style.height=height+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    if(!(activeArtwork.atlas||art).naturalWidth)return;
    const showForeground=$('foreground').checked;
    const now=performance.now();
    const dt=previousPoseTime?clamp((now-previousPoseTime)/1000,1/120,.16):.016;
    previousPoseTime=now;
    const scale=w/artworkWidth;
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    const wind=plan?.wind;
    if(currentTree==='bamboo'&&bambooRig){
      // Modular bamboo renders on #tree with 4-level WebGL hierarchy and lighting.
      // #foreground-layer renders ONLY seamlessly detached slender lance leaves gliding in the air.
      const rel=bambooRig.takeRelease(now);
      if(rel){
        const leafNode={sprite:rel.sprite,sx:rel.sx,sy:rel.sy,phase:rel.phase,kind:'leaf'};
        const profile={phase:rel.phase,terminal:54,depth:1,size:1,attached:true};
        const path=bambooLeafTrajectory({x:rel.x,y:rel.y,angle:rel.angle},[rel.direction*24+rel.vx,12+rel.vy],
          profile,rel.phase,
          (_x,_y,age)=>({force:.30*Math.exp(-age/1.6),direction:rel.direction,time:age}));
        brushLeaves.set(leafNode,{path,started:now,attached:true,profile});
      }
      for(const [n,flight] of brushLeaves){
        const age=(now-flight.started)/1000;
        if(age>=flightTime){brushLeaves.delete(n);continue;}
        paintFlight(flight.path,n,age,scale,flight.profile);
      }
      for(let i=gustLeaves.length-1;i>=0;i--){
        const flight=gustLeaves[i],age=elapsed-flight.start;
        if(age>=flightTime){gustLeaves.splice(i,1);continue;}
        if(age>=0&&showForeground)paintFlight(flight.path,flight.site,age,scale,flight.profile);
      }
      if(!wind||!showForeground)return;
      const bSites=bambooRig.getLiveSites();
      const leafTime=wind.loopLength?elapsed%wind.loopLength:elapsed;
      for(const lf of wind.looseLeaves){
        if(lf.release>leafTime)break;
        const site=bSites[lf.source%bSites.length];
        drawFlight(wind,site,lf.release,scale,lf,leafTime);
      }
      return;
    }
    const foreground=mode==='rainLegacy'?legacyRainForeground:renderOrder;
    for (const n of foreground){
      const x=n.x,y=n.y;
      pose(n,elapsed,bends[2],press[2]);
      if(n.kind==='leaf')velocities.set(n,[(n.x-x)/dt,(n.y-y)/dt]);
    }
    recordBrushRelease(now,bends,press,foreground);
    for (const n of showForeground?foreground:[]){
      const detached=brushLeaves.get(n);
      if(detached){
        const age=(now-detached.started)/1000;
        const regrowth=smooth((age-flightTime)/regrowthTime);
        if(regrowth>0)draw(n,n.x,n.y,n.worldAngle,regrowth,1,.78+.22*regrowth);
        continue;
      }
      draw(n,n.x,n.y,n.worldAngle);
    }
    for(const [n,flight] of brushLeaves){
      const age=(now-flight.started)/1000;
      if(age>=flightTime+(flight.attached?regrowthTime:0)){brushLeaves.delete(n);continue;}
      if(age<flightTime&&(!flight.attached||showForeground))paintFlight(flight.path,n,age,scale);
    }
    for(let i=gustLeaves.length-1;i>=0;i--){
      const flight=gustLeaves[i],age=elapsed-flight.start;
      if(age>=flightTime){gustLeaves.splice(i,1);continue;}
      if(age>=0&&showForeground)paintFlight(flight.path,flight.site,age,scale,flight.profile);
    }
    if(!wind||!showForeground)return;
    const leafTime=wind.loopLength?elapsed%wind.loopLength:elapsed;
    for(const leaf of wind.looseLeaves){
      if(leaf.release>leafTime)break;
      drawFlight(wind,canopySites[leaf.source],leaf.release,scale,leaf,leafTime);
    }
  }
  function weatherPosition({px,py,layer},time,includeBrush){
    if(mode==='rainLegacy')layer=2;
    const [x,y]=anchor(px,py,bendAt(time,layer),leafPressure(time,layer),time,layer,includeBrush);
    const scale=scene.w/artworkWidth;
    return [scene.x+x*scale,scene.y+y*scale];
  }
  const tintedAtlas = { dusk: null, night: null };
  function buildTintedAtlas(img, filter) {
    const surface = document.createElement('canvas');
    surface.width = img.naturalWidth;
    surface.height = img.naturalHeight;
    const tctx = surface.getContext('2d');
    tctx.filter = filter;
    tctx.drawImage(img, 0, 0);
    tctx.filter = 'none';
    return surface;
  }
  art.onload=()=>{
    tintedAtlas.dusk = buildTintedAtlas(art, 'brightness(0.92) saturate(1.08) contrast(1.06) sepia(0.14)');
    tintedAtlas.night = buildTintedAtlas(art, 'brightness(0.56) saturate(0.72) contrast(1.12) hue-rotate(-14deg)');
    if(loaded)paint();
  };
  art.src=trees[currentTree].atlas;
  function setTree(cfg, atlasSrc) {
    brushLeaves.clear();
    gustLeaves.length=0;
    weatherLeafDebt=0;
    velocities.clear();
    buildTreeRig(cfg);
    if (art.src !== atlasSrc) {
      tintedAtlas.dusk = tintedAtlas.night = null;
      art.src = atlasSrc;
    }
  }
  function clearWindLeaves(){gustLeaves.length=0;weatherLeafDebt=0;}
  return {paint:paintForeground,weatherPosition,foregroundHit,setTree,stepWind,
    get hasBrushLeaves(){return brushLeaves.size>0||gustLeaves.length>0;},
    get windLeaves(){return gustLeaves;},
    get weatherLeafDebt(){return weatherLeafDebt;},
    clearWindLeaves,clearBrushLeaves(){brushLeaves.clear();clearWindLeaves();},
    get sites(){
      if(currentTree==='bamboo'&&bambooRig)return bambooRig.getLiveSites().map(s=>({x:s.x,y:s.y}));
      return canopySites.map(site=>({x:site.px/sourceW,y:site.py/sourceH}));
    }};
})();
$('foreground').onchange=paint;
const previewFontStacks={
  serif:"'Source Han Serif SC', 'Source Han Serif CN', 'Noto Serif CJK SC', 'Songti SC', 'STSong', 'SimSun', 'NSimSun', Georgia, serif",
  kai:"'LXGW WenKai', 'LXGW WenKai Screen', 'Kaiti SC', 'STKaiti', 'KaiTi', 'FangSong', serif",
};
if($('font-select'))$('font-select').onchange=e=>{
  const v=e.target.value;
  if(v==='default'){
    delete document.documentElement.dataset.font;
    document.documentElement.style.removeProperty('--dsh-tree-font');
  }else{
    document.documentElement.dataset.font=v;
    document.documentElement.style.setProperty('--dsh-tree-font',previewFontStacks[v]||previewFontStacks.serif);
  }
};
$('light').onchange=()=>{if(loaded){previousBend=[NaN,NaN,NaN];paint();}};
window.addEventListener('resize',resize);
reduce.addEventListener('change',()=>{
  brush.clear();
  bambooRig?.clear();
  clearPointerWindState();
  foregroundLayer.clearBrushLeaves();
  if(loaded)paint();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    cancelAnimationFrame(request);
    request=0;lastTime=0;brushLast=0;brushAccumulator=0;
    brush.clear();
    bambooRig?.clear();
    clearPointerWindState();
    rainWash.clearWakes();
    foregroundLayer.clearBrushLeaves();
  }else if(playing)wake();
  else if(loaded)paint();
});
resize();
loadBaseArtwork(currentTree).then(base=>{
  if(gl&&!gpu){$('status').textContent='树枝绘制初始化失败，请尝试用其他浏览器打开。';return;}
  defaultArtwork=base;
  activeArtwork=defaultArtwork;
  window.addEventListener('mousemove',(event)=>{
    if(!activeArtwork||reduce.matches||document.hidden||event.buttons){brush.forgetPointer();bambooRig?.forgetPointer();pointerWindForget();return;}
    let awake=pointerWindMove(event.clientX,event.clientY,event.timeStamp);
    if(currentTree==='bamboo'&&bambooRig){
      if(bambooRig.move(event.clientX,event.clientY,event.timeStamp,scene,activeArtwork.hit,mode==='snow'))awake=true;
    }else if(brush.move(event.clientX,event.clientY,event.timeStamp,scene,activeArtwork.hit,foregroundLayer.foregroundHit,mode==='snow'))awake=true;
    if((mode==='rain'||mode==='snow'||mode==='dusk'||mode==='night')&&rainWash.pointerMove(event.clientX,event.clientY,event.timeStamp,scene))awake=true;
    if(awake)wake();
  },{passive:true});
  window.addEventListener('blur',()=>{brush.forgetPointer();bambooRig?.forgetPointer();pointerWindForget();rainWash.clearWakes();});
  loaded=true;paint();updateControls();
}).catch(error=>{
  console.error('树枝素材加载失败',error);
  $('status').textContent='素材未载入：请确认网页与资源文件完整。';
});
