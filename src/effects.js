// World-space comic effects. The short-lived shots share geometry and shader programs.
function createHarborFireArt(G,stage){
  const T=G.THREE,quad=new T.PlaneGeometry(1,1),bursts=[];
  const group=new T.Group();group.name='街区火力绘制';stage.add(group);
  const depth={useDepth:{value:0},harborZ:{value:null},surfaceSize:{value:new T.Vector2(1,1)},sceneFade:{value:0}};
  const depthDecl='uniform sampler2D harborZ; uniform float useDepth,sceneFade; uniform vec2 surfaceSize;\n';
  const depthTest='if(useDepth>.5 && gl_FragCoord.z>texture2D(harborZ,gl_FragCoord.xy/surfaceSize).r+.000065) discard;';
  const spriteVertex=`
    varying vec2 v;
    void main(){
      v=uv*2.-1.;
      vec4 anchor=modelViewMatrix*vec4(0.,0.,0.,1.);
      anchor.xy+=position.xy*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*anchor;
    }`;
  const stampFragment=`
    varying vec2 v;
    uniform float kind,phase,power,clock;
    uniform vec3 tint;
    const float TAU=6.2831853;
    float band(float x,float width){return 1.-smoothstep(width*.35,width+fwidth(x),abs(x));}
    float star(vec2 p,float flare){
      return exp(-length(p)*4.)*(exp(-abs(p.x)*flare-abs(p.y)*3.)+exp(-abs(p.y)*flare-abs(p.x)*2.));
    }
    void main(){
      float r=length(v),a=atan(v.y,v.x+.00001),t=phase;
      float glow=0.,edge=0.,hot=0.,outline=0.;
      if(kind<.5){
        float orbit=.86-.22*power,angle=a+clock*(2.3+power);
        float arc=smoothstep(-.6,.35,cos(angle*3.));
        edge=band(r-orbit,.033)*arc+band(r-orbit+.10,.018)*(1.-arc);
        float sparks=pow(max(0.,cos((a-clock*.85)*6.)),16.);
        float inward=fract(clock*1.8+a/TAU*3.);
        hot=star(v,36.+25.*power)*(.32+.54*power)+sparks*band(r-.16-.67*inward,.12)*(1.-inward);
        float diamond=abs(v.x)+abs(v.y);
        edge+=band(diamond-.25-.035*sin(clock*9.),.022)*power;
        glow=exp(-r*r*12.)*(.35+.45*power);
        outline=band(r-orbit,.052)*arc;
      }else if(kind<2.5){
        float contact=step(1.5,kind),s=1.-pow(1.-t,2.);
        float rim=.15+s*(.78-.06*contact),angle=a+.23;
        float stagger=.82+.18*cos(floor((angle+3.15)*1.43)*4.1);
        float facets=smoothstep(.25,.89,cos(angle*(7.+contact*2.)));
        float shards=facets*band(r-(.26+.59*s)*stagger,.13*(1.-t)+.021);
        edge=band(r-rim,.023+.016*(1.-t))*(.4+.6*smoothstep(-.8,.6,cos(3.*angle-3.*t)));
        edge+=shards;
        hot=star(vec2(v.x*.75,v.y*1.25)/(1.-.50*t),26.)*(1.-t)*1.65+shards*.66;
        glow=exp(-r*r*(8.+10.*t))*(1.-t)*.85;
        outline=band(r-rim,.054)*(1.-t);
      }else{
        float s=1.-pow(1.-t,2.),segments=kind<3.5?6.:kind<4.5?9.:12.;
        float radial=.15+s*.75,theta=a+.28;
        float petal=pow(max(.0,cos(theta*segments)),kind<4.5?7.:15.);
        float shell=band(r-radial,.038)*(kind<3.5 ? .48+.52*step(-.25,cos(3.*theta)) : .66);
        edge=shell+band(r-radial*.75,.019)*petal;
        float speed=.85+.15*cos(floor((theta+3.15)*segments/TAU+.5)*2.4);
        float chips=petal*band(r-(.22+.65*s)*speed,.14*(1.-t)+.027);
        hot=star(v*(1.+t),33.)*(1.-t)*1.45+chips;
        glow=exp(-r*r*(9.+10.*t))*(1.-t)*.85;
        outline=band(r-radial,.057)*.75;
      }
      float fade=kind<.5?1.:1.-smoothstep(.48,1.,t);
      float weight=glow*.63+edge*.97+hot;
      float alpha=clamp((weight+outline*.47)*fade,0.,1.)*(1.-smoothstep(.95,1.,r));
      if(alpha<.009)discard;
      vec3 ink=kind<2.5?vec3(.035,.045,.30):tint*.18;
      vec3 col=mix(ink,tint*1.17,clamp(weight/(weight+outline*.8+.001),0.,1.));
      col=mix(col,vec3(2.1,2.12,2.2),clamp(hot*.93+glow*.24,0.,1.));
      gl_FragColor=vec4(col,alpha*(1.-sceneFade));
      #include <colorspace_fragment>
    }`;
  function material(vertexShader,fragmentShader,params){
    const uniforms={...depth};for(const key in params)uniforms[key]={value:params[key]};
    const fragment=depthDecl+fragmentShader.replace('void main(){','void main(){'+depthTest);
    return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:fragment,transparent:true,
      depthTest:true,depthWrite:false,toneMapped:false});
  }
  const cyan=0x58dfff;
  function stamp(name){
    const mat=material(spriteVertex,stampFragment,{kind:0,phase:0,power:0,clock:0,tint:new T.Color(cyan)});
    const obj=new T.Mesh(quad,mat);obj.name=name;obj.visible=false;obj.frustumCulled=false;obj.renderOrder=10;
    group.add(obj);return {obj,u:mat.uniforms,age:0,duration:0};
  }
  // ===== 爱丽丝 · 光之剑 v2：等离子光球、拖尾、电弧、法阵、超新星冲击 =====
  const noiseGLSL=`
    float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
  `;
  const upY=new T.Vector3(0,1,0),upZ=new T.Vector3(0,0,1),tmpV=new T.Vector3(),tmpDir=new T.Vector3();
  const clocked=[];
  function glowing(m){m.blending=T.AdditiveBlending;m.transparent=true;m.depthWrite=false;if(m.uniforms.clock)clocked.push(m.uniforms.clock);return m;}
  const meshVertex=`varying vec3 nView,local,eye;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);local=position;nView=normalMatrix*normal;eye=-p.xyz;gl_Position=projectionMatrix*p;}`;
  const planeVertex=`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  let sphereGeometry,plasmaPaint,tailPaint,tailGeometry,arcPaint;
  function novaMaterials(){
    if(plasmaPaint)return;
    sphereGeometry=new T.SphereGeometry(1,40,28);
    tailGeometry=new T.CylinderGeometry(1,.06,1,24,1,true);
    plasmaPaint=glowing(material(meshVertex,`varying vec3 nView,local,eye;uniform float clock,energy;`+noiseGLSL+`
      void main(){
        vec3 n=normalize(nView);float facing=clamp(dot(n,normalize(eye)),0.,1.);
        vec3 p=normalize(local);float t=clock;
        float f=fbm(p*2.6+vec3(0.,t*1.9,t*1.1));
        float f2=fbm(p*5.3-vec3(t*2.7,t*.6,0.));
        float veins=1.-smoothstep(0.,.05,abs(f-.52));
        float veins2=1.-smoothstep(0.,.035,abs(f2-.5));
        float core=pow(facing,2.2),rim=pow(1.-facing,1.6);
        vec3 col=vec3(.02,.22,.85)*(.2+1.25*rim)+vec3(.12,.68,1.1)*f2*core*1.15
          +vec3(.88,1.,1.)*(pow(core,3.)*(.75+.5*energy)+veins*(.3+.7*rim)*.95+veins2*.38*core);
        gl_FragColor=vec4(col*(1.-sceneFade),1.);
      }`,{clock:0,energy:1}));
    tailPaint=glowing(material(`varying vec2 vUv;varying float vFace;
      void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);
        vFace=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
      `varying vec2 vUv;varying float vFace;uniform float clock,gain;
      void main(){
        float along=vUv.y;
        float flow=.55+.45*sin(along*16.-clock*34.+vUv.x*12.566);
        float spiral=1.-smoothstep(.0,.16,abs(fract(vUv.x*2.+along*3.-clock*4.)-.5));
        float a=pow(along,1.7)*pow(vFace,1.35)*(flow*.8+spiral*.45)*gain;
        vec3 col=mix(vec3(.04,.38,1.05),vec3(.85,1.,1.1),pow(along,5.)*vFace)*a;
        gl_FragColor=vec4(col*(1.-sceneFade),1.);
      }`,{clock:0,gain:1}));
    tailPaint.side=T.DoubleSide;
    arcPaint=glowing(material(`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `uniform float gain;void main(){gl_FragColor=vec4(vec3(.55,.95,1.25)*gain*(1.-sceneFade),1.);}`,{gain:1}));
  }
  function glowMat(color,gain,streak){
    return glowing(material(spriteVertex,`varying vec2 v;uniform vec3 tint;uniform float gain,streak;
      void main(){
        float r=length(v);
        float g=exp(-r*r*6.)*.85+exp(-r*16.)*1.1;
        float s=streak*exp(-abs(v.y)*60.)*(1.-smoothstep(.15,1.,abs(v.x)));
        float st=streak*.45*exp(-abs(v.x)*70.)*(1.-smoothstep(.05,.6,abs(v.y)));
        float a=(g+s+st)*gain;
        if(a<.003)discard;
        vec3 col=mix(tint,vec3(1.),clamp(exp(-r*8.)*1.1+s*.45,0.,1.))*a;
        gl_FragColor=vec4(col*(1.-sceneFade),1.);
      }`,{tint:new T.Color(color),gain,streak}));
  }
  function sigilMat(color){
    return glowing(material(planeVertex,`varying vec2 v;uniform vec3 tint;uniform float gain,clock,spin;
      const float TAU=6.2831853;
      float band(float x,float w){return 1.-smoothstep(w*.4,w+fwidth(x)*1.5,abs(x));}
      void main(){
        float r=length(v),a=atan(v.y,v.x);
        float o=band(r-.94,.016);
        float d=band(r-.83,.024)*step(.42,fract(a*24./TAU+clock*spin));
        float i=band(r-.67,.011);
        float ticks=band(r-.755,.045)*step(.9,fract(a*8./TAU-clock*spin*.6));
        float hexa=band(max(abs(v.x)*.866+abs(v.y)*.5,abs(v.y))-.5,.012)*step(r,.62);
        float halo=exp(-pow((r-.83)/.11,2.))*.22;
        float m=(o+d+i*.8+ticks+hexa*.7+halo)*gain;
        if(m<.004)discard;
        gl_FragColor=vec4(mix(tint,vec3(1.),o*.45+d*.2)*m*(1.-sceneFade),1.);
      }`,{tint:new T.Color(color),gain:1,clock:0,spin:1}));
  }
  const planeGeometry=new T.PlaneGeometry(2,2);
  function makeArcs(){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(new Float32Array(5*7*2*3),3));
    const lines=new T.LineSegments(geo,arcPaint);lines.frustumCulled=false;lines.renderOrder=11;lines.userData.tick=-1;return lines;
  }
  function updateArcs(lines,reach){
    const tick=Math.floor(G.time.t*24);if(tick===lines.userData.tick)return;lines.userData.tick=tick;
    const arr=lines.geometry.attributes.position.array;let k=0;
    const a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3(),side=new T.Vector3();
    for(let arc=0;arc<5;arc++){
      a.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(.9);
      b.copy(a).add(tmpV.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(1.4)).setLength(reach*(.9+Math.random()*.6));
      p.copy(a);
      for(let s=1;s<=7;s++){
        q.lerpVectors(a,b,s/7);
        if(s<7)q.add(side.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(.38));
        arr[k++]=p.x;arr[k++]=p.y;arr[k++]=p.z;arr[k++]=q.x;arr[k++]=q.y;arr[k++]=q.z;p.copy(q);
      }
    }
    lines.geometry.attributes.position.needsUpdate=true;
  }
  function makeOrb(name='光球炮弹'){
    novaMaterials();
    const ball=new T.Group();ball.name=name;ball.visible=false;
    const core=new T.Mesh(sphereGeometry,plasmaPaint);core.renderOrder=9;
    const glow=new T.Mesh(quad,glowMat(0x3fb8ff,.85,.9));glow.scale.setScalar(6.2);
    const hot=new T.Mesh(quad,glowMat(0xc8f6ff,.9,0));hot.scale.setScalar(2.3);
    const tail=new T.Mesh(tailGeometry,tailPaint);tail.visible=false;tail.renderOrder=8;
    const arcs=makeArcs();
    for(const m of [glow,hot])Object.assign(m,{frustumCulled:false,renderOrder:10});
    tail.frustumCulled=false;
    ball.add(tail,core,glow,hot,arcs);ball.userData={core,glow,hot,tail,arcs};
    group.add(ball);return ball;
  }
  function orbFrame(ball,dir,power){
    const u=ball.userData,t=G.time.t;
    if(dir){
      const len=8+6*power;u.tail.visible=true;
      u.tail.quaternion.setFromUnitVectors(upY,dir);u.tail.scale.set(.95,len,.95);
      u.tail.position.copy(dir).multiplyScalar(-len*.5+.15);
    }else u.tail.visible=false;
    u.glow.scale.setScalar(6.2+.7*Math.sin(t*31)+.4*Math.sin(t*53));
    u.hot.scale.setScalar(2.2+.25*Math.sin(t*47));
    updateArcs(u.arcs,1.55+.5*power);
    u.arcs.visible=Math.random()<.85;
  }
  // charge: plasma seed, two counter-rotating sigils, flickering arcs
  let seed=null,sigils=null;
  function charging(at,power,dir){
    if(!at){if(seed){seed.visible=false;sigils.visible=false;}return;}
    if(!seed){
      seed=makeOrb('炮口 · 蓄能球');
      sigils=new T.Group();sigils.name='光之剑 · 法阵';
      for(const [color,spin] of [[0x5fd2ff,1],[0xa6f0ff,-1.6]]){
        const m=new T.Mesh(planeGeometry,sigilMat(color));m.material.uniforms.spin.value=spin;m.frustumCulled=false;m.renderOrder=7;sigils.add(m);
      }
      group.add(sigils);
    }
    if(!dir)dir=G.camera.getWorldDirection(tmpDir);
    const full=power>=1,pulse=full?1+.35*Math.sin(G.time.t*16):1;
    seed.position.copy(at);seed.scale.setScalar((.06+.21*power)*(full?1+.06*Math.sin(G.time.t*22):1));seed.visible=true;
    seed.userData.glow.material.uniforms.gain.value=(.45+.75*power)*pulse;
    seed.userData.glow.material.uniforms.streak.value=.3+1.1*power;
    plasmaPaint.uniforms.energy.value=power;
    orbFrame(seed,null,power);
    sigils.visible=power>.06;
    sigils.position.copy(at).addScaledVector(dir,.1);sigils.quaternion.setFromUnitVectors(upZ,dir);
    sigils.children.forEach((m,i)=>{
      const s=i?(.16+.26*power):(.24+.46*power);m.scale.setScalar(s);
      m.material.uniforms.gain.value=Math.min(1,power*1.6)*(i?.8:1)*pulse;
    });
  }
  // impact: expanding plasma shell, flash, ground-facing sigil
  const novas=[];
  function nova(at,normal,power,solid){
    novaMaterials();
    let item=novas.find(x=>x.age>=x.duration);
    if(!item){
      if(novas.length>=8)return;
      const shell=new T.Mesh(sphereGeometry,glowing(material(meshVertex,`varying vec3 nView,local,eye;uniform float phase,clock;`+noiseGLSL+`
        void main(){
          vec3 n=normalize(nView);float facing=clamp(dot(n,normalize(eye)),0.,1.);
          float rim=pow(1.-facing,2.3);float f=fbm(normalize(local)*4.2+clock*2.6);
          float fade=(1.-phase)*(1.-phase);
          float a=(rim*1.25+f*f*.9*rim+.06)*fade;
          vec3 col=mix(vec3(.06,.48,1.15),vec3(1.),clamp(rim*.35+(1.-phase)*.25,0.,1.))*a;
          gl_FragColor=vec4(col*(1.-sceneFade),1.);
        }`,{phase:0,clock:0})));
      const flash=new T.Mesh(quad,glowMat(0x7fe2ff,1,1.2));
      const sigil=new T.Mesh(planeGeometry,sigilMat(0x6fd8ff));
      for(const m of [shell,flash,sigil]){m.frustumCulled=false;m.renderOrder=10;group.add(m);m.visible=false;}
      item={shell,flash,sigil,age:1,duration:1};novas.push(item);
    }
    Object.assign(item,{age:0,duration:solid?.62:.48,power,solid});
    item.shell.position.copy(at);item.flash.position.copy(at);item.sigil.position.copy(at).addScaledVector(normal,.03);
    item.sigil.quaternion.setFromUnitVectors(upZ,normal);
    item.shell.visible=item.flash.visible=true;item.sigil.visible=!!solid;
  }
  function updateNovas(dt){
    for(const n of novas){
      if(n.age>=n.duration)continue;
      n.age+=dt;const t=Math.min(1,n.age/n.duration),e=1-Math.pow(1-t,3),p=n.power;
      if(t>=1){n.shell.visible=n.flash.visible=n.sigil.visible=false;continue;}
      n.shell.scale.setScalar(.25+(1.3+2.1*p)*e*(n.solid?1:.75));n.shell.material.uniforms.phase.value=t;
      n.flash.scale.setScalar((2.6+4.2*p)*(1-.35*t));n.flash.material.uniforms.gain.value=1.7*Math.pow(1-t,2.4);
      n.sigil.scale.setScalar(.3+(1.1+1.7*p)*e);n.sigil.material.uniforms.gain.value=(1-t)*(1-t)*1.2;
    }
  }
  // ===== v3 枪口火焰与命中星芒：白热核心 + 不规则尖刺 + 侧向火舌 =====
  const flashFrag=`varying vec2 v;uniform vec3 tint;uniform float phase,seed,petals,gain,sharp;
    float hsh(float n){return fract(sin(n*12.9898+seed*78.233)*43758.5453);}
    void main(){
      float r=length(v),a=atan(v.y,v.x)+seed*6.2831;
      float k=a*petals/6.2831853,id=floor(k+.5),f=k-id;
      float len=.42+.58*hsh(id);
      float petal=exp(-f*f*sharp/max(r,.04))*(1.-smoothstep(len*.45,len,r))*(.6+.4*hsh(id+3.));
      float core=exp(-r*r*38.)*1.5+exp(-r*8.)*.45;
      float t=1.-phase;
      float m=(petal+core)*t*t*gain;
      if(m<.004)discard;
      vec3 col=mix(tint,vec3(1.,.98,.92),clamp(core*.75+exp(-r*6.)*.5,0.,1.))*m;
      gl_FragColor=vec4(col*(1.-sceneFade),1.);
    }`;
  const tongueFrag=`varying vec2 v;uniform vec3 tint;uniform float phase,gain,seed;
    void main(){
      float along=v.y*.5+.5;
      float w=.12+.62*sin(min(1.,along*1.25)*3.1416)*(1.-.55*along);
      float flick=.75+.25*sin(along*22.+seed*40.);
      float m=exp(-pow(v.x/max(w,.02),2.)*2.6)*pow(1.-along,.65)*flick;
      float t=1.-phase;m*=t*t*gain;
      if(m<.004)discard;
      vec3 col=mix(tint,vec3(1.,.97,.88),clamp(exp(-v.x*v.x*30.)*(1.-along)*1.2,0.,1.))*m;
      gl_FragColor=vec4(col*(1.-sceneFade),1.);
    }`;
  const flashes=[],tongueGeo=new T.PlaneGeometry(2,2);
  function flash(at,dir,color,size,opt={}){
    let f=flashes.find(x=>x.age>=x.dur);
    if(!f){
      if(flashes.length>=16)return;
      const root=new T.Group();root.visible=false;group.add(root);
      const star=new T.Mesh(quad,glowing(material(spriteVertex,flashFrag,{tint:new T.Color(),phase:0,seed:0,petals:5,gain:1,sharp:40})));
      star.frustumCulled=false;star.renderOrder=12;root.add(star);
      const tongues=[];
      for(let i=0;i<2;i++){
        const m=new T.Mesh(tongueGeo,glowing(material(planeVertex,tongueFrag,{tint:new T.Color(),phase:0,gain:1,seed:0})));
        m.material.side=T.DoubleSide;m.frustumCulled=false;m.renderOrder=11;m.rotation.y=i*Math.PI/2;
        const holder=new T.Group();holder.add(m);root.add(holder);tongues.push(m);
      }
      f={root,star,tongues,age:1,dur:1};flashes.push(f);
    }
    f.age=0;f.dur=opt.life??.06;f.root.visible=true;f.root.position.copy(at);
    if(dir)f.root.quaternion.setFromUnitVectors(upY,dir);
    const su=f.star.material.uniforms;
    su.tint.value.setHex(color);su.seed.value=Math.random();su.petals.value=opt.petals??5;
    su.gain.value=opt.gain??1.1;su.sharp.value=opt.sharp??40;
    f.star.scale.setScalar(size*(.85+.3*Math.random()));
    const L=(opt.tongue??0)*size*(.8+.4*Math.random());
    for(const m of f.tongues){
      m.visible=L>0&&!!dir;m.material.uniforms.tint.value.setHex(color);m.material.uniforms.seed.value=Math.random();
      m.material.uniforms.gain.value=opt.gain??1.1;
      m.scale.set(size*.32,L/2,1);m.position.set(0,L/2,0);
    }
    f.side=opt.side||0;
  }
  function updateFlashes(dt){
    for(const f of flashes){
      if(f.age>=f.dur)continue;
      f.age+=dt;const t=Math.min(1,f.age/f.dur);
      if(t>=1){f.root.visible=false;continue;}
      f.star.material.uniforms.phase.value=t;
      for(const m of f.tongues)m.material.uniforms.phase.value=t;
    }
  }
  function burst(at,kind,color,size,duration,power=1){
    let item=bursts.find(f=>!f.obj.visible);
    if(!item){if(bursts.length>=14)return;item=stamp('火力 · 冲击');bursts.push(item);}
    item.age=0;item.duration=duration;
    item.u.kind.value=kind;item.u.phase.value=0;item.u.power.value=power;item.u.tint.value.setHex(color);
    item.obj.position.copy(at);item.obj.scale.setScalar(size);item.obj.visible=true;
  }
  function update(dt){
    for(const c of clocked)c.value=G.time.t;
    updateNovas(dt);updateFlashes(dt);
    for(const item of bursts){
      if(!item.obj.visible)continue;
      item.age+=dt;item.u.phase.value=Math.min(1,item.age/item.duration);
      if(item.age>=item.duration)item.obj.visible=false;
    }
  }
  return {charging,makeOrb,burst,update,nova,orbFrame,flash,
    prepare(renderer,texture,post){
      renderer.getDrawingBufferSize(depth.surfaceSize.value);depth.harborZ.value=texture;depth.useDepth.value=texture?1:0;
      depth.sceneFade.value=post?.fade||0;
    },
    clear(){charging(null);for(const item of bursts)item.obj.visible=false;
      for(const n of novas){n.age=n.duration;n.shell.visible=n.flash.visible=n.sigil.visible=false;}
      for(const f of flashes){f.age=f.dur;f.root.visible=false;}}
  };
}

// Sweep the round core over this frame, including the rounded edges of cover.
function createHarborOrbSweep(T,boxes,port){
  const axes=['x','y','z'],cuts=[],low=new T.Vector3(),high=new T.Vector3(),end=new T.Vector3(),center=new T.Vector3();
  const dock={min:new T.Vector3(-Infinity,-Infinity,-Infinity),max:new T.Vector3(port.quayX,port.groundY,Infinity)};
  const water={min:new T.Vector3(-Infinity,-Infinity,-Infinity),max:new T.Vector3(Infinity,port.seaY,Infinity)};
  function entry(from,dir,reach,radius,box){
    // Between face crossings the squared distance to the box is a single quadratic.
    cuts.length=0;cuts.push(0,reach);
    for(const axis of axes){
      if(dir[axis]===0)continue;
      const a=(box.min[axis]-from[axis])/dir[axis],b=(box.max[axis]-from[axis])/dir[axis];
      if(a>0&&a<reach)cuts.push(a);
      if(b>0&&b<reach)cuts.push(b);
    }
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const t=cuts[i-1],duration=cuts[i]-t;
      if(duration<=0)continue;
      let speedSq=0,dot=0,gap=-radius*radius;
      for(const axis of axes){
        const velocity=dir[axis],start=from[axis]+t*velocity,mid=start+.5*duration*velocity;
        if(mid>=box.min[axis]&&mid<=box.max[axis])continue;
        const offset=start-(mid<box.min[axis]?box.min[axis]:box.max[axis]);
        speedSq+=velocity*velocity;dot+=offset*velocity;gap+=offset*offset;
      }
      if(gap<=1e-8)return t;
      const disc=dot*dot-speedSq*gap;
      if(dot<0&&disc>=0){
        const hit=gap/(-dot+Math.sqrt(disc));
        if(hit<=duration+1e-8)return Math.min(reach,t+hit);
      }
    }
    return Infinity;
  }
  return function sweep(from,dir,reach,radius,hit){
    end.copy(from).addScaledVector(dir,reach);
    low.copy(from).min(end).addScalar(-radius);high.copy(from).max(end).addScalar(radius);
    let first=null,dist=reach;
    function consider(box){
      if(box.playerOnly||box.min.x>high.x||box.max.x<low.x||box.min.z>high.z||box.max.z<low.z||
         box.min.y>high.y||box.max.y<low.y||dist===0)return;
      const t=entry(from,dir,dist,radius,box);
      if(t<=dist){dist=t;first=box;}
    }
    consider(dock);consider(water);for(const box of boxes)consider(box);
    if(!first)return false;
    center.copy(from).addScaledVector(dir,dist);hit.dist=dist;
    hit.point.copy(center).clamp(first.min,first.max);hit.normal.subVectors(center,hit.point);
    if(hit.normal.lengthSq()<1e-9)hit.normal.copy(dir).negate();else hit.normal.normalize();
    return true;
  };
}

function createHarborOrbs(G,art,damage,juice={}){
  const T=G.THREE,shots=[],speed=21;
  const wall={dist:0,point:new T.Vector3(),normal:new T.Vector3()};
  const probe={dist:0,enemy:null,part:'body',point:new T.Vector3(),normal:new T.Vector3(),orbRadius:0};
  const flashAt=new T.Vector3();
  let lamp=null;
  function illuminate(shot){
    if(!shot){lamp?.release();lamp=null;return;}
    lamp??=G.render.lightPool?.acquire();
    if(!lamp)return;
    const light=lamp.light;light.position.copy(shot.mesh.position);light.color.setHex(0x65dbff);
    light.distance=3.2+2.2*shot.power;light.intensity=6+16*shot.power;
  }
  function fire(profile,from,dir,power){
    let shot=shots.find(s=>!s.mesh.visible);
    if(!shot){shot={mesh:art.makeOrb(),dir:new T.Vector3(),struck:new Map()};shots.push(shot);}
    shot.radius=.165+.25*power;shot.left=profile.range;shot.power=power;shot.damage=profile.damage*(.35+.65*power);
    shot.struck.clear();shot.dir.copy(dir);shot.mesh.position.copy(from);shot.mesh.scale.setScalar(shot.radius);
    shot.mesh.visible=true;G.combat.stats.shots++;
    art.nova(from,dir,.35+.45*power,false);
    G.render.lightPool?.flash(from,0x83eaff,10+power*30,4+power*3,.14);shot.wake=0;
    juice.release?.(from,dir,power);
  }
  function impact(at,normal,shot,solid){
    flashAt.copy(at).addScaledVector(normal,.035);
    const size=(solid?1.35:1.0)*(.67+.74*shot.power);
    art.nova(flashAt,normal,shot.power*(solid?1:.8),solid);
    juice.shatter?.(flashAt,normal,shot.power,solid);
    G.render.lightPool?.flash(flashAt.addScaledVector(normal,.20),0x68dfff,14+shot.power*36,4+shot.power*3,.2);
    if(solid)G.audio.play('student_orb_contact',{pos:at,gain:.32+.26*shot.power,jitter:.04});
  }
  function update(dt){
    if(dt<=0)return;
    let nearest=null,nearestSq=26*26;
    for(const shot of shots){
      if(!shot.mesh.visible)continue;
      const at=shot.mesh.position,dir=shot.dir,step=Math.min(shot.left,speed*dt);
      const blocked=G.physics.sweepOrb(at,dir,step,shot.radius,wall),reach=blocked?wall.dist:step;
      let hits=null;
      for(const enemy of G.enemies.list){
        const id=enemy.id??enemy;
        if(!enemy.alive||shot.struck.get(enemy)===id)continue;
        probe.enemy=null;probe.dist=Infinity;probe.part='body';probe.orbRadius=shot.radius;
        enemy._raycast(at,dir,reach,probe);
        if(!probe.enemy||(blocked&&probe.dist>=reach-.0001))continue;
        hits??=[];
        hits.push({enemy,id,dist:probe.dist,part:probe.part,normal:probe.normal.clone(),
          at:probe.point.clone().addScaledVector(probe.normal,-shot.radius)});
      }
      if(hits){
        hits.sort((a,b)=>a.dist-b.dist);
        if(!shot.struck.size)G.combat.stats.hits++;
        for(const hit of hits){
          shot.struck.set(hit.enemy,hit.id);damage(hit.enemy,hit.at,dir,shot.damage,hit.part);
          impact(hit.at,hit.normal,shot,false);
        }
      }
      at.addScaledVector(dir,reach);shot.left-=reach;
      if(blocked)impact(wall.point,wall.normal,shot,true);
      if(blocked||shot.left<=.00001)shot.mesh.visible=false;
      if(shot.mesh.visible){
        juice.trail?.(at,shot.radius,dt,shot.power);
        art.orbFrame(shot.mesh,dir,shot.power);
        shot.wake=(shot.wake||0)-dt;
        if(shot.wake<=0){shot.wake=.11;juice.wake?.(at,dir,shot.radius,shot.power);}
        const d=at.distanceToSquared(G.render.camera.position);
        if(d<nearestSq){nearestSq=d;nearest=shot;}
      }
    }
    illuminate(nearest);
  }
  return {fire,update,clear(){illuminate(null);for(const shot of shots){shot.mesh.visible=false;shot.struck.clear();}}};
}

function createTrainingEffects(G,opponent,actorStage){
  const T=G.THREE, world=new T.Group(), projectiles=[], particles=[], lines=[];
  world.name='演习弹与光迹';G.scene.add(world);
  const art=createHarborFireArt(G,actorStage);
  const orbs=createHarborOrbs(G,art,damage,{
    trail(at,r,dt,power){
      const n=Math.random()<dt*90?2:1;
      for(let i=0;i<n;i++){
        point.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(r*(.7+Math.random()*.5)).add(at);
        particle(point,normal.set((Math.random()-.5)*.6,(Math.random()-.2)*.6,(Math.random()-.5)*.6),Math.random()<.5?0x7fe9ff:0xd6fbff,r*.75,.015,.32+.2*Math.random(),{additive:true,drag:2,alpha:.9});
      }
    },
    release(at,dir,power){
      shock(at,0x8cecff,.9+1.6*power,.34,dir);
      shock(point.copy(at).addScaledVector(dir,.6),0xd8fbff,.5+.9*power,.24,dir);
      tracer(at,point.copy(at).addScaledVector(dir,9+7*power),0x6fe2ff,{beam:true,width:.04+.07*power,life:.17,core:0xeafdff});
      sparks(at,dir,0x9cefff,10+Math.round(14*power),8+7*power,.38);
      if(!opponent)G.player.addShake?.(.12+.28*power);
    },
    wake(at,dir,r,power){
      shock(point.copy(at).addScaledVector(dir,-r*1.2),0x6fdcff,r*(2.4+1.4*power),.3,dir);
    },
    shatter(at,n,power,solid){
      sparks(at,n,0x8cecff,14+Math.round(16*power),6+6*power,.5);
      sparks(at,n,0xffffff,6,3+3*power,.7);
      shock(point.copy(at).addScaledVector(n,.05),0x7fe4ff,1.2+2*power,.42,n);
      for(let i=0;i<8+8*power;i++){
        sparkVel.set(Math.random()-.5,Math.random()-.2,Math.random()-.5).normalize().multiplyScalar(.6+Math.random()*1.4).addScaledVector(n,.8);
        particle(at,sparkVel,0x9feeff,.07,.02,.9+Math.random()*.7,{additive:true,gravity:-.4,drag:1.2,alpha:1,glow:2.2});
      }
      if(solid)smoke(at,n,4,0xb9e4f0,.35,1.4,1.1);
    }
  });
  const smokeCanvas=document.createElement('canvas');smokeCanvas.width=smokeCanvas.height=96;
  {const s=smokeCanvas.getContext('2d');
   for(let i=0;i<14;i++){const x=48+(Math.random()-.5)*34,y=48+(Math.random()-.5)*34,r=16+Math.random()*20;
     const g=s.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,.34)');g.addColorStop(1,'rgba(255,255,255,0)');s.fillStyle=g;s.fillRect(0,0,96,96);}}
  const smokeTex=new T.CanvasTexture(smokeCanvas);smokeTex.colorSpace=T.SRGBColorSpace;
  let hum=null;
  let chargeLight=0,chargeClock=null;
  function charging(at,power=0,dir=null){
    art.charging(at,power,dir);
    if(!at)chargeClock=null;
    if(at){
      const cdt=chargeClock===null?0:Math.min(.05,Math.max(0,G.time.t-chargeClock));chargeClock=G.time.t;
      const rate=(18+55*power)*cdt;let n=Math.floor(rate)+(Math.random()<rate%1?1:0);
      while(n-->0){
        const r=.5+.7*Math.random()*(1-.4*power);
        point.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(r).add(at);
        const life=.16+.12*Math.random();
        particle(point,normal.subVectors(at,point).multiplyScalar(1/life),Math.random()<.6?0x7fe6ff:0xffffff,.035+.03*power,.01,life,{additive:true,alpha:1,glow:2.6});
      }
      chargeLight-=cdt;
      if(chargeLight<=0){chargeLight=.05;G.render.lightPool?.flash(at,0x66dcff,5+18*power,2.5+2.5*power,.07);}
    }
    if(!at){if(hum){hum.stop(.046);hum=null;}return;}
    if(!hum)hum=G.audio.loop?.('student_charge',{gain:.08,fade:19,bus:opponent?'world':'near',pos:opponent?at:undefined});
    if(hum){hum.setPitch(.78+1.05*power);hum.setGain((.12+.20*power)*(opponent?.78:1));if(opponent)hum.setPos(at);}
  }
  const unitY=new T.Vector3(0,1,0), down=new T.Vector3(0,-1,0);
  const delta=new T.Vector3(), travel=new T.Vector3(), point=new T.Vector3(), normal=new T.Vector3();
  const ring=new T.Mesh(new T.RingGeometry(.88,1,64),new T.MeshBasicMaterial({
    color:opponent?0xff7774:0xffd557,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false,toneMapped:false}));
  ring.rotation.x=-Math.PI/2;ring.visible=false;world.add(ring);
  const tip=new T.Mesh(new T.RingGeometry(.12,.19,40),ring.material);
  ring.add(tip);
  const orbGeometry=new T.IcosahedronGeometry(1,1);
  const lineGeometry=new T.CylinderGeometry(1,1,1,6);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=80;
  const ctx=canvas.getContext('2d'),glow=ctx.createRadialGradient(39,40,3,40,40,39);
  glow.addColorStop(0,'#fff');glow.addColorStop(.32,'#fffff2');glow.addColorStop(.55,'#fff8');
  glow.addColorStop(.72,'#fff5');glow.addColorStop(1,'#fff0');
  ctx.fillStyle=glow;ctx.fillRect(0,0,80,80);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const jet=new T.Group(),jetTime={value:0};jet.visible=false;world.add(jet);
  function plume(points,color,opacity){
    const geometry=new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),10);
    const mat=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
    mat.color.multiplyScalar(2.4);
    mat.onBeforeCompile=shader=>{
      shader.uniforms.jetTime=jetTime;
      shader.vertexShader='uniform float jetTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfloat t=position.y; transformed.xz*=1.+.14*sin(t*23.-jetTime*29.); transformed.x+=.043*t*sin(t*12.-jetTime*16.); transformed.z+=.036*t*sin(t*15.-jetTime*19.);');
    };
    const mesh=new T.Mesh(geometry,mat);jet.add(mesh);
  }
  plume([[.018,0],[.047,.15],[.070,.28],[.060,.40],[.105,.59],[.085,.74],[.106,.80],[0,1]],0xff9439,.64);
  plume([[.016,0],[.035,.12],[.044,.27],[.038,.39],[.060,.49],[0,.71]],0xffefaa,.91);
  let jetClock=0;
  function stream(from,axis,dt){
    if(!from){jet.visible=false;jetClock=0;return;}
    jetTime.value=G.time.t;
    const wave=.5+.5*Math.sin(G.time.t*45);
    const length=.84+.19*wave;
    const wall=G.physics.raycast(from,axis,length+2.65);
    const clear=wall?Math.max(0,wall.dist-.018):length+2.65;
    const reach=Math.min(length,clear);
    jet.visible=reach>.02;
    jet.position.copy(from);jet.quaternion.setFromUnitVectors(unitY,axis);
    const width=(.85+.19*wave)*Math.min(1,reach/.35);
    jet.scale.set(width,reach,width);
    jetClock-=dt;
    if(jetClock<=0&&reach>length*.85){
      jetClock=.044;
      point.copy(from).addScaledVector(axis,length*.72);
      particle(point,normal.copy(axis).multiplyScalar(16),0xffb84f,.16,.54,Math.min(.16,(clear-length*.72)/16));
      G.render.lightPool?.flash(from,0xff8a3a,16+10*wave,6,.07);
      for(let i=0;i<2;i++){
        sparkVel.copy(axis).multiplyScalar(6+Math.random()*7).add(normal.set((Math.random()-.5)*2.4,.6+Math.random()*1.6,(Math.random()-.5)*2.4));
        particle(point,sparkVel,Math.random()<.5?0xffd36a:0xff8a2e,.04+Math.random()*.03,.01,.45+Math.random()*.4,{additive:true,gravity:-2.2,drag:1.4,alpha:1,glow:2.6});
      }
    }
  }
  function particle(at,velocity,color,size,endSize,life,opt={}){
    let p=particles.find(v=>v.life<=0);
    if(!p){
      if(particles.length>=260)return;
      const mesh=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false,transparent:true,toneMapped:false}));
      world.add(mesh);p={mesh,vel:new T.Vector3(),life:0};particles.push(p);
    }
    Object.assign(p,{life,max:life,size,endSize,grav:opt.gravity||0,drag:opt.drag||0,alpha:opt.alpha??.88,spin:opt.spin||0});
    p.vel.copy(velocity);p.mesh.position.copy(at);
    const m=p.mesh.material;
    m.blending=opt.additive?T.AdditiveBlending:T.NormalBlending;m.map=opt.smoke?smokeTex:tex;
    m.rotation=opt.smoke?Math.random()*6.28:0;
    m.color.setHex(color);if(opt.additive)m.color.multiplyScalar(opt.glow??1.8);
    p.mesh.scale.setScalar(size);m.opacity=.95;p.mesh.visible=true;
  }
  // ---- v3：柔光弹迹（面向镜头的光带，近细远不消失，头亮尾淡）----
  const tracers=[],tracerA=new T.Vector3(),tracerB=new T.Vector3(),ribbonGeo=new T.PlaneGeometry(1,1,1,1);
  const ribbonVertex=`uniform vec3 pa,pb;uniform float width,minPx;varying float across,along;
    void main(){
      along=position.y+.5;across=position.x*2.;
      vec3 A=(viewMatrix*vec4(pa,1.)).xyz,B=(viewMatrix*vec4(pb,1.)).xyz;
      vec3 P=mix(A,B,along),d=B-A;
      d=length(d)>1e-5?normalize(d):vec3(0.,1.,0.);
      vec3 side=cross(d,normalize(P));side=length(side)>1e-5?normalize(side):vec3(1.,0.,0.);
      float w=max(width,-P.z*minPx);
      P+=side*position.x*2.*w;
      gl_Position=projectionMatrix*vec4(P,1.);
    }`;
  const ribbonFragment=`uniform vec3 glowColor,coreColor;uniform float opacity,taper;varying float across,along;
    void main(){
      float x=abs(across);
      float core=exp(-x*x*26.),glow=exp(-x*x*3.2)*.5;
      float a=mix(1.,pow(along,1.5),taper)*opacity;
      gl_FragColor=vec4((coreColor*core+glowColor*glow)*a,1.);
    }`;
  function tracer(a,b,color,opt={}){
    const dist=a.distanceTo(b);if(dist<.05)return;
    let tr=tracers.find(t=>t.life<=0);
    if(!tr){
      if(tracers.length>=72)return;
      const mat=new T.ShaderMaterial({vertexShader:ribbonVertex,fragmentShader:ribbonFragment,transparent:true,depthWrite:false,
        blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide,
        uniforms:{pa:{value:new T.Vector3()},pb:{value:new T.Vector3()},width:{value:.02},minPx:{value:.0018},
          glowColor:{value:new T.Color()},coreColor:{value:new T.Color()},opacity:{value:1},taper:{value:1}}});
      const mesh=new T.Mesh(ribbonGeo,mat);mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;world.add(mesh);
      tr={mesh,u:mat.uniforms,a:new T.Vector3(),b:new T.Vector3(),life:0};tracers.push(tr);
    }
    tr.a.copy(a);tr.b.copy(b);tr.dist=dist;tr.age=0;tr.beam=!!opt.beam;
    tr.speed=opt.speed??240;tr.len=opt.length??Math.min(5.5,dist*.55);tr.width=(opt.width??.011)*2.4;
    tr.life=tr.max=tr.beam?(opt.life??.34):dist/tr.speed+.07;
    tr.u.coreColor.value.setHex(opt.core??0xfff6e2).multiplyScalar(opt.coreGain??2.6);
    tr.u.glowColor.value.setHex(color).multiplyScalar(opt.glowGain??1.6);
    tr.u.taper.value=opt.taper??(tr.beam?.35:1);tr.u.minPx.value=opt.minPx??.0018;
    tr.mesh.visible=true;
  }
  function updateTracers(dt){
    for(const tr of tracers){
      if(tr.life<=0)continue;
      tr.age+=dt;tr.life-=dt;
      if(tr.life<=0){tr.mesh.visible=false;continue;}
      let fade,w=tr.width;
      if(tr.beam){
        fade=tr.life/tr.max;fade*=fade;tracerA.copy(tr.a);tracerB.copy(tr.b);w*=.45+.55*fade;
      }else{
        const head=Math.min(tr.dist,tr.age*tr.speed),tail=Math.max(0,head-tr.len);
        fade=head>=tr.dist?Math.max(0,tr.life/.07):1;
        tracerA.copy(tr.a).lerp(tr.b,tail/tr.dist);tracerB.copy(tr.a).lerp(tr.b,head/tr.dist);
      }
      tr.u.pa.value.copy(tracerA);tr.u.pb.value.copy(tracerB);tr.u.width.value=w;tr.u.opacity.value=fade;
    }
  }
  // ---- v3：弹孔（灼热边缘冷却成焦痕）与火球爆炸 ----
  const decals=[],decalGeo=new T.PlaneGeometry(1,1),decalAxis=new T.Vector3(0,0,1);
  const decalVertex=`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const decalFragment=`varying vec2 v;uniform float heat,fade,seed;uniform vec3 hotColor;
    void main(){
      float a=atan(v.y,v.x),r=length(v)*(1.+.18*sin(a*5.+seed*20.)+.1*sin(a*11.+seed*7.));
      float scorch=(1.-smoothstep(.25,1.,r))*.72;
      float hole=1.-smoothstep(.12,.24,r);
      float glow=exp(-r*r*7.)*heat;
      vec3 col=mix(vec3(.06,.055,.05),hotColor*3.,clamp(glow*1.4,0.,1.));
      col=mix(col,vec3(.01),hole*(1.-heat));
      float alpha=max(scorch,glow)*fade;
      if(alpha<.01)discard;
      gl_FragColor=vec4(col,alpha);
    }`;
  function decal(at,n,size,hot=0xff8a3a){
    if(!n)return;
    let d=decals.find(x=>x.life<=0);
    if(!d){
      if(decals.length<48){
        const mat=new T.ShaderMaterial({vertexShader:decalVertex,fragmentShader:decalFragment,transparent:true,depthWrite:false,toneMapped:false,
          polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
          uniforms:{heat:{value:1},fade:{value:1},seed:{value:0},hotColor:{value:new T.Color()}}});
        const mesh=new T.Mesh(decalGeo,mat);mesh.renderOrder=2;world.add(mesh);d={mesh,life:0};decals.push(d);
      }else d=decals.reduce((x,y)=>x.life<y.life?x:y);
    }
    Object.assign(d,{life:7,max:7});
    d.mesh.position.copy(at).addScaledVector(n,.012);d.mesh.quaternion.setFromUnitVectors(decalAxis,n);d.mesh.rotateZ(Math.random()*6.28);
    d.mesh.scale.setScalar(size);d.mesh.visible=true;
    const u=d.mesh.material.uniforms;u.heat.value=1;u.fade.value=1;u.seed.value=Math.random();u.hotColor.value.setHex(hot);
  }
  function updateDecals(dt){
    for(const d of decals){
      if(d.life<=0)continue;
      d.life-=dt;const age=d.max-d.life,u=d.mesh.material.uniforms;
      u.heat.value=Math.max(0,1-age/.9);u.fade.value=Math.min(1,d.life/1.2);
      if(d.life<=0)d.mesh.visible=false;
    }
  }
  const fireballs=[],fireGeo=new T.IcosahedronGeometry(1,4);
  const fireNoise=`
    float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float fn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float ffbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*fn(p);p=p*2.07+vec3(3.1,1.7,5.3);a*=.5;}return s;}`;
  function fireball(at,radius,tint){
    let f=fireballs.find(x=>x.life<=0);
    if(!f){
      if(fireballs.length>=5)return;
      const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
        uniforms:{phase:{value:0},clock:{value:0},seed:{value:0},tint:{value:new T.Color()}},
        vertexShader:`uniform float phase,clock,seed;varying vec3 lp;varying float facing;`+fireNoise+`
          void main(){
            vec3 p=position;float n=ffbm(p*1.9+seed+vec3(0.,-clock*1.6,0.));
            p*=1.+(n-.5)*(.55+.4*phase);p.y+=phase*.35*max(0.,p.y+.4);
            lp=position;vec4 mv=modelViewMatrix*vec4(p,1.);
            facing=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader:`uniform float phase,clock,seed;uniform vec3 tint;varying vec3 lp;varying float facing;`+fireNoise+`
          void main(){
            float n=ffbm(lp*2.8+seed-vec3(0.,clock*2.2,0.));
            float heat=clamp(1.15-phase*1.55+(n-.5)*1.1+facing*.45,0.,1.);
            vec3 fire=mix(vec3(1.,.28,.04),vec3(1.,.86,.5),smoothstep(.55,.95,heat))*(1.6+2.2*heat);
            fire=mix(fire,tint*2.4,.18);
            vec3 smoke=mix(vec3(.09,.085,.08),vec3(.32,.30,.28),n);
            vec3 col=mix(smoke,fire,smoothstep(.28,.6,heat));
            float alpha=(1.-smoothstep(.6,1.,phase))*(.35+.65*facing)*smoothstep(.12,.42,n+.15*facing);
            if(alpha<.01)discard;
            gl_FragColor=vec4(col,alpha);
          }`});
      const mesh=new T.Mesh(fireGeo,mat);mesh.renderOrder=5;mesh.visible=false;world.add(mesh);
      f={mesh,u:mat.uniforms,life:0,pos:new T.Vector3()};fireballs.push(f);
    }
    Object.assign(f,{life:1.05,max:1.05,radius});f.pos.copy(at);f.mesh.visible=true;
    f.u.seed.value=Math.random()*10;f.u.tint.value.setHex(tint);
  }
  function updateFireballs(dt){
    for(const f of fireballs){
      if(f.life<=0)continue;
      f.life-=dt;const t=1-Math.max(0,f.life/f.max),e=1-Math.pow(1-t,2.6);
      f.mesh.visible=f.life>0;f.u.phase.value=t;f.u.clock.value=G.time.t;
      f.mesh.scale.setScalar(f.radius*(.18+.42*e));f.mesh.position.copy(f.pos);f.mesh.position.y+=f.radius*.12*t;
    }
  }
  // ---- 升级版：火花 / 烟雾 / 冲击环 ----
  const sparkVel=new T.Vector3();
  function sparks(at,dir,color,count,speed=6,life=.32){
    for(let i=0;i<count;i++){
      sparkVel.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize();
      if(dir)sparkVel.addScaledVector(dir,1.25).normalize();
      sparkVel.multiplyScalar(speed*(.35+Math.random()*.9));
      particle(at,sparkVel,i%3?color:0xfff3d6,.055+Math.random()*.05,.01,life*(.55+Math.random()*.7),{additive:true,gravity:9,drag:2.2,alpha:1,glow:2.4});
    }
  }
  function smoke(at,dir,count,color,size,endSize,life){
    for(let i=0;i<count;i++){
      sparkVel.set((Math.random()-.5)*.9,.35+Math.random()*.6,(Math.random()-.5)*.9);
      if(dir)sparkVel.addScaledVector(dir,.8+Math.random());
      particle(at,sparkVel,color,size*(.7+Math.random()*.6),endSize*(.7+Math.random()*.6),life*(.7+Math.random()*.6),{smoke:true,drag:1.6,gravity:-.25,alpha:.62});
    }
  }
  const rings=[],ringGeo=new T.RingGeometry(.82,1,72),ringAxis=new T.Vector3(0,0,1);
  function shock(at,color,radius,life,facing=null){
    let r=rings.find(x=>x.life<=0);
    if(!r){
      if(rings.length>=10)return;
      const mesh=new T.Mesh(ringGeo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}));
      mesh.frustumCulled=false;world.add(mesh);r={mesh,life:0};rings.push(r);
    }
    Object.assign(r,{life,max:life,radius});r.mesh.position.copy(at);
    if(facing)r.mesh.quaternion.setFromUnitVectors(ringAxis,facing);else r.mesh.rotation.set(-Math.PI/2,0,0);
    r.mesh.material.color.setHex(color).multiplyScalar(2.2);r.mesh.visible=true;
  }
  function updateRings(dt){
    for(const r of rings){
      if(r.life<=0)continue;
      r.life-=dt;const t=1-Math.max(0,r.life/r.max),e=1-Math.pow(1-t,3);
      r.mesh.visible=r.life>0;r.mesh.scale.setScalar(.15+r.radius*e);r.mesh.material.opacity=(1-t)*(1-t)*.9;
    }
  }
  // ---- 升级版：伤害数字（仅玩家一方） ----
  const numbers=[],numberAt=new T.Vector3();
  let numberLayer=null;
  function number(enemy,where,amount,weak,killed){
    if(opponent||!(amount>0))return;
    if(!numberLayer){
      numberLayer=document.getElementById('dmg-layer');
      if(!numberLayer){numberLayer=document.createElement('div');numberLayer.id='dmg-layer';document.getElementById('app').appendChild(numberLayer);}
    }
    let n=numbers.find(x=>x.life>0&&x.enemy===enemy&&x.age<.38&&!x.killed);
    if(n){n.value+=amount;n.age=Math.min(n.age,.08);n.life=Math.max(n.life,.75);n.pop=1;n.pos.lerp(where,.3);}
    else{
      n=numbers.find(x=>x.life<=0);
      if(!n){if(numbers.length>=24)return;const el=document.createElement('b');numberLayer.appendChild(el);n={el,pos:new T.Vector3(),life:0};numbers.push(n);}
      Object.assign(n,{enemy,value:amount,age:0,life:.85,pop:1,drift:(Math.random()-.5)*36,killed:false});n.pos.copy(where);n.el.style.display='block';
    }
    n.weak=weak||n.weak;if(killed)n.killed=true;
    n.el.className=n.killed?'kill':n.weak?'crit':'';
    n.el.innerHTML=Math.round(n.value)+(n.killed?'<small>击倒</small>':'');
  }
  function updateNumbers(dt){
    if(!numberLayer)return;
    const w=numberLayer.clientWidth,h=numberLayer.clientHeight;
    for(const n of numbers){
      if(n.life<=0)continue;
      n.age+=dt;n.life-=dt;n.pop=Math.max(0,n.pop-dt*7);
      if(n.life<=0){n.el.style.display='none';continue;}
      numberAt.copy(n.pos).project(G.camera);
      if(numberAt.z>1){n.el.style.opacity='0';continue;}
      const x=(numberAt.x*.5+.5)*w+n.drift*n.age,y=(.5-numberAt.y*.5)*h-46*n.age-18;
      const s=1+.45*n.pop;
      n.el.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-50%) scale('+s.toFixed(3)+')';
      n.el.style.opacity=Math.min(1,n.life*3.2).toFixed(3);
    }
  }
  // ---- 升级版：枪口特效 ----
  const muzzleLight={SG:[60,9],AR:[34,7],SR:[70,12],HG:[30,6],SMG:[26,6],MG:[36,8],GL:[40,8],RL:[70,11],MT:[55,10],RG:[0,0],FT:[0,0]};
  const muzzleShape={
    AR:{size:.62,petals:4,tongue:1.5,sharp:46},SMG:{size:.46,petals:5,tongue:1.2,sharp:40},HG:{size:.42,petals:5,tongue:.9,sharp:36},
    MG:{size:.7,petals:4,tongue:1.7,sharp:50},SG:{size:1.15,petals:7,tongue:1.25,sharp:30,life:.08},SR:{size:1.05,petals:4,tongue:2.1,sharp:60,life:.09},
    GL:{size:.8,petals:6,tongue:.9,sharp:28,life:.08},RL:{size:1.2,petals:6,tongue:1.4,sharp:26,life:.11},MT:{size:1.0,petals:6,tongue:1.6,sharp:30,life:.1}};
  function muzzleFx(profile,at,dir){
    const code=profile.code,l=muzzleLight[code],shape=muzzleShape[code];
    if(shape){
      art.flash(at,dir,profile.flash,shape.size,{petals:shape.petals,tongue:shape.tongue,sharp:shape.sharp,life:shape.life??.055,gain:1.25});
      if(code==='SR'||code==='SG'){
        const sideDir=normal.crossVectors(dir,unitY);if(sideDir.lengthSq()<1e-4)sideDir.set(1,0,0);sideDir.normalize();
        art.flash(at,sideDir,profile.flash,shape.size*.45,{petals:3,tongue:1.2,sharp:50,life:.06,gain:.8});
        art.flash(at,sideDir.negate(),profile.flash,shape.size*.45,{petals:3,tongue:1.2,sharp:50,life:.06,gain:.8});
      }
    }
    if(l&&l[0])G.render.lightPool?.flash(at,profile.flash,l[0],l[1],code==='SR'||code==='RL'?.09:.055);
    if(code==='SG'){sparks(at,dir,0xffc56a,10,11,.18);smoke(at,dir,4,0xd9d6cf,.18,.9,.9);}
    else if(code==='SR'){sparks(at,dir,0xffb6c4,6,9,.16);smoke(at,dir,5,0xe6e2dc,.16,1.1,1.3);shock(at,0xffb2c0,.55,.18,dir);}
    else if(code==='RL'||code==='GL'||code==='MT'){smoke(at,dir,code==='RL'?7:4,0xd7d3cc,.22,1.3,1.2);sparks(at,dir,profile.flash,6,6,.22);}
    else if(code==='HG'){sparks(at,dir,0xffd892,3,7,.12);if(Math.random()<.5)smoke(at,dir,1,0xe6e2dc,.1,.5,.6);}
    else{sparks(at,dir,profile.flash,2,8,.1);if(Math.random()<.25)smoke(at,dir,1,0xe6e2dc,.1,.55,.6);}
  }
  // 命中：敌人 = 武器色星芒 + 白芯火花；场景 = 金色火花 + 尘雾 + 灼热弹孔
  function impact(at,n,profile,onEnemy,weak,pellet=0){
    const code=profile.code,big=code==='SR'?1:code==='SG'?.45:code==='MG'||code==='AR'?.6:.5;
    if(onEnemy){
      art.flash(at,null,weak?0xfff0a0:profile.flash,(.55+.9*big)*(weak?1.35:1),{petals:weak?8:6,sharp:70,life:.09+.05*big,gain:1.4});
      sparks(at,n,profile.flash,code==='SR'?18:code==='SG'?3:6,4+4*big,.3);
      sparks(at,n,0xffffff,code==='SR'?6:2,3+3*big,.22);
      if(code==='SR'){shock(at,profile.flash,1.1,.25,n);G.render.lightPool?.flash(at,profile.flash,24,4,.08);}
    }else{
      if(code==='SG'&&pellet%2)return decal(at,n,.09);
      art.flash(at,null,0xffc070,.32+.55*big,{petals:5,sharp:60,life:.07,gain:1});
      sparks(at,n,0xffd9a0,code==='SR'?12:4,3+4*big,.28);
      smoke(at,n,code==='SR'?4:1,0xcfc8bc,.12+.12*big,.55+.7*big,.8+.6*big);
      decal(at,n,code==='SR'?.34:code==='SG'?.1:.15);
    }
  }
  function landDust(at,power){
    for(let i=0;i<Math.round(5+8*power);i++){
      const a=Math.random()*6.28;
      particle(point.set(at.x+Math.cos(a)*.2,at.y+.05,at.z+Math.sin(a)*.2),
        normal.set(Math.cos(a)*(1.4+power*2),.25+Math.random()*.4,Math.sin(a)*(1.4+power*2)),0xcfc6b4,.18,.7+power*.5,.55+Math.random()*.3,{smoke:true,drag:3.5,alpha:.5});
    }
  }
  function stroke(a,b,color,radius,life){
    const length=delta.subVectors(b,a).length();if(length<.001)return;
    let line=lines.find(v=>v.life<=0);
    if(!line){
      if(lines.length>=60)return;
      const mesh=new T.Mesh(lineGeometry,new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}));
      world.add(mesh);line={mesh,life:0};lines.push(line);
    }
    Object.assign(line,{life,max:life});line.mesh.visible=true;line.mesh.material.color.setHex(color);
    line.mesh.material.opacity=1;line.mesh.position.addVectors(a,b).multiplyScalar(.5);
    line.mesh.quaternion.setFromUnitVectors(unitY,delta.multiplyScalar(1/length));line.mesh.scale.set(radius,length,radius);
  }
  function targetCenter(e,out){if(e.center)return e.center(out);out.copy(e.pos);if(e.type==='hound')out.y+=.55;return out;}
  function damage(e,where,dir,amount,part='body'){
    const weak=part==='weak',killed=e.damage(amount*(weak?2.2:1),where,dir,part)===true;
    number(e,where,amount*(weak?2.2:1),weak,killed);
    G.events.emit('player:hitEnemy',{enemy:e,part,killed,weak});
  }
  function blast(shell){
    const {mesh,profile}=shell,at=mesh.position,radius={GL:3.5,RL:5.1,MT:6.3}[profile.code];
    const style=profile.code==='GL'?3:profile.code==='RL'?4:5;
    G.fx.explosion(at,radius*(style===4?.19:.12));
    fireball(at,radius*(style===4?1.15:style===5?1.25:.95),profile.flash);
    art.flash(at,null,0xffe2b0,radius*.9,{petals:9,sharp:24,life:.16,gain:1.6});
    {const g=G.physics.raycast(point.copy(at).setY(at.y+.3),down,1.6);if(g)decal(g.point,unitY,radius*.65,0xff7a2a);}
    G.render.lightPool?.flash(point.copy(at).setY(at.y+.6),profile.flash,70+radius*12,radius*3.2,.24);
    shock(point.copy(at).setY(at.y+.06),profile.flash,radius*1.05,.55);
    shock(point.copy(at).setY(at.y+.09),0xfff1d0,radius*.6,.32);
    sparks(at,unitY,profile.flash,18+radius*3,8+radius*1.6,.75);
    sparks(at,unitY,0xffe6b0,10,5+radius,.5);
    smoke(at,unitY,6+Math.round(radius),0x6f6a64,.6,2.2+radius*.25,1.9);
    let hits=0;
    for(const enemy of G.enemies.list){
      if(!enemy.alive)continue;
      targetCenter(enemy,point);const d=point.distanceTo(at);
      if(d>radius||!G.physics.lineOfSight(at,point))continue;
      normal.subVectors(point,at).normalize();damage(enemy,point,normal,profile.damage*(1-.65*d/radius));hits++;
    }
    if(hits)G.combat.stats.hits++;
    mesh.visible=false;shell.active=false;
  }
  function mark(camera,eye,forward,range,selectedPoint){
    const obstacle=G.physics.raycast(camera.position,forward,range);
    const enemy=G.enemies.raycast(camera.position,forward,obstacle?.dist??range);
    if(enemy||obstacle)selectedPoint.copy((enemy||obstacle).point);
    else selectedPoint.copy(eye).addScaledVector(forward,T.MathUtils.clamp(25+forward.y*48,8,range*.85));
    if(obstacle&&!enemy)selectedPoint.addScaledVector(obstacle.normal,.16);
    point.copy(selectedPoint);point.y+=1.5;
    const ground=G.physics.raycast(point,down,90);
    if(ground)selectedPoint.copy(ground.point);
    selectedPoint.y+=.12;
  }
  function aimMarker(at,show){
    ring.visible=show;if(!show)return;
    ring.position.copy(at);ring.position.y+=.02;ring.scale.setScalar(1.55+.09*Math.sin(G.time.t*6));
  }
  function launch(profile,from,dir,target){
    const code=profile.code;let shell=projectiles.find(x=>!x.active);
    if(!shell){
      const mesh=new T.Mesh(orbGeometry,new T.MeshBasicMaterial({toneMapped:false}));
      const glow=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
      glow.scale.setScalar(5.5);mesh.add(glow);
      world.add(mesh);shell={mesh,glow,vel:new T.Vector3(),tail:new T.Vector3(),active:false};projectiles.push(shell);
    }
    shell.glow.material.color.setHex(profile.flash).multiplyScalar(2);
    const mesh=shell.mesh;mesh.visible=true;mesh.position.copy(from);
    mesh.material.color.setHex(profile.flash);mesh.scale.setScalar(code==='RL'?.18:.14);
    shell.active=true;shell.profile=profile;shell.age=0;shell.trail=0;shell.gravity=0;shell.tail.copy(from);
    if(code==='RL'){shell.life=profile.range/45;shell.vel.copy(dir).multiplyScalar(45);}
    else if(code==='MT'){
      shell.life=.98+Math.min(1.0,from.distanceTo(target)/70);shell.gravity=32;
      shell.vel.subVectors(target,from).multiplyScalar(1/shell.life);
      shell.vel.y+=.5*shell.gravity*shell.life;
    }else{
      const t=T.MathUtils.clamp(from.distanceTo(target)/23,.04,1.28);
      shell.gravity=17;shell.vel.copy(dir).multiplyScalar(23);shell.vel.y+=.5*shell.gravity*t;
      shell.life=3.2;
    }
    G.combat.stats.shots++;
  }
  function flame(profile,from,dir,focus){
    const span=focus>.5?.20:.30,range=profile.range;let hits=0;
    const right=new T.Vector3().crossVectors(dir,unitY).normalize(), up=new T.Vector3().crossVectors(right,dir);
    for(let i=0;i<7;i++){
      const angle=G.rng()*Math.PI*2,spread=span*Math.sqrt(G.rng());
      const beam=dir.clone().addScaledVector(right,Math.cos(angle)*spread).addScaledVector(up,Math.sin(angle)*spread).normalize();
      const max=G.physics.raycast(from,beam,range)?.dist??range;
      const life=Math.max(.012,max*(.70+.29*G.rng())/22);
      particle(from,beam.multiplyScalar(22),[0xff9136,0xffbd5d,0xff6626][i%3],.12,1.3+life*1.5,life,{additive:true,glow:1.5,alpha:.8});
    }
    if(Math.random()<.45){
      point.copy(from).addScaledVector(dir,range*(.55+Math.random()*.35));
      smoke(point,dir,1,0x5a524c,.4,1.6,1.1);
    }
    for(const e of G.enemies.list){
      if(!e.alive)continue;
      targetCenter(e,point);delta.subVectors(point,from);
      const along=delta.dot(dir),side=delta.lengthSq()-along*along;
      if(along<0||along>range||side>(.4+along*span)**2||!G.physics.lineOfSight(from,point))continue;
      damage(e,point,dir,profile.damage);hits++;
    }
    G.combat.stats.shots++;if(hits)G.combat.stats.hits++;
  }
  function update(dt){
    art.update(dt);orbs.update(dt);updateTracers(dt);updateRings(dt);updateNumbers(dt);updateDecals(dt);updateFireballs(dt);
    for(const p of particles){
      if(p.life<=0)continue;
      p.life-=dt;const t=Math.max(0,p.life/p.max);p.mesh.visible=t>0;
      if(p.grav)p.vel.y-=p.grav*dt;
      if(p.drag)p.vel.multiplyScalar(Math.exp(-p.drag*dt));
      p.mesh.position.addScaledVector(p.vel,dt);p.mesh.scale.setScalar(p.size*t+p.endSize*(1-t));p.mesh.material.opacity=Math.min(p.alpha,t*2);
    }
    for(const line of lines){
      if(line.life<=0)continue;
      line.life-=dt;line.mesh.visible=line.life>0;line.mesh.material.opacity=Math.max(0,line.life/line.max);
    }
    for(const shell of projectiles){
      if(!shell.active)continue;
      const {mesh,vel,profile}=shell,at=mesh.position,step=Math.min(dt,Math.max(0,shell.life-shell.age));
      const next=at.clone().addScaledVector(vel,step);next.y-=.5*shell.gravity*step*step;
      vel.y-=shell.gravity*step;const distance=travel.subVectors(next,at).length();travel.normalize();
      const wall=G.physics.raycast(at,travel,distance),robot=G.enemies.raycast(at,travel,wall?.dist??distance);
      const hit=robot||wall;
      shell.age+=step;shell.trail-=step;
      if(hit)at.copy(hit.point).addScaledVector(hit.normal,.055);
      else at.copy(next);
      if(shell.trail<=0||hit){
        const rocket=profile.code==='RL';
        shell.trail=rocket?.022:.04;
        tracer(shell.tail,at,profile.flash,{beam:true,width:rocket?.05:.026,life:rocket?.22:.3,core:rocket?0xffe2c0:0xeafffb,taper:0});
        if(rocket)tracer(shell.tail,at,0xb8b2aa,{beam:true,width:.16,life:.7,core:0x000000,glowGain:.35,taper:0});
        if(rocket){
          particle(shell.tail,normal.set(0,.45,0),0xffba8a,.16,.4,.16,{additive:true,glow:2.2});
          smoke(shell.tail,null,1,0xbdb8b0,.16,1.1,1.1);
        }else{
          particle(at,normal.set((Math.random()-.5)*.8,(Math.random()-.5)*.8,(Math.random()-.5)*.8),profile.flash,.09,.01,.35,{additive:true,glow:2.4,alpha:1});
        }
        shell.tail.copy(at);
      }
      if(shell.glow){shell.glow.material.opacity=.75+.25*Math.sin(shell.age*40);}
      if(hit||shell.age>=shell.life-.0001)blast(shell);
    }
  }
  function clear(){
    ring.visible=false;stream(null);charging(null);art.clear();orbs.clear();
    for(const p of [...particles,...lines,...rings]){p.life=0;p.mesh.visible=false;}
    for(const tr of tracers){tr.life=0;tr.mesh.visible=false;}
    for(const d of [...decals,...fireballs]){d.life=0;d.mesh.visible=false;}
    for(const n of numbers){n.life=0;n.el.style.display='none';}
    for(const shell of projectiles){shell.active=false;shell.mesh.visible=false;}
  }
  return {stroke,launch,mark,aimMarker,fireOrb:orbs.fire,charging,flame,stream,update,clear,prepare:art.prepare,
    tracer,sparks,smoke,shock,number,muzzleFx,landDust,burst:art.burst,flash:art.flash,decal,impact};
}
