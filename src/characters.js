// The same painted surface is used by the model viewer and the full-resolution game pass.
function illustrateStudent(T, model, key) {
  const uniforms={
    pageSize:{value:new T.Vector2(1,1)}, pageDpr:{value:1},
    harbourDepth:{value:null}, useHarbourDepth:{value:0}, pageFade:{value:0}, pageHurt:{value:0},
    penLight:{value:new T.Vector3(-.40,.63,.68).normalize()}, localShade:{value:0},
    railLight:{value:0},railCentre:{value:new T.Vector3()},
    hitFlash:{value:0},rimTint:{value:new T.Color(1,.96,.9)},rimPower:{value:.24}
  };
  const depthDecl='uniform vec2 pageSize; uniform sampler2D harbourDepth; uniform float useHarbourDepth, pageFade, pageHurt, hitFlash;\n';
  const depthTest='if(useHarbourDepth>.5 && gl_FragCoord.z>texture2D(harbourDepth,gl_FragCoord.xy/pageSize).r+.00009) discard;\n';
  const finish='gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(1.,.72,.75),pageHurt*.65);gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.9,.88),hitFlash*.6);gl_FragColor.rgb*=1.-pageFade;\n';
  const kindOf=name=>/halo/i.test(name)?'halo':/eyemouth|eyebrow|mouth/i.test(name)?'eyes':
    /face/i.test(name)?'face':/hair/i.test(name)?'hair':/weapon/i.test(name)?'metal':'cloth';
  const pigments={
    eyes:'',halo:'outgoingLight+=.035*sqrt(max(outgoingLight,vec3(0.)));',
    face:'outgoingLight*=mix(vec3(.94,.916,.935),vec3(1.015,1.,.99),smoothstep(-.5,.13,ndl));',
    hair:`float sideLight=smoothstep(-.20,.09,ndl);
      float satin=exp(-pow((dot(n,normalize(vec3(-.20,.86,.45)))-.62)/.105,2.));
      float edge=pow(1.-abs(n.z),3.)*smoothstep(-.3,.5,ndl);
      outgoingLight*=mix(vec3(.64,.66,.78),vec3(1.0,.99,1.0),sideLight);
      outgoingLight+=sqrt(max(outgoingLight,vec3(.0)))*(.15*satin*sideLight+.12*edge);`,
    cloth:`outgoingLight*=mix(vec3(.70,.75,.86),vec3(1.015,1.01,1.0),smoothstep(-.25,.15,ndl));
      outgoingLight+=outgoingLight*.035*smoothstep(.6,.85,ndl);`,
    metal:`outgoingLight*=mix(vec3(.71,.77,.89),vec3(1.015),smoothstep(-.3,.08,ndl));
      outgoingLight+=vec3(.12,.15,.18)*pow(max(0.,dot(n,normalize(vec3(-.34,.53,.78)))),20.);`
  };
  const paints=new Map(), outlines=new Map(), toOutline=[];
  function paint(source) {
    if(paints.has(source))return paints.get(source);
    const kind=kindOf(source.name);
    if(source.map){source.map.anisotropy=4;source.map.needsUpdate=true;}
    const mat=new T.MeshBasicMaterial({name:source.name,map:source.map,color:source.color,
      side:source.side,transparent:source.transparent,opacity:source.opacity,alphaTest:source.alphaTest,
      depthWrite:source.depthWrite,toneMapped:false,fog:false});
    const arcLit=key==='Arisu'&&['metal','cloth','hair','face'].includes(kind);
    const emitter=arcLit&&/weapon.glow/i.test(source.name);
    mat.customProgramCacheKey=()=>'student-color-v3-'+kind+(arcLit?(emitter?'_emit':'_arc'):'');
    const rimCode=kind==='eyes'||kind==='halo'?'':`
      float rimF=pow(1.-clamp(n.z,0.,1.),3.1);
      float rimSide=smoothstep(-.4,.6,dot(normalize(n.xy+vec2(1e-4)),normalize(penLight.xy+vec2(1e-4))));
      outgoingLight+=rimTint*rimF*rimSide*rimPower*${kind==='face'?'.45':'1.'}*(1.-.5*localShade);`+
      (kind==='cloth'||kind==='metal'?'\noutgoingLight*=mix(.87,1.,smoothstep(-.95,.3,n.y));':'');
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='varying vec3 studentNormal;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n#ifdef USE_SKINNING\nstudentNormal=normalize(transformedNormal);\n#else\nstudentNormal=normalize(normalMatrix*normal);\n#endif');
      shader.fragmentShader=depthDecl+'varying vec3 studentNormal;uniform vec3 penLight,rimTint;uniform float localShade,rimPower;\n'+shader.fragmentShader
        .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+depthTest)
        .replace('#include <opaque_fragment>','vec3 n=normalize(studentNormal);float ndl=dot(n,penLight);\n'+pigments[kind]+rimCode+
          '\noutgoingLight*=mix(vec3(1.),vec3(.81,.86,.94),localShade);\n#include <opaque_fragment>')
        .replace('#include <colorspace_fragment>','#include <colorspace_fragment>\n'+finish);
      if(arcLit){
        shader.vertexShader='varying vec3 railView;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nrailView=mvPosition.xyz;');
        shader.fragmentShader='uniform float railLight; uniform vec3 railCentre; varying vec3 railView;\n'+shader.fragmentShader
          .replace('#include <opaque_fragment>',`vec3 toward=railCentre-railView;
            float bounce=(1.-smoothstep(.08,1.58,length(toward)))*(.28+.72*max(0.,dot(n,normalize(toward+vec3(.0001)))));
            outgoingLight+=railLight*bounce*vec3(.018,.25,.46);
            `+(emitter?'outgoingLight+=railLight*vec3(.045,.62,1.06);':'')+'\n#include <opaque_fragment>');
      }
    };
    paints.set(source,mat);return mat;
  }
  // Weld only the normals used to extrude the ink across UV seams. The original vertices,
  // UVs, normals, morph deltas and bone weights continue to drive the painted surface.
  function inkNormals(geo) {
    if(geo.hasAttribute('inkNormal'))return;
    const p=geo.attributes.position,n=geo.attributes.normal,indices=new Array(p.count),sum=new Map();
    const temp=new T.Vector3(),out=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const key=Math.round(p.getX(i)*1e5)+','+Math.round(p.getY(i)*1e5)+','+Math.round(p.getZ(i)*1e5);
      let joined=sum.get(key);if(!joined){joined=new T.Vector3();sum.set(key,joined);}
      joined.add(temp.fromBufferAttribute(n,i));indices[i]=joined;
    }
    for(const v of sum.values())v.normalize();
    for(let i=0;i<p.count;i++)indices[i].toArray(out,i*3);
    geo.setAttribute('inkNormal',new T.BufferAttribute(out,3));
  }
  function ink(kind){
    if(outlines.has(kind))return outlines.get(kind);
    const hairInk={Hoshino:0x9a627e,Shiroko:0x556780,Aru:0x884852};
    const color=kind==='hair'?(hairInk[key]??0x554e68):kind==='face'?0xa57578:0x333347;
    const width=kind==='hair'?1.22:kind==='face'?.84:1.03;
    const mat=new T.MeshBasicMaterial({name:'轮廓 '+kind,color,side:T.BackSide,toneMapped:false,fog:false});
    mat.customProgramCacheKey=()=>'student-ink-v3-'+kind;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='attribute vec3 inkNormal; uniform vec2 pageSize; uniform float pageDpr;\n'+shader.vertexShader
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=inkNormal;')
        .replace('#include <project_vertex>',`#include <project_vertex>
        vec2 n2=-transformedNormal.xy*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*pageSize;
        vec2 edge=n2/max(length(n2),.0001);
        gl_Position.xy+=edge*${(2*width).toFixed(2)}*pageDpr*gl_Position.w/pageSize;
        gl_Position.z+=.000035*gl_Position.w;`);
      shader.fragmentShader=depthDecl+shader.fragmentShader
        .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+depthTest)
        .replace('#include <colorspace_fragment>','#include <colorspace_fragment>\n'+finish);
    };
    outlines.set(kind,mat);return mat;
  }
  model.traverse(node=>{
    if(!node.isMesh)return;
    node.frustumCulled=false;node.castShadow=false;
    if(/dron/i.test(node.name)||(key==='Hoshino'&&/shield/i.test(node.name)))node.visible=false;
    node.material=Array.isArray(node.material)?node.material.map(paint):paint(node.material);
    if(!node.visible||!node.isSkinnedMesh||Array.isArray(node.material))return;
    const kind=kindOf(node.material.name);
    if(['face','hair','cloth','metal'].includes(kind))toOutline.push([node,kind]);
  });
  for(const [node,kind] of toOutline){
    inkNormals(node.geometry);
    const contour=new T.SkinnedMesh(node.geometry,ink(kind));
    contour.name=node.name+'_ink';contour.frustumCulled=false;contour.userData.paperInk=true;
    contour.bind(node.skeleton,node.bindMatrix);contour.morphTargetInfluences=node.morphTargetInfluences;
    contour.morphTargetDictionary=node.morphTargetDictionary;node.add(contour);
  }
  const localKey=new T.Vector3();
  const surface=(renderer,depth=null,post=null,camera=null,sun=null,shade=0,energy=0,source=null)=>{
    renderer.getDrawingBufferSize(uniforms.pageSize.value);
    uniforms.pageDpr.value=Math.max(.85,Math.min(2.5,renderer.getPixelRatio()));
    uniforms.harbourDepth.value=depth;uniforms.useHarbourDepth.value=depth?1:0;
    uniforms.pageFade.value=post?.fade||0;uniforms.pageHurt.value=post?.damage||0;
    uniforms.railLight.value=energy;
    if(energy&&source&&camera)uniforms.railCentre.value.copy(source).applyMatrix4(camera.matrixWorldInverse);
    const keyLight=uniforms.penLight.value.set(-.40,.63,.68);
    if(camera&&sun)keyLight.addScaledVector(localKey.copy(sun).transformDirection(camera.matrixWorldInverse),.52);
    keyLight.normalize();uniforms.localShade.value=shade;
  };
  surface.flash=v=>{uniforms.hitFlash.value=Math.max(0,Math.min(1,v));};
  surface.rim=(color,power=.26)=>{uniforms.rimTint.value.set(color);uniforms.rimPower.value=power;};
  return surface;
}

function studentContactShadow(T){
  const c=document.createElement('canvas');c.width=c.height=64;
  const p=c.getContext('2d'),g=p.createRadialGradient(32,32,0,32,32,31);
  g.addColorStop(0,'rgba(38,48,78,.42)');g.addColorStop(.53,'rgba(54,58,91,.22)');g.addColorStop(1,'rgba(68,65,96,0)');
  p.fillStyle=g;p.fillRect(0,0,64,64);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2});
  const mesh=new T.Mesh(new T.PlaneGeometry(1.24,.85),mat);mesh.rotation.x=-Math.PI/2;return mesh;
}

// Times are pose phases. The controller supplies the entire travel of the capsule.
// Pelvis height, sole lift and stride are expressed in units of each student's leg length.
const harborJumpKeys=[
  // time, hip, sole lifts L/R, forward reach L/R, toe pitches L/R, lean, nod, carry pitch, hair trail
  [0,    .76, 0,    0,    .10,-.10,   0,  0,  9, -2, -.8, 1],
  [.085, .94, .018, .035, .09,-.12,  -9,-13,  5,  1,  1,  2],
  [.20,  .91, .16,  .10,  .15,-.16, -12,-16,  4,  2,  3,  7],
  [.35,  .85, .35,  .20,  .27,-.19,  -6,-13,  6,  1,  4, 12],
  [.46,  .84, .38,  .21,  .28,-.17,   2, -8,  7,  0,  4, 14],
  [.61,  .87, .18,  .14,  .18,-.09,   8, -1,  5, -2,  2, 10],
  [.72,  .91, .035, .055, .12,-.08,   6,  2,  4, -2,  0,  5],
  [.76,  .91, 0,    .016, .11,-.10,   3,  1,  4, -1, -1,  2],
  [.80,  .82, 0,    0,    .11,-.10,   0,  0,  7,  2, -2,  0],
  [.855, .69, 0,    0,    .11,-.10,   0,  0, 11,  3, -3, -1],
  [.92,  .76, 0,    0,    .11,-.10,   0,  0,  8, -1,  1,  3],
  [1,    .88, 0,    0,    .11,-.10,   0,  0,  5,  0,  0,  1]
];
const jumpContact=.76,jumpRelease=.855,jumpRecovery=.205;

function jumpKeyAt(time){
  const keys=harborJumpKeys;
  let i=0;while(i<keys.length-2&&keys[i+1][0]<time)i++;
  const a=keys[i],b=keys[i+1],span=b[0]-a[0],t=(time-a[0])/span;
  function slope(n,col){
    if(n===0||n===keys.length-1)return 0;
    const lo=keys[n-1],mid=keys[n],hi=keys[n+1];
    const before=(mid[col]-lo[col])/(mid[0]-lo[0]),after=(hi[col]-mid[col])/(hi[0]-mid[0]);
    return before*after<=0?0:2*before*after/(before+after);
  }
  return a.slice(1).map((v,k)=>{
    const j=k+1,t2=t*t,t3=t2*t;
    return (2*t3-3*t2+1)*v+(t3-2*t2+t)*span*slope(i,j)
      +(-2*t3+3*t2)*b[j]+(t3-t2)*span*slope(i+1,j);
  });
}

function makeHarborJump(T,root,mixer,clips,find,soleProbes,key){
  const v=()=>new T.Vector3(),q=()=>new T.Quaternion(),pos=bone=>bone.getWorldPosition(v());
  const worldQ=bone=>bone.getWorldQuaternion(q()),rad=T.MathUtils.degToRad;
  const right=v().set(1,0,0),up=v().set(0,1,0),downstage=v().set(0,0,-1);
  const master=find('Bip001'),pelvis=find('Bip001 Pelvis'),head=find('Bip001 Head'),spine=find('Bip001 Spine');
  const gear=master.children.filter(b=>/^Bip001_Weapon(?:_[RL])?$/.test(b.name));
  const hair=head.children.filter(b=>/^bone_(?:hair|tail|ribbon)_/i.test(b.name)&&!/^bone_hair_f/i.test(b.name));
  const frontHem=root.getObjectsByProperty('isBone',true).filter(b=>/^bone_skirtF0?0$/i.test(b.name));
  function setWorldQ(bone,rotation){
    bone.quaternion.copy(worldQ(bone.parent).invert()).multiply(rotation);
    bone.updateWorldMatrix(false,true);
  }
  function frame(axis,lateral){
    const y=axis.clone().normalize();
    const x=lateral.clone().addScaledVector(y,-lateral.dot(y)).normalize();
    return q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,v().crossVectors(x,y)));
  }
  // The unanimated rig supplies the anatomical twist axes and the tread of each shoe.
  root.updateMatrixWorld(true);
  const legs=['L','R'].map((side,i)=>{
    const thigh=find('Bip001 '+side+' Thigh'),shin=find('Bip001 '+side+' Calf'),foot=find('Bip001 '+side+' Foot'),toe=find('Bip001 '+side+' Toe0');
    const A=pos(thigh),B=pos(shin),C=pos(foot),D=pos(toe);
    const ref=(bone,dir)=>frame(dir,right).invert().multiply(worldQ(bone));
    const footQ=worldQ(foot),shoe=[],local=footQ.clone().invert(),sample=v();
    for(const {mesh,indices} of soleProbes)for(const n of indices){
      const joint=mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(n)];
      if(!joint.name.includes('_'+side+'_'))continue;
      mesh.getVertexPosition(n,sample).applyMatrix4(mesh.matrixWorld);
      shoe.push(sample.clone().sub(C).applyQuaternion(local));
    }
    const dir=D.clone().sub(C),neutralYaw=Math.atan2(-dir.x,-dir.z),sign=i===0?-1:1;
    return {thigh,shin,foot,toe,sign,shoe,upper:A.distanceTo(B),lower:B.distanceTo(C),
      thighRef:ref(thigh,B.clone().sub(A)),shinRef:ref(shin,C.clone().sub(B)),
      soleQ:q().setFromAxisAngle(up,-neutralYaw-sign*rad(5)).multiply(footQ),toeNeutral:toe.quaternion.clone()};
  });
  const length=legs.reduce((s,l)=>s+l.upper+l.lower,0)/2;
  const carry=clips.get(key==='Hibiki'?'Move_Ing':'Normal_Idle'),at=carry.duration*(key==='Hibiki'?.31:.12);
  const action=mixer.clipAction(carry);action.play();mixer.setTime(at);root.updateMatrixWorld(true);
  const bones=[master,spine,head,...gear,...hair,...frontHem,...legs.flatMap(l=>[l.thigh,l.shin,l.foot,l.toe])];
  const rest=bones.map(b=>[b,b.position.clone(),b.quaternion.clone()]);
  const restore=()=>{for(const [bone,p,r] of rest){bone.position.copy(p);bone.quaternion.copy(r);}root.updateMatrixWorld(true);};
  const baseUpright=pos(head).sub(pos(pelvis)).normalize(),baseQ=worldQ(master);
  const channels=[...[master,...gear].map(bone=>({bone,field:'position'})),...bones.map(bone=>({bone,field:'quaternion'}))];
  for(const ch of channels)ch.values=[];
  const times=[];
  // Insert the authored extrema explicitly, including both ground contacts.
  const stamps=[...new Set([...harborJumpKeys.map(k=>k[0]),...Array.from({length:41},(_,i)=>i/40)])].sort((a,b)=>a-b);
  for(const t of stamps){
    restore();
    const [height,liftL,liftR,strideL,strideR,pitchL,pitchR,lean,nod,carryPitch,trail]=jumpKeyAt(t);
    const desired=v().set(0,Math.cos(rad(lean)),-Math.sin(rad(lean)));
    setWorldQ(master,q().setFromUnitVectors(baseUpright,desired).multiply(baseQ));
    const center=pos(pelvis),jointY=(pos(legs[0].thigh).y+pos(legs[1].thigh).y)*.5;
    const ankles=legs.map((l,i)=>{
      const footQ=q().setFromAxisAngle(right,rad(i?pitchR:pitchL)).multiply(l.soleQ);
      const lowest=l.shoe.length?Math.min(...l.shoe.map(p=>p.clone().applyQuaternion(footQ).y)):-.15*length;
      return {footQ,p:v().set(l.sign*length*.245,-lowest+length*(i?liftR:liftL),-length*(i?strideR:strideL)),pad:-lowest};
    });
    const support=(ankles[0].pad+ankles[1].pad)*.5;
    const shift=v().set(-center.x,support+length*height-jointY,-center.z);
    master.position.copy(master.parent.worldToLocal(pos(master).add(shift)));master.updateWorldMatrix(false,true);
    legs.forEach((l,i)=>{
      const hip=pos(l.thigh),ankle=ankles[i],axis=ankle.p.clone().sub(hip);
      const distance=T.MathUtils.clamp(axis.length(),Math.abs(l.upper-l.lower)+.001,l.upper+l.lower-.001);axis.normalize();
      const pole=downstage.clone();pole.x=l.sign*.15;pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const along=(l.upper*l.upper-l.lower*l.lower+distance*distance)/(2*distance);
      const knee=hip.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l.upper*l.upper-along*along)));
      const lateral=v().crossVectors(pole,axis).normalize();if(lateral.dot(right)<0)lateral.negate();
      setWorldQ(l.thigh,frame(knee.clone().sub(hip),lateral).multiply(l.thighRef));
      setWorldQ(l.shin,frame(ankle.p.clone().sub(pos(l.shin)),lateral).multiply(l.shinRef));
      setWorldQ(l.foot,ankle.footQ);l.toe.quaternion.copy(l.toeNeutral);
    });
    const shoulder=q().setFromAxisAngle(right,rad(carryPitch)),pivot=pos(spine);
    setWorldQ(spine,shoulder.clone().multiply(worldQ(spine)));
    for(const prop of gear){
      const target=pos(prop).sub(pivot).applyQuaternion(shoulder).add(pivot);
      prop.position.copy(prop.parent.worldToLocal(target));
      setWorldQ(prop,shoulder.clone().multiply(worldQ(prop)));
    }
    setWorldQ(head,q().setFromAxisAngle(right,rad(nod-carryPitch*.65)).multiply(worldQ(head)));
    for(const strand of hair)setWorldQ(strand,q().setFromAxisAngle(right,-rad(trail)).multiply(worldQ(strand)));
    for(const hem of frontHem)setWorldQ(hem,q().setFromAxisAngle(right,rad(5+liftL*40)).multiply(worldQ(hem)));
    times.push(t);
    for(const ch of channels){
      const value=ch.bone[ch.field].toArray(),arr=ch.values,n=arr.length;
      if(value.length===4&&n&&value.reduce((s,x,i)=>s+x*arr[n-4+i],0)<0)for(let i=0;i<4;i++)value[i]*=-1;
      arr.push(...value);
    }
  }
  restore();mixer.stopAllAction();root.updateMatrixWorld(true);
  const tracks=channels.map(ch=>{
    const Type=ch.field==='position'?T.VectorKeyframeTrack:T.QuaternionKeyframeTrack;
    return new Type(ch.bone.name+'.'+ch.field,times,ch.values);
  });
  const keyed=new Set(tracks.map(track=>track.name));
  // Bake the native grip, equipment switches and finger pose into the new clip.
  for(const track of carry.tracks){
    if(!keyed.has(track.name))tracks.push(new track.constructor(track.name,[0],track.createInterpolant().evaluate(at).slice()));
  }
  return new T.AnimationClip('Harbor_Jump',1,tracks);
}

/* The browser receives the original mesh, texture atlas, skin weights and joint hierarchy. */
function makeStudentRig(T, gltf, key) {
  const root=new T.Group(), oriented=new T.Group(), model=gltf.scene;
  root.name='出击成员 '+key;
  root.add(oriented); oriented.add(model);
  const prepareSurface=illustrateStudent(T,model,key);
  const mixer=new T.AnimationMixer(model);
  const clips=new Map(gltf.animations.map(a=>[a.name,a]));
  const find=name=>model.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));
  const muzzle=find('fire_01'), grip=find('Bip001_Weapon')||find('Bip001_Weapon_R');
  const secondMuzzle=find('second_fire_01'), leftGrip=find('Bip001_Weapon_L');
  if(!muzzle||!grip) throw new Error('模型缺少武器挂点');
  const measurePose=(name,t=0)=>{
    mixer.stopAllAction(); const a=mixer.clipAction(clips.get(name)); a.play(); mixer.setTime(t);
    root.updateMatrixWorld(true);
  };
  // The source locomotion faces +Z. A pitched prop can point in an entirely different direction.
  oriented.rotation.y=Math.PI;
  root.updateMatrixWorld(true);
  if(key!=='Nonomi')measurePose('Formation_Idle',.02);
  const box=new T.Box3();
  model.traverse(n=>{
    if(!n.isSkinnedMesh || n.userData.paperInk || !/body|hair/i.test(n.name+' '+n.material.name))return;
    n.skeleton.update();n.computeBoundingBox();
    box.union(n.boundingBox.clone().applyMatrix4(n.matrixWorld));
  });
  if(box.isEmpty()||box.max.y-box.min.y<.3) box.setFromObject(model,true);
  const scale=1.61/(box.max.y-box.min.y);
  oriented.scale.setScalar(scale);
  const restHeight=-box.min.y*scale;
  oriented.position.y=restHeight;
  root.updateMatrixWorld(true);
  // Sample the underside and edges of both shoes in the character's own skinned mesh.
  // The landing pass evaluates only these support vertices as the ankle turns.
  const soleProbes=[],sample=new T.Vector3();
  const directions=[];
  for(const y of [-1,0,1]){
    for(const x of [-1,0,1])for(const z of [-1,0,1]){
      if(x||y||z)directions.push([x,y,z]);
      if(y===1&&(x||z))directions.push([.65*x,y,.65*z]);
    }
  }
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||mesh.userData.paperInk||!/body/i.test(mesh.material.name))return;
    const attributes=mesh.geometry.attributes;
    const best=new Map();
    for(let i=0;i<attributes.position.count;i++){
      const bone=mesh.skeleton.bones[attributes.skinIndex.getX(i)];
      if(!/_(?:Foot|Toe0)$/.test(bone.name))continue;
      mesh.getVertexPosition(i,sample).applyMatrix4(mesh.matrixWorld);
      if(!best.has(bone))best.set(bone,directions.map(()=>({value:Infinity,index:-1})));
      const record=best.get(bone);
      directions.forEach(([x,y,z],k)=>{
        const h=sample.y*y+sample.x*x+sample.z*z;
        if(h<record[k].value){record[k].value=h;record[k].index=i;}
      });
    }
    const indices=new Set([...best.values()].flat().map(v=>v.index));
    if(indices.size)soleProbes.push({mesh,indices});
  });
  let floorLift=0;
  mixer.stopAllAction();
  const contact=[];
  if(key!=='Hibiki'&&clips.has('Normal_Attack_Ing')){
    measurePose('Normal_Attack_Ing',0);
    for(const side of ['L','R']){
      const palm=find('Bip001 '+side+' Hand');
      if(!palm)continue;
      const home=grip.worldToLocal(palm.getWorldPosition(new T.Vector3()));
      const follows=side==='L'&&['Chise','Hoshino','Misaki','Arisu','Megu'].includes(key);
      const strength=follows?.22:['Yuuka','Shiroko','Nonomi'].includes(key)?.97:.8;
      contact.push({palm,home,strength,rest:new T.Vector3(),fit:new T.Vector3()});
    }
    mixer.stopAllAction();root.updateMatrixWorld(true);
  }
  const jump=makeHarborJump(T,root,mixer,clips,find,soleProbes,key);clips.set(jump.name,jump);
  const clipsByLayer=new Map();
  const hips=find('Bip001 Pelvis'),reference=new T.Object3D();reference.name='UpperPosePelvis';
  const upperRoot=new Map(),upperNodes=[hips.parent.parent,hips.parent,hips];
  let refParent=upperNodes[0].parent;
  for(const bone of upperNodes){
    const twin=bone===hips?reference:new T.Object3D();
    if(bone!==hips)twin.name='UpperPose_'+bone.name;
    twin.position.copy(bone.position);twin.quaternion.copy(bone.quaternion);twin.scale.copy(bone.scale);
    refParent.add(twin);refParent=twin;upperRoot.set(bone.name,twin);
  }
  const portraitCorrection=new T.Matrix4(),afterSpine=new T.Matrix4();
  const deltaUpper=new T.Quaternion(),hipFrame=new T.Quaternion();
  const lower=track=>/^(Bip001[.]|Bip001_(?:(?:L|R)_(?:Thigh|Calf|Foot|Toe)[^.]*)[.]|Bip001_Pelvis[.]|bone_root[.])/.test(track.name);
  for(const clip of clips.values()){
    for(const layer of ['upper','lower']){
      const tracks=clip.tracks.filter(track=>lower(track)===(layer==='lower'));
      if(layer==='upper'){
        // Equipment is a sibling of the hips, whereas the student's hands descend from the hips.
        // Retain the upper clip's authored hip transform as a reference through crossfades.
        for(const track of clip.tracks){
          const dot=track.name.indexOf('.'),twin=upperRoot.get(track.name.slice(0,dot));
          if(!twin)continue;
          const copy=track.clone();copy.name=twin.name+track.name.slice(dot);tracks.push(copy);
        }
      }
      if(tracks.length) clipsByLayer.set(clip.name+'/'+layer,new T.AnimationClip(clip.name+'/'+layer,clip.duration,tracks));
    }
  }
  const current={upper:null,lower:null};
  function setLayer(layer,name,rate=1,restart=false,phase=null,recovering=false) {
    const clip=clipsByLayer.get(name+'/'+layer)||clipsByLayer.get('Normal_Idle/'+layer);
    const next=mixer.clipAction(clip),prev=current[layer];
    // Keep the final pose until the rig is reset at the new spawn point.
    // Reapplying paused, restart or a weapon's phase here would rewind the fall.
    if(clip.name==='Vital_Death/'+layer){
      if(prev===next)return next;
      next.setLoop(T.LoopOnce,1);
      next.clampWhenFinished=true;
      rate=1;
      phase=null;
    }
    if(prev!==next) {
      const releasing=recovering&&prev?.getClip().name==='Harbor_Jump/'+layer;
      const fade=releasing?(1-jumpRelease)*jumpRecovery/(1-jumpContact):.085;
      if(releasing){
        prev.paused=false;prev.clampWhenFinished=true;
        prev.setLoop(T.LoopOnce,1).setEffectiveTimeScale((1-jumpContact)/jumpRecovery);
      }
      if(prev)prev.fadeOut(fade);
      next.reset().setEffectiveWeight(1).play(); if(prev)next.fadeIn(fade); current[layer]=next;
    }else if(restart)next.reset().setEffectiveWeight(1).play();
    next.paused=phase!==null;
    if(phase!==null)next.time=Math.min(Math.max(0,phase)*clip.duration,Math.max(0,clip.duration-.00001));
    next.setEffectiveTimeScale(rate);
    return next;
  }
  const spine=find('Bip001 Spine'),spineQ=new T.Quaternion();
  const grips=[grip,leftGrip].filter(Boolean).map(bone=>({bone,q:new T.Quaternion(),p:new T.Vector3()}));
  const axisR=new T.Vector3(),pivot=new T.Vector3(),point=new T.Vector3();
  const pitchQ=new T.Quaternion(),parentQ=new T.Quaternion(),worldQ=new T.Quaternion();
  const relativeQ=new T.Quaternion(),inverseRef=new T.Quaternion();
  let adjusted=false;
  function tilt(bone) {
    bone.getWorldQuaternion(worldQ);bone.parent.getWorldQuaternion(parentQ).invert();
    bone.quaternion.copy(parentQ).multiply(pitchQ).multiply(worldQ);
  }
  function restore(){
    if(adjusted){
      spine.quaternion.copy(spineQ);
      for(const j of contact)j.palm.position.copy(j.rest);
      for(const {bone,q,p} of grips){bone.quaternion.copy(q);bone.position.copy(p);}
      adjusted=false;
    }
  }
  function upperRotation(q){
    pitchQ.copy(q);
    spine.getWorldPosition(pivot);
    for(const {bone} of grips){
      bone.getWorldPosition(point).sub(pivot).applyQuaternion(pitchQ).add(pivot);
      bone.parent.worldToLocal(point);bone.position.copy(point);tilt(bone);
    }
    tilt(spine);root.updateMatrixWorld(true);
  }
  function phaseFor(name,opt){
    if(opt.eyeUpper&&name!==opt.eyeUpper)return name==='Harbor_Jump'?opt.jumpPhase??null:null;
    return name==='Harbor_Jump'&&opt.jumpPhase!=null?T.MathUtils.clamp(opt.jumpPhase,0,1):opt.clipPhase??null;
  }
  function pose(lowerName,upperName,dt,opt={}) {
    restore();
    // Megu's first-person left arm gets its own clock. Keep the upper body at
    // the normal holding pose, preserving locomotion and third-person clips.
    if(key==='Megu'&&opt.eyeUpper==='Normal_Reload'){
      // After a camera cut, never crossfade the full-body turn into the new shot.
      if(current.upper?.getClip().name==='Normal_Reload/upper'){
        current.upper.stop();current.upper=null;
        if(current.lower?.getClip().name==='Normal_Reload/lower'){
          current.lower.stop();current.lower=null;
        }
      }
      if(lowerName===upperName)lowerName='Normal_Attack_Ing';
      upperName='Normal_Attack_Ing';
      opt={...opt,eyeUpper:upperName,clipPhase:0};
    }
    oriented.position.y=restHeight;
    const whole=lowerName===upperName;
    const legRate=opt.legRate??1,armRate=whole?legRate:opt.armRate??1;
    const recovering=opt.jumpPhase!=null&&opt.jumpPhase>=jumpRelease;
    const legs=setLayer('lower',lowerName,legRate,whole&&opt.restart,phaseFor(lowerName,opt),recovering);
    const arms=setLayer('upper',upperName,armRate,opt.restart||false,phaseFor(upperName,opt),recovering);
    if(whole){
      if(opt.eyeUpper&&opt.clipPhase==null)legs.time=arms.time;
      else arms.time=legs.time;
    }
    mixer.update(dt);
    spineQ.copy(spine.quaternion);
    for(const {bone,q,p} of grips){q.copy(bone.quaternion);p.copy(bone.position);}
    adjusted=true;
    relativeQ.copy(hips.quaternion).multiply(inverseRef.copy(reference.quaternion).invert());
    for(const {bone} of grips){
      if(bone.parent!==hips.parent)continue;
      bone.position.sub(reference.position).applyQuaternion(relativeQ).add(hips.position);
      bone.quaternion.premultiply(relativeQ);
    }
    root.updateMatrixWorld(true);
    for(const j of contact){
      const {palm,fit,home,rest}=j;rest.copy(palm.position);
      // Limit the correction to small authored drift during a held pose. All release gestures stay free.
      if(upperName!=='Normal_Attack_Ing'||!opt.alignUpper)continue;
      fit.copy(home).applyMatrix4(grip.matrixWorld);
      const separation=point.setFromMatrixPosition(palm.matrixWorld).distanceTo(fit);
      if(separation>.031)continue;
      const weight=j.strength*(1-T.MathUtils.smoothstep(separation,.009,.031));
      palm.parent.worldToLocal(fit);palm.position.lerp(fit,weight);palm.updateMatrixWorld(true);
    }
    portraitCorrection.identity();
    if(spine&&opt.alignUpper){
      // Both views share the spine pivot. Keep the animated hips for foot contact.
      if(opt.eyeUpper)portraitCorrection.multiplyMatrices(reference.matrixWorld,spine.matrix);
      reference.getWorldQuaternion(deltaUpper);
      hips.getWorldQuaternion(hipFrame);
      deltaUpper.multiply(hipFrame.invert()).normalize();
      if(Math.abs(deltaUpper.w)<.999999999999)upperRotation(deltaUpper);
    }
    if(spine&&opt.pitch&&Math.abs(opt.pitch)>.002){
      root.getWorldQuaternion(worldQ);axisR.set(1,0,0).applyQuaternion(worldQ);
      pitchQ.setFromAxisAngle(axisR,T.MathUtils.clamp(opt.pitch,-1.05,1.05));
      upperRotation(pitchQ);
    }
    if(spine&&opt.roll&&Math.abs(opt.roll)>.002){
      root.getWorldQuaternion(worldQ);axisR.set(0,0,1).applyQuaternion(worldQ);
      upperRotation(pitchQ.setFromAxisAngle(axisR,T.MathUtils.clamp(opt.roll,-.5,.5)));
    }
    floorLift*=Math.exp(-dt*24);
    if(Number.isFinite(opt.floorGap)){
      const floorY=root.matrixWorld.elements[13]-opt.floorGap;
      for(const {mesh,indices} of soleProbes){
        for(const i of indices){
          mesh.getVertexPosition(i,sample).applyMatrix4(mesh.matrixWorld);
          floorLift=Math.max(floorLift,floorY-sample.y);
        }
      }
    }
    if(floorLift>.0005){oriented.position.y+=floorLift;root.updateMatrixWorld(true);}
    if(whole&&(lowerName==='Move_Ing'||lowerName==='Harbor_Jump')&&Number.isFinite(opt.floorGap)){
      const minTipY=root.matrixWorld.elements[13]-opt.floorGap+.025;
      muzzle.getWorldPosition(point);
      if(point.y<minTipY){
        spine.getWorldPosition(pivot);point.sub(pivot);
        const radius=point.length(),horizontal=Math.hypot(point.x,point.z);
        if(radius>.01&&horizontal>.01){
          const current=Math.atan2(point.y,horizontal);
          const target=Math.asin(T.MathUtils.clamp((minTipY-pivot.y)/radius,-1,1));
          axisR.set(-point.z,0,point.x).normalize();
          upperRotation(pitchQ.setFromAxisAngle(axisR,T.MathUtils.clamp(target-current,0,.55)));
        }
      }
    }
    if(spine&&opt.eyeUpper&&opt.alignUpper){
      // Remove translation and foot support lift after the final pose, once for all near meshes.
      portraitCorrection.multiply(afterSpine.copy(spine.matrixWorld).invert());
    }
  }
  const barrel=new T.Vector3(),wanted=new T.Vector3(),correction=new T.Quaternion(),identity=new T.Quaternion();
  function faceEmitterAt(target){
    const origin=muzzle.getWorldPosition(point);
    barrel.subVectors(origin,grip.getWorldPosition(pivot)).normalize();wanted.subVectors(target,origin).normalize();
    if(wanted.lengthSq()<.9||barrel.lengthSq()<.9)return;
    correction.setFromUnitVectors(barrel,wanted);
    const angle=identity.angleTo(correction);
    if(angle>.68)correction.slerp(identity,1-.68/angle);
    upperRotation(correction);
  }
  pose('Normal_Idle','Normal_Idle',.1);
  return {key,root,mixer,clips,muzzle,secondMuzzle,grip,pose,scale,portraitCorrection,oriented,prepareSurface,faceEmitterAt,head:find('Bip001 Head'),
    get motion(){return [current.lower?.getClip().name,current.upper?.getClip().name];},
    reset(){restore();floorLift=0;mixer.stopAllAction();current.upper=current.lower=null;pose('Normal_Idle','Normal_Idle',.06);}
  };
}
