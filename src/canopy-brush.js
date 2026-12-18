// Each ellipse runs along a visible side branch, from its fork into its leaves.
// Coordinates and radii are in the shared 1618 × 972 artwork.
const brushWidth = 1618, brushHeight = 972;
function normalizeBrushBranches(raw) {
  return raw.map(([pivot, crown, radius]) => {
    const dx = crown[0] - pivot[0], dy = crown[1] - pivot[1];
    const length = Math.hypot(dx, dy);
    return { pivot, crown, radius, axis: [dx / length, dy / length] };
  });
}
const mapleBrushBranches = normalizeBrushBranches([
  [[530,467], [262,426], [208,66]],  // Far gold spray
  [[921,220], [640,249], [245,74]],  // Upper gold spray
  [[838,341], [545,421], [257,69]],  // Middle orange spray
  [[680,600], [342,615], [255,67]],  // Left red spray
  [[875,555], [585,700], [251,67]],  // Lower left fork
  [[982,610], [763,738], [196,76]],  // Lowest red spray
  [[1224,372], [1048,548], [214,83]], // Lower right fork
  [[1362,183], [1403,316], [131,83]], // Right red spray
  [[1244,125], [1007,132], [218,83]], // Upper orange spray
]);
const brushMaxBend = .073;

function brushRegion(branch, x, y) {
  const dx=x-branch.crown[0], dy=y-branch.crown[1];
  const [a,b]=branch.axis;
  return Math.hypot((a*dx+b*dy)/branch.radius[0],(a*dy-b*dx)/branch.radius[1]);
}

function branchBrushGLSL(branches = mapleBrushBranches) {
  const vec = ([x,y]) => `vec2(${x.toFixed(5)},${y.toFixed(5)})`;
  const size = vec([brushWidth,brushHeight]);
  const expressions = branches.map(({pivot,crown,radius,axis},i) => `
  moveBranch(point,${vec(pivot)},${vec(crown)},${vec(radius)},${vec(axis)},u_branches[${Math.floor(i/3)}][${i%3}],offset,coverage);`).join('');
  const shedExpressions = branches.map(({crown,radius,axis},i) => `
  accumShed(point,${vec(crown)},${vec(radius)},${vec(axis)},u_snowShed[${Math.floor(i/3)}][${i%3}],shed);`).join('');
  return `
uniform vec3 u_branches[${Math.ceil(branches.length/3)}];
uniform vec3 u_snowShed[${Math.ceil(branches.length/3)}];
uniform float u_brushing;
void moveBranch(vec2 point,vec2 pivot,vec2 crown,vec2 radius,vec2 axis,float angle,inout vec2 offset,inout float coverage){
  if(abs(angle)<.0001)return;
  vec2 p=point-crown;
  vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))/radius;
  float weight=1.0-smoothstep(.29,1.0,length(q));
  if(weight<=0.0)return;
  vec2 arm=point-pivot;
  float c=cos(angle),s=sin(angle);
  vec2 turn=vec2((1.0-c)*arm.x-s*arm.y,s*arm.x+(1.0-c)*arm.y);
  // Preserve the small rotation at the fork and cap the texture travel at
  // the edge where a spray blends back into the stationary painting.
  vec2 stretch=turn/(.34*radius.y);
  offset+=turn*(weight*inversesqrt(1.0+dot(stretch,stretch)));
  coverage+=weight;
}
void accumShed(vec2 point,vec2 crown,vec2 radius,vec2 axis,float amount,inout float shed){
  if(amount<.002)return;
  vec2 p=point-crown;
  vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))/(radius*1.08);
  float w=1.0-smoothstep(.22,1.0,length(q));
  shed=max(shed,w*amount);
}
float branchSnowShed(vec2 uv){
  vec2 point=uv*${size};
  float shed=0.;
  ${shedExpressions}
  return clamp(shed,0.,1.);
}
vec2 branchPush(vec2 uv){
  vec2 point=uv*${size};
  vec2 offset=vec2(0.);
  float coverage=0.;
  ${expressions}
  return offset/(${size}*max(1.0,coverage));
}`;
}

function createCanopyBrush(foregroundCount, initialBranches = mapleBrushBranches) {
  let branches = initialBranches;
  let freqScale = 1;
  const springs = Array.from({length:9+foregroundCount},(_,index) => ({
    angle:0, velocity:0, frequency:index<9 ? 6.5+index%4*.38 : 7.2+index%3*.45
  }));
  const angles = new Float32Array(springs.length);
  const paintedAngles = new Float32Array(9);
  const snowShed = new Float32Array(9);
  const snowBursts = [];
  let lastSnowBurst = -Infinity;
  let previous;
  let active = false, painted = false;
  let lastRelease = -Infinity;
  let bendingWork = 0;
  let lastHit = -Infinity;
  let lastBranch = -1;
  let queuedRelease;

  function branchAt(u, v) {
    let best = 1, winner = -1;
    branches.forEach((branch,index) => {
      const distance=brushRegion(branch,u*brushWidth,v*brushHeight);
      if(distance<best){
        best=distance;
        winner=index;
      }
    });
    return winner;
  }

  function move(x, y, time, scene, hit, foregroundHit, recordSnow = false) {
    const old = previous;
    if (old && time-old.time<=150 && Math.hypot(x-old.x,y-old.y)<1.5) return false;
    previous = { x, y, time };
    if (!old || time - old.time > 150) return false;
    const dx = x - old.x, dy = y - old.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 145 || Math.min(y, old.y) > scene.y + scene.height + 14) return false;

    const steps = Math.ceil(distance / 5);
    let contact;
    for (let step = steps; step >= 1; step--) {
      const u = (mix(old.x, x, step / steps) - scene.x) / scene.w;
      const v = (mix(old.y, y, step / steps) - scene.y) / scene.h;
      const sprite=foregroundHit?.(u,v);
      if(sprite){
        contact={u,v,...sprite};
        break;
      }
      const [bx,by]=offset(u,v);
      const tx=u-bx, ty=v-by;
      const index=branchAt(tx,ty);
      if(index>=0 && hit(tx,ty)){
        contact={u:tx,v:ty,index,pivot:branches[index].pivot};
        break;
      }
    }
    if (!contact) return false;

    const {u,v,index,pivot}=contact;
    const armX=u*brushWidth-pivot[0], armY=v*brushHeight-pivot[1];
    const leverage=Math.max(18,Math.hypot(armX,armY));
    // Leaf drag adds a small sideways bend on strokes along the twig.
    const torque=(armX*dy-armY*dx)/(leverage*distance) - .24*dx/distance;
    const speed=distance/Math.max(time-old.time,9);
    const sprite=index>=branches.length;
    const strokeWidth=sprite?Math.max(13,scene.w*.047):Math.max(28,scene.w*.105);
    const sweep=clamp(distance/strokeWidth,0,.86);
    const impulse=2.05*torque*sweep*(.49+.51*smooth(speed/1.1));
    const spring=springs[index];
    spring.velocity=clamp(spring.velocity+impulse,-.79,.79);

    // Record per-branch snow-shedding impulse and burst site when brushing snowy boughs.
    if (recordSnow) {
      const shedIdx=index<branches.length?index:branchAt(u,v);
      const shake=clamp(Math.abs(impulse)*1.55+sweep*.28,0,.92);
      if(shedIdx>=0&&shake>.08){
        snowShed[shedIdx]=clamp(snowShed[shedIdx]+shake*.58,0,.92);
        if(shake>.16&&time-lastSnowBurst>110){
          const dtMs=Math.max(time-old.time,12);
          snowBursts.push({u,v,vx:clamp(dx/dtMs*38,-95,95),vy:clamp(dy/dtMs*32,-55,85),power:shake});
          if(snowBursts.length>12)snowBursts.shift();
          lastSnowBurst=time;
        }
      }
    }

    const elapsed=time-lastHit;
    bendingWork=(index===lastBranch&&elapsed<245 ? bendingWork*Math.exp(-elapsed/480) : 0) +
      sweep*smooth((speed-.32)/.76);
    lastHit=time;
    lastBranch=index;
    if (bendingWork > .89 && time - lastRelease > 2700) {
      queuedRelease = { u, v, index, direction: dx / distance, time: time + 105 };
      lastRelease = time;
      bendingWork = 0;
    }
    active = true;
    return true;
  }

  function step(dt) {
    active = painted = false;
    springs.forEach((spring, index) => {
      const f = spring.frequency;
      spring.velocity -= (spring.angle * f * f + spring.velocity * 1.32 * f) * dt;
      const limit=index<branches.length ? brushMaxBend : .19;
      const next = spring.angle + spring.velocity * dt;
      spring.angle = clamp(next,-limit,limit);
      if (next !== spring.angle) spring.velocity = 0;
      if (Math.abs(spring.angle) < .0001 && Math.abs(spring.velocity) < .0017) {
        spring.angle = spring.velocity = 0;
      }
      if (spring.angle || spring.velocity) active = true;
      if (spring.angle && index<branches.length) painted = true;
      angles[index] = spring.angle;
      if(index<branches.length)paintedAngles[index]=spring.angle;
    });
  }

  function offset(u, v) {
    if (!painted) return [0, 0];
    const px=u*brushWidth, py=v*brushHeight;
    let x=0,y=0,total=0;
    branches.forEach((branch,index)=>{
      const angle=angles[index];
      if(Math.abs(angle)<.0001)return;
      const weight=1-smooth((brushRegion(branch,px,py)-.29)/.71);
      if(weight<=0)return;
      const dx=px-branch.pivot[0],dy=py-branch.pivot[1];
      const c=Math.cos(angle),s=Math.sin(angle);
      const tx=(1-c)*dx-s*dy,ty=s*dx+(1-c)*dy;
      const scale=weight/Math.hypot(1,tx/(.34*branch.radius[1]),ty/(.34*branch.radius[1]));
      x+=tx*scale;
      y+=ty*scale;
      total+=weight;
    });
    const coverage=Math.max(1,total);
    return [x/(brushWidth*coverage),y/(brushHeight*coverage)];
  }

  // Invert the paint lookup for attachments, water outlets and fallen leaves.
  function position(u, v) {
    if (!painted) return [u, v];
    let x = u, y = v;
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = offset(x, y);
      x = u + dx;
      y = v + dy;
    }
    return [x, y];
  }

  function takeRelease(now) {
    if (!queuedRelease || now < queuedRelease.time) return;
    const release = queuedRelease;
    queuedRelease = undefined;
    return release;
  }

  function takeSnowBursts() {
    if (!snowBursts.length) return null;
    return snowBursts.splice(0, snowBursts.length);
  }

  function stepSnow(dt, refillRate = 1) {
    let hasShed = false;
    for (let i = 0; i < branches.length; i++) {
      if (snowShed[i] > 0) {
        snowShed[i] = Math.max(0, snowShed[i] - dt * .022 * refillRate);
        if (snowShed[i] > .002) hasShed = true;
        else snowShed[i] = 0;
      }
    }
    return hasShed;
  }

  function shedAt(u, v) {
    const px = u * brushWidth, py = v * brushHeight;
    let shed = 0;
    for (let i = 0; i < branches.length; i++) {
      const amount = snowShed[i];
      if (amount < .002) continue;
      const dist = brushRegion(branches[i], px, py) / 1.08;
      const w = 1 - smooth((dist - .22) / .78);
      if (w * amount > shed) shed = w * amount;
    }
    return clamp(shed, 0, 1);
  }

  function setTree(nextBranches, nextFreqScale = 1) {
    branches = nextBranches;
    freqScale = nextFreqScale;
    springs.forEach((spring, index) => {
      spring.frequency = (index < branches.length ? 6.5 + index % 4 * .38 : 7.2 + index % 3 * .45) * freqScale;
    });
    clear();
  }

  function clear() {
    for (const spring of springs) spring.angle = spring.velocity = 0;
    angles.fill(0);
    paintedAngles.fill(0);
    snowShed.fill(0);
    snowBursts.length = 0;
    previous = queuedRelease = undefined;
    bendingWork = 0;
    lastHit = lastRelease = lastSnowBurst = -Infinity;
    lastBranch = -1;
    active = painted = false;
  }

  return {
    move, step, stepSnow, clear, setTree, offset, position, angles, paintedAngles, snowShed, shedAt,
    branchAt, takeRelease, takeSnowBursts,
    get branchCount() { return branches.length; },
    forgetPointer() { previous = undefined; },
    get painted() { return painted; },
    get hasSnowShed() { return snowShed.some(v => v > .002); },
    get active() { return active || Boolean(queuedRelease); },
  };
}
