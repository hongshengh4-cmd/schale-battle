function makeHarborWater(T,uniforms) {
  // Broad moving strokes fade before they become smaller than a screen pixel.
  // Keep the original sea mesh, water height, boat, physics and reflection direction.
  return new T.ShaderMaterial({name:'海湾水彩',uniforms:{...uniforms,tBay:{value:Academy.harborSky}},
    vertexShader:`uniform float uTime; varying vec3 bayPosition;
    void main(){
      vec3 p=position;
      float weight=1.-smoothstep(65.,220.,abs(p.x-30.));
      p.y+=weight*(.048*sin(p.x*.65+p.z*.18-uTime*.83)+.031*sin(p.x*.45-p.z*.34-uTime*.64));
      bayPosition=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(bayPosition,1.);
    }`,
    fragmentShader:`uniform float uTime; uniform sampler2D tBay; uniform vec3 uSunDirW; varying vec3 bayPosition;
    void main(){
      vec2 p=bayPosition.xz;vec3 v=normalize(cameraPosition-bayPosition);
      float dist=length(cameraPosition-bayPosition);
      float shore=abs(p.x-30.);
      float broad=sin(p.x*.63+p.y*.12-uTime*.55+.44*sin(p.y*.32))*.62+sin(p.x*.31-p.y*.13-uTime*.35)*.38;
      vec3 nearWater=mix(vec3(.042,.27,.33),vec3(.071,.41,.43),smoothstep(-.38,.20,broad));
      vec3 water=mix(nearWater,vec3(.069,.36,.54),smoothstep(6.,100.,shore));
      vec3 n=normalize(vec3(.055*cos(p.x*.65+p.y*.18-uTime*.83),1.,.027*sin(p.x*.45-p.y*.34-uTime*.64)));
      vec3 mirror=reflect(-v,n);
      vec2 uv=vec2(.5+atan(mirror.z,mirror.x)/3.14159265,.183+asin(clamp(mirror.y,0.,1.))/.98);
      vec3 sky=texture2D(tBay,vec2(uv.x,clamp(uv.y,.01,.99))).rgb;
      water=mix(water,sky*vec3(.73,.94,1.06),(.13+.24*pow(1.-max(v.y,0.),3.)));
      float phase=p.x*2.65+.48*sin(p.y*.93+uTime*.14)+.26*sin(p.y*1.34-uTime*.32)-uTime*.71;
      float footprint=fwidth(phase),aa=clamp(footprint,.014,.45);
      float track=abs(sin(phase));
      float dashes=smoothstep(.12,.65,sin(p.y*1.55+floor(phase/3.14159)*2.13)+.32*cos(p.y*.92-uTime*.11));
      float stroke=(1.-smoothstep(.055-aa*.5,.095+aa*.5,track))*dashes*(1.-smoothstep(.18,.78,footprint));
      water=mix(water,vec3(.66,.87,.84),stroke*.73);
      float foam=1.-smoothstep(.025,.24,abs(shore-.19-.10*sin(p.y*1.65+uTime*.62)));
      water=mix(water,vec3(.69,.88,.84),foam*.68);
      vec3 sunW=normalize(uSunDirW+vec3(0.,.0001,0.));
      vec3 gn=normalize(vec3(.09*cos(p.x*2.1+p.y*.7-uTime*1.9)+.05*sin(p.y*3.3-uTime*2.6),1.,.08*sin(p.x*1.7-p.y*2.2+uTime*1.6)));
      float sparkle=pow(max(dot(reflect(-v,gn),sunW),0.),180.);
      sparkle*=smoothstep(.15,.9,sin(p.x*9.1+uTime*2.2)*sin(p.y*7.3-uTime*1.7)*.5+.5);
      float sheen=pow(max(dot(mirror,sunW),0.),24.)*.22;
      water+=vec3(1.,.93,.78)*(sparkle*2.6+sheen)*(1.-smoothstep(40.,320.,dist));
      water=mix(water,vec3(.31,.57,.69),smoothstep(90.,690.,dist)*.83);
      gl_FragColor=vec4(water,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
}

// D.U. · city geometry. Static batches are built once, never in the game loop.
function schaleKit(g,group){
  const T=g.THREE, boxes=[],poles=[],panes=new Map(),lit=[],draws=[];
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),m=new T.Object3D(),tint=new T.Color();
  function add(batch,x,y,z,w,h,d,c,yaw,dir){
    m.position.set(x,y,z);m.scale.set(w,h,d);
    if(dir)m.quaternion.setFromUnitVectors(up,dir);else m.rotation.set(0,yaw,0);
    m.updateMatrix();batch.push([m.matrix.clone(),c]);
  }
  function box(x,y,z,w,h,d,c,yaw=0){add(boxes,x,y,z,w,h,d,c,yaw)}
  function glow(x,y,z,w,h,d,c,yaw=0){add(lit,x,y,z,w,h,d,c,yaw)}
  function rod(x,y,z,u,v,w,r,c){
    axis.set(u-x,v-y,w-z);const len=axis.length();
    if(len>.0001)add(poles,(x+u)/2,(y+v)/2,(z+w)/2,r,len,r,c,0,axis.normalize());
  }
  function hit(x,y,z,w,h,d,tag='街区建筑',surface='concrete',options={}){
    return g.physics.addBox([x-w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z+d/2],{surface,tag,...options});
  }
  function block(x,y,z,w,h,d,c,tag,surface){box(x,y,z,w,h,d,c);hit(x,y,z,w,h,d,tag,surface)}
  // Keep mip filtering for motion and oblique views. A fractional LOD offset
  // restores contrast on the printed panels without touching other assets.
  const low=g.quality.name==='low';
  const panelSample=T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, -0.36 )');
  function crispPanel(shader){
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',panelSample);
  }
  function art(w,h,draw){
    const c=document.createElement('canvas');
    const scale=!low&&((w===1024&&h===212)||w===768&&h===242||w===400&&h===460)?1.5:1;
    c.width=w*scale;c.height=h*scale;const p=c.getContext('2d');p.scale(scale,scale);draw(p,w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(low?8:16,g.renderer.capabilities.getMaxAnisotropy());
    const mat=new T.MeshBasicMaterial({map,fog:true,toneMapped:false,alphaTest:.1});
    mat.onBeforeCompile=crispPanel;
    mat.customProgramCacheKey=()=>'city-print-v2';
    return mat;
  }
  function panel(mat,x,y,z,w,h,yaw=0,repx=1,repy=1){
    if(!panes.has(mat))panes.set(mat,{p:[],u:[],idx:[]});
    const {p,u,idx}=panes.get(mat),i=p.length/3,dx=Math.cos(yaw)*w/2,dz=-Math.sin(yaw)*w/2;
    p.push(x-dx,y-h/2,z-dz,x+dx,y-h/2,z+dz,x+dx,y+h/2,z+dz,x-dx,y+h/2,z-dz);
    u.push(0,0,repx,0,repx,repy,0,repy);idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function flush(){
    const shell=new T.MeshStandardMaterial({roughness:.76,metalness:.04});
    function instances(list,geo,mat,label){
      if(!list.length)return;
      const obj=new T.InstancedMesh(geo,mat,list.length);obj.name=label;obj.castShadow=obj.receiveShadow=mat===shell;
      for(let i=0;i<list.length;i++){const [transform,c]=list[i];obj.setMatrixAt(i,transform);obj.setColorAt(i,tint.set(c))}
      obj.computeBoundingSphere();group.add(obj);draws.push(obj);list.length=0;
    }
    instances(boxes,new T.BoxGeometry(),shell,'D.U. / 立面与街道');
    instances(poles,new T.CylinderGeometry(1,1,1,g.quality.name==='low'?8:12),shell,'D.U. / 金属与支架');
    instances(lit,new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}),'D.U. / 灯带');
    for(const [mat,{p,u,idx}] of panes){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(u,2));geo.setIndex(idx);geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,mat);mesh.name='街景 / '+(mat.name||'招牌');group.add(mesh);draws.push(mesh);
    }
    panes.clear();return draws.length;
  }
  function text(p,str,x,y,size,c,weight=800,align='left',limit=4000){
    p.font=weight+' '+size+'px "Microsoft YaHei", "PingFang SC", Arial, sans-serif';p.textAlign=align;p.fillStyle=c;p.fillText(str,x,y,limit);
  }
  function poly(p,c,...xy){p.fillStyle=c;p.beginPath();for(let i=0;i<xy.length;i+=2)p.lineTo(xy[i],xy[i+1]);p.closePath();p.fill()}
  function brand(p,x,y,r,c){
    p.save();p.translate(x,y);p.scale(r/100,r/100);p.strokeStyle=c;p.lineWidth=6;
    p.beginPath();p.ellipse(0,0,102,50,-.48,0,Math.PI*2);p.stroke();
    poly(p,c,-72,5,12,-86,-12,-14,74,-23,-14,86,9,7);
    poly(p,c,49,-70,56,-53,72,-48,56,-41,49,-24,42,-41,26,-48,42,-53);p.restore();
  }
  function sign(primary,secondary,ink,bg,accent='#64f6ff',size=768){
    const mat=art(size,192,(p,w,h)=>{
      p.fillStyle=bg;p.fillRect(0,0,w,h);poly(p,accent,0,0,45,0,16,h,0,h);
      p.fillStyle=accent;p.fillRect(60,26,60,7);p.fillStyle=ink;p.fillRect(w-15,18,2,h-36);
      text(p,primary,58,114,84,ink,900,'left',w-102);text(p,secondary,61,163,32,accent,700,'left',w-91);
    });mat.name=primary;return mat;
  }
  return {group,box,rod,panel,art,glow,hit,block,flush,text,poly,brand,sign};
}

// Shared camera, authored rig and combat rules stay with the original game.
function schaleDistrict(g){
  const T=g.THREE,root=new T.Group(),v=(x,z,y=0)=>new T.Vector3(x,y,z);root.name='第一幕 · 夏莱争夺战';g.scene.add(root);
  g.scene.fog=new T.Fog(0xc3bdda,49,169);
  const kit=schaleKit(g,root),{box,rod,hit,block,glow,panel,art,text,brand,poly,sign}=kit;
  const updateList=[],objectives=[],extraction={pos:v(34.4,1.5),radius:1.92};
  const S={g,T,root,v,kit,updateList,objectives,extraction,half:Math.PI*.5};
  const glazing=schaleFacades(S);S.glazing=glazing;
  schaleHeadquarters(S);schaleStreets(S);schaleTransit(S);schalePark(S);schaleControls(S);
  schaleStreetLife(S);
  const artBatches=kit.flush();g.physics.build();
  const playerStart={pos:v(-32,1.5),yaw:-Math.PI/2};
  const zones=[{name:'park',min:[-40,9],max:[0,30]},{name:'station',min:[-40,-30],max:[22,-6]},
    {name:'avenue',min:[-40,-6],max:[22,9]},{name:'schale',min:[22,-30],max:[40,30]}];
  const nav=g.physics.nav, open=p=>nav.isWalkable(p.x,p.z)&&nav.findPath(playerStart.pos,p)?.length;
  const zone=p=>zones.find(q=>p.x>=q.min[0]&&p.x<=q.max[0]&&p.z>=q.min[1]&&p.z<=q.max[1])?.name||'plaza';
  const spawn=(pos,type)=>({pos,zone:zone(pos),type});
  const enemySpawns=[[-36,-9],[-28,14],[-12,23],[-4.5,16],[1,8],[3,-12],[-8,-15],[-9,-26],[10,-18],[16,-23],[24,-16],[25,-5],[28,7],[31,19],[13,24],[3,25],[11,11],[-17,-3],[-15,11],[17,4],[5.5,3]]
    .map(p=>v(...p)).filter(open).map(p=>spawn(p,'ground'));
  for(const [x,z,y] of [[-21,4,10],[2,-1,11],[-13,17,12],[12,7,9],[20,18,10],[23,-10,12],[-2,-13,9],[-18,-20,11],[3,20,10],[26,3,9]])enemySpawns.push(spawn(v(x,z,y),'air'));
  const coverPoints=[];
  for(const {min,max} of g.physics.boxes){
    if(min.y>.1||max.y<.65||max.y>5||max.x-min.x+max.z-min.z<1.65)continue;
    const x=(max.x+min.x)/2,z=(max.z+min.z)/2;
    for(const q of [v(min.x-.98,z),v(max.x+.98,z),v(x,min.z-.98),v(x,max.z+.98)]){
      if(nav.isWalkable(q.x,q.z)&&coverPoints.every(p=>p.distanceToSquared(q)>3))coverPoints.push(q);
    }
  }
  const cinematicPath=[{pos:[-33,2.2,2],look:[8,6,1.5]},{pos:[-26,4,7],look:[-8,3,15]},
    {pos:[-10,7,12],look:[1,1,-1]},{pos:[-1,5,4],look:[1,3,-19]},{pos:[1,3,-10],look:[18,6,-2]},
    {pos:[8,2.3,-4],look:[29,6,1.5]},{pos:[21,3,2],look:[36,4,1.5]}];
  const stats={artBatches,cover:coverPoints.length,spawns:enemySpawns.length,blocks:g.physics.boxes.length};
  return {root,playerStart,objectives,extraction,enemySpawns,zones,interiorBoxes:[],cinematicPath,coverPoints,skylights:[],shedLights:[],placed:[],stats,
    groundSurfaceAt(){return 'concrete'},update(dt){for(const tick of updateList)tick(dt)}};
}
function schaleBackdrop(g){
  const root=new g.THREE.Group();root.name='D.U. / 外环';g.scene.add(root);
  const kit=schaleKit(g,root),stats=schaleHorizon(g,kit);kit.flush();
  root.traverse(o=>{o.castShadow=o.receiveShadow=false});return {root,stats,update(){}};
}

function schaleFacades({T,g,kit,half}){
  const {art,box,panel,glow,hit,rod,poly,text}=kit;
  let seed=951;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const frame='#344a72',metal='#55769b',white='#e6f5ff',yellow='#ffe496',ink='#1c304e';
  const storeNames=[['MOMO  24','便利店   /   OPEN 24 HOURS','#099698','#fffdf1','#ffbf2a'],['CAFÉ   17','雨后咖啡   /   COFFEE  &  BAKERY','#fff1ce','#bc4b55','#ffe2ad'],['ORBIT   BOOKS','环线书店   /   BOOKS   +   MUSIC','#fbfcff','#334971','#57defc'],['D.U.   POST','联邦邮局   /  POST OFFICE','#f8ffff','#1672bd','#9ff2ff'],['KIVOTOS','都市快讯   /   D.U. NEWS','#fffeef','#262e58','#ff878b']];
  const rect=(p,f,...v)=>{p.fillStyle=f;p.fillRect(...v)};
  function oval(p,f,x,y,a,b=a,angle=0){p.beginPath();p.ellipse(x,y,a,b,angle,0,Math.PI*2);p.fillStyle=f;p.fill()}
  function line(p,c,n,...v){p.beginPath();for(let j=0;j<v.length;j+=2)p.lineTo(v[j],v[j+1]);p.strokeStyle=c;p.lineWidth=n;p.stroke()}
  function grad(p,x,y,dx,dy,...colors){
    const g=p.createLinearGradient(x,y,dx,dy);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
  }
  // A cheap reflected skyline in world space. Its parallax is independent of
  // the baked office interiors. The painted shop fascia stays matte.
  function glazed(m,store=false){
    const print=m.onBeforeCompile;
    m.customProgramCacheKey=()=>store?'DU-window-retail-v2':'DU-window-tower';
    m.onBeforeCompile=shader=>{
      const v='varying vec3 duPoint, duNormal; varying float duV;\n';
      shader.vertexShader=v+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        duPoint=(modelMatrix*vec4(position,1.)).xyz;
        duNormal=mat3(modelMatrix)*normal;
        duV=uv.y;`);
      shader.fragmentShader=v+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 Vdu=normalize(duPoint-cameraPosition),Ndu=normalize(duNormal);
        vec3 Rdu=reflect(Vdu,Ndu);
        float hdu=Rdu.y+duPoint.y*.009;
        float xdu=Rdu.x+Rdu.z+(duPoint.x+duPoint.z)*.012;
        float roofdu=.05+.20*fract(1.619*floor(xdu*10.));
        float skydu=smoothstep(roofdu-.008,roofdu+.008,hdu);
        vec3 duColor=mix(vec3(.017,.046,.116),vec3(.54,.78,.96),skydu);
        float glintdu=1.-smoothstep(.012,.17,abs(fract(xdu-.44*hdu)-.52));
        float duEdge=1.-abs(dot(Vdu,Ndu));
        float duWeight=${store?'(1.-smoothstep(.691,.718,duV))*.84':'1.'};
        diffuseColor.rgb=mix(diffuseColor.rgb,duColor,duWeight*(.069+.245*duEdge*duEdge));
        diffuseColor.rgb+=duWeight*(.023+.033*skydu)*vec3(.87,.97,1.)*glintdu;`);
      if(store)print(shader);
    };
    return m;
  }
  const glass=[['#accffd','#417da9','#21456e'],['#dfb9cb','#8b90bd','#445776'],['#5bb6d3','#275685','#16284c'],['#98afd9','#547198','#334568']].map(([a,b,c],j)=>{
    const m=art(1024,1024,(p,w,h)=>{
      rect(p,grad(p,0,0,0,h,a,b,c),0,0,w,h);
      for(let i=0;i<8;i++){
        const x=rand()*1100-200,y=rand()*370+45;
        poly(p,'#fff3f328',x,y,x+68,y-22,x+133,y-20,x+168,y-42,x+264,y-46,x+228,y-32,x+344,y-25,x+145,y-9);
      }
      for(let x=0;x<w;x+=61)rect(p,'#142a5538',x,h-103-rand()*218,68,358);
      for(let y=0;y<h;y+=256)for(let x=0;x<w;x+=128){
        p.save();p.translate(x,y);
        const lit=rand()<[.17,.35,.06,.29][j],warm=rand()<.77;
        const glow=warm?'#fff4c7':'#adfaff',shade=warm?'#82515b':'#2b5978';
        if(lit){
          rect(p,grad(p,0,0,0,220,shade,glow,warm?'#ffbf86':'#7ab6da',shade),0,0,128,220);
          poly(p,'#ffffff55',19,41,40,22,103,22,123,41);rect(p,glow,22,34,86,6);
          rect(p,'#702c443d',12,51,19,166);rect(p,'#fff6cb5c',15,54,3,163);
          rect(p,shade,0,179,128,40);
          for(let k=0;k<5;k++)rect(p,shade,rand()*90,152+rand()*27,6+rand()*25,29);
          if(rand()<.58){rect(p,shade,53,127,40,28);rect(p,shade,70,148,5,30);rect(p,'#ffe9d752',55,127,39,4)}
        }else{
          rect(p,rand()<.42?'#15264f31':'#e1ebff11',0,0,128,222);
          poly(p,'#0d244629',0,0,128,0,128,48,23,33,23,222,0,222);
          if(rand()<.46){
            const n=1+Math.floor(rand()*16);
            for(let i=0;i<n;i++)rect(p,'#c2eaff4c',7,13+i*9,115,3);
            rect(p,'#172b564f',7,16+n*9,115,5);
          }
          if(rand()<.36)rect(p,'#ffffe756',26,28,76,4);
        }
        rect(p,'#152a50b2',0,216,128,40);rect(p,'#ccdee283',0,216,128,3);
        rect(p,'#0813326b',0,222,128,6);rect(p,'#cedeec5f',0,249,128,3);
        rect(p,'#152843e0',0,0,6,256);rect(p,'#c9e6ffe0',6,0,2,256);
        rect(p,'#1020404a',8,0,4,216);rect(p,'#0c245960',0,0,128,10);
        p.restore();
      }
      poly(p,'#ecffff15',530,0,772,0,149,h,-60,h);poly(p,'#fffafa26',789,0,810,0,184,h,171,h);
    });
    m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.name='玻璃幕墙 '+j;return glazed(m);
  });

  // The vending machines retain their original display and texture coordinates.
  const displays=[art(1024,320,(p,w,h)=>{
    const grad=p.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#31405a');grad.addColorStop(.22,'#adc6dc');grad.addColorStop(.82,'#495569');grad.addColorStop(1,'#213859');p.fillStyle=grad;p.fillRect(0,0,w,h);
    const fill=(c,...r)=>{p.fillStyle=c;p.fillRect(...r)};
    for(let i=0;i<6;i++){
      const x=i*171;fill('#fffcda',x+16,23,138,8);fill('#647088',x+6,76,158,167);
      for(let y=84;y<214;y+=33){
        fill('#292c44',x+8,y,152,34);
        for(let t=9;t<157;t+=14){const ht=11+Math.floor(rand()*15);fill(['#bf776a','#9cb3df','#f0ba6e','#a9ebdf','#f6e8d9'][Math.floor(rand()*5)],x+t,y+29-ht,12,ht);fill('#fefad191',x+t,y+21,11,4)}
        fill('#eee1d0',x+7,y+29,153,4);
      }
      fill('#c0a997',x+8,216,151,33);fill('#243459',x+8,249,151,6);
    }
    for(let x=44;x<1020;x+=233){fill('#162c53',x,150,121,138);fill('#42babb',x+5,156,111,110);fill('#ffd589',x+8,169,104,5);text(p,'24h',x+61,224,26,'white',900,'center',95)}
    fill('#14417b3e',0,0,w,h);for(let x=-100;x<w;x+=390)poly(p,'#ebfaff33',x+160,0,x+315,0,x+160,h,x,h);
    for(let i=0;i<=6;i++){fill('#152445',i*171-6,0,10,h);fill('#8aadcb',i*171-6,0,2,h)}
    fill('#1c3154',0,286,w,34);fill('#c9faffb0',0,282,w,3);fill('#dff8ff48',0,195,w,10);
  })];

  // One hand-drawn insignia per tenant, reused at three different scales.
  function emblem(p,k,x,y,r,fg,bg,accent){
    p.save();p.translate(x,y);p.scale(r/50,r/50);
    const shape=(c,...v)=>poly(p,c,...v);
    p.lineJoin='round';p.lineCap='round';
    if(k===0){
      oval(p,fg,-12,8,25,28,-.65);oval(p,fg,12,8,25,28,.65);shape(fg,-23,30,0,43,23,30);
      oval(p,accent,14,-30,21,9,-.5);oval(p,bg,-22,0,4,9,.63);
      p.beginPath();p.moveTo(0,3);p.quadraticCurveTo(9,-16,-9,-31);p.strokeStyle=bg;p.lineWidth=5;p.stroke();
    }else if(k===1){
      oval(p,fg,29,5,15,14);oval(p,bg,29,5,9,8);
      p.beginPath();p.moveTo(-36,-10);p.lineTo(30,-10);p.quadraticCurveTo(27,28,5,28);
      p.lineTo(-10,28);p.quadraticCurveTo(-35,26,-36,-10);p.fillStyle=fg;p.fill();
      oval(p,bg,-3,-6,26,4);line(p,accent,5,-38,34,34,34);
      for(const a of [-11,5]){p.beginPath();p.moveTo(a,-18);p.bezierCurveTo(a-9,-29,a+9,-29,a,-41);p.stroke()}
    }else if(k===2){
      for(const s of [-1,1])shape(fg,s*3,-2,s*22,-12,s*42,-12,s*42,22,s*23,22,s*3,33);
      oval(p,accent,0,-27,10);p.beginPath();p.ellipse(0,-27,29,6,-.38,0,Math.PI*2);p.strokeStyle=accent;p.lineWidth=3;p.stroke();
      shape(accent,34,-45,36,-39,42,-37,36,-35,34,-29,32,-35,26,-37,32,-39);
    }else if(k===3){
      p.rotate(-.18);rect(p,fg,-28,-23,68,47);line(p,bg,5,-28,-20,6,5,40,-20);
      for(let i=0;i<3;i++)line(p,accent,4,-48+i*4,-15+i*12,-35,-15+i*12);
      oval(p,accent,7,6,7);
    }else{
      oval(p,accent,0,-7,9);shape(fg,0,1,17,36,-17,36);
      for(const a of [-1,1])for(const radius of [22,36]){
        p.beginPath();p.arc(0,-7,radius,(a>0?0:Math.PI)-.79,(a>0?0:Math.PI)+.79);p.strokeStyle=fg;p.lineWidth=6;p.stroke();
      }
    }
    p.restore();
  }
  const blades=storeNames.map(([name,,fg,bg,accent],k)=>{
    const m=art(256,256,p=>{
      rect(p,bg,0,0,256,256);rect(p,accent,0,233,256,23);
      emblem(p,k,128,115,111,fg,bg,accent);
      for(let i=0;i<3;i++)poly(p,bg,155+i*24,232,164+i*24,232,152+i*24,256,143+i*24,256);
    });m.name=name+' / 侧灯箱';return m;
  });
  function shelf(p,k,x,y,w){
    const stock=['#7cdcd8','#ffd881','#fca691','#efdfc4','#fbfbf1','#83abda','#7a769c','#b84a54'];
    const dark=k===1?'#653946':'#283755';
    rect(p,dark,x-7,y-9,w+14,187);
    for(let i=0;i<4;i++){
      const base=y+41*i, count=k===0?10:k===1?4:k===2?16:k===3?5:6,dx=w/count;
      for(let j=0;j<count;j++){
        const a=x+j*dx,b=base+35,cc=stock[Math.floor(rand()*stock.length)];
        if(k===0){
          const h=19+rand()*8;
          if(i===1||i===3){
            rect(p,cc,a+3,b-h,dx-6,h);
            poly(p,'#f8f0db',a+3,b-h,a+dx*.34,b-h-4,a+dx*.75,b-h-4,a+dx-3,b-h);
            rect(p,ink,a+5,b-h+3,dx-10,2);oval(p,'#fff7c3',a+dx*.5,b-8,3.5);
          }else{
            rect(p,cc,a+3,b-h+4,dx-6,h-4);oval(p,cc,a+dx*.5,b-h+4,(dx-6)*.5,5);
            rect(p,cc,a+dx*.36,b-h-4,dx*.28,5);
            rect(p,'#fff5d7',a+dx*.32,b-h-6,dx*.36,3);rect(p,'#ffffff9e',a+3,b-16,dx-6,7);
            rect(p,'#ffffff70',a+4,b-h+3,2,h-5);
          }
        }else if(k===1){
          const cx=a+dx*.5;oval(p,'#fff1d0',cx,b-3,dx*.47,4);
          if(i===0||i===2){
            rect(p,i?'#efb16a':'#9a533f',cx-14,b-21,28,17);
            rect(p,'#ffdfb4',cx-14,b-14,28,4);rect(p,'#fffcde',cx-14,b-22,28,5);
            oval(p,'#fff6ec',cx,b-24,9,5);oval(p,i?'#e84e4a':'#794958',cx,b-27,5);
          }else{
            oval(p,'#c46c3d',cx,b-12,dx*.4,10);oval(p,i===1?'#ffbe67':'#ed8d45',cx,b-15,dx*.39,8);
            for(let t=-1;t<=1;t++)oval(p,'#ffe197',cx+t*dx*.16,b-17,2,6,.52);
          }
        }else if(k===2){
          const h=22+rand()*13;rect(p,cc,a+1,b-h,dx-1,h);rect(p,dark,a+3,b-h+4,dx-5,2);rect(p,'#ffffeaaf',a+2,b-6,dx-3,2);
        }else if(k===3){
          rect(p,(i+j)%4===1?'#5ab5d5':'#ccdfed',a+1,base,dx-2,34);rect(p,dark,a+6,base+7,dx*.52,4);
          rect(p,'white',a+6,base+16,dx*.31,4);
        }else{
          rect(p,'#f9efde',a+1,base+2,dx-2,32);rect(p,cc,a+3,base+5,dx-6,16);
          for(let n=0;n<3;n++)rect(p,'#6e6981',a+3,base+23+n*3,dx-7,1.5);
        }
      }
      rect(p,'#ebd3b9',x-3,base+35,w+6,5);rect(p,'#fff8cd',x+7,base+35,18,4);
    }
  }

  // Looking through a glazed arcade: the ceiling, stock and reflections sit
  // behind dimensional door frames, the projecting canopy and lit transoms.
  const fronts=storeNames.map(([name,sub,fg,bg,accent],k)=>{
    const mat=art(1800,792,p=>{
      p.scale(1.5,1.5);
      const F=(c,...a)=>rect(p,c,...a),P=(c,...a)=>poly(p,c,...a);
      const warm=k===1||k===2,wall=warm?'#ffd093':'#bbe1f5',wood=warm?'#874855':'#426793';
      const lamp=warm?'#ffefb6':'#e8fbff';
      F(grad(p,0,144,0,528,'#22304e',wall,wood,'#1e2b47'),0,0,1200,528);
      // Back wall and tiled floor, converging on the entrance.
      P('#28344c91',0,141,1200,141,1007,232,193,232);
      P('#e0edf538',0,528,265,418,935,418,1200,528);
      for(let i=-4;i<=4;i++)line(p,'#34435c7a',2,600+i*90,418,600+i*205,528);
      for(const y of [424,447,483])F('#2334527a',0,y,1200,2);
      for(const x of [98,292,496,704,908,1102]){
        P('#000f2d70',x-71,181,x+71,181,x*.74+210,205,x*.74+102,205);
        P(lamp,x-63,184,x+63,184,x*.74+201,199,x*.74+111,199);
      }
      shelf(p,k,23,260,183);shelf(p,k,240,244,197);shelf(p,k,994,260,183);
      if(k!==1)shelf(p,k,764,244,197);
      else{
        F('#995549',760,230,213,194);
        for(let i=0;i<10;i++)for(let j=0;j<5;j++)F((i+j)%3===1?'#ce8065':'#bf7257',761+j*44+(i%2)*11,234+i*15,42,13);
        F('#70434a',774,265,182,94);F('#263f44',780,271,170,82);
        text(p,'Rainy Day',865,301,23,'#fff4ca',800,'center');
        text(p,'LATTE   /   MOCHA',865,320,13,'#ffc992',700,'center');
        F('#602e42',758,387,214,70);F('#eba65f',758,385,214,9);
        for(let i=0;i<10;i++)F('#915047',765+21*i,395,15,57);
        F('#e7a77e',787,342,95,43);F('#963744',781,334,106,19);
        F('#512944',789,356,84,25);F('#ffddae',806,339,68,4);
        for(const x of [810,848]){
          F('#efd5bc',x-3,354,6,9);F('#fff8e5',x-9,368,18,12);oval(p,'#ae7447',x,368,9,2);
        }
        for(let i=0;i<6;i++)F('#fff0df',909,380-i*5,20,4);
        for(const s of [-1,1])for(let i=0;i<7;i++){
          const a=864+s*(84+6*Math.sin(i*1.5));
          oval(p,i%2?'#597c50':'#a3b353',a,231+i*7,8,5,s*.8);
        }
      }
      F(wood,457,239,286,104);F('#1a2a40',463,245,274,92);
      text(p,['MOMO','本日烘焙','本周新刊','包裹寄存','D.U.  NEWS'][k],600,281,26,lamp,800,'center');
      for(let i=0;i<4;i++){F('#f3f4df91',490,296+i*7,87,2);F('#f3f4df91',620,296+i*7,73,2)}
      F('#222d46',459,364,282,65);F(wood,455,375,290,47);F(lamp,455,363,290,4);
      for(let i=0;i<22;i++)F('#00072b33',461+i*13,375,4,47);
      F('#2c2941',612,338,54,29);F('#abc7d3',616,340,46,23);F('#232238',620,365,45,4);
      for(const x of [313,868]){
        F(ink,x-2,164,4,58);oval(p,wood,x,222,24,16);F(wood,x-26,220,52,6);oval(p,lamp,x,226,21,4);
        const halo=p.createRadialGradient(x,228,1,x,228,60);halo.addColorStop(0,'#ffe98c93');halo.addColorStop(1,'#ffe79f00');
        F(halo,x-60,168,120,120);
      }
      // Raised poster in each display bay. Left is the campaign illustration,
      // right carries a smaller edition of the tenant's hanging enamel sign.
      F('#0c193951',46,261,133,186);F('#fff4db',40,255,133,186);F(bg,45,260,123,176);
      F(accent,45,260,123,9);text(p,['白桃汽水','雨后特调','星际漫游','当日寄达','街区速报'][k],106,298,24,fg,900,'center',112);
      emblem(p,k,107,351,47,fg,bg,accent);
      text(p,['MOMO FIZZ','COFFEE','NEW TITLE','EXPRESS','LIVE'][k],106,420,16,fg,900,'center',115);
      F(ink,1021,346,144,125);F(bg,1027,351,132,111);emblem(p,k,1093,398,40,fg,bg,accent);
      text(p,['24 HOURS','RAINY DAY','ORBIT','D.U. POST','KIVOTOS'][k],1093,451,17,fg,900,'center',114);
      // Foreground glazing, window rails and the centre pair of sliding doors.
      F('#14376433',0,144,1200,384);F('#16407048',445,144,310,384);
      for(let x=-80;x<1220;x+=380){
        P('#e7faff28',x+156,148,x+287,148,x+128,499,x,499);
        P('#ffffff32',x+303,148,x+319,148,x+158,499,x+142,499);
      }
      F(grad(p,0,144,0,211,'#0b1735b3','#14203a00'),0,144,1200,68);
      for(const x of [0,221,445,600,755,979,1200]){
        F('#141e34',x-8,144,16,384);F(metal,x-6,144,6,384);F('#e1f5ff',x-6,144,2,384);
        F('#0b18375b',x+7,144,8,384);
      }
      F('#112848',0,221,1200,9);F('#accfe8',0,222,1200,2);
      for(const x of [0,755]){
        F(ink,x,481,445,47);F(wood,x,493,445,35);F('#c1eaf6',x,482,445,3);
        F('#304566',x,516,445,12);
      }
      F('#1a2d4a',445,501,310,27);F('#ebf5ff',445,502,310,2);
      for(const x of [452,609]){
        F(bg,x,330,139,22);F(accent,x,351,139,4);text(p,name,x+70,347,14,fg,800,'center',127);
      }
      F(bg,488,254,73,40);F(accent,488,290,73,4);text(p,'OPEN',524,281,20,fg,900,'center');
      for(const x of [574,623]){F('#142540',x,362,8,53);F('#c2dbe1',x,362,4,53)}
      // Pair a bold masthead and local description with the emblem.
      F(bg,0,0,1200,144);F(accent,0,126,1200,10);F(ink,0,136,1200,9);
      F('#ffffff66',0,4,1200,3);F('#19214340',0,9,1200,9);
      emblem(p,k,87,71,57,fg,bg,accent);
      text(p,name,158,106,91,fg,900,'left',620);F(accent,798,30,6,79);
      const [zh,en]=sub.split('/');
      text(p,zh.trim(),829,69,48,fg,900,'left',297);
      text(p,en.trim(),831,108,27,fg,800,'left',330);
      for(let i=0;i<3;i++)P(accent,1103+i*23,14,1119+i*23,14,1106+i*23,41,1090+i*23,41);
    });
    mat.name=name+' / 临街商铺';return glazed(mat,true);
  });
  const service=art(1024,448,(p,w,h)=>{
    rect(p,grad(p,0,0,0,h,'#44577b','#909eba','#677a98'),0,0,w,h);
    for(let x=0;x<w;x+=128){rect(p,'#435774',x,0,2,h);rect(p,'#bbc9d4',x+2,0,2,h)}
    rect(p,frame,0,390,w,58);rect(p,ink,58,112,457,336);
    for(let i=0;i<25;i++){rect(p,metal,72,125+i*13,428,12);rect(p,'#a5b5c8',72,126+i*13,428,2)}
    rect(p,ink,596,203,128,245);rect(p,metal,603,211,114,231);
    rect(p,frame,619,231,83,57);rect(p,'#9acbe9',623,235,75,47);rect(p,ink,676,328,25,6);
    rect(p,frame,773,95,205,172);for(let i=0;i<13;i++)rect(p,metal,784,106+i*12,183,6);
    text(p,'D.U.   /   SERVICE',57,89,35,white);rect(p,yellow,58,96,452,4);
  });service.name='街区 / 后勤通道';
  function curtain(x,y,z,w,h,d,k=0){
    box(x,y,z,w,h,d,frame);
    const mat=glass[k%4],rows=Math.max(1,Math.round(h/2.8))/4;
    for(const side of [-1,1]){
      panel(mat,x,y,z+side*(d/2+.022),w,h,side===1?0:Math.PI,Math.max(1,Math.round(w/1.34))/8,rows);
      panel(mat,x+side*(w/2+.022),y,z,d,h,side*half,Math.max(1,Math.round(d/1.34))/8,rows);
    }
  }
  function building(x,z,w,d,h,k=0,dir=1,shop=true){
    const c=[white,'#c6cce0','#f8ebdc','#b4cada','#e2d6ec'][k],edge=[frame,'#a76876','#375674','#2476af','#525877'][k];
    const bottom=shop?4.4:1.1;
    hit(x,h*.5,z,w,h,d,'街区 / '+storeNames[k][0]);
    box(x,bottom/2,z,w,bottom,d,frame);curtain(x,(h+bottom)/2,z,w,h-bottom,d,k);
    const front=z+dir*d/2,yaw=dir===1?0:Math.PI,back=z-dir*d/2;
    if(shop){
      const parts=Math.max(1,Math.round(w/10)),sw=w/parts;
      for(let j=0;j<parts;j++){
        const cx=x-w/2+(j+.5)*sw;
        panel(fronts[k],cx,2.12,front+.032*dir,sw-.25,4.2,yaw);
        for(const f of [-379,-155,0,155,379]){
          box(cx+f*(sw-.25)/1200,1.5,front+.063*dir,.073,2.99,.112,frame);
        }
        for(const s of [-1,1]){
          const gx=cx+s*(sw-.25)*.3145;
          box(gx,.213,front+.075*dir,(sw-.25)*.369,.38,.16,edge);
          box(gx,.414,front+.091*dir,(sw-.25)*.369,.055,.18,c);
          rod(cx+s*sw*.020,.92,front+.124*dir,cx+s*sw*.020,1.34,front+.124*dir,.022,metal);
        }
        box(cx,2.42,front+.06*dir,sw-.22,.074,.14,metal);
      }
      for(const s of [-1,1]){
        const side=x+s*(w/2+.032);
        const spans=d>13?2:1,span=(d-.27)/spans;
        for(let j=0;j<spans;j++){
          const cz=z-d/2+.135+span*(j+.5);
          panel(fronts[k],side,2.12,cz,span,4.2,s*half);
          for(const r of [-1,1])box(side+.036*s,1.51,cz+r*span*.129,.124,3,.076,metal);
        }
        box(side+.103*s,3.05,z,.41,.16,d+.14,edge);
        glow(side+.31*s,3.02,z,.014,.037,d-.12,yellow);
        const xx=x+s*(w-.25)*.5;
        box(xx,1.54,front+.06*dir,.24,3.1,.3,c);
        for(let i=0;i<3;i++)box(xx,.18+i*.31,front+.07*dir,.26,.05,.32,edge);
        rod(xx,3.12,front+.8*dir,xx,3.76,front+.1*dir,.038,metal);
      }
      box(x,3.03,front+.43*dir,w,.19,1.04,edge);
      box(x,3.12,front+.928*dir,w+.08,.065,.118,c);
      glow(x,2.92,front+.85*dir,w-.25,.055,.055,yellow);
      // The pedestrian-facing blade and fittings sit over the existing canopy.
      const post=x+(k%2?-1:1)*dir*(w/2-.42),at=front+.574*dir;
      box(post,3.77,at,.151,.93,.91,ink);
      for(const s of [-1,1]){
        panel(blades[k],post+.083*s,3.77,at,.842,.854,s*half);
        box(post,3.77+s*.318,front+.101*dir,.081,.055,.259,metal);
      }
      panel(service,x,2.13,back-dir*.035,w-.18,4.23,yaw+Math.PI);
      box(x,4.02,back-dir*.08,w,.145,.35,metal);
      for(const s of [-1,1])rod(x+s*(w*.5-.18),.04,back-dir*.093,x+s*(w*.5-.18),bottom,back-dir*.093,.061,metal);
    }
    box(x,bottom,z,w+.44,.39,d+.44,c);
    box(x,bottom+.234,z,w+.22,.111,d+.26,edge);
    for(let i=0;i<5;i++){
      const cols=Math.max(1,Math.round(w/1.34));
      const xx=x+(i===0?-.49:i===4?.49:Math.round(cols*i/4)/cols-.5)*w;
      box(xx,(bottom+h)/2,z,.19,h-bottom,d+.24,c);
    }
    for(let i=0;i<3;i++)box(x,(bottom+h)/2,z-d*.48+i*d*.48,w+.26,h-bottom,.19,c);
    const storeys=Math.max(1,Math.round((h-bottom)/2.8));
    for(let i=1;i<storeys;i++){
      const y=bottom+i*(h-bottom)/storeys;
      box(x,y,z,w+(k%2?.42:.19),k%2?.19:.11,d+(k%2?.45:.19),k%2?c:metal);
    }
    box(x,h,z,w+.6,.35,d+.58,c);box(x,h+.2,z,w+.28,.13,d+.2,edge);
    box(x+w*.19,h+.69,z,w*.36,1.18,d*.43,'#6e82a2');
    for(let n=0;n<3;n++)box(x+w*.19,h+.4+n*.23,z+dir*(d*.215+.012),w*.32,.08,.1,frame);
    rod(x-w*.28,h,z,x-w*.28,h+3.5,z,.048,metal);glow(x-w*.28,h+3.5,z,.13,.12,.13,'#ff665c');
  }
  return {building,curtain,glass,displays,banners:fronts};
}

function schaleHeadquarters({T,kit,root,glazing,half,updateList,extraction,g}){
  const {box,block,hit,rod,glow,panel,art,poly,brand,text}=kit;
  const {curtain,glass}=glazing,blue='#188dbc',navy='#1b395d',white='#e5f4ff',light='#64edff',gold='#ffcd6a',Z=1.5;
  const cream='#fff5db',steel='#708ba9',ink='#142d4b',brass='#daa464',pearl='#c3dcea',lumen='#fff0bc';
  const tau=2*Math.PI;
  function fade(p,x,y,u,v,...colors){
    const g=p.createLinearGradient(x,y,u,v);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
  }
  function fill(p,c,x,y,w,h){p.fillStyle=c;p.fillRect(x,y,w,h)}
  function arc(p,x,y,w,h,a,b,col,r=2,lean=0){
    p.beginPath();p.ellipse(x,y,w,h,lean,a,b);p.lineWidth=r;p.strokeStyle=col;p.stroke();
  }
  function star(p,x,y,k,c){
    poly(p,c,x,y-k,x+k*.26,y-k*.27,x+k,y,x+k*.26,y+k*.27,x,y+k,x-k*.26,y+k*.27,x-k,y,x-k*.26,y-k*.27);
  }
  // Reading rooms behind the two fixed glazing bays. Layer the room before
  // painting the reflective coating; exterior mullions are separate 3D parts.
  const study=art(1024,768,(p,w,h)=>{
    fill(p,fade(p,0,0,0,h,'#223e60','#608eb4','#de9971','#534466'),0,0,w,h);
    poly(p,'#4a455d',0,0,w,0,854,160,165,160);
    for(let j=0;j<8;j++){
      const x=58+130*j;
      poly(p,'#b39685',x,0,x+8,0,180+j*94,157,176+j*94,157);
    }
    fill(p,'#ffce91',146,154,732,13);fill(p,'#fff3ce',147,156,730,5);
    for(let j=0;j<4;j++){
      const x=138+j*187;
      fill(p,'#79575c',x,236,184,340);
      for(let row=0;row<4;row++){
        const y=244+row*81;
        fill(p,'#303c5c',x+8,y,168,72);
        fill(p,'#bd8972',x+7,y+71,169,6);
        fill(p,'#ffc488',x+7,y+71,169,2);
        for(let i=0;i<12;i++){
          const n=i+row*13+j*7,ht=27+(n*23)%37;
          const xx=x+12+i*13,yy=y+70-ht;
          fill(p,['#da8c73','#8acada','#b28694','#f6dea9','#8c92b9','#c8c2ce'][n%6],xx,yy,11,ht);
          fill(p,'#fff4c899',xx,yy+8,11,3);
        }
      }
    }
    for(const x of [244,757]){
      fill(p,'#172d4a',x,0,5,234);
      const halo=p.createRadialGradient(x,240,5,x,240,220);
      halo.addColorStop(0,'#ffc966ab');halo.addColorStop(1,'#ffab5500');
      fill(p,halo,x-220,20,440,440);
      poly(p,'#794755',x-20,184,x+20,184,x+68,237,x-68,237);
      fill(p,'#ffdb8d',x-67,237,134,15);fill(p,'#fffae4',x-65,239,130,7);
    }
    for(const x of [76,413,751]){
      fill(p,'#273658',x+32,453,126,91);fill(p,'#596d88',x+37,458,116,81);
      fill(p,'#90d9e3',x+42,466,54,7);fill(p,'#172e4d',x+90,543,10,31);
      fill(p,'#efbd86',x,572,211,12);fill(p,'#4d4661',x+8,584,195,137);
    }
    for(const x of [83,935]){
      for(let i=0;i<24;i++){
        const a=-1.3+(17*i%23)*.113,r=88+(i*51)%159;
        p.fillStyle=['#194967','#206274','#64998d','#4a8f8a'][i%4];
        p.beginPath();p.ellipse(x+Math.sin(a)*r*.46,633-Math.cos(a)*r*.65,15,r*.46,a,0,tau);p.fill();
      }
      fill(p,'#aca2a1',x-41,606,82,85);
    }
    fill(p,fade(p,0,0,0,h,'#0a315bb0','#3668a044','#0d376783'),0,0,w,h);
    for(const x of [-138,531]){
      poly(p,'#beefff2b',x,0,x+200,0,x+490,h,x+290,h);
      poly(p,'#d8fcff52',x+220,0,x+236,0,x+526,h,x+510,h);
    }
    fill(p,'#ceeaf7a1',0,496,w,19);fill(p,'#f4ffffb0',0,520,w,4);
    for(let j=0;j<4;j++)brand(p,j*256+128,458,25,'#f4ffffbc');
  });
  study.name='夏莱 / 阅览室';
  // Large backlit enamel frieze along the hall, composed as a seaside city at dawn.
  const mural=art(1280,576,(p,w,h)=>{
    fill(p,fade(p,0,0,0,h,'#174b8b','#52bbe1','#ffe5ba','#ef9181'),0,0,w,h);
    const sun=p.createRadialGradient(820,265,65,820,265,310);
    sun.addColorStop(0,'#fff6c8');sun.addColorStop(.36,'#ffd7a888');sun.addColorStop(1,'#ffc59d00');
    fill(p,sun,480,0,700,554);
    p.fillStyle='#fffada';p.beginPath();p.arc(820,265,78,0,tau);p.fill();
    for(let j=0;j<13;j++){
      const x=(j*351)%1480-200,y=45+(j*83)%230;
      poly(p,'#fffdf3a1',x,y,x+140,y-6,x+232,y-31,x+285,y-34,x+212,y-13,x+368,y-27,x+253,y-8);
    }
    for(let i=0;i<3;i++){
      for(let j=0;j<53;j++){
        const x=j*26-34,y=236+i*58+Math.cos(j*.33+i)*36+((j*89+i*73)%98);
        fill(p,['#608eb0','#325f98','#194575'][i],x,y,35,h-y);
        for(let k=0;k<3;k++)fill(p,'#ffdcab91',x+5,y+11+k*19,14,4);
      }
    }
    poly(p,'#143460',372,486,406,229,450,132,481,229,504,486);
    for(let i=0;i<6;i++)fill(p,'#74def5',407-i*3,239+i*24,72+i*6,4);
    fill(p,cream,448,60,4,132);star(p,450,68,18,cream);
    arc(p,451,166,159,32,0,tau,cream,5,-.2);
    arc(p,448,159,187,40,0,tau,'#a2faff',2,-.2);
    fill(p,fade(p,0,449,0,h,'#76d7e2','#295991','#164275'),0,447,w,129);
    for(let j=0;j<98;j++){
      const x=(j*591)%w,y=450+(j*47)%122;
      fill(p,Math.abs(x-813)<93?'#ffedb9':'#adf4fa77',x,y,24+(j*29)%72,3);
    }
    arc(p,649,283,652,127,Math.PI,Math.PI*1.96,'#eafeffbd',3,-.26);
    for(const [x,y,r] of [[155,230,14],[617,137,9],[941,55,13],[1143,56,21]])star(p,x,y,r,lumen);
  });
  mural.name='夏莱 / 晨光壁画';
  // West-facing gate opens onto a recessed hall, an accessible final destination.
  block(39.1,2.12,Z,2,4.24,20,navy,'夏莱 / 后墙');
  for(const s of [-1,1]){
    const z=Z+7.15*s;
    block(35.25,2.2,z,6.5,4.4,5.7,navy,'夏莱 / 侧厅');
    panel(study,31.968,2.06,z,5.61,3.79,-half);
    panel(study,35.1,2.06,Z+10.025*s,6,3.79,s===1?0:Math.PI);
    box(31.96,.13,z,.18,.26,5.69,steel);
    box(35.25,.13,Z+10.04*s,6.52,.26,.16,steel);
    for(let j=-2;j<=2;j++){
      box(31.94,2.07,z+j*1.395,.16,3.88,.072,navy);
      box(35.1+j*1.49,2.07,Z+10.055*s,.082,3.88,.13,navy);
    }
    box(31.9,3.35,z,.17,.092,5.61,steel);
    box(35.1,3.35,Z+10.106*s,6,.092,.10,steel);
    box(32,2.24,Z+s*4.3,.62,4.5,.53,white);glow(31.67,2.05,Z+s*4.3,.035,4.1,.14,light);
    hit(32,2.24,Z+s*4.3,.62,4.5,.53,'夏莱门柱');
    // Stepped fins on either side of the public atrium.
    curtain(36.8,10.75,Z+s*8.9,8.2,13.1,5.1,0);
    hit(36.8,10.75,Z+s*8.9,8.2,13.1,5.1,'夏莱 / 侧翼');
    for(let j=0;j<5;j++){
      const hh=13.5-j*.59,zz=Z+s*(6.65+j*1.17);
      box(36,4.2+hh/2,zz,8.56,hh,.27,white);
      box(31.68,4.28+hh/2,zz,.11,hh-.28,.17,blue);
      glow(31.614,4.2+hh/2,zz,.041,hh-.56,.072,light);
      box(31.88,4.16+hh,zz,.61,.19,.33,cream);
    }
    for(let j=0;j<2;j++)box(36.9,5+j*11.95,Z+s*8.65,9.45,.42,5.92,white);
    // Slim continuous eyebrows wrap around each wing. Set the metallic edge
    // inside the fins, so the glass is shaded at a different depth on each axis.
    for(let j=0;j<4;j++){
      const y=7.58+j*2.62;
      box(32.38,y,Z+s*9.06,.78,.16,5.47,pearl);
      box(36.84,y,Z+s*11.65,8.39,.16,.44,pearl);
      box(36.85,y-.123,Z+s*11.62,8.41,.086,.40,navy);
    }
    for(let j=0;j<5;j++)box(32.96+j*1.89,10.97,Z+s*11.53,.13,11.81,.21,white);
    box(36.79,17.34,Z+s*8.95,8.49,.23,5.32,steel);
    box(36.66,17.54,Z+s*8.95,8.98,.19,5.68,white);
    glow(36.83,17.39,Z+s*11.69,8.42,.061,.065,lumen);
    // Wing cap and metallic suspension members above the original entry cover.
    box(32.04,4.44,Z+s*9.88,.56,.51,3.55,white);
    box(35.14,4.38,Z+s*10.64,5.93,.38,1.51,pearl);
    glow(32.12,4.146,Z+s*9.88,.12,.061,3.19,lumen);
    block(29.3,2.1,Z+s*6.9,.49,4.2,.56,white,'雨棚支撑');
    glow(29.01,2.5,Z+s*6.9,.09,2.68,.13,light);
    const col=Z+s*6.9;
    box(29.3,.34,col,.54,.68,.61,navy);
    box(29.3,.73,col,.56,.084,.64,brass);
    box(29.3,4.016,col,.76,.16,.81,navy);
    for(const a of [-1,1])rod(29.3,3.45,col,29.3+a*.92,4.105,col,.077,pearl);
    for(const z of [Z+s*3.9,Z+s*5.85]){rod(26.8,0,z,26.8,.98,z,.125,navy);glow(26.8,.8,z,.26,.094,.26,light);hit(26.8,.5,z,.25,1,.25,'止车柱','metal')}
  }
  curtain(36.65,14.55,Z,8.65,20.74,13,2);hit(36.65,14.55,Z,8.65,20.74,13,'夏莱 / 主楼');
  for(let i=0;i<7;i++){
    const y=6+i*3.12;
    box(36.45,y,Z,8.94,.25,13.21,white);glow(31.95,y-.15,Z,.045,.079,12.94,light);
    box(32.17,y-.26,Z,.39,.13,12.91,navy);
    for(const s of [-1,1])box(36.56,y-.19,Z+s*6.61,8.52,.13,.21,steel);
  }
  for(const s of [-1,1]){
    box(36.04,14.8,Z+s*6.23,9.76,21.5,.68,white);box(31.13,14.6,Z+s*6.23,.2,20.8,.34,blue);
    glow(31.02,14.6,Z+s*6.23,.05,20.7,.085,light);
    for(let j=0;j<3;j++)box(32.16,15,Z+s*(2.55+1.17*j),.5,19,.11,'#9fbcd5');
    box(32.13,12.52,Z+s*1.25,.44,7.71,.075,steel);
    for(let j=0;j<3;j++){
      const z=Z+s*(5.80-j*.25);
      box(31.75,16.95,z,.94-j*.2,15.36-j*.95,.113,white);
    }
    // The two pearl-coloured blades flank an inset run of glass.
    box(31.69,16.26,Z+s*3.044,.84,14.17,.23,white);
    box(31.24,16.25,Z+s*3.044,.09,14.11,.122,brass);
    glow(31.18,16.23,Z+s*3.044,.035,13.88,.055,lumen);
    for(let j=0;j<2;j++){
      const z=Z+s*(7.2-j*.77);
      rod(27.44,4.63,z,30.57,6.17,z,.052,steel);
      box(27.47,4.65,z,.48,.13,.184,navy);
      box(30.57,6.03,z,.34,.15,.23,steel);
    }
  }
  box(36.2,25.27,Z,9.88,.91,13.73,white);box(36.35,25.79,Z,9.7,.19,13.51,blue);
  box(36.4,26.25,Z,6.58,1.02,7.04,navy);
  box(36.21,25.03,Z,10.08,.13,13.96,steel);
  box(36.41,26.79,Z,6.93,.14,7.33,pearl);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)box(36.38,26.06+i*.175,Z+s*3.56,6.56,.072,.16,steel);
    box(32.13,26.23,Z+s*5.41,.86,.79,1.44,navy);
    box(32.13,26.64,Z+s*5.41,1.04,.12,1.57,white);
    glow(32.13,26.735,Z+s*5.41,.86,.08,1.38,light);
  }
  for(const dz of [-3.1,3.1]){rod(34,26,Z+dz,34,29.51,Z+dz,.073,white);glow(34,29.55,Z+dz,.13,.18,.13,'#ff7175')}
  // Elliptical roof crown and a custom orbit insignia on the glass core.
  for(const [r,h,th] of [[8.2,27.2,.128],[7.9,27.45,.055],[9.65,27.1,.038]]){
    const ring=new T.Mesh(new T.TorusGeometry(r,th,7,84),new T.MeshBasicMaterial({color:light,toneMapped:false}));
    ring.rotation.set(half-.08,0,.14);ring.position.set(35.45,h,Z);root.add(ring);
  }
  const seal=art(768,768,(p,w,h)=>{
    const grad=p.createRadialGradient(350,291,96,384,334,497);
    grad.addColorStop(0,'#20bbe0');grad.addColorStop(.66,'#136da3');grad.addColorStop(1,'#0b305b');
    fill(p,grad,0,0,w,h);
    for(let i=0;i<7;i++)arc(p,384,326,205+23*i,205+23*i,0,tau,'#acfcff25',2);
    for(let i=0;i<48;i++){
      const a=i*tau/48;
      p.save();p.translate(384,326);p.rotate(a);
      fill(p,i%6===0?lumen:'#b6faffaf',-1.7,-288,3.4,i%6===0?28:9);p.restore();
    }
    arc(p,384,326,303,303,0,tau,light,4);
    arc(p,384,326,314,314,.18,Math.PI-.18,lumen,4);
    arc(p,384,326,314,314,Math.PI+.18,tau-.18,lumen,4);
    for(const x of [70,698])star(p,x,326,29,gold);
    p.shadowColor=light;p.shadowBlur=24;brand(p,384,326,258,'#f6ffff');p.shadowBlur=0;
    text(p,'S  C  H  A  L  E',384,727,56,white,900,'center');
  });
  box(31.84,19.45,Z,.85,5.7,5.7,navy);panel(seal,31.38,19.45,Z,5.53,5.53,-half);
  for(const s of [-1,1]){
    box(31.51,19.45+s*2.91,Z,.61,.225,6.20,cream);
    glow(31.176,19.45+s*2.91,Z,.079,.063,5.86,lumen);
  }
  const banner=art(1536,300,(p,w,h)=>{
    fill(p,fade(p,0,0,w,h,'#176ba0','#154675','#13284c'),0,0,w,h);
    for(let j=0;j<6;j++)arc(p,1331,190,562+j*27,240+j*17,0,tau,'#99eeff1b',2,-.51);
    poly(p,'#1faad6',0,0,283,0,175,h,0,h);poly(p,'#47e6ff',297,0,309,0,200,h,188,h);
    brand(p,123,148,97,white);
    text(p,'S C H A L E',340,184,183,'#ffffff',900,'left',1024);
    text(p,'联邦搜查部   /   FEDERAL INVESTIGATION CLUB',345,260,48,'#90f7ff',800,'left',1055);
    for(let j=0;j<3;j++)poly(p,j===0?gold:light,1499-j*41,32,1527-j*41,32,1492-j*41,118,1464-j*41,118);
  });
  box(31.33,7.58,Z,1.88,3,14.8,white);panel(banner,30.369,7.58,Z,14.43,2.73,-half);
  for(const s of [-1,1]){
    box(30.62,7.58+s*1.54,Z,.98,.17,15,navy);
    glow(30.102,7.58+s*1.54,Z,.093,.055,14.82,lumen);
    box(30.6,7.58,Z+s*7.33,.73,3.01,.147,brass);
    box(31.41,5.30,Z+s*5.30,.38,1.46,.16,white);
  }
  block(30.2,4.35,Z,5.94,.49,16.7,white,'夏莱 / 门厅顶棚');
  box(27.22,4.29,Z,.17,.33,16.82,blue);glow(27.119,4.31,Z,.03,.09,16.71,light);
  box(27.27,4.57,Z,.54,.131,17,cream);
  box(27.31,4.11,Z,.47,.082,16.86,navy);
  box(30.22,4.076,Z,5.39,.053,16.41,ink);
  for(let j=0;j<14;j++){
    const z=Z+(j-6.5)*1.165;
    box(30.22,4.018,z,5.36,.085,1.119,j%2?'#95afc5':'#acc6db');
  }
  for(const s of [-1,1]){
    glow(30.18,3.968,Z+s*3.13,5.23,.037,.16,lumen);
    glow(30.18,3.968,Z+s*6.18,5.23,.037,.085,light);
    box(30.2,4.31,Z+s*8.34,5.77,.24,.15,blue);
    for(let j=0;j<3;j++){
      box(28.48+j*1.55,3.951,Z+s*4.76,1.05,.10,.32,navy);
      glow(28.48+j*1.55,3.89,Z+s*4.76,.96,.05,.214,lumen);
    }
  }
  // Flush stone inlay and coffered ceilings inside the existing threshold.
  box(35.06,.004,Z,6.11,.016,8.59,'#93abbf');
  for(let i=-3;i<=3;i++)box(35.07,.013,Z+i*1.14,6.08,.005,.018,'#53728d');
  for(let j=0;j<5;j++)box(32.66+j*1.14,.014,Z,.021,.006,8.54,'#587796');
  box(35.53,4.10,Z,5.13,.161,8.51,navy);
  for(let j=0;j<5;j++){
    const x=33.48+j*1.016;
    box(x,3.997,Z,.943,.084,8.40,'#afc8df');
    glow(x,3.938,Z,.111,.05,6.73,lumen);
  }
  for(const s of [-1,1]){
    const wall=Z+s*4.30;
    box(35.17,2.02,wall-s*.02,5.68,4.04,.06,'#254d6b');
    box(35.16,.30,wall-s*.058,5.67,.60,.07,steel);
    glow(35.17,.18,wall-s*.10,5.59,.046,.025,lumen);
    panel(mural,35.12,2.165,wall-s*.086,5.11,2.37,s<0?0:Math.PI);
    for(const d of [-1,1]){
      box(35.12,2.165+d*1.246,wall-s*.076,5.31,.116,.115,brass);
      box(35.12+d*2.611,2.165,wall-s*.076,.108,2.45,.118,cream);
    }
    glow(35.12,3.51,wall-s*.105,5.23,.056,.04,lumen);
    box(38.055,2.046,Z+s*3.98,.112,4.092,.31,brass);
    glow(37.979,2.04,Z+s*3.98,.041,3.95,.078,lumen);
    box(35.07,.012,Z+s*3.66,6.08,.014,.096,brass);
  }
  panel(banner,38.08,2.35,Z,7.55,1.47,-half);
  for(const s of [-1,1]){
    box(38.036,2.35+s*.795,Z,.182,.119,7.67,cream);
    glow(37.93,2.35+s*.795,Z,.043,.025,7.49,lumen);
  }
  for(let i=0;i<18;i++)box(38.034,3.61,Z+(i-8.5)*.413,.136,.796,.12,'#c39972');
  box(37.36,.45,Z,1,.89,6.4,white);box(37.36,.91,Z,1.09,.08,6.8,navy);
  glow(36.848,.72,Z,.025,.08,6.27,light);
  hit(37.36,.48,Z,1.08,.96,6.77,'前台');
  box(36.85,.137,Z,.066,.229,6.408,navy);
  glow(36.806,.124,Z,.04,.049,6.23,lumen);
  for(const d of [-1,1]){
    box(37,1.2,Z+d*2,.16,.39,.64,navy);
    box(37.042,1.004,Z+d*2,.095,.19,.111,steel);
    glow(36.911,1.2,Z+d*2,.01,.33,.59,light);
    for(let i=0;i<9;i++)box(36.856,.45,Z+d*(1.11+i*.232),.071,.443,.126,'#bd8558');
    box(36.865,.554,Z+d*3.166,.115,.62,.096,brass);
  }
  const deskSeal=art(640,144,(p,w,h)=>{
    fill(p,navy,0,0,w,h);brand(p,77,71,59,light);
    text(p,'S C H A L E',173,100,76,cream,900,'left',433);
  });
  panel(deskSeal,36.83,.462,Z,1.75,.392,-half);
  const entry=new T.Group();entry.name='正门指引';root.add(entry);
  const strip=new T.MeshBasicMaterial({color:gold,toneMapped:false,transparent:true,opacity:.92,side:T.DoubleSide});
  for(const r of [1.38,1.57]){const o=new T.Mesh(new T.RingGeometry(r,r+.063,60),strip);o.rotation.x=-half;o.position.copy(extraction.pos);o.position.y=.032;entry.add(o)}
  for(let s of [-1,1]){
    const m=new T.Mesh(new T.BoxGeometry(5,.07,.12),strip);m.position.set(31.35,.027,Z+s*2.16);entry.add(m);
  }
  updateList.push(()=>{const live=g.game?.run?.allCut;strip.color.setHex(live?0x42ffcd:0xffca54);strip.opacity=live?.86+.14*Math.sin(g.time.t*5):.59});
}

function schaleStreets({g,T,root,kit,glazing,half,updateList}){
  const {box,rod,block,hit,art,panel,glow,sign,poly,text,brand}=kit;
  const {building,curtain}=glazing,blue='#168abf',metal='#416486',navy='#233657',mint='#75f8ff',white='#e6eef8',amber='#ffc451';
  const {car,tram}=schaleVehicles(g,kit);
  // Two distinct street fronts, setbacks, alleys leading to the station and park.
  for(const row of [[-34,-12.6,10.8,8,17.5,2],[-21.8,-12.9,12.6,8.6,11.6,0],[-10.4,-12.7,7.7,8.2,8,1],
      [10.6,-13.2,8,8.6,14.8,3],[27,-17.6,10.5,10.5,7.3,4],
      [-34.1,14.3,10.4,7.6,12.7,1,-1],[11.7,16,9.7,8,11.4,2,-1],[27,24.9,15.7,8.4,13.5,3,-1],
      [-34,32.4,13,6,12,2,-1],[-14.6,33.5,14,8,8.2,0,-1],[10.7,32.5,9.4,6,17.7,1,-1],
      [-34.3,-31,10.6,6,8.1,3],[-18.9,-32,15,6,12.6,1],[14.8,-31.6,14.6,7,10.3,0],[31.7,-31.8,12,6,16.6,2],
      [-44.4,-17.4,10,13,19,0],[-44,16.4,9,12,13,3,-1],[-45,28,11,10,19,4],
      [43,-19.1,6,17,14,3],[43,21.5,6,15,17,1,-1]])building(...row);
  // Visual ends of the streets continue past the traversable blocks.
  for(const s of [-1,1]){
    block(40*s,1.15,0,.38,2.3,60,navy,'封锁边界');
    block(0,.45,s*30,80,.9,.4,'#788aa4','护栏');
    hit(s*40,12,0,.14,24,60,'街区边界','metal',{playerOnly:true});
    hit(0,12,30*s,80,24,.12,'街区边界','metal',{playerOnly:true});
    box(0,.94,29.97*s,80,.11,.46,white);
    for(let i=-39;i<=39;i+=3)box(i,.54,29.78*s,1.95,.14,.04,amber);
  }
  const board=art(1024,212,(p,w,h)=>{
    p.fillStyle='#125495';p.fillRect(0,0,w,h);p.strokeStyle=white;p.lineWidth=5;p.strokeRect(9,9,w-18,h-18);
    p.fillStyle=white;p.fillRect(520,26,4,155);p.fillStyle='#09a6d9';p.fillRect(29,28,103,153);brand(p,79,106,41,white);
    text(p,'夏莱大楼',146,101,72,'white');text(p,'SCHALE HQ',151,163,43,'#c8f5ff');text(p,'↑',438,135,100,'white');
    text(p,'小兔公园',560,101,72,'white');text(p,'KOUSAGI PARK',564,163,41,'#c8f5ff');text(p,'→',872,133,100,'white');
  });
  const stop=sign('管制区域','D.U.    /    ROAD CLOSED',white,'#8a334a','#ffcf77');
  const metro=sign('高架车站','←    SCHALE   STATION    /   01',white,navy,mint);
  const barricade=art(512,128,(p,w,h)=>{
    p.fillStyle='#29324b';p.fillRect(0,0,w,h);for(let i=-128;i<w;i+=94)poly(p,'#ffb931',i,0,i+43,0,i+124,h,i+81,h);
    p.fillStyle='#263550';p.fillRect(168,19,176,91);text(p,'封 锁',256,84,54,'#fff8e1',900,'center');
    p.fillStyle='#ffffffaa';p.fillRect(0,0,w,6);p.fillRect(0,120,w,5);
  });
  function barrier(x,z,yaw=0){
    const across=yaw!==0,dx=across?0:1,dz=1-dx;
    box(x,.17,z,3.17,.34,.71,'#8390a5',yaw);box(x,.61,z,3.13,.68,.46,'#b6c3d2',yaw);
    box(x,.96,z,3.14,.087,.49,white,yaw);
    hit(x,.5,z,across?.58:3.17,1,across?3.17:.58,'街道路障');
    for(const s of [-1,1]){
      panel(barricade,x+s*dz*.234,.648,z+s*dx*.234,2.94,.47,yaw+(s===1?0:Math.PI));
      box(x+s*dx*1.29,1.041,z+s*dz*1.29,.19,.09,.2,navy);
      const a=x+s*dx*1.29,b=z+s*dz*1.29;
      box(a,.152,b,.26,.305,.748,metal,yaw);box(a,.34,b,.275,.043,.731,white,yaw);
      box(x+s*dx*1.525,.637,z+s*dz*1.525,.098,.644,.51,metal,yaw);
      glow(a,1.151,b,.146,.133,.146,'#ff6048');glow(a,1.123,b,.151,.029,.151,'#ffd88c');
      box(a,1.227,b,.154,.021,.154,navy);
      box(x+s*dz*.36,.215,z+s*dx*.36,2.18,.076,.017,navy,yaw);
    }
  }
  for(const [x,z,d] of [[-37.2,-2,1],[-37.2,1.5,1],[-37.2,5,1],[-13.7,5.3,1],[-9,-3.37,1],[-5.8,4.45,0],[7.9,4.5,1],
        [14.7,-2.7,1],[20.4,2.34,1],[19,-18,0],[2.75,-12.4,0],[-2.2,-25.8,0],[-19,18.9,0],[2.8,15.3,0],[-2,25,0],[15,23,1],[33,15,0],[24.9,-8,0]])barrier(x,z,d*half);
  for(const [x,z,yaw] of [[-37.35,1.5,half],[0,29,-Math.PI],[-.4,-29,0]]){
    box(x,2.12,z,4,.91,.14,navy,yaw);panel(stop,x+Math.sin(yaw)*.083,2.12,z+Math.cos(yaw)*.083,3.88,.81,yaw);
    for(const s of [-1,1]){const xx=x+Math.cos(yaw)*1.68*s,zz=z-Math.sin(yaw)*1.68*s;rod(xx,0,zz,xx,2,zz,.068,metal);hit(xx,1,zz,.18,2,.18,'封锁牌','metal')}
  }
  for(const [x,z,r,k] of [[-21.3,-2.72,0,0],[-11.36,2.78,Math.PI,2],[2.64,9.88,-half,1],[-2.41,-9.52,half,0],
      [14.95,2.58,0,0],[23,11.3,Math.PI,3],[31.4,-25.8,Math.PI,4],[-30.7,23.2,0,3],[-12.1,-25.1,0,2],[4,25,half,0],[35,-12.6,half,1]]){
    car(x,z,r,k);const turn=Math.abs(r)===half;
    hit(x,.463,z,turn?1.83:4.36,.92,turn?4.36:1.83,'市街车辆','metal');hit(x,1.19,z,turn?1.61:2.62,.58,turn?2.62:1.61,'车顶','metal');
  }
  for(const [x,z,r] of [[-23.6,5.89,0],[9.55,-3.08,Math.PI],[-20.8,-23.4,Math.PI]]){
    tram(x,z,r);hit(x,1.58,z,9.38,3.16,2.73,'D.U. 接驳巴士','metal');
  }
  const banner=art(230,540,(p,w,h)=>{
    const a=p.createLinearGradient(0,0,0,h);a.addColorStop(0,'#2666ac');a.addColorStop(1,'#13bcdb');p.fillStyle=a;p.fillRect(0,0,w,h);
    brand(p,115,134,86,white);text(p,'D.U.',w/2,274,76,'#f8ffff',900,'center');text(p,'都市 01',w/2,317,28,'#e9fdff',700,'center');
    for(let i=0;i<3;i++)poly(p,i===2?white:'#66f4ff',0,455+i*38,w,325+i*38,w,342+i*38,0,472+i*38);
  });
  // Signal arms, long LED luminaires and route flags anchor the two crossings.
  for(const x of [-29,-17,-5.7,5.7,17.8,25.5])for(const s of [-1,1]){
    const z=1.5+s*6.45;
    rod(x,0,z,x,5.9,z,.086,metal);rod(x,0,z,x,.68,z,.185,navy);hit(x,2.98,z,.245,5.96,.245,'街灯','metal');
    rod(x,5.2,z,x,5.92,z-s*.98,.058,metal);rod(x,5.92,z,x,5.92,z-s*1.92,.07,metal);
    box(x,5.92,z-2.23*s,.42,.137,1.25,navy);glow(x,5.84,z-2.23*s,.399,.06,1.22,'#fff4ca');
    if(Math.abs(x)!==5.7){
      box(x,4.98,z+s*.52,.07,.076,1,metal);
      panel(banner,x,3.94,z+s*.56,.85,2,-half);panel(banner,x+.012,3.94,z+s*.56,.85,2,half);
    }else{
      rod(x,4.93,z,x,4.93,z-s*4.21,.079,metal);box(x,4.69,z-s*3.86,.42,.56,1.78,navy);

    }
  }
  box(-17,5.02,-1.66,.32,1.51,6.6,navy);hit(-17,5.02,-1.66,.32,1.51,6.6,'方向牌','metal');
  panel(board,-17.17,5.02,-1.66,6.53,1.44,-half);panel(metro,-16.827,5.02,-1.66,6.51,1.42,half);
  const drinks=schaleDrinks(kit,half);
  for(const [x,z] of [[-12,-6.38],[9,8.63],[15,-22.35],[-36.5,-18.2]]){
    const facing=z>0?Math.PI:0;
    block(x,1,z,1.3,2,.82,blue,'售货机','metal');drinks(x,z,Math.cos(facing));

  }
}

function schaleTransit({g,T,root,kit,glazing,half,updateList}){
  const {box,rod,block,hit,panel,art,glow,text,brand,poly}=kit;
  const sky='#58dbed',silver='#b7cee0',navy='#253b5a',white='#f5fbff',violet='#6971a7',Z=-20.1;
  const ink='#142b47',azure='#167aca',teal='#159bbd',cream='#fff5ce',gold='#ffc556',pi=Math.PI;
  // One vertex-colour shell and one printed sheet for the entire line.
  const enamel={p:[],c:[],i:[]}, print={p:[],uv:[],i:[]}, color=new T.Color();
  function face(a,b,c,d,finish){
    const tile=Array.isArray(finish),batch=tile?print:enamel,i=batch.p.length/3;
    batch.p.push(...a,...b,...c,...d);batch.i.push(i,i+1,i+2,i,i+2,i+3);
    if(tile){
      const [x,y,w,h]=finish,l=(x+1)/2048,r=(x+w-1)/2048,top=1-(y+1)/1024,bt=1-(y+h-1)/1024;
      batch.uv.push(l,bt,r,bt,r,top,l,top);
    }else{
      color.set(finish);for(let k=0;k<4;k++)batch.c.push(color.r,color.g,color.b);
    }
  }
  function finish(batch,material,name){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(batch.p,3));geo.setIndex(batch.i);
    if(batch.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(batch.uv,2));
    else {
      geo.setAttribute('color',new T.Float32BufferAttribute(batch.c,3));
      // Outward top faces keep the normal offset above the sheet, even at grazing angles.
      const a=geo.index.array,pts=geo.attributes.position;
      for(let j=0;j<a.length;j+=3){
        const l=a[j],m=a[j+1],r=a[j+2];
        if(pts.getY(l)<9.89)continue;
        const ny=(pts.getZ(m)-pts.getZ(l))*(pts.getX(r)-pts.getX(l))-(pts.getX(m)-pts.getX(l))*(pts.getZ(r)-pts.getZ(l));
        if(ny<0){a[j+1]=r;a[j+2]=m}
      }
      geo.computeVertexNormals();material.shadowSide=T.BackSide;
    }
    material.side=T.DoubleSide;
    const obj=new T.Mesh(geo,material);obj.name=name;obj.castShadow=obj.receiveShadow=!batch.uv;root.add(obj);
  }
  const side=[0,0,2048,320],windshield=[0,336,612,336],clock=[632,336,340,340],
    route=[0,696,1214,284],badge=[1536,696,486,284],screen=[994,336,1024,336];
  const livery=art(2048,1024,(p,w,h)=>{
    function tile(rect,draw){
      const [x,y,W,H]=rect;p.save();p.translate(x,y);p.beginPath();p.rect(0,0,W,H);p.clip();draw(W,H);p.restore();
    }
    function fill(c,x,y,w,h,r=0){
      p.fillStyle=c;if(!r)p.fillRect(x,y,w,h);else{p.beginPath();p.roundRect(x,y,w,h,r);p.fill()}
    }
    function circle(c,x,y,r){p.fillStyle=c;p.beginPath();p.arc(x,y,r,0,2*pi);p.fill()}
    function grad(y,h,...colors){
      const g=p.createLinearGradient(0,y,0,y+h);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
    }
    // Forked tails and gold beaks repeat on the train, the station clock and the bridge.
    function tern(x,y,s){
      p.save();p.translate(x,y);p.scale(s,s);
      poly(p,white,-62,-18,-22,-12,-35,-33,12,-9,42,-18,26,-3,11,0,-9,22,-4,3);
      poly(p,'#a3efff',-19,-12,7,-4,-4,3);poly(p,gold,42,-18,54,-14,34,-11);p.restore();
    }
    tile(side,(W,H)=>{
      fill(grad(0,H,'#b5c9e2','#f3fbff','#fffaf3','#d8e5f7'),0,0,W,H);
      fill(ink,0,0,W,9);fill(azure,0,12,W,8);fill(sky,0,22,W,3);
      fill('#144eac',0,238,W,82);
      p.fillStyle='#119bd6';p.beginPath();p.moveTo(0,229);p.bezierCurveTo(670,309,763,168,1292,238);
      p.bezierCurveTo(1594,292,1870,174,2048,218);p.lineTo(W,H);p.lineTo(0,H);p.fill();
      p.strokeStyle='#6dffff';p.lineWidth=9;p.beginPath();p.moveTo(0,283);
      p.bezierCurveTo(420,348,840,169,1260,252);p.bezierCurveTo(1600,318,1821,208,2048,268);p.stroke();
      for(let k=0;k<5;k++)tern(672+187*k,271+(k%2?16:-8),k===2?.96:.56);
      text(p,'D.U.',38,286,43,white,900);text(p,'LINE   01',1896,283,30,white);
      fill('#254570',0,310,W,10);
      function pane(x,y,w,h,j){
        fill(ink,x,y,w,h,12);
        p.save();p.beginPath();p.roundRect(x+6,y+6,w-12,h-12,9);p.clip();p.translate(x,y);
        fill(grad(0,h,'#30517b','#8bcada',j%3?'#ffe6ad':'#d6faff','#5585a2'),0,0,w,h);
        fill('#263e60',0,0,w,30);fill(cream,10,17,w-20,7,3);
        for(let i=30;i<w-10;i+=61){
          fill('#334967',i-2,26,4,25);p.strokeStyle=cream;p.lineWidth=3;p.beginPath();p.arc(i,53,7,0,2*pi);p.stroke();
        }
        fill('#3b5977',0,h-39,w,39);
        for(let i=-15;i<w;i+=56){fill('#21445f',i,h-56,49,46,9);fill('#6088a3',i+4,h-56,41,10,6)}
        fill('#243956',w*.63,22,6,h);fill('#ccebf0',w*.63+1,22,2,h);
        poly(p,'#e4ffff40',12,0,72,0,7,h,-51,h);poly(p,'#efffff50',93,0,106,0,45,h,32,h);
        fill('#b4f4ff40',0,33,w,4);p.restore();
      }
      for(let j=0;j<8;j++){
        const x=j*256,door=j===1||j===6;
        if(door){
          fill(ink,x+16,24,224,298,9);fill('#c7dbea',x+22,33,212,284);
          fill(azure,x+22,235,212,73);fill(sky,x+22,246,212,9);
          fill(ink,x+125,33,6,287);
          for(let i=0;i<2;i++){
            pane(x+33+i*105,57,85,146,j+i);fill(gold,x+34+i*105,212,82,8);
            fill(white,x+45+i*105,271,55,6);fill('#91f4ff',x+45+i*105,284,31,4);
          }
        }else{
          pane(x+18,48,220,153,j);
          if(j===0||j===7){
            fill(ink,x+63,23,129,22,4);text(p,'01     夏 莱',x+127,40,17,gold,900,'center');
          }
        }
      }
    });
    tile(windshield,(W,H)=>{
      fill(ink,0,0,W,H);fill(grad(0,H,'#182744','#3c6a99','#78bada','#386794','#1e3351'),12,14,W-24,H-35,30);
      for(let i=0;i<24;i++){
        const y=144+(i*41)%60;fill('#2634595e',i*27,y,28,139);fill('#b0e9ff40',i*27+3,y+7,5,94);
      }
      poly(p,'#bffeff50',47,0,179,0,53,H,-89,H);poly(p,'#d1ffff40',201,0,224,0,98,H,76,H);
      poly(p,'#d5fdff70',0,93,W,63,W,76,0,102);
      fill(ink,112,0,388,81,14);fill('#072236',132,5,348,62,8);
      text(p,'01',150,53,47,sky);text(p,'夏莱站',233,52,42,gold);text(p,'D.U.',383,50,30,white);
      for(const x of [52,321]){
        poly(p,ink,x,330,x+147,213,x+157,215,x+20,330);poly(p,ink,x+15,248,x+231,186,x+232,195,x+16,256);
      }
      fill('#84faff',0,H-10,W,5);
    });
    tile(clock,(W,H)=>{
      p.translate(W/2,H/2);circle(ink,0,0,169);circle(sky,0,0,158);circle(white,0,0,149);
      for(let i=0;i<60;i++){fill(i%5?teal:ink,i%5?-2:-6,-137,i%5?4:12,i%5?8:23);p.rotate(pi/30)}
      text(p,'D.U.',0,75,24,azure,900,'center');poly(p,ink,-10,9,-82,-49,-72,-62,6,-9,84,-81,92,-74,9,11);
      circle(gold,0,0,12);circle(ink,0,0,6);
    });
    tile(route,(W,H)=>{
      fill('#0c294e',0,0,W,H);fill('#096ca5',0,0,201,H);fill(sky,0,H-12,W,12);
      tern(102,80,1.37);text(p,'D.U.',102,221,67,white,900,'center');
      text(p,'夏莱站',242,150,139,'#ffffff',900);text(p,'SCHALE STATION',247,231,61,'#8efaff',800,'left',618);
      for(let i=0;i<3;i++)poly(p,i===2?gold:'#20bfd7',748+i*57,40,780+i*57,40,745+i*57,143,713+i*57,143);
      fill('#88dbe8',938,32,5,205);text(p,'01',1071,211,183,white,900,'center');
    });
    tile(badge,(W,H)=>{
      fill('#0e638e',0,0,W,H);poly(p,azure,0,0,338,0,184,H,0,H);tern(119,157,1.6);
      text(p,'01',359,203,171,white,900,'center');fill(sky,0,0,W,10);
    });
    tile(screen,(W,H)=>{
      fill('#15324a',0,0,W,H);fill('#2f5068',0,0,W,87);text(p,'D.U.   /   01',35,61,49,white);
      text(p,'夏莱站',977,61,52,sky,900,'right');fill('#ff9572',30,123,9,96);
      text(p,'全线停运',65,208,95,'#ffb883');text(p,'SUSPENDED',981,197,58,cream,800,'right',447);
      fill(sky,39,274,944,5);for(let k=0;k<9;k++){circle(sky,39+118*k,276,11);circle(k===4?gold:navy,39+118*k,276,6)}
    });
  });
  const notice=art(384,512,(p,w,h)=>{
    p.fillStyle=ink;p.fillRect(0,0,w,h);p.fillStyle='#fc8154';p.fillRect(0,0,w,11);
    text(p,'SERVICE',25,76,49,white);text(p,'SUSPENDED',24,130,46,'#ff9770');
    text(p,'全线停运',24,213,52,'#ffb28f');p.fillStyle=white;p.fillRect(24,238,336,3);
    for(let i=0;i<5;i++){
      p.fillStyle=[sky,'#ffad77','#79e8af',white,'#9993f9'][i];p.fillRect(29,277+i*44,76,13);
      p.fillRect(118,277+i*44,106,13);p.fillRect(235,277+i*44,117,13);
    }
  });
  // Flared, folded pier shoulders leave the original walkable gaps open.
  for(const x of [-37,-25,-12,8,20,35]){
    block(x,3.45,Z,1.21,6.9,1.61,silver,'高架桥墩');box(x,6.67,Z,2.98,.71,3.91,navy);
    for(const f of [-1,1]){
      rod(x,4.2,Z,x,6.86,Z+1.64*f,.25,silver);
      const z=Z+f*.824;
      face([x-.6,4.22,z],[x+.6,4.22,z],[x+1.42,6.35,z+f*.73],[x-1.42,6.35,z+f*.73],white);
      face([x-.17,4.42,z+f*.1],[x+.17,4.42,z+f*.1],[x+.48,6.32,z+f*.78],[x-.48,6.32,z+f*.78],teal);
      face([x-.52*f,2.91,z],[x+.52*f,2.91,z],[x+.52*f,3.53,z],[x-.52*f,3.53,z],badge);
      box(x,2.19,z,.13,.96,.042,navy);glow(x,2.21,z+f*.032,.062,.82,.026,sky);
      for(const s of [-1,1]){
        const p=[x+s*.604,4.22,z],q=[x+s*1.42,6.35,z+f*.73];
        face(p,q,[q[0],6.35,Z],[p[0],4.22,Z],'#859fbe');
      }
    }
    for(const dy of [1.18,1.47,4.21])box(x,dy,Z,1.24,.16,1.64,dy===1.47?white:violet);
    box(x,.32,Z,1.28,.64,1.68,navy);box(x,.7,Z,1.27,.098,1.67,sky);
  }
  block(0,7.16,Z,96,.7,3.96,silver,'高架线');
  for(const f of [-1,1]){
    box(0,7.4,Z+f*1.97,96,.36,.19,navy);glow(0,7.46,Z+2.07*f,96,.089,.036,sky);
    box(0,7.63,Z+f*.88,96,.24,.25,navy);
    box(0,6.76,Z+f*1.67,96,.24,.23,'#566f98');
    box(0,6.866,Z+f*1.973,96,.124,.061,white);
    for(let x=-45;x<=45;x+=5){
      box(x,7.059,Z+f*1.978,.14,.32,.102,navy);
      glow(x+.196,7.038,Z+f*2,.171,.084,.045,gold);
    }
  }
  // The canopy is folded like a pair of swift wings. Its lit soffit is visible from both streets.
  for(const x of [-5.32,5.32]){
    block(x,1.8,-17.7,1,3.6,.92,navy,'车站雨棚');glow(x,2,-17.195,.19,2.91,.05,sky);
    box(x,3.6,-18.7,1,.28,3.35,silver);
    box(x,.235,-17.7,1.07,.47,.99,'#43587d');box(x,.53,-17.7,1.05,.1,.971,teal);
    box(x,1.64,-17.167,.935,1.355,.108,ink);panel(notice,x,1.64,-17.094,.84,1.24,0);
    panel(notice,x,1.64,-18.179,.84,1.24,pi);
    for(const s of [-1,1]){
      box(x+s*.452,2.01,-17.7,.134,2.85,.973,white);
      rod(x,2.84,-17.7,x,3.88,-17.7+1.34*s,.102,teal);
    }
    box(x,3.84,-18.7,1.26,.38,3.72,navy);
  }
  block(0,4.18,-18.74,12.51,.34,5.75,white,'车站雨棚');
  box(0,4.42,-15.88,12.65,.45,.2,navy);glow(0,3.99,-15.96,11.93,.06,.11,'#fffada');
  for(const s of [-1,1]){
    const x1=s*3.18,x2=s*6.47;
    for(const [z,d] of [[-15.76,1],[-21.67,-1]]){
      face([x1,4.28,z],[x2,4.25,z],[x2,5.16,z],[x1,4.68,z],azure);
      face([x1,4.37,z+.012*d],[x2,4.47,z+.012*d],[x2,4.65,z+.012*d],[x1,4.43,z+.012*d],sky);
      face([x1,4.56,z+.016*d],[x2,5.04,z+.016*d],[x2,5.16,z+.016*d],[x1,4.68,z+.016*d],white);
    }
    face([x1,4.68,-15.76],[x2,5.16,-15.76],[x2,5.16,-21.67],[x1,4.68,-21.67],silver);
    face([x2,4.25,-15.76],[x2,5.16,-15.76],[x2,5.16,-21.67],[x2,4.25,-21.67],navy);
    box(s*6.37,4.21,-18.71,.2,.19,5.92,teal);
    for(let k=0;k<4;k++)box(s*(3.43+k*.87),4.717+k*.127,-18.71,.068,.096,5.69,white);
  }
  for(let k=-5;k<=5;k++)box(k*1.12,3.951,-18.76,.135,.142,5.42,navy);
  for(const z of [-16.49,-19.14,-21.13]){
    box(0,3.896,z,10.01,.091,.31,'#476789');
    for(const x of [-3.36,0,3.36])glow(x,3.833,z,2.75,.048,.185,cream);
  }
  for(const [z,d] of [[-15.9,1],[-21.57,-1]]){
    box(0,4.68,z,6.35,1.54,.22,navy);box(0,5.472,z,6.54,.093,.345,white);
    const board=(x,y,w,h,t,offset=.139)=>{
      const zz=z+d*offset,a=x-w*d*.5,b=x+w*d*.5;
      face([a,y-h*.5,zz],[b,y-h*.5,zz],[b,y+h*.5,zz],[a,y+h*.5,zz],t);
    };
    board(0,4.68,6.28,1.47,route);board(0,4.68,-6.28,1.47,route,-.139);
    for(const s of [-1,1])board(5.32*s,4.59,.762,.762,clock,.207);
    for(const x of [-3.25,3.25]){
      box(x,4.45,z,.132,1.32,.255,ink);glow(x,4.45,z+.153*d,.091,.98,.049,sky);
    }
    box(0,3.362,z-.94*d,3.42,1.13,.137,ink);
    for(const x of [-1.43,1.43])box(x,3.923,z-.94*d,.095,.209,.109,navy);
    board(0,3.364,3.322,1.046,screen,-.85);board(0,3.364,-3.322,1.046,screen,-1.03);
  }
  // Sliding doors and raised bevels follow the same coordinates as the printed carriage.
  function windows(l,r,s){
    const at=(u,v,depth)=>[s>0?l+(r-l)*u/2048:r-(r-l)*u/2048,10.04-v*2.02/320,Z+s*depth];
    face(at(0,320,1.38),at(2048,320,1.38),at(2048,0,1.38),at(0,0,1.38),side);
    const wide=(r-l)/2048;
    for(let j=0;j<8;j++){
      const x=j*256, door=j===1||j===6;
      if(door){
        const mid=at(x+128,0,1.409);
        box(mid[0],8.968,mid[2],.031,1.837,.052,ink);
        box(mid[0],8.028,mid[2],wide*234,.061,.134,silver);
        glow(mid[0],9.921,mid[2],.382,.05,.049,gold);
      }
      const u=x+(door?16:18),v=door?24:48,w=door?224:220,h=door?292:153;
      const rim=(n,d)=>[[u+n,v+11],[u+11,v+n],[u+w-11,v+n],[u+w-n,v+11],
        [u+w-n,v+h-11],[u+w-11,v+h-n],[u+11,v+h-n],[u+n,v+h-11]].map(([a,b])=>at(a,b,d));
      const a=rim(-3,1.381),b=rim(3,1.413);
      for(let k=0;k<8;k++)face(a[k],a[(k+1)%8],b[(k+1)%8],b[k],k===5?white:k===1?navy:'#7796b1');
    }
    box((l+r)*.5,10.062,Z+1.37*s,r-l,.052,.056,white);
  }
  // Each transverse knot gives height, half-beam, nose reach, nose half-beam and finish.
  const shell=[
    [7.76,1.04,6.68,.9,navy],[7.863,1.23,6.86,1.04,azure],[8.02,1.38,6.94,1.115,azure],
    [8.24,1.38,6.95,1.139,white],[8.535,1.38,6.93,1.15,teal],[8.66,1.38,6.89,1.15,ink],
    [9.9,1.38,6.534,1.10,navy],[10.04,1.38,6.49,1.077,white],[10.18,1.31,6.43,1.02,silver],
    [10.282,1.1,6.39,.921,white],[10.33,.79,6.35,.716,silver]
  ];
  for(let j=-1;j<=1;j++){
    const x=j*14.2-3;hit(x,9,Z,13.9,2.66,2.76,'市电','metal');
    const l=x-(j===-1?5.94:6.91),r=x+(j===1?5.94:6.91);
    const sideAt=(q,u,s)=>[u,q[0],Z+s*q[1]];
    const end=(q,s)=>[x+j*q[2],q[0],Z+s*q[3]];
    const cheek=(q,s)=>[x+j*(q[2]-.201),q[0],Z+s*(q[1]*.705+q[3]*.295)];
    for(let k=0;k<shell.length-1;k++){
      const a=shell[k],b=shell[k+1],col=a[4];
      for(const s of [-1,1]){
        if(k<2||k>6)face(sideAt(a,l,s),sideAt(a,r,s),sideAt(b,r,s),sideAt(b,l,s),col);
        if(j){
          const u=j<0?l:r;
          face(sideAt(a,u,s),cheek(a,s),cheek(b,s),sideAt(b,u,s),k===5?'#224d72':col);
          face(cheek(a,s),end(a,s),end(b,s),cheek(b,s),k===5?'#245379':col);
        }
        if(s!==j){
          const u=s<0?l:r;
          face(sideAt(a,u,-1),sideAt(a,u,1),sideAt(b,u,1),sideAt(b,u,-1),navy);
        }
      }
      if(j)face(end(a,j),end(a,-j),end(b,-j),end(b,j),k===5?windshield:col);
    }
    for(const q of [shell[0],shell[shell.length-1]]){
      face(sideAt(q,l,-1),sideAt(q,r,-1),sideAt(q,r,1),sideAt(q,l,1),q[4]);
      if(j){
        const u=j<0?l:r;
        face(sideAt(q,u,-1),sideAt(q,u,1),cheek(q,1),cheek(q,-1),q[4]);
        face(cheek(q,-1),cheek(q,1),end(q,1),end(q,-1),q[4]);
      }
    }
    box(x,7.72,Z,13.61,.37,2.39,navy);
    for(const s of [-1,1]){
      windows(l,r,s);
      const u=x+s*3.64;
      box(u,10.437,Z,2.57,.253,1.892,navy);box(u,10.574,Z,2.42,.123,1.81,silver);
      for(let i=-2;i<=2;i++)box(u+i*.417,10.642,Z,.237,.051,1.55,'#607d9c');
      if(j){
        box(x+6.926*j,8.391,Z+s*.771,.105,.267,.684,ink);
        glow(x+6.986*j,8.393,Z+s*.81,.026,.125,.48,cream);
        glow(x+6.99*j,8.392,Z+s*.487,.025,.12,.069,gold);
        box(x+6.18*j,8.03,Z+s*1.37,.45,.086,.048,sky);
      }
    }
    if(j){
      box(x+j*6.865,7.946,Z,.16,.315,.751,ink);
      box(x+j*6.949,7.93,Z,.145,.148,.357,silver);
      glow(x+j*6.956,8.393,Z,.039,.045,.558,sky);
    }
  }
  for(const x of [-10.1,4.1]){
    box(x,9,Z,.39,2.218,2.274,ink);
    for(const dx of [-.117,0,.117])box(x+dx,9,Z,.057,2.329,2.405,'#56708b');
  }
  // Equipment wells at the carriage ends and one folded copper collector above the central car.
  for(const x of [-17.2,-3,11.2])for(const d of [-1,1]){
    box(x,7.819,Z+d*1.222,3.62,.172,.126,'#405576');
    for(const u of [x-4.61,x+4.61]){
      box(u,7.781,Z+d*1.227,2.46,.322,.117,ink);
      for(const k of [-.62,.62])box(u+k,7.804,Z+d*1.299,.32,.236,.075,'#748ba1');
    }
  }
  box(-3,10.37,Z,2.55,.117,1.28,navy);
  for(const d of [-1,1]){
    const z=Z+d*.411;
    box(-3,10.479,z,2.22,.119,.113,silver);
    rod(-3.9,10.52,z,-2.24,11.041,z,.061,'#e26947');
    rod(-2.24,11.041,z,-3.27,11.56,z,.048,'#f3a34d');
    box(-2.24,11.041,z,.165,.153,.175,navy);
    box(-3.9,10.546,z,.224,.172,.203,ink);
  }
  box(-3.27,11.57,Z,.236,.099,1.79,navy);
  box(-3.27,11.637,Z,.197,.044,1.65,silver);
  finish(enamel,new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.12}),'D.U. / 滨海线车体与折翼站棚');
  finish(print,livery,'D.U. / 飞燕号涂装与站牌');
}

function schalePark({g,T,root,kit,half,updateList}){
  const {box,rod,block,hit,art,panel,glow,sign,poly,text,brand}=kit;
  const {tree,planter,finish}=schaleGarden(g,kit);
  const cream='#f9f4e1',white='#e9f5ff',turq='#259c93',dark='#253858',gold='#ffce69',wood='#b77754';
  for(const [x,z,k,h] of [[-34.6,8,0,6.7],[-31,-6.5,1,5.9],[-23.6,-6.2,0,5.7],[-12.4,8.6,1,6],[-9.1,-6.2,2,5.7],[-5.2,12,1,6.7],
   [7,-6.8,1,6.4],[12,8.6,0,6.6],[19.4,8.3,1,7.3],[20.2,-7.7,0,6.5],[27.4,-6.55,1,6.8],[27,9.7,1,6.8],
   [-26,12.8,0,6],[-23.6,19.4,1,7.4],[-26.4,26.8,1,6.6],[-17.8,26,0,6.3],[-9.6,25.8,1,5.9],[-6.7,21.5,2,5.8],
   [6.6,22.7,0,6],[17.7,22.7,1,6.2],[36.3,17.5,0,6.3],[-10,-27.4,0,5.7],[18,-26.1,0,6.1],[33.4,-27,1,6.4]]){
    tree(x,z,k,h);hit(x,1.42,z,.36,2.84,.36,'行道树');box(x,.042,z,1.47,.085,1.47,'#344863');
    for(let j=-2;j<=2;j++)box(x+j*.25,.094,z,.09,.022,1.3,'#7789a0');
  }
  for(const r of [[-30.6,8.5,3.62,1],[-26.5,-6.45,2.9,.96],[-16.9,10.9,4.82,1.38],[-8.3,10.9,4.06,1.38],[-25,16.1,1,3.9],
    [-22.3,26,4.4,1.34],[-7.2,17.2,1.3,3.15],[-24.6,22.86,3.76,1.27],[-3.6,20.6,1.1,4.42],[7.35,9.7,1.95,1.08],
    [14.66,9.72,2.8,1.2],[10.6,-6.84,3.25,.93],[26.8,-2.99,1.1,2.5],[24.1,8.82,2.92,1.35],[30.46,-8.95,1.38,3.3],
    [16.8,-13,1.19,4.1],[27,14,3.93,1.34],[5,-25.25,2.8,1.15]]){
    const [x,z,w,d]=r;planter(...r);hit(x,.34,z,w,.68,d,'花坛');
  }
  finish();
  const arch=art(1024,218,(p,w,h)=>{
    p.fillStyle='#15756e';p.fillRect(0,0,w,h);p.fillStyle='#e1fff4';p.fillRect(9,9,w-18,h-18);p.fillStyle='#217774';p.fillRect(18,18,w-36,h-36);
    for(const x of [99,925]){
      p.save();p.translate(x,108);
      for(let j=0;j<5;j++){
        p.rotate(2*Math.PI/5);p.fillStyle=cream;p.beginPath();p.ellipse(0,-35,15,26,0,0,2*Math.PI);p.fill();
      }
      p.fillStyle=gold;p.beginPath();p.arc(0,0,12,0,2*Math.PI);p.fill();p.restore();
    }
    text(p,'小 兔 公 园',512,121,103,cream,900,'center');
    text(p,'K O U S A G I    P A R K',512,177,38,'#b6f4c1',750,'center');
  });
  for(let x of [-20.53,-14.47]){
    block(x,1.9,11,.27,3.8,.31,turq,'公园门柱');box(x,.36,11,.49,.72,.52,white);glow(x,3.86,11,.26,.17,.27,gold);
  }
  box(-17.5,3.58,11,6.83,.26,.38,dark);box(-17.5,3.38,11,5.13,1.05,.27,turq);hit(-17.5,3.38,11,5.13,1.05,.27,'公园标识');
  panel(arch,-17.5,3.38,10.79,5.04,1.08,Math.PI);panel(arch,-17.5,3.38,11.21,5.04,1.08,0);
  // Small shelter in the park, a hand-painted camp emblem on both gables.
  const tent=art(512,296,(p,w,h)=>{
    poly(p,'#446d6b',0,h,256,0,w,h);poly(p,'#739f89',20,h,256,20,w-22,h);poly(p,'#24374a',143,h,256,38,369,h);
    poly(p,'#e5c078',0,h,256,0,253,12,10,h);poly(p,'#e5c078',w,h,256,0,259,12,w-10,h);text(p,'01',384,274,32,white);
  });
// Sloped canvas, on the original poles. All seams and the patch share a single texture.
  const cloth=art(768,640,(p,w,h)=>{
    const grad=p.createLinearGradient(0,0,0,h);
    for(const [t,c] of [[0,'#c8dbc5'],[.09,'#96baa0'],[.48,'#799e83'],[.93,'#507465'],[1,'#334e50']])grad.addColorStop(t,c);
    p.fillStyle=grad;p.fillRect(0,0,w,h);
    for(let i=0;i<38;i++){
      const x=i*21.3;
      poly(p,'#e7ffe816',x,0,x+4,0,x+23,h,x+5,h*.73);
      poly(p,'#1c473118',x,h,x+4,h,x+16,0);
    }
    for(let x of [37,208,560,731]){
      p.fillStyle='#355b51';p.fillRect(x-7,0,14,h);
      p.fillStyle='#94bd91';p.fillRect(x-2,0,6,h);
      p.fillStyle='#fff7d6';for(let y=0;y<h;y+=13)p.fillRect(x+9,y,2,8);
    }
    for(const [y,d,c] of [[0,23,'#466557'],[517,67,'#364f4a'],[520,12,'#edb860'],[556,5,cream],[614,26,'#324e52']]){
      p.fillStyle=c;p.fillRect(0,y,w,d);
    }
    for(const x of [123,645]){
      p.fillStyle='#344f4c';p.fillRect(x-56,193,112,140);
      for(let i=0;i<5;i++){
        p.fillStyle='#79a490';p.fillRect(x-48,201+i*25,96,14);
        p.fillStyle='#a0c69d';p.fillRect(x-48,201+i*25,96,4);
      }
    }
    p.fillStyle='#2c504b';p.beginPath();p.arc(384,265,126,0,7);p.fill();
    p.strokeStyle='#ffe1a4';p.lineWidth=6;p.stroke();
    poly(p,cream,308,292,375,206,395,233,411,213,465,292);
    poly(p,'#4b7562',337,291,375,236,389,256,411,240,442,291);
    p.fillStyle='#ffb865';p.beginPath();p.arc(437,204,17,0,7);p.fill();
    text(p,'C A M P   0 1',384,337,27,cream,800,'center');
    text(p,'K O U S A G I   /   P A R K',384,461,19,cream,800,'center');
  });
  const fabric=new T.MeshStandardMaterial({map:cloth.map,roughness:.97,side:T.DoubleSide});
  for(const s of [-1,1]){
    const mesh=new T.Mesh(new T.PlaneGeometry(3.614,2.955,12,12),fabric);
    const a=mesh.geometry.attributes.position;
    for(let i=0;i<a.count;i++){
      const z=a.getX(i),u=(1-a.getY(i)/1.4775)*.5;
      const fold=.031*Math.cos(7*z)*Math.sin(Math.PI*u);
      a.setXYZ(i,s*(u*1.864+fold),2.252-2.227*u+fold,-s*z);
    }
    mesh.geometry.computeVertexNormals();mesh.position.set(-23,0,23.6);
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    panel(tent,-23,1.12,23.6+s*1.79,3.75,2.26,s===1?0:Math.PI);
  }
  hit(-23,.63,23.6,3.44,1.26,3.46,'公园帐篷');hit(-23,1.67,23.6,1.22,.82,3.46,'公园帐篷');
  for(const [x,z,dir] of [[-14,23,-1],[-10.2,14,1],[-21.8,14.65,1],[21.7,-9.68,1],[12,-25,1]]){
    for(const s of [-1,1]){box(x+s*.94,.22,z,.11,.44,.58,dark);box(x+s*.94,.69,z-dir*.26,.073,.78,.073,dark)}
    for(let j=0;j<4;j++)box(x,.48,z-.24+j*.16,2.42,.085,.125,wood);
    for(let j=0;j<3;j++)box(x,.75+j*.15,z-dir*.31,2.43,.12,.071,wood);
    hit(x,.53,z,2.45,1.06,.59,'长椅');
  }
  // A fountain of paper-thin petals drifts through the park and across the boulevard.
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const count=g.quality.name==='low'?70:160,m=new T.Object3D();
    const petals=new T.InstancedMesh(new T.CircleGeometry(1,5),new T.MeshBasicMaterial({color:0xffccd8,side:T.DoubleSide}),count);
    petals.frustumCulled=false;petals.name='街角 / 落樱';root.add(petals);
    updateList.push(()=>{
      const time=g.time.t;
      for(let j=0;j<count;j++){
        const t=(time*(.085+.019*(j%5))+j*.637)%1,dd=j%4;
        m.position.set([-25,-14,17,23][dd]+j*7.835%10+t*4+Math.sin(j+t*8)*.62,6.04*(1-t)+.036,[18,8,-8,8][dd]+j*1.37%4.6-4*t+.55*Math.cos(j+7*t));
        m.rotation.set(7*t+j,16*t,11*t+j);m.scale.set(.022,.043,.015);m.updateMatrix();petals.setMatrixAt(j,m.matrix);
      }petals.instanceMatrix.needsUpdate=true;
    });
  }
}
function schaleControls({g,T,root,kit,v,half,objectives,updateList}){
  const {box,block,hit,glow,rod,art,sign,panel,text,poly}=kit;
  const metal='#324b67',white='#deefff',navy='#172a4a';
  const stations=[[-16.3,18.1,'小兔公园','PARK','#65e9ce',Math.PI],[0,-18.6,'高架车站','STATION','#64ddff',0],[24.6,-4.83,'前广场','PLAZA','#ffc669',-half]];
  stations.forEach(([x,z,title,zone,hue,yaw],i)=>{
    const letter='ABC'[i],obj=new T.Group(),pos=v(x,z),across=yaw===-half;
    obj.name=letter+' · '+title;obj.position.copy(pos);obj.rotation.y=yaw;root.add(obj);
    const sx=Math.sin(yaw),sz=Math.cos(yaw);
    const plate=art(768,242,(p,w,h)=>{
      p.fillStyle=navy;p.fillRect(0,0,w,h);p.fillStyle=hue;p.fillRect(9,9,216,224);p.fillRect(244,211,510,9);
      text(p,letter,117,191,201,navy,950,'center');text(p,'中继站  /  '+zone,253,66,49,hue,800,'left',481);text(p,title,246,185,111,white,900,'left',502);
    });
    const consolePanel=art(400,460,(p,w,h)=>{
      p.fillStyle=metal;p.fillRect(0,0,w,h);p.fillStyle=navy;p.fillRect(14,20,372,267);text(p,'SIGNAL   /   '+letter,29,69,41,hue);
      for(let k=0;k<20;k++){let j=28+90*Math.pow(Math.sin(k*.84),2);p.fillStyle=hue;p.fillRect(35+k*17,151-j/2,10,j)}
      text(p,'D.U.   LINK',198,265,41,white,850,'center');for(let j=0;j<5;j++){p.fillStyle=navy;p.fillRect(25,333+20*j,204,13)}
      p.fillStyle='#ffad45';p.fillRect(279,352,75,55);
    });
    box(x,.18,z,1.18,.36,1.18,metal);
    box(x,.97,z,.99,1.39,.69,white,yaw);hit(x,.86,z,across?.78:1.02,1.72,across?1.02:.78,'中继站 '+letter,'metal');
    box(x,2.08,z,.12,.98,.12,metal);box(x,2.59,z,2.14,.74,.14,navy,yaw);
    for(const s of [-1,1]){
      const a=yaw+(s===1?0:Math.PI);
      panel(plate,x+s*sx*.08,2.59,z+s*sz*.08,2.1,.68,a);
      panel(consolePanel,x+s*sx*.352,1.02,z+s*sz*.352,.88,1.03,a);
    }
    const status=new T.MeshBasicMaterial({color:0xff894e,toneMapped:false});
    const lamp=new T.Mesh(new T.BoxGeometry(.99,.153,.7),status);lamp.position.y=1.724;obj.add(lamp);
    const dome=new T.Mesh(new T.SphereGeometry(.125,10,6),status);dome.position.y=3.038;obj.add(dome);
    const ring=new T.Mesh(new T.RingGeometry(1.08,1.129,48),status);ring.position.y=.023;ring.rotation.x=-half;obj.add(ring);
    obj.userData.setState=state=>{obj.userData.stage=state;status.color.setHex(state==='cut'?0x53ffcd:state==='cutting'?0xffffab:0xff8054);ring.visible=state!=='cut'};
    obj.userData.setState('live');
    updateList.push(()=>{if(obj.userData.stage!=='cut')dome.scale.setScalar(1+.18*Math.sin(4*g.time.t+i));});
    objectives.push({id:'relay_'+letter.toLowerCase(),label:'中继站 '+letter+' · '+title,zone:zone.toLowerCase(),pos,object:obj});
  });
}

/** D.U. outer district. Call once, before the host flushes its box / rod batches.
 *  All coordinates are in metres. No lights, floor, camera, frame hooks or gameplay state.
 *  The returned counts are optional diagnostics. The host owns the scene resources.
 */
function schaleHorizon(g, kit) {
  const T = g.THREE, { group, box, rod, art } = kit;
  const quality = g.quality?.name || 'medium';
  const low = quality === 'low' || quality === 'test';
  const rich = quality === 'high' || quality === 'ultra';
  const size = rich ? 1536 : 1024;
  const stats = { buildings: 0, viaducts: 0, skybridges: 0, halos: 0, beams: 0,
    boxes: 0, rods: 0, atlasSize: size, meshes: 0, triangles: 0 };
  const { PI, sin, cos } = Math, tau = 2 * PI;
  // Independent streams: changing window detail cannot move a building or consume g.rng.
  function random(seed) {
    return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  }

  // One mipmapped atlas. The upper 2 x 4 cells are 8 bays by 14 storeys each.
  // The service strip holds the civic lettering, train windows, vents and a white swatch.
  function paint(ctx, w, h) {
    ctx.save();
    ctx.scale(w / 1024, h / 1024);
    function fill(ink, x, y, dx, dy) {
      ctx.fillStyle = ink;
      ctx.fillRect(x, y, dx, dy);
    }
    function shape(ink, ...points) {
      ctx.beginPath();
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
      ctx.fillStyle = ink;
      ctx.fill();
    }
    function wash(y, height, colors) {
      const grad = ctx.createLinearGradient(0, y, 0, y + height);
      colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
      fill(grad, 0, y, 256, height);
    }
    const glass = [
      ['#97e1fc', '#b3d3ec', '#729ac8', '#4376aa', '#345484'], // polar glass
      ['#6ea8db', '#527eae', '#395a90', '#294771', '#293d62'], // blue-black fins
      ['#a2c9fa', '#f4c5cb', '#aeabd0', '#6286b7', '#414e80'], // sunset
      ['#94bfd6', '#7eb4d7', '#5f87ad', '#38638e', '#354d71'], // ribbon windows
      ['#71cedd', '#58a8c7', '#39789d', '#2a507e', '#233e68'], // teal shutters
      ['#8badda', '#7394c6', '#4e74ab', '#384d80', '#2e3b65'], // terraces
      ['#6586ba', '#3d5a87', '#314873', '#25385f', '#1d2c50'], // station glazing
      ['#c9ceed', '#cfaecc', '#888dba', '#57628c', '#464976']  // evening offices
    ];
    fill('#ffffff', 0, 0, 1024, 1024);
    glass.forEach((colors, k) => {
      const rand = random(7893 + 34 * k), bands = k === 3 || k === 5 || k === 7;
      ctx.save();
      ctx.translate((k % 4) * 256, (k >> 2) * 448);
      ctx.beginPath(); ctx.rect(0, 0, 256, 448); ctx.clip();
      wash(0, 448, colors);
      // A reflected cloud bank, the opposite roof line and broad, oblique glints.
      const cy = 68 + rand() * 88;
      for (let i = 0; i < 9; i++) {
        const x = rand() * 300 - 90, y = cy + rand() * 54 - x * .13;
        shape(k === 2 || k === 7 ? '#fff1d03e' : '#ffe1e522', x, y, x + 20, y - 8,
          x + 52, y - 10, x + 120, y - 15, x + 46, y - 2);
      }
      for (let x = -10; x < 256;) {
        const y = 175 + 140 * rand(), dx = 15 + 55 * rand();
        fill('#17376738', x, y, dx, 448 - y);
        fill('#17376738', x + 5, y - 9, dx * .45, 9);
        fill('#22457128', x, y, 6, 448 - y);
        x += dx;
      }
      const streak = 35 + 130 * rand();
      shape('#e3f9ff20', streak, 0, streak + 80, 0, streak - 160, 448, streak - 225, 448);
      shape('#ffffff17', streak - 6, 0, streak - 2, 0, streak - 227, 448, streak - 233, 448);
      for (let col = 0; col < 8; col++) {
        const x = col * 32;
        fill(rand() < .52 ? '#20477922' : '#bdeaff26', x, 0, 32, 448);
        fill('#e7fafc31', x + 3, 0, 2, 448);
      }
      for (let floor = 0; floor < 14; floor++) {
        const y = floor * 32;
        const rooms = rand() < .39, warm = rand() < .61;
        let on = rooms && rand() < .5;
        for (let col = 0; col < 8; col++) {
          const x = col * 32;
          if (rand() < .54) on = rand() < (rooms ? .54 : .07);
          if (on) {
            fill(warm ? '#ffc88be6' : '#a3ebffc8', x + 1, y + 4, 30, bands ? 16 : 21);
            fill(warm ? '#fff5d6' : '#ecffff', x + 2, y + 4, 28, 4);
            fill('#374e834f', x + 1, y + 16, 30, 9);
            fill('#fff9d477', x + 3, y + 9, 3, 9);
          } else {
            fill(rand() < .5 ? '#17336616' : '#ddfaff13', x, y, 32, 32);
            if (rand() < .3) fill('#b8dcf55c', x + 1, y + 3, 30, 3 + rand() * 11);
            if (rand() < .19) fill('#e6f7ff87', x + 5, y + 5, 18, 1.6);
          }
          if (k === 1 || k === 4) fill('#1c365455', x + 16, y, 1.5, 32);
        }
        fill('#1b325a84', 0, y, 256, 3);
        fill('#1a3a61ac', 0, y + 29, 256, 3);
        fill('#cbfaff86', 0, y + 28, 256, 1);
        if (bands) {
          fill('#213860af', 0, y + 20, 256, 3);
          fill(k === 7 ? '#c9bed4' : '#d9e6f3', 0, y + 23, 256, k === 5 ? 10 : 7);
          fill('#ffffff', 0, y + 23, 256, 1.5);
        }
      }
      for (let x = 0; x <= 256; x += 32) {
        fill('#243b60a3', x - 1, 0, 2, 448);
        if (k === 1 || k === 4 || (k === 5 && x % 64 === 0)) {
          fill('#22395fa5', x, 0, 5, 448);
          fill(k === 1 ? '#93add5' : '#c5f3f5', x, 0, 2.8, 448);
        }
      }
      ctx.restore();
    });
    // Civic wayfinding: a two-colour folded ribbon, hand-set D.U. and annex number.
    fill('#214775', 0, 896, 256, 128);
    fill('#36bfec', 6, 902, 244, 116);
    shape('#1472b3', 6, 985, 69, 902, 250, 902, 250, 1018, 6, 1018);
    shape('#fff8e6', 14, 976, 44, 932, 61, 932, 31, 976);
    shape('#8ef9ff', 36, 976, 66, 932, 81, 955, 67, 976);
    fill('#ffcf87', 84, 984, 147, 4);
    ctx.fillStyle = '#f5feff'; ctx.font = '900 64px Arial, sans-serif';
    ctx.fillText('D.U.', 88, 977, 146);
    fill('#32426b', 256, 896, 128, 128);
    fill('#ff956f', 265, 906, 110, 10);
    ctx.fillStyle = '#fffbeb'; ctx.font = 'bold 85px Arial, sans-serif';
    ctx.fillText('07', 271, 996, 98);
    fill('#dfeefb', 384, 896, 512, 128);
    fill('#25365c', 384, 917, 512, 68);
    for (let x = 388; x < 895; x += 56) {
      fill('#63acc7', x + 1, 923, 48, 54);
      fill('#cdeef8', x + 3, 925, 43, 9);
      fill('#3a698b', x + 1, 961, 48, 16);
      shape('#c6e3f35a', x + 1, 961, x + 20, 923, x + 36, 923, x + 10, 977, x + 1, 977);
    }
    fill('#0fbada', 384, 993, 512, 12);
    fill('#20467a', 384, 1005, 512, 5);
    fill('#475a7f', 896, 896, 128, 64);
    for (let y = 898; y < 960; y += 8) fill('#9eb0ca', 896, y, 128, 3);
    ctx.restore();
  }

  const wallMat = art(size, size, paint);
  wallMat.vertexColors = true;
  const white = [976, 991, 0, 0], logo = [4, 900, 248, 120], annex = [260, 900, 120, 120];
  const train = [386, 899, 508, 122], vents = [900, 899, 120, 58];
  const rgbCache = new Map();
  function rgb(css, light = 1) {
    if (!rgbCache.has(css)) rgbCache.set(css, new T.Color(css));
    const c = rgbCache.get(css);
    return [c.r * light, c.g * light, c.b * light];
  }
  const solid = { pos: [], col: [], idx: [], uv: [] }, light = { pos: [], col: [], idx: [] };
  function flush(data, mat, name) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(data.pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(data.col, data.uv ? 3 : 4));
    if (data.uv) geo.setAttribute('uv', new T.Float32BufferAttribute(data.uv, 2));
    geo.setIndex(data.idx);
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    stats.meshes++;
    stats.triangles += data.idx.length / 3;
  }
  // Bottom left, bottom right, top right, top left. Atlas coordinates start at the top.
  function face(a, b, c, d, tex, bottom, top = bottom) {
    const n = solid.pos.length / 3, [x, y, w, h] = tex;
    const l = x / 1024, r = (x + w) / 1024, u = 1 - y / 1024, v = 1 - (y + h) / 1024;
    solid.pos.push(...a, ...b, ...c, ...d);
    solid.col.push(...bottom, ...bottom, ...top, ...top);
    solid.uv.push(l, v, r, v, r, u, l, u);
    solid.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  // A facade faces local +Z. The four street fronts look inward. On the east
  // front, increasing the street coordinate u goes right (+world Z) from spawn.
  function street(x, z, yaw) {
    const c = cos(yaw), s = sin(yaw);
    const at = (u, y, v) => [x + c * u + s * v, y, z - s * u + c * v];
    function block(u, y, v, w, h, d, ink) {
      box(...at(u, y, v), w, h, d, ink, yaw);
      stats.boxes++;
    }
    function bar(u, y, v, a, b, f, r, ink) {
      rod(...at(u, y, v), ...at(a, b, f), r, ink);
      stats.rods++;
    }
    // Put every mapped panel in the same indexed mesh, including the side returns.
    function sign(u, y, v, width, height, tex, ink = '#ffffff') {
      const l = u - width / 2, r = l + width, b = y - height / 2, t = b + height;
      face(at(l, b, v), at(r, b, v), at(r, t, v), at(l, t, v), tex, rgb(ink));
    }
    return { at, block, bar, sign };
  }
  const east = street(0, 0, -PI / 2), west = street(0, 0, PI / 2);
  const north = street(0, 0, 0), south = street(0, 0, PI);
  const shell = '#c1d3e5', trim = '#e7eeef', shade = '#526686', dark = '#35466a';
  const ice = '#62e1ff', apricot = '#ffb283';
  const style = random(32602);
  function tower(row, u, range, w, h, d, kind, type = 'office') {
    stats.buildings++;
    const { at, block, bar, sign } = row;
    const v = -range, front = v + d / 2, l = u - w / 2, r = l + w;
    const out = type === 'far', base = type === 'podium', special = type === 'crown';
    // Stagger the occupied floors and crop to whole window bays. The podiums
    // sample darker glass reflecting adjacent streets rather than open sky.
    const variation = Math.abs(Math.round(u * 13 + range * 31));
    const crop = (k, width) => {
      const cols = Math.min(8, Math.max(2, Math.round(width / 1.85)));
      const rows = Math.min(14, Math.max(2, Math.round(h / 2.35)));
      const offsetX = variation % (9 - cols);
      const offsetY = base ? Math.max(0, 14 - rows - variation % 5) : variation % (15 - rows);
      return [(k % 4) * 256 + 32 * offsetX + 3, (k >> 2) * 448 + 32 * offsetY + 3,
        cols * 32 - 6, rows * 32 - 6];
    };
    // Only street-facing walls and both returns are reachable by a camera in the arena.
    const a = at(l, -.45, front), b = at(r, -.45, front);
    const c = at(r, h, front), e = at(l, h, front);
    const backL = at(l, h, v - d / 2), backR = at(r, h, v - d / 2);
    const brightness = .84 + style() * .23;
    face(a, b, c, e, crop(kind, w), rgb('#afbadd', brightness), rgb('#ffffff', brightness));
    const sideTex = crop(kind === 1 ? 6 : kind, d);
    const warmLeft = row === north || row === west;
    const sideL = rgb(warmLeft ? '#f8dcda' : '#8598c4');
    const sideR = rgb(warmLeft ? '#8598c4' : '#f8dcda');
    face(at(l, -.45, v - d / 2), a, e, backL, sideTex, sideL);
    face(b, at(r, -.45, v - d / 2), backR, c, sideTex, sideR);
    face(e, c, backR, backL, white, rgb('#99abc7'));
    if (out) {
      if (h > 32) {
        const top = h * .14;
        block(u - w * .095, h + top / 2, v, w * .64, top, d * .62, shade);
        if (!low) bar(u, h + top, v, u, h + top + 3.5, v, .09, shell);
      }
      return;
    }
    const lightEdge = [trim, '#9dadc6', '#f3d8dc', shell][kind % 4];
    const band = base ? .4 : .66;
    block(u, h, v, w + .24, band, d + .18, lightEdge);
    sign(u, h - band * .78, front + .025, w, band * .6, white, dark);
    if (base) {
      // Station service buildings with a shaded arcade and stair bulkhead.
      block(u, 2.85, front + .37, w + .32, .32, 1.08, shell);
      sign(u, 2.59, front + .04, w - .28, .23, white, kind === 6 ? apricot : ice);
      for (let x = l + .35; x < r; x += (w - .7) / 3) block(x, 1.35, front + .28, .29, 2.7, .46, shade);
    } else {
      for (const x of [l + .12, r - .12]) block(x, h / 2, front, .42, h, .5, lightEdge);
      if (kind === 0 || kind === 4 || special) {
        const x = u + w * (kind === 4 ? -.23 : .23);
        block(x, h * .5, front + .2, .86, h + 1.6, .81, shell);
        sign(x, h * .73, front + .62, .24, h * .51, white, ice);
      }
      if (type === 'hotel' || special) {
        for (let y = h - 5; y > 3; y -= special ? 10 : 5.3) {
          block(u, y, v, w + .72, .39, d + .68, lightEdge);
          sign(u, y - .35, front + .04, w - .35, .3, white, dark);
        }
      }
    }
    const left = style() > .5 ? 1 : -1;
    const m = u + left * w * .17, th = base ? 1.25 : 1.6 + style() * 1.5;
    block(m, h + th / 2, v, w * .45, th, d * .57, shade);
    sign(m, h + th * .57, v + d * .285 + .045, w * .39, th * .6, vents);
    block(m, h + th, v, w * .47, .2, d * .6, shell);
    if (!low || special) {
      for (let j = -1; j <= 1; j += 2) {
        const x = u - left * w * .26, z = v + j * d * .17;
        block(x, h + .73, z, w * .21, 1, d * .23, '#8196ac');
        sign(x, h + .78, z + d * .115 + .03, w * .17, .6, vents);
      }
    }
    if (!base && (special || kind % 3 === 1)) {
      const ht = h + th + (special ? 6.1 : 3.4);
      bar(m, h + th, v, m, ht, v, .09, dark);
      bar(m, ht - 1, v, m, ht, v, .11, apricot);
      if (!low) bar(m - .7, h + th, v, m - .7, ht - 1.8, v, .07, shell);
    }
    if (special) {
      // Asymmetric, open-backed crown. The centre slot is sky, not a painted panel.
      for (const x of [l + .35, r - .35]) block(x, h + 2.55, front, .74, 5.8, 1.4, trim);
      block(u, h + 5.24, front, w, .53, 1.36, trim);
      block(u, h + 4.83, front, w - .8, .22, 1.24, ice);
      sign(u - w * .105, h - 2.72, front + .12, w * .56, w * .275, logo);
    }
  }

  // The station and the low roofline leave the headquarters visible at (35, 2).
  const podiums = [
    [east, 62, [[-47,14,10],[-28,15,7],[-14,10,11],[6,18,6],[29,15,8],[47,14,12]]],
    [north, 52, [[-43,14,9],[-21,18,6],[5,14,10],[24,13,7],[44,16,9]]],
    [south, 53, [[-44,18,8],[-24,12,10],[-6,13,6],[21,19,9],[43,15,11]]],
    [west, 63, [[-45,16,10],[-20,17,6],[2,13,8],[26,16,7],[46,14,9]]]
  ];
  for (const [row, range, plots] of podiums) {
    plots.forEach(([u, w, h], j) => tower(row, u, range, w, h, 8, [3,6,5,7,1,3][j], 'podium'));
  }
  east.sign(-28, 4.45, -57.93, 5.05, 2.47, logo);
  south.sign(21, 6, -48.93, 6.8, 3.35, logo);

  // Hand-placed middle distance. Tuple = street u, distance, frontage, height,
  // depth, glass tile, optional roof treatment. Keep the central +X valley low.
  const blocks = [
    [east, [ [-71,82,12,29,12,3], [-57,78,12,33,11,1,'hotel'], [-37,78,11,21,9,0],
      [-21,83,13,13,11,2], [-6,80,12,16,9,5], [11,86,13,11,12,4],
      [25,76,10,18,10,3], [40,78,13,37,12,0,'crown'], [60.5,78,10,28,10,6], [74,84,12,20,11,7] ]],
    [north, [ [-64,73,11,19,12,1], [-49,70,13,34,11,2], [-33,69,10,26,9,5,'hotel'],
      [-14,73,13,16,13,6], [5,69,13,25,11,4], [21,69,11,32,11,0,'crown'],
      [40,74,14,14,10,7], [59,72,15,21,12,1] ]],
    [south, [ [-61,72,13,24,11,0], [-44,71,12,15,10,3], [-24,68,12,32,10,1,'hotel'],
      [-8,69,12,23,12,2], [12,73,14,11,8,6], [29,70,12,28,10,4], [44,70,11,21,11,3], [60,74,14,16,9,5] ]],
    [west, [ [-67,82,10,22,12,0], [-51,78,12,16,9,4], [-34,77,11,35,12,7], [-19,77,12,27,10,1],
      [1,83,16,13,10,3], [19,78,10,23,11,4], [35,78,15,32,12,2,'crown'], [53,78,12,18,11,5], [69,83,11,25,10,6] ]]
  ];
  for (const [row, plots] of blocks) for (const plot of plots) tower(row, ...plot);

  function skybridge(row, l, r, range, y) {
    const u = (l + r) / 2, w = r - l;
    row.block(u, y, -range, w, 2.45, 3.2, dark);
    row.block(u, y + 1.27, -range, w + .12, .26, 3.52, shell);
    row.block(u, y - 1.32, -range, w + .12, .42, 3.5, shade);
    const front = 1.64 - range;
    row.sign(u, y, front, w, 2.24, [3, 202, 250, 52]);
    row.sign(u, y - .94, front + .02, w, .16, white, '#ffdda3');
    if (w > 7) {
      for (let j = 0; j < 4; j++) {
        const x = l + w * j / 4;
        const left = j % 2 ? y + 1.1 : y - 1.1, right = 2 * y - left;
        row.bar(x, left, front + .13, x + w / 4, right, front + .13, .095, shell);
      }
    }
    stats.skybridges++;
  }
  skybridge(east, -51.2, -42.15, 78, 17.8);
  skybridge(east, 46.2, 55.8, 78, 22.5);
  skybridge(north, 11.3, 15.7, 69, 18);
  skybridge(south, 34.8, 38.7, 70, 14);
  skybridge(west, -28.7, -24.8, 77, 20);

  // The outer residential belt dips behind the observatory and headquarters.
  const skyline = random(1712);
  for (const row of [east, south, west, north]) {
    for (let j = -6; j <= 6; j++) {
      const u = j * 14.7 + (skyline() - .5) * 3;
      const range = (row === east || row === west ? 111 : 101) + skyline() * 12;
      const floors = 13 + skyline() * 27 + 5 * sin(j * 1.4);
      const valley = row === east && (j === -3 || Math.abs(j) < 2);
      const height = valley ? 13 + floors * .23 : floors;
      tower(row, u, range, 8 + skyline() * 5, height, 8 + skyline() * 4,
        Math.floor(skyline() * 8), 'far');
    }
  }

  // Needle tower, left of the principal sightline. Tapered ceramic braces carry
  // a cantilevered, two-level observatory. Retain the slot between the fork tips.
  function observatory(row, u, range) {
    const { at, block, bar, sign } = row;
    const v = -range;
    function taper(x0, x1, y0, y1, w0, w1, z, d, col) {
      const corners = (x, y, w) => [at(x - w / 2, y, z + d / 2), at(x + w / 2, y, z + d / 2),
        at(x + w / 2, y, z - d / 2), at(x - w / 2, y, z - d / 2)];
      const a = corners(x0, y0, w0), b = corners(x1, y1, w1);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        face(a[i], a[j], b[j], b[i], white, rgb(col, [1, .54, .46, .78][i]));
      }
      face(...b, white, rgb(col));
      face(...a.reverse(), white, rgb(col, .4));
    }
    tower(row, u, range, 11, 22, 9, 1, 'far');
    taper(u, u, 21, 44, 6.5, 3.8, v, 4.4, '#315c94');
    sign(u, 32.4, v + 2.24, 3.7, 22, [259, 4, 123, 420]);
    sign(u, 31.9, v + 2.27, .37, 19, white, '#82eaff');
    for (const dir of [-1, 1]) {
      taper(u + dir * 5.25, u + dir * 1.93, 18, 42.4, 1.65, .65, v + 1.3, 4, '#eef4ff');
      taper(u + dir * 2.06, u + dir * 4.8, 39.5, 43.2, .78, 1, v, 5.6, '#c1d7ec');
      taper(u + dir * 1.55, u + dir * 1.05, 46.3, dir < 0 ? 57.5 : 54, 1.42, .39, v, 2.1, '#ffe4dd');
      bar(u + dir * 4.72, 43.5, v + 3.2, u + dir * 1.72, 50.5, v, .077, shell);
    }
    taper(u, u, 42.2, 43.3, 8.3, 12.8, v, 7.5, '#7897b9');
    block(u, 44.8, v, 11.7, 3.1, 6.8, dark);
    sign(u, 44.8, v + 3.46, 11.71, 2.87, [2, 195, 250, 60]);
    for (const y of [43.35, 44.72, 46.35]) {
      block(u, y, v, 12.92, .32, 7.33, trim);
      sign(u, y + .23, v + 3.5, 11.75, .16, white, '#fff4c8');
    }
    block(u, 47.62, v, 4.3, 2.3, 3.3, shade);
    block(u, 48.83, v, 5, .27, 3.94, ice);
    bar(u, 48.6, v, u, 55.6, v, .42, dark);
    bar(u, 55.6, v, u, 63, v, .18, shell);
    bar(u, 63, v, u, 63.8, v, .22, apricot);
  }
  observatory(east, -35.5, 98);

  // One elevated line bends around two corners. Mitres share cross-sections so
  // the parapet, luminous band and the soffit have no cracks at the bends.
  function transit() {
    const route = [[-61,-43.5],[49,-43.5],[53,-39.5],[53,42],[44,51]];
    const offsets = route.map(([x, z], j) => {
      const [ax, az] = route[Math.max(0, j - 1)], [bx, bz] = route[Math.min(route.length - 1, j + 1)];
      const a = Math.atan2(z - az, x - ax), b = Math.atan2(bz - z, bx - x);
      const ang = !j ? b : j === route.length - 1 ? a : (a + b) / 2;
      const m = 1 / cos(ang - (!j ? b : a));
      return (y, r) => [x - r * sin(ang) * m, y, z + r * cos(ang) * m];
    });
    const edge = [[5.58,1.05,dark],[6.11,1.83,'#627d9a'],[6.23,2.04,shade],
      [6.53,2.04,shell],[6.66,2.06,'#66e4fc'],[6.95,2.04,trim],[6.95,-2.04,shell],[5.58,-1.05,dark]];
    for (let i = 1; i < offsets.length; i++) {
      const a = offsets[i - 1], b = offsets[i];
      for (let j = 0; j < edge.length; j++) {
        const [y, r] = edge[j], [yt, rt, col] = edge[(j + 1) % edge.length];
        face(a(y, r), b(y, r), b(yt, rt), a(yt, rt), white, rgb(col));
      }
    }
    function pier(row, u, v, lamp) {
      row.block(u, 2.55, v, .98, 5.9, 1.43, '#889cb5');
      row.block(u, 5.41, v, 2.1, .47, 2.84, '#b4c5da');
      row.block(u, .57, v, 1.32, 1.26, 1.76, shade);
      row.sign(u, 3.59, v + .74, .34, 2.8, white, '#c1d0dd');
      if (lamp) {
        row.bar(u, 6.8, v - 1.64, u, 11.62, v - 1.64, .065, shade);
        row.bar(u, 11.62, v - 1.64, u, 11.62, v + .42, .083, dark);
        row.block(u, 11.54, v + .1, .26, .16, .84, trim);
      }
    }
    [-48,-32,-16,0,16,32,48].forEach((u, i) => pier(north, u, -43.5, i % 2 === 1));
    [-37,-22,-6,10,26,42].forEach((u, i) => pier(east, u, -53, i % 2 === 0));
    // Project the stop number in front of the parapet, clear of the carriage.
    north.block(0, 5.7, -41.25, 2.68, 2.74, .64, dark);
    north.sign(0, 5.7, -40.88, 2.55, 2.55, annex);
    function cars(row, u, v, n) {
      for (let j = 0; j < n; j++) {
        const x = u + j * 8.65;
        row.block(x, 8.13, v, 8.4, 2.14, 2.36, shell);
        row.block(x, 9.23, v, 8.07, .19, 2.27, trim);
        row.sign(x, 8.13, v + 1.22, 8.42, 2.14, train);
        if (!low) row.block(x + .5, 9.46, v, 3.8, .34, 1.48, shade);
        if (j) row.block(x - 4.32, 8.08, v, .42, 1.94, 2, dark);
      }
      for (const end of [-1, 1]) {
        const x = (end < 0 ? u : u + (n - 1) * 8.65) + end * 4.4;
        row.block(x, 7.65, v, .7, 1.08, 2.34, trim);
        row.block(x, 8.59, v, .44, .89, 2.25, dark);
        row.block(x + end * .07, 7.9, v + 1.16, .47, .19, .1, end > 0 ? trim : apricot);
      }
    }
    cars(east, -24, -53, 2);
    cars(north, -5, -43.5, 3);
    stats.viaducts++;
  }
  transit();
  // Folded ridges only. The host sky remains visible above the irregular crest.
  function ridge(radius, height, ink, seed) {
    const jitter = random(seed), count = low ? 108 : 160;
    const points = [];
    for (let j = 0; j < count; j++) {
      const t = j * tau / count;
      const profile = .62 + .18 * sin(5 * t + seed) + .12 * cos(11 * t) + .06 * sin(27 * t);
      const y = height * (profile + .1 * jitter()), r = radius + 8 * jitter();
      points.push([r * cos(t), y, r * sin(t)]);
    }
    points.forEach((p, j) => {
      const q = points[(j + 1) % count];
      face([p[0], -2, p[2]], [q[0], -2, q[2]], q, p, white, rgb('#819ac1'), rgb(ink, .92 + .08 * jitter()));
    });
  }
  ridge(150, 49, '#b0add0', 4);
  ridge(130, 29, '#738cb3', 15);
  flush(solid, wallMat, 'D.U. / street fronts and ridges');

  // RGBA strips share a single depth-tested translucent draw. Feathered outer
  // edges also work on mobile without MSAA, bloom or per-frame camera updates.
  function ribbon(points, colors) {
    const n = light.pos.length / 3, width = colors.length;
    points.forEach((line, j) => {
      for (let i = 0; i < width; i++) {
        light.pos.push(...line[i]);
        light.col.push(...colors[i]);
        if (i && j) {
          const k = n + width * j + i;
          light.idx.push(k - width - 1, k - width, k, k - width - 1, k, k - 1);
        }
      }
    });
  }
  const rgba = (col, alpha) => [...rgb(col), alpha];
  const aqua = '#79edff', pearl = '#f0ffff';
  // Ellipses have real depth, pitch and parallax. Keep even the inside of
  // the widest arc beyond the exclusion rectangle, including its glow.
  function orbit(cx, cy, cz, rx, rz, pitch, bank, phase, primary) {
    stats.halos++;
    function point(t, offset) {
      const x = (rx + offset) * cos(t), z = (rz + offset) * sin(t);
      return [cx + x, cy + x * pitch + z * bank, cz + z];
    }
    const glow = [rgba(aqua, 0), rgba(aqua, .21), rgba(pearl, .91),
      rgba(pearl, .91), rgba(aqua, .21), rgba(aqua, 0)];
    const fine = [rgba(aqua, 0), rgba('#bbf6ff', .78), rgba(aqua, 0)];
    function arc(start, end, offset, w, soft) {
      const count = Math.max(2, Math.ceil((end - start) * (low ? 15 : 23)));
      const cross = soft ? [-2.5, -.66, -.38, .38, .66, 2.5] : [-1, 0, 1];
      const lines = [];
      for (let j = 0; j <= count; j++) {
        const t = phase + start + (end - start) * j / count;
        lines.push(cross.map(r => point(t, offset + r * w)));
      }
      ribbon(lines, soft ? glow : fine);
    }
    for (const [a, b] of [[.02,.62],[.69,1.43],[1.58,2.24],[2.27,2.4],[2.55,3.66],
      [3.78,4.12],[4.18,4.23],[4.37,5.28],[5.33,5.98],[6.05,6.16]]) {
      arc(a, b, 0, primary ? .79 : .55, true);
    }
    for (const a of [.72, 2.53, 3.76, 5.16]) {
      arc(a, a + .44, -1.85, .38, false);
      if (primary) {
        arc(a - .08, a + .17, 1.69, .32, false);
        for (let j = 0; j < 3; j++) arc(a + j * .036, a + j * .036 + .011, 3.05, .91, false);
      }
    }
  }
  orbit(112, 49, -12, 36, 67, -.05, .082, .3, true);
  orbit(-98, 43, 32, 25, 34, .1, -.14, 1.1, false);
  orbit(15, 38, 102, 36, 29, -.08, .04, .65, false);

  // Long columns with a narrow red core and diffuse edges. A vertical fan
  // faces the arena, so they keep their width from either side of the map.
  function anomaly(x, z, h, scale) {
    stats.beams++;
    const d = Math.hypot(x, z), dx = -z / d, dz = x / d;
    function point(y, offset) { return [x + dx * offset, y, z + dz * offset]; }
    const levels = [[2,0,1.6],[17,.81,1.27],[36,1,1],[h * .82,.77,.58],[h,0,.15]];
    const shades = [[-4,0],[-1,.18],[-.33,.64],[-.1,.96],[.1,.96],[.33,.64],[1,.18],[4,0]];
    const start = light.pos.length / 3;
    for (const [y, strength, spread] of levels) {
      for (let i = 0; i < shades.length; i++) {
        const [offset, alpha] = shades[i], k = light.pos.length / 3;
        light.pos.push(...point(y, offset * scale * spread));
        light.col.push(...rgba(Math.abs(offset) <= .1 ? '#ff766e' : '#ff1645', alpha * strength));
        if (i && k >= start + shades.length) {
          const prev = k - shades.length;
          light.idx.push(prev - 1, prev, k, prev - 1, k, k - 1);
        }
      }
    }
    for (let j = 0; j < 3; j++) {
      const y = h * (.44 + j * .091), offset = scale * (j % 2 ? 1.1 : -1.65);
      ribbon([[point(y, offset), point(y + 1.8, offset + .23)],
        [point(y + 4, offset), point(y + 5, offset + .09)]], [rgba('#ff4855', .84), rgba('#ff927c', .07)]);
    }
  }
  anomaly(105, 79, 86, 1.33);
  anomaly(117, 72, 63, .8);
  anomaly(88, -81, 78, 1.1);
  anomaly(-43, -104, 73, .99);
  anomaly(-101, 39, 76, 1.15);
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true,
    depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: true });
  glowMat.forceSinglePass = true;
  flush(light, glowMat, 'D.U. / broken orbits and red shafts');
  return stats;
}

// D.U. public fleet. Local metres, +X nose, +Z boarding side, Y=0 road.
// One opaque, fogged atlas per kit. Meshes are instantiated only on first use.
function schaleVehicles(g, kit) {
  const T = g.THREE, { group, art } = kit;
  const PI = Math.PI, tau = PI * 2, { sin, cos } = Math;
  const ink = '#17253e', trim = '#314360', metal = '#a3bfd5', snow = '#f7ffff';
  const cream = '#fff5de', coral = '#fb513a', orange = '#ff923c', gold = '#ffda6f';
  const blue = '#2164cc', ice = '#70efff', red = '#ff334c', white = '#ffffff';
  const paints = ['#f6fbff', '#58c5ef', '#ff8b61', '#7de1c6', '#bbacf8'];
  // Pixel rectangles are inset at sampling time. The last strip is a solid white texel.
  const side = [0,0,544,248], screen = [552,0,472,248], busSide = [0,256,1024,168];
  const door = [0,432,136,224], led = [144,432,408,104], vent = [416,544,136,112];
  const hubBus = [560,432,224,224], hubCar = [792,432,224,224];
  const duty = [0,664,512,104], civil = [0,776,512,104], head = [520,664,504,152];
  const tail = [520,824,504,152], mask = [0,888,512,128], solid = [720,998,0,0];
  const plates = [[144,544,128,52],[280,544,128,52],[144,604,128,52],[280,604,128,52]];

  function paint(c, w, h) {
    c.save(); c.scale(w/1024, h/1024); c.fillStyle = white; c.fillRect(0,0,1024,1024);
    function tile([x,y,u,v], draw) {
      c.save(); c.translate(x,y); c.beginPath(); c.rect(0,0,u,v); c.clip(); draw(u,v); c.restore();
    }
    function fill(color,x,y,a,b) { c.fillStyle = color; c.fillRect(x,y,a,b); }
    function poly(color,...xy) {
      c.beginPath();
      for (let i=0; i<xy.length; i+=2) c.lineTo(xy[i],xy[i+1]);
      c.closePath(); c.fillStyle = color; c.fill();
    }
    function disk(color,x,y,r) { c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=color; c.fill(); }
    function text(s,x,y,size,color,width) {
      c.fillStyle=color; c.font='900 '+size+'px Arial, sans-serif'; c.fillText(s,x,y,width);
    }
    function grad(y,dy,...colors) {
      const f=c.createLinearGradient(0,y,0,y+dy);
      colors.forEach((col,k)=>f.addColorStop(k/(colors.length-1),col)); return f;
    }
    function reflect(width,draw) {
      draw(); c.save(); c.translate(width,0); c.scale(-1,1); draw(); c.restore();
    }
    // An orbital ticket folded into a swift. The same mark is stamped on both hubs.
    function swift(x,y,s,col,tip) {
      c.save(); c.translate(x,y); c.scale(s,s);
      poly(col,-44,-20, -5,-9, 40,-27, 13,8, -4,14, 5,-4, -21,0);
      poly(tip,-28,5, -3,1, -14,22); c.restore();
    }
    // Reflected terraces and clouds, with a darker interior below the horizon.
    function glass(w,h,front) {
      fill(grad(0,h,'#203553','#446e96','#77bcd8','#42688a','#18233c'),0,0,w,h);
      poly('#bdefff88',0,54, w,27, w,47, 0,93);
      poly('#d0ffffa0',25,76, 110,58, 161,60, 193,53, 254,59);
      for (let i=0,x=-2; x<w; i++) {
        const y=101+(i*47)%49, dx=27+(i*13)%44;
        fill('#1f335d45',x,y,dx,h-y); fill('#25457558',x+6,y-8,dx*.55,8);
        fill('#aecfe839',x+3,y,4,h-y);
        for(let j=0;j<3;j++) fill('#baf5ff21',x+11,y+8+j*12,dx*.5,3);
        x+=dx;
      }
      if (front) {
        reflect(w,()=>{
          poly('#14243dba',44,h,58,173,66,165,117,165,128,180,157,h);
          poly('#0d1e33aa',0,0,24,0,52,h,0,h);
        });
        fill(ink,w*.5-3,0,6,32); fill(ink,w*.5-32,28,64,13);
        poly('#101e34ca',0,h,0,h-26,w*.66,h-19,w,h-27,w,h);
        for(const x of [28,w*.49]) {
          poly(ink,x+35,h-5,x+80,h-40,x+86,h-40,x+40,h-5);
          poly(ink,x+35,h-38,x+173,h-52,x+173,h-47,x+35,h-33);
        }
      } else {
        for(let x=18;x<w;x+=112) {
          poly('#15243d84',x,h,x+4,192,x+14,185,x+54,185,x+69,204,x+68,h);
          fill('#90dce988',x+12,187,31,3);
        }
      }
      for (const [x,dx] of [[92,62],[164,14],[360,92],[461,9]]) {
        poly('#bef9ff39',x,0,x+dx,0,x+dx-133,h,x-133,h);
      }
      fill('#11233c88',0,0,w,13); fill('#adf3ffab',0,13,w,3);
      poly('#defdff94',w*.35,52,w,30,w,34);
    }
    tile(side,(w,h)=>glass(w,h,false)); tile(screen,(w,h)=>glass(w,h,true));
    tile(busSide,(w,h)=>{
      fill(grad(0,h,'#d2dce3',cream,cream,'#e5d6c5'),0,0,w,h);
      // Continuous wrap interrupted by the real wheel arches and the boarding doors.
      poly(coral,0,0,86,0,168,30,297,78,510,123,w,100,w,h,0,h);
      poly('#dc3840',0,76,192,119,391,141,w,133,w,h,0,h);
      poly(orange,0,21,154,21,371,89,703,99,w,72,w,88,663,112,378,109,115,42,0,40);
      poly(gold,0,51,101,42,307,88,106,62,0,75);
      poly(cream,223,77,320,95,610,111,801,105,619,120,296,107);
      for (const x of [22,45,68]) poly(cream,x,122,x+14,122,x+30,94,x+16,94);
      disk('#fff6d4',324,56,42); disk(coral,324,56,37); swift(324,56,.8,white,gold);
      text('D.U.',555,64,58,ink,111); text('CAMPUS',672,45,19,ink,72);
      text('LINER',674,64,18,coral,70); text('ACADEMY LOOP   /   07',558,83,14,trim,184);
      for(let x=14;x<w;x+=54) fill('#ffedd2',x,145,41,5);
      fill('#852b39',0,158,w,10); fill('#ff9078',0,0,w,5);
      for (let y=85;y<117;y+=6) fill('#621e3988',884,y,77,3);
    });
    tile(door,(w,h)=>{
      fill(ink,0,0,w,h); reflect(w,()=>{
        fill('#415973',5,6,60,209); fill(ink,7,8,56,205);
        fill(grad(13,180,'#547ba4','#88c9db','#30486c','#26334e'),10,12,50,179);
        poly('#c5f6ff50',10,90,60,28,60,61,10,122);
        fill('#172740',10,116,50,5); fill('#ffa844',47,65,3,100);
        fill(gold,47,65,1,100); fill(cream,11,102,48,9);
        fill(orange,11,110,48,3); disk(ink,34,64,14); disk('#1fc3e8',34,64,11);
        poly(snow,26,64,35,57,35,61,42,61,42,67,35,67,35,71);
        fill(metal,10,195,50,3); fill(gold,10,203,50,4);
      }); fill('#8296ab',w/2-1,0,2,h);
    });
    tile(led,(w,h)=>{
      fill('#101927',0,0,w,h); fill('#ff9223',11,11,99,82); fill('#191f30',15,15,91,74);
      text('07',19,79,72,'#ffcf51',84); text('SCHALE',123,65,62,'#ffd577',272);
      text('C A M P U S    L O O P',127,89,19,ice,253);
      for(let y=0;y<h;y+=5) fill('#15182669',0,y,w,1);
      for(let x=0;x<w;x+=5) fill('#15182655',x,0,1,h);
    });
    plates.forEach((r,k)=>tile(r,(w,h)=>{
      fill(ink,0,0,w,h); fill(k===0?'#d5fff5':cream,3,3,w-6,h-6);
      fill(k===0?'#0d9eaa':blue,5,5,23,h-10); text('DU',6,31,15,snow,21);
      text(['07-24','03-71','28-06','51-90'][k],32,39,34,ink,90);
      disk(trim,37,9,2); disk(trim,115,9,2);
    }));
    tile(vent,(w,h)=>{
      fill(trim,0,0,w,h); for(let y=6;y<h-4;y+=9){ fill(ink,5,y,w-10,8); fill('#758ea5',5,y,w-10,2); }
      fill(trim,w/2,0,4,h);
    });
    [hubBus,hubCar].forEach((r,k)=>tile(r,()=>{
      c.translate(112,112);
      disk('#1d263a',0,0,125); disk(grad(-110,220,'#ffffff','#a8b4cc','#486281','#eefaff'),0,0,109);
      disk('#364260',0,0,99); disk('#15233c',0,0,94); disk('#4d617a',0,0,78);
      const n=k?5:8;
      for(let j=0;j<n;j++) {
        c.rotate(tau/n);
        if (k) {
          poly('#dceef6',-16,-21,-23,-93,-6,-100,1,-66,22,-95,35,-92,16,-22);
          poly('#708aa8',-6,-100,5,-53,16,-22,5,-25);
        } else {
          poly('#b4cbe1',-27,-39,-15,-100,15,-100,27,-39);
          disk('#1d314c',0,-77,10); disk('#a7c1d9',0,-76,4);
        }
        disk(white,0,-46,6); disk(trim,0,-46,4);
      }
      disk(grad(-35,70,'#e1f6ff','#607590'),0,0,36); disk(ink,0,0,27);
      swift(0,1,.54,k?ice:orange,cream);
    }));
    tile(duty,(w,h)=>{
      fill('#143873',0,0,w,h); poly(blue,0,7,436,7,338,97,0,97);
      poly('#28bfdc',0,0,w,0,w,6,0,6); fill(ice,0,95,w,4);
      for(let x=0;x<90;x+=30) { fill(white,x,37,15,15); fill(white,x+15,52,15,15); }
      swift(142,49,1,snow,gold); text('D.U.',205,71,61,white,114);
      text('CITY',324,42,19,ice,80); text('PATROL',324,67,23,white,122);
      for(const x of [443,468,493]) poly(ice,x,88,x+10,88,x+36,16,x+26,16);
    });
    tile(civil,(w,h)=>{
      fill(white,0,0,w,h);
      poly('#b5cde4',0,42,148,52,426,29,w,25,w,31,129,64,0,51);
      poly(white,0,38,103,48,490,24,128,56,0,44);
      swift(47,73,.45,trim,white); text('SWIFT',74,79,14,trim,60);
      for(const x of [451,462,473]) poly('#d0e2f4',x,81,x+7,81,x+18,48,x+11,48);
    });
    tile(head,(w,h)=>{
      fill(grad(0,h,trim,ink,'#304578',ink),0,0,w,h);
      reflect(w,()=>{
        poly('#4573a0',8,14,142,41,174,93,59,89,26,75);
        poly(ice,11,35,40,76,159,93,177,108,34,94);
        poly(white,11,30,44,70,154,86,163,97,40,85);
        for(const x of [62,113]) {
          disk(ink,x,49,25); disk('#6dc7ec',x,49,20); disk(white,x,48,15);
          fill('#c8faff',x-24,45,48,5);
        }
        fill(orange,9,90,17,22); fill(gold,9,90,17,9); fill('#bdd5eb',15,17,119,4);
      });
      swift(w/2,68,1.15,white,ice); fill('#6a93bd',148,126,208,3);
    });
    tile(tail,(w,h)=>{
      fill(grad(0,h,'#291936','#63314c','#1d2941'),0,0,w,h);
      fill('#ab2344',0,48,w,24); fill('#ff7148',0,51,w,4);
      reflect(w,()=>{
        poly('#db1f39',7,14,127,21,174,92,35,103,11,69);
        poly('#ffb198',11,22,111,28,145,82,41,92,28,78,124,74,104,40,20,34);
        fill('#fff3ad',17,53,72,9); fill(red,21,112,70,8);
      });
      disk(ink,w/2,62,47); swift(w/2,66,1,white,gold);
    });
    tile(mask,(w,h)=>{
      fill('#1a243c',0,0,w,h);
      for(let x=6;x<w;x+=14) poly('#465675',x,6,x+6,6,x-23,122,x-30,122);
      fill(metal,0,7,w,5); fill('#11192d',0,h-14,w,9);
    });
    c.restore();
  }

  // Quad coordinates run from bottom left CCW. Each facet has baked cel shading.
  // Mirrored geometry uses reversed winding, so front-face culling works on both flanks.
  const colors = new Map();
  function model(bus,variant) {
    const positions=[], rgb=[], uv=[], indices=[];
    const patrol=!bus && variant===0, body=bus?cream:paints[variant];
    function vertex(p,color,light,tile,u,v) {
      if(!colors.has(color)) colors.set(color,new T.Color(color));
      const c=colors.get(color), [x,y,w,h]=tile;
      positions.push(...p); rgb.push(c.r*light,c.g*light,c.b*light);
      uv.push((x+(w?2+(w-4)*u:0))/1024,1-(y+(h?2+(h-4)*(1-v):0))/1024);
    }
    function quad(a,b,c,d,color,tile=solid,light=1,flip=false,coords) {
      const n=positions.length/3;
      if (!coords) coords=[0,0,1,0,1,1,0,1];
      vertex(a,color,light,tile,coords[0],coords[1]); vertex(b,color,light,tile,coords[2],coords[3]);
      vertex(c,color,light,tile,coords[4],coords[5]); vertex(d,color,light,tile,coords[6],coords[7]);
      if(flip) indices.push(n,n+2,n+1,n,n+3,n+2);
      else indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    function cap(points,color,light,flip=false) {
      const n=positions.length/3;
      for(const p of points) vertex(p,color,light,solid,0,0);
      for(let i=1;i+1<points.length;i++) {
        if(flip) indices.push(n,n+i+1,n+i); else indices.push(n,n+i,n+i+1);
      }
    }
    // Horizontal sections: [height, tail, nose, half-width, corner bevel, paint, light].
    function ring([y,l,r,b,k],z) {
      return [[l,y,z+b-k],[l+k,y,z+b],[r-k,y,z+b],[r,y,z+b-k],
        [r,y,z-b+k],[r-k,y,z-b],[l+k,y,z-b],[l,y,z-b+k]];
    }
    function shell(rows,z=0,openSides=false,bottom=false) {
      const shade=[.86,.93,1,.97,.86,.8,.75,.82];
      let a=ring(rows[0],z);
      if(bottom) cap(a,ink,.75,true);
      for(let j=1;j<rows.length;j++) {
        const b=ring(rows[j],z), color=rows[j][5], light=rows[j][6]??1;
        for(let i=0;i<8;i++) {
          if(openSides && (i===1||i===5)) continue;
          const k=(i+1)%8; quad(a[i],a[k],b[k],b[i],color,solid,shade[i]*light);
        }
        a=b;
      }
      cap(a,rows[rows.length-1][5],1);
    }
    function block(x,y,z,w,h,d,color) {
      const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,p=z+d/2,m=z-d/2;
      quad([l,b,p],[r,b,p],[r,t,p],[l,t,p],color,solid,.92);
      quad([r,b,m],[l,b,m],[l,t,m],[r,t,m],color,solid,.78);
      quad([r,b,p],[r,b,m],[r,t,m],[r,t,p],color,solid,.97);
      quad([l,b,m],[l,b,p],[l,t,p],[l,t,m],color,solid,.81);
      quad([l,t,p],[r,t,p],[r,t,m],[l,t,m],color,solid,1.1);
      quad([l,b,m],[r,b,m],[r,b,p],[l,b,p],color,solid,.6);
    }
    // End decals can rake back or taper to follow the windscreens.
    function end(s,x,y0,y1,b,color,tile=solid,xTop=x,bTop=b,z=0) {
      quad([s*x,y0,z+s*b],[s*x,y0,z-s*b],[s*xTop,y1,z-s*bTop],[s*xTop,y1,z+s*bTop],color,tile);
    }
    function flank(s,z,l,r,y0,y1,color,tile=solid,lt=l,rt=r,zt=z) {
      const a=[l,y0,s*z], b=[r,y0,s*z], c=[rt,y1,s*zt], d=[lt,y1,s*zt];
      if(s>0) quad(a,b,c,d,color,tile); else quad(b,a,d,c,color,tile,tile===civil ? .9 : 1);
    }
    // Continuous reflection across pillar breaks, with opposite flank reversed.
    function glassBand(s,l,r,y,t,z,lt,rt,zt,offset,scale) {
      const u=x=>offset+scale*x;
      quad([l,y,s*z],[r,y,s*z],[rt,t,s*zt],[lt,t,s*zt],white,side,
        s>0?1:.92,s<0,[u(l),0,u(r),0,u(rt),1,u(lt),1]);
    }
    function roof(l,r,y,z,b,color,tile=solid) {
      quad([l,y,z+b],[r,y,z+b],[r,y,z-b],[l,y,z-b],color,tile);
    }
    // Tyres are bevelled, closed drums. Each hub is a radial slice of the atlas.
    function wheel(s,x,r,z) {
      const n=bus?24:20, depth=bus ? .31 : .225, face=bus?hubBus:hubCar;
      const rim=bus ? .61 : .68;
      function point(a,k,d) { return [x+r*k*cos(a),r+r*k*sin(a),s*(z-d)]; }
      const sections=[[.90,depth],[1,depth-.036],[1,.037],[.922,.005],[rim,.014]];
      const shades=['#141c2b','#1b2231','#2e374a','#222a3b'];
      const center=positions.length/3;
      vertex([x,r,s*(z-.014)],white,1,face,.5,.5);
      for (let i=0;i<n;i++) {
        const a=tau*i/n; vertex(point(a,rim,.014),white,1,face,.5+cos(a)/2,.5+sin(a)/2);
        const j=center+i+1, k=center+(i+1)%n+1;
        if(s>0) indices.push(center,j,k); else indices.push(center,k,j);
      }
      const back=[];
      for(let i=0;i<n;i++) {
        const a=tau*i/n, b=tau*(i+1)/n, light=.86+.14*sin(a+PI/n);
        back.push(point(a,...sections[0]));
        for(let j=0;j<4;j++) {
          const p=sections[j], q=sections[j+1];
          quad(point(a,...p),point(b,...p),point(b,...q),point(a,...q),shades[j],solid,light,s<0);
        }
      }
      cap(back,ink,.55,s>0);
    }
    // Cut the actual wheel openings into the side skin. Sample the livery in vehicle
    // space so a stripe continues across the separate pieces with no stretching.
    function chassis(l,r,z,y0,y1,axles,radius) {
      const gap=bus ? .585 : .397, lip=bus ? .052 : .034;
      const low=bus?coral:patrol?blue:body;
      const x=bus?4.63:2.145, k=x-r;
      // Tuck both bumpers back below the character line, keeping the side edge at r.
      const inset=bus ? .055 : .091;
      shell([[y0,l-k+inset,x-inset,z,k-inset],
        [y0+.128,l-k,x,z,k,low,.88],[y1,l-k,x,z,k,body]],0,true,true);
      for (const d of [1,-1]) for (const s of [1,-1]) {
        // Corner strips wrap over each 45 degree facet from the flank onto the fascia.
        function wrap(y0,y1,color,t0=0,t1=1,depth=.005) {
          const pt=(t,y)=>[d*(r+depth+t*k),y,s*(z+depth-t*k)];
          quad(pt(t0,y0),pt(t1,y0),pt(t1,y1),pt(t0,y1),color,solid,1,d*s<0);
        }
        if(bus) {
          wrap(.434,.626,coral); wrap(.633,.687,orange);
          wrap(.772,1.009,trim,.12,.91); wrap(.821,.941,d>0?gold:red,.166,.86,.011);
          wrap(.941,.966,d>0?snow:'#ffbbb3',.166,.86,.011);
        } else {
          wrap(.314,.378,patrol?blue:trim); wrap(.329,.345,patrol?ice:metal,0,1,.011);
          wrap(.607,.763,d>0?trim:'#832644',.03,1);
          wrap(.659,.701,d>0?orange:red,.078,.957,.011);
          wrap(.701,.739,d>0?gold:'#ffbdab',.078,.957,.011);
        }
      }
      // Recessed wheel wells and the floor pan are dark, even in full sun.
      block(0,(y1+y0)/2,0,r-l-.04,y1-y0-.012,2*(z-.24),ink);
      for(const s of [1,-1]) {
        function skin(a,b) {
          const u=x=>s>0?(x-l)/(r-l):(r-x)/(r-l), v=y=>(y-y0)/(y1-y0);
          quad([a[0],a[1],s*z],[b[0],b[1],s*z],[b[0],y1,s*z],[a[0],y1,s*z],
            bus?white:body,bus?busSide:solid,s>0?1:.9,s<0,
            [u(a[0]),v(a[1]),u(b[0]),v(b[1]),u(b[0]),1,u(a[0]),1]);
        }
        let last=l;
        for(const x of axles) {
          skin([last,y0],[x-gap,y0]);
          const arc=[[x-gap,y0,-1,0]];
          for(let i=0;i<=12;i++) {
            const a=PI*i/12; arc.push([x-gap*cos(a),radius+gap*sin(a),-cos(a),sin(a)]);
          }
          arc.push([x+gap,y0,1,0]);
          for(let i=1;i<arc.length;i++) {
            const a=arc[i-1], b=arc[i]; if(i>1 && i<arc.length-1) skin(a,b);
            const at=(p,t,d)=>[p[0]-p[2]*t,p[1]-p[3]*t,s*(z+d)];
            quad(at(a,lip,.014),at(b,lip,.014),at(b,0,0),at(a,0,0),bus?'#922e40':trim,solid,.93,s<0);
            quad(at(a,lip,-.245),at(b,lip,-.245),at(b,lip,.014),at(a,lip,.014),ink,solid,.7,s<0);
          }
          last=x+gap;
          wheel(s,x,radius,z-.019);
        }
        skin([last,y0],[r,y0]);
        for(const [a,b] of [[l,axles[0]-gap],[axles[0]+gap,axles[1]-gap],[axles[1]+gap,r]]) {
          block((a+b)/2,y0+.003,s*(z-.11),b-a,.052,.221,trim);
          if(!bus) {
            flank(s,z+.003,a,b,y0+.029,y0+.114,low);
            flank(s,z+.005,a,b,y0+.037,y0+.061,patrol?ice:metal);
          }
        }
      }
    }

    if (bus) {
      chassis(-4.44,4.44,1.302,.30,1.405,[-2.81,2.575],.475);
      shell([[1.405,-4.63,4.63,1.302,.19], [1.475,-4.63,4.63,1.311,.19,ink],
        [2.745,-4.585,4.52,1.311,.19,ink],[2.824,-4.56,4.49,1.315,.2,coral],
        [2.949,-4.49,4.42,1.29,.225,cream],[3.026,-4.395,4.32,1.185,.254,cream,1.08]]);
      // Raised battery/air conditioner fairing and low rooftop access hatches.
      shell([[3.025,-2.98,.38,.943,.14],[3.133,-2.92,.29,.91,.13,'#c2d3de'],
        [3.194,-2.84,.18,.854,.126,'#eef4f7']]);
      roof(-2.60,-1.15,3.20,0,.66,white,vent);
      for(const s of [1,-1]) {
        flank(s,.944,-2.65,-.27,3.054,3.109,white,vent,-2.65,-.27,.926);
        block(0,3.035,s*1.095,7.64,.042,.043,metal);
        block(1.99,3.047,s*.404,1.24,.069,.786,'#c2d0dc');
        roof(1.438,2.528,3.084,s*.404,.333,'#748fa9');
        for(const x of [-3.77,-1.45,1.3,3.68]) flank(s,1.318,x-.077,x+.077,2.76,2.807,gold);
        const windows=s===1?[[-4.36,-3.25],[-3.18,-2.14],[-2.07,-1.169],[.052,1.081],[1.158,2.126],[2.205,3.16]]:
          [[-4.36,-3.25],[-3.18,-2.14],[-2.07,-1.031],[-.962,.076],[.145,1.177],[1.25,2.28],[2.35,3.21],[3.28,4.289]];
        for (const [i,[l,r]] of windows.entries()) {
          const extent=2.28, u=i%2===0 ? .035 : .53;
          glassBand(s,l,r,1.508,2.646,1.319,l,r,1.319,u-l/extent,1/extent);
          flank(s,1.321,l,r,2.36,2.396,ink);
          flank(s,1.322,l,r,2.396,2.403,metal);
          if(i%3===0) flank(s,1.322,l+.06,l+.21,1.56,1.594,gold);
        }
        flank(s,1.317,-4.35,4.31,1.423,1.449,metal);
        // Side repeaters and lower reflector tape.
        for(const x of [-4.252,-2.866,2.626,3.072]) {
          flank(s,1.31,x-.074,x+.074,1.205,1.272,ink);
          flank(s,1.314,x-.054,x+.054,1.217,1.256,x< -4?red:orange);
        }
        for(const x of [-3.67,-2.164,.208,2.176]) flank(s,1.307,x,x+.014,x>2?1.034:.385,1.386,'#913c40');
        flank(s,1.312,-4.357,-3.712,.638,1.095,white,vent);
        // Arms and high mirrors fit inside the nominal 2.75 m envelope.
        block(4.278,2.549,s*1.303,.312,.065,.126,trim);
        block(4.38,2.343,s*1.335,.161,.378,.068,ink);
        flank(s,1.375,4.326,4.43,2.206,2.462,white,side);
        // Vertical marker cluster along the tail and side of the nose.
        for(const d of [-1,1]) {
          const x=4.391*d;
          flank(s,1.315,x-.034,x+.034,.627,.824,d===1?gold:red);
        }
      }
      for (const [l,r] of [[-1.11,-.01],[3.224,4.352]]) {
        block((l+r)/2,1.473,1.31,r-l,2.34,.038,ink);
        flank(1,1.335,l,r,.31,2.645,white,door);
        block((l+r)/2,.295,1.304,r-l,.06,.121,metal);
        flank(1,1.367,l+.019,r-.019,.283,.311,gold);
      }
      flank(1,1.331,.087,1.076,2.374,2.635,white,led);
      flank(-1,1.331,2.356,3.204,2.387,2.624,white,led);
      // Full-height front glass, destination box, and rear emergency window.
      end(1,4.646,1.424,2.32,1.086,white,screen,4.568,1.046);
      end(1,4.568,2.36,2.687,.801,white,led,4.543,.794);
      end(-1,4.643,1.495,2.627,1.014,white,side,4.608,.991);
      end(-1,4.628,2.27,2.582,.663,white,led,4.62,.661);
      for (const s of [1,-1]) {
        end(s,4.639,.429,.611,1.093,coral);
        end(s,4.642,.611,.703,1.096,orange);
        end(s,4.643,1.291,1.373,1.097,coral);
        end(s,4.645,.735,1.235,1.041,white,s===1?head:tail);
        shell([[.276,4.565*s-.086,4.565*s+.086,1.118,.076],
          [.365,4.59*s-.11,4.59*s+.11,1.23,.139,trim,.74],
          [.49,4.59*s-.09,4.59*s+.09,1.203,.11,trim]]);
        end(s,4.655,.506,.712,.292,white,plates[0]);
        for(const d of [1,-1]) {
          block(s*4.665,.536,d*.846,.05,.055,.344,s===1?snow:red);
          end(s,s===1?4.55:4.61,2.65,2.712,.071,s===1?gold:red,solid,s===1?4.541:4.602,.07,d*.947);
        }
      }
      end(-1,4.651,.742,1.213,.433,white,vent);
      end(-1,4.602,2.658,2.705,.394,red);
      end(-1,4.608,2.675,2.691,.38,'#ff9785');
    } else {
      chassis(-1.96,1.96,.868,.182,.825,[-1.358,1.354],.315);
      // Low crease at the belt, short raised deck, and a long, tapered hood.
      shell([[.825,-2.145,2.145,.868,.185], [.865,-2.11,2.07,.883,.192,body,1.05],
        [.915,-1.977,1.727,.825,.179,body,1.11]]);
      const top=patrol?1.405:1.467;
      shell([[.914,-1.685,1.143,.817,.108], [top,-.931,.393,.662,.103,ink],
        [top+.05,-.86,.342,.629,.113,body],[top+.077,-.711,.241,.555,.108,body,1.12]]);
      end(1,1.111,.948,top-.021,.683,white,screen,.437,.534);
      end(-1,1.651,.948,top-.021,.685,white,side,.971,.519);
      const rz=y=>.817-.155*(y-.916)/(top-.916)+.008;
      const plate=plates[patrol?1:2+variant%2];
      for(const s of [1,-1]) {
        const low=.957, high=top-.04;
        // Separate quarter glass, B pillar and lower chrome window sill.
        for(const [l,r,a,b] of [[-1.435,-.971,-.82,-.726],[-.926,-.262,-.682,-.272],[-.173,.93,-.186,.319]]) {
          glassBand(s,l,r,low,high,rz(low),a,b,rz(high),.5+.1*s,.398*s);
        }
        flank(s,.832,-1.525,.999,.923,.945,metal,solid,-1.48,.971,.818);
        flank(s,.873,-.877,.783,.371,.667,patrol?white:body,patrol?duty:civil);
        flank(s,.873,-.931,.907,.79,.798,patrol?metal:body,solid,-.918,.953);
        flank(s,.88,-.885,.814,.276,.29,trim);
        for(const x of [-.897,-.206,.816]) {
          flank(s,.878,x-.008,x+.008,.272,.827,trim,solid,x-.028,x-.012);
          flank(s,.886,x-.028,x-.012,.827,.867,trim);
        }
        for(const x of [-.724,-.032]) {
          block(x,.745,s*.875,.153,.042,.024,trim);
          flank(s,.891,x-.072,x+.067,.742,.767,metal);
        }
        // Folded wing mirror and the turn signal.
        block(.717,.983,s*.831,.126,.038,.137,ink);
        shell([[.976,.578,.785,.048,.031],[1.035,.568,.79,.063,.035,trim],
          [1.072,.597,.763,.05,.031,body]],s*.867,false,true);
        flank(s,.93,.626,.752,1.012,1.03,gold);
        flank(s,.875,1.234,1.429,.747,.783,orange);
        flank(s,.875,-1.959,-1.771,.66,.801,red);
        // Paired hood flutes and rear corner reflectors.
        quad([1.003,.92,s*.49],[1.605,.92,s*.584],[1.677,.92,s*.546],[1.06,.92,s*.44],
          body,solid,.78,s<0);
        end(s,2.153,.516,.812,.675,white,s===1?head:tail);
        const bumper=patrol?blue:trim;
        shell([[.188,s*2.072-.071,s*2.072+.071,.707,.055],
          [.269,s*2.092-.101,s*2.092+.101,.759,.092,bumper,.77],
          [.379,s*2.092-.084,s*2.092+.084,.745,.077,bumper]]);
        end(s,2.20,.26,.338,.549,white,mask);
        end(s,2.158,.376,.515,.201,white,plate);
        for(const d of [1,-1]) {
          block(s*2.145,.426,d*.529,.049,.076,.198,trim);
          end(s,2.174,.408,.445,.075,s===1?snow:red,solid,2.174,.075,d*.529);
          block(s*2.17,.293,d*.627,.052,.031,.129,s===1?ice:gold);
        }
      }
      if (patrol) {
        block(-.131,1.491,0,.182,.035,1.068,ink);
        for(let i=-3;i<=3;i++) {
          const col=i===0?snow:Math.abs(i)===2?ice:blue;
          block(-.131,1.526,i*.143,.156,.048,.14,col);
          end(1,-.05,1.516,1.535,.052,i%2?ice:white,solid,-.05,.052,i*.143);
        }
      } else {
        roof(-.555,.137,top+.08,0,.432,trim);
        roof(-.535,.117,top+.083,0,.413,white,side);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices); geo.computeVertexNormals(); geo.computeBoundingSphere();
    return geo;
  }

  // Fixed-size chunks avoid rebuilding a buffer already submitted to the renderer.
  const batches=new Map(), matrix=new T.Matrix4();
  let atlas;
  function place(key,x,z,yaw) {
    let mesh=batches.get(key);
    if(!mesh || mesh.count===mesh.instanceMatrix.count) {
      const bus=key===-1;
      if(!atlas) {
        atlas=art(1024,1024,paint); atlas.vertexColors=true;
        atlas.transparent=false; atlas.depthWrite=true; atlas.side=T.FrontSide;
      }
      const geo=mesh?mesh.geometry:model(bus,key);
      mesh=new T.InstancedMesh(geo,atlas,64);
      mesh.count=0; mesh.castShadow=true;
      mesh.name=bus?'DU-07 Campus Liner':'DU Swift '+key;
      group.add(mesh); batches.set(key,mesh);
    }
    matrix.makeRotationY(yaw); matrix.setPosition(x,0,z);
    mesh.setMatrixAt(mesh.count++,matrix); mesh.instanceMatrix.needsUpdate=true;
    mesh.boundingSphere=mesh.boundingBox=null;
  }
  function tram(x,z,yaw=0) { place(-1,x,z,yaw); }
  // 0 city patrol, 1 blue, 2 tangerine, 3 mint, 4 lilac. Repeats every five.
  function car(x,z,yaw=0,variant=0) {
    const n=paints.length;
    place((((variant|0)%n)+n)%n,x,z,yaw);
  }
  return {tram,car};
}

// Register placements in kit.group's local metres, then call finish() once.
function schaleGarden(g, kit) {
  const T = g.THREE, low = g.quality && g.quality.name === 'low';
  const tau = 2 * Math.PI, { cos, sin, min, max, abs } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(x, b));
  const lerp = (a, b, t) => a + t * (b - a);
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const tint = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
  const offset = (p, a, d, h) => [p[0] + cos(a) * d, p[1] + h, p[2] + sin(a) * d];

  // Local streams keep neighbouring placements independent, including their colours.
  function random(x, z, salt) {
    let s = Math.imul(Math.round(x * 1000), 73856093) ^ Math.imul(Math.round(z * 1000), 19349663) ^ salt;
    return (a = 0, b = 1) => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return lerp(a, b, ((t ^ (t >>> 14)) >>> 0) / 4294967296);
    };
  }

  // Bake sky fill and peach rim light in linear RGB, independent of host lights.
  function rgb(hex) {
    return [16, 8, 0].map(shift => {
      const v = ((hex >> shift) & 255) / 255;
      return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    });
  }
  function ramp(stops) {
    const p = stops.map(rgb);
    return t => {
      const x = clamp(t) * (p.length - 1), i = min(p.length - 2, Math.floor(x));
      return mix(p[i], p[i + 1], x - i);
    };
  }
  const crowns = [
    ramp([0x294460, 0x256462, 0x39876b, 0x74ad69, 0xb3d577, 0xffeba0]),
    ramp([0x715687, 0xaa719c, 0xe593b2, 0xffb1c5, 0xffd9d9, 0xfff3e1]),
    ramp([0x7d485f, 0xad5651, 0xdf733e, 0xff9f40, 0xffcd59, 0xffef99])
  ];
  const bark = ramp([0x322d49, 0x514057, 0x77555a, 0xa67262, 0xd59973]);
  const shrub = ramp([0x183852, 0x255762, 0x347866, 0x5c9f65, 0xa9ca6d, 0xdfe889]);
  const petals = [0xff9fb0, 0xfff4df, 0xffcc63, 0xff779d, 0xd4bcff].map(rgb);

  // Cutout maps, generated only for the batches actually used. Texture v=0 is
  // the stem end. Keep empty texels light to avoid dark mip fringes.
  function foliageMap(kind) {
    const cherry = kind === 'cherry', flower = kind === 'flower';
    const hedge = kind === 'hedge';
    const n = flower ? 64 : hedge ? 128 : 256, data = new Uint8Array(n * n * 4);
    const r = random(0, 0, cherry ? 811 : 17);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 205; data[i + 1] = 213; data[i + 2] = 224;
    }
    // Draw in a leaf's own axes. The two halves catch different amounts of light.
    function mark(x, y, a, l, w, tone, shape = 0) {
      const c = cos(a), s = sin(a), d = l + w;
      const left = max(0, Math.floor((x - d) * n)), right = min(n, Math.ceil((x + d) * n));
      const top = min(n, Math.ceil((y + d) * n));
      for (let j = max(0, Math.floor((y - d) * n)); j < top; j++) {
        const dy = (j + .5) / n - y;
        for (let i = left; i < right; i++) {
          const dx = (i + .5) / n - x, u = (dx * c + dy * s) / l, v = (dy * c - dx * s) / w;
          const edge = 1 - u * u;
          if (shape === 0 ? abs(v) > edge : v * v > edge) continue;
          if (shape === 1 && u > .74 + 1.1 * abs(v)) continue;
          let f = tone;
          if (shape === 0) f *= abs(v) < .055 ? 1.12 : (v < 0 ? .83 : 1) + .12 * u;
          if (shape === 1) f *= .89 + .19 * u + .05 * v;
          const k = 4 * (i + j * n);
          data[k]     = 255 * clamp(shape === 2 ? 1 : f);
          data[k + 1] = 255 * clamp(shape === 2 ? .54 : shape === 1 ? f * f : .93 * f + .07);
          data[k + 2] = 255 * clamp(shape === 2 ? .08 : shape === 1 ? f * .98 : .69 * f + .28);
          data[k + 3] = 255;
        }
      }
    }
    function bloom(x, y, size, f) {
      const count = flower ? 8 : 5, a = r(0, tau);
      for (let j = 0; j < count; j++) {
        const th = a + tau * j / count, d = size * .47;
        mark(x + cos(th) * d, y + sin(th) * d, th, size * r(.47, .56), size * (flower ? .27 : .38), f * r(.87, 1.08), 1);
      }
      mark(x, y, 0, .24 * size, .24 * size, 1, 2);
      if (flower) for (let j = 0; j < 10; j++) {
        mark(x + cos(j * 2.4) * .14 * size, y + sin(j * 2.4) * .14 * size, 0, .034, .023, r(.8, 1.1), 1);
      }
    }
    if (flower) {
      bloom(.5, .5, .48, 1.05);
    } else if (hedge) {
      for (let j = 0; j < 7; j++) {
        const a = 1.57 + (j - 3) * .267 + r(-.08, .08);
        const d = (.79 - abs(j - 3) * .1) * r(.85, 1.04);
        const x = .5 + cos(a) * d, y = .025 + sin(a) * d;
        mark((x + .5) / 2, (y + .025) / 2, a, d / 2, .013, .55);
        for (let k = 0; k <= 6; k++) {
          const t = .22 + .13 * k, b = a + (k === 6 ? 0 : k % 2 ? 1 : -1) * r(.55, 1.1);
          const l = r(.098, .15) * (k === 6 ? .77 : 1);
          mark(lerp(.5, x, t) + .81 * l * cos(b), lerp(.025, y, t) + .81 * l * sin(b),
            b, l, l * r(.38, .55), .4 + .46 * t + r(-.05, .21));
        }
      }
    } else {
      // An irregular fan of pinnate shoots, with a shorter sunlit tier.
      for (let j = 0; j < 16; j++) {
        const a = (j < 10 ? (j + .5) / 10 : (j - 9.5) / 6) * 4.38 - 2.19 + r(-.12, .12);
        const scale = j < 10 ? r(.89, 1.04) : r(.48, .76);
        const x = .5 + .389 * sin(a) * scale, y = .36 + (.17 + .374 * cos(a)) * scale - (j < 10 ? 0 : .125);
        const dir = Math.atan2(y - .045, x - .5), shade = r(.59, .91) + (j < 10 ? 0 : .09);
        mark((x + .5) / 2, (y + .045) / 2, dir, Math.hypot(x - .5, y - .045) / 2, .006, .4);
        const count = j < 10 ? 9 : 6;
        for (let k = 0; k < count; k++) {
          const t = (k + 1) / count, px = lerp(.5, x, t), py = lerp(.045, y, t);
          const b = dir + (k === count - 1 ? 0 : (k % 2 ? 1 : -1) * r(.48, 1.32));
          const l = r(.043, .084), cx = px + .76 * l * cos(b), cy = py + .76 * l * sin(b);
          const light = shade * r(.8, 1.09) * (.75 + .35 * t);
          if (cherry) {
            const radius = r(.043, .069), pad = radius + .014;
            bloom(clamp(cx, pad, 1 - pad), clamp(cy, pad, 1 - pad), radius, light + .1);
            if (k % 3 === 1) bloom(px, py, .032, light + .19);
          } else {
            mark(cx, cy, b, l, l * r(.38, .61), light);
          }
        }
      }
    }
    const map = new T.DataTexture(data, n, n, T.RGBAFormat);
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter || T.LinearMipMapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.needsUpdate = true;
    return map;
  }

  // A curved, rolled spray. Both its lighting and silhouette vary across the fold.
  function patch(isFlower) {
    const p = [], colors = [];
    const uv = [0, 0, 1, 0, 1, 1, 0, 1, .5, .5];
    for (let i = 0; i < uv.length; i += 2) {
      const s = uv[i] - .5, v = uv[i + 1], center = s === 0;
      if (isFlower) p.push(s, v - .5, center ? 0 : .126);
      else p.push(s * (.82 + .18 * v), v, center ? .178 : -.06);
      const f = isFlower ? 1 : .54 + .61 * v + .09 * s;
      colors.push(f, f * .91 + .09, f * .68 + .32);
    }
    return { p, uv, colors, indices: [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4] };
  }
  const spray = patch(false), blossom = patch(true);
  const batches = { leaf: [], cherry: [], hedge: [], flower: [] };
  let solid = { p: [], colors: [], indices: [] };

  // Row-major 3x4 affine matrix. The third axis faces the top of a shoot.
  function frame(p, w, l, angle, pitch, roll) {
    const a = cos(angle), b = sin(angle), c = cos(pitch), s = sin(pitch);
    const u = cos(roll), v = sin(roll), d = (w + l) * .5;
    return [
      w * (-b * u - a * s * v), l * a * c, d * (b * v - a * s * u), p[0],
      w * c * v, l * s, d * c * u, p[1],
      w * (a * u - b * s * v), l * b * c, d * (-a * v - b * s * u), p[2]
    ];
  }
  function extent(m, row, points) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < points.length; i += 3) {
      const s = m[row] * points[i] + m[row + 1] * points[i + 1] + m[row + 2] * points[i + 2] + m[row + 3];
      lo = min(lo, s); hi = max(hi, s);
    }
    return [lo, hi];
  }
  function transformRow(m, row, scale, delta) {
    for (let i = row; i < row + 4; i++) m[i] *= scale;
    m[row + 3] += delta;
  }

  function vertex(p, c) {
    solid.p.push(p[0], p[1], p[2]);
    solid.colors.push(c[0], c[1], c[2]);
  }
  function quad(a, b, c, d) { solid.indices.push(a, b, c, a, c, d); }

  // Small tapered bark marks are part of the solid batch. Sample each side's
  // two actual triangles so that the grooves follow the lean of the trunk.
  function grain(base, sides, rand, y) {
    const pos = idx => solid.p.slice(3 * idx, 3 * idx + 3);
    const col = idx => solid.colors.slice(3 * idx, 3 * idx + 3);
    for (let j = 0; j < sides; j++) {
      const k = base + j, next = base + (j + 1) % sides;
      const a = pos(k - sides), b = pos(k), c = pos(next), d = pos(next - sides);
      const lift = .0017 / Math.hypot(b[0] - y[0], b[2] - y[2]);
      const dx = (b[0] - y[0]) * lift, dz = (b[2] - y[2]) * lift;
      function point(u, v) {
        const p = u < v ? mix(a, mix(b, c, u / v), v) : mix(a, mix(d, c, v / u), u);
        p[0] += dx; p[2] += dz;
        return p;
      }
      const n = rand() > .36 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const u = rand(.22, .78), v = rand(.26, .74), spot = rand() < .39;
        const width = spot ? rand(.08, .21) : rand(.035, .091);
        const h = spot ? rand(.006, .022) : rand(.042, .21);
        const tone = mix(col(k - sides), col(k), v);
        const cut = tint(tone, rand() < .62 ? .62 : 1.46), start = solid.p.length / 3;
        vertex(point(u, v - h), tone);
        vertex(point(u + width, v), cut);
        vertex(point(u - .034, v + h), cut);
        vertex(point(u - width, v - .14 * h), cut);
        quad(start, start + 1, start + 2, start + 3);
      }
    }
  }

  // Sweep tapered sections around a bent centreline. The root ring stays flat.
  function limb(points, radii, sides, seed, stemColor, crownHeight) {
    const last = points.length - 1, trunk = points[0][1] === 0;
    const rand = trunk && !low ? random(points[0][0], points[0][2], 323) : null;
    for (let i = 0; i <= last; i++) {
      const p = points[i], a = points[max(0, i - 1)], b = points[min(last, i + 1)];
      const base = solid.p.length / 3;
      let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
      if (p[1] === 0) { x = z = 0; y = 1; }
      const inv = 1 / max(1e-10, Math.hypot(x, y, z));
      x *= inv; y *= inv; z *= inv;
      for (let j = 0; j < sides; j++) {
        const angle = tau * j / sides + seed + i * .052, u = cos(angle), v = sin(angle);
        const t = u * x + v * z, q = t / max(.0001, 1 + y);
        const nx = u - x * q, ny = -t, nz = v - z * q;
        const flutes = cos(5 * angle + seed) * .6 + sin(9 * angle - seed) * .4;
        const flare = trunk ? max(0, 1 - p[1] * 2.5) : 0;
        const radius = radii[i] * (1 + flutes * .064 + flare * (.36 * max(0, flutes) - .084));
        const key = -.78 * nx + .42 * ny + .46 * nz;
        const shade = .46 + .31 * key + (trunk ? .132 : .095) * flutes - .19 * flare - .16 * i / last;
        const color = stemColor ? tint(stemColor, .82 + key * .26) : bark(shade);
        let h = p[1] + radius * ny;
        if (crownHeight) h = min(crownHeight, max(trunk ? 0 : 2.551, h));
        vertex([p[0] + radius * nx, h, p[2] + radius * nz], color);
        if (i) {
          const k = base + j, next = base + (j + 1) % sides;
          quad(k - sides, k, next, next - sides);
        }
      }
    }
    // Keep all tube rings contiguous before appending any decorative vertices.
    if (rand) {
      const root = solid.p.length / 3 - points.length * sides;
      for (let i = 3; i <= last - 2; i++) grain(root + sides * i, sides, rand, points[i]);
    }
  }

  let finished = false;
  function tree(x, z, type = 0, height = 5.8) {
    if (finished) throw new Error('Place trees before garden.finish()');
    if (type !== 1 && type !== 2) type = 0;
    if (![x, z, height].every(Number.isFinite) || height <= 2.55) {
      throw new RangeError('Garden trees need finite coordinates and height > 2.55 m');
    }
    const r = random(x, z, 0x5e21 + type), yaw = r(0, tau);
    const floor = 2.55 + min(.18, (height - 2.55) * .08) * r(.1, 1);
    const span = height - floor, R = .4 * height;
    const gauge = clamp(height / 5.8, .62, 1.48), face = r(-.04, .04);
    const hue = crowns[type], row = type === 1 ? batches.cherry : batches.leaf;
    const start = row.length, wood = [];
    // Work in crown radii horizontally and fractions of the live crown vertically.
    // The same final fit is applied to leaves and skeleton to keep the tips attached.
    function tuft(p, az, size, light) {
      const n = low ? 6 : 10;
      for (let j = 0; j < n; j++) {
        const a = az + j * 2.4 + r(-.35, .35);
        const lift = j === 0 ? r(-.58, -.1) : j % 3 === 1 ? r(.85, 1.53) : r(-.32, .72);
        const scale = size * r(.77, 1.15) * (low ? 1.16 : 1);
        const m = frame(p, scale * r(.88, 1.32), scale, a, lift, r(-1.12, 1.12));
        const sun = (-.82 * cos(a) + .52 * sin(a)) * cos(lift);
        const f = light + .12 * sin(lift) + .075 * sun + r(-.102, .102);
        row.push({ m, f });
      }
    }
    // Main leader, then a loose spiral of scaffold branches of unequal length.
    const tip = offset([0, .78, 0], yaw + .9, r(.055, .18), 0);
    const fork = [0, -.025, 0], elbow = offset([0, .35, 0], yaw, .066, 0);
    const branches = 11;
    const spread = (type === 1 ? .14 : type === 2 ? -.027 : .04) + .065 * sin(yaw * 2);
    for (let i = 0; i < branches; i++) {
      const t = (i + r(0, .55)) / branches, a = yaw + 2.4 * i + r(-.29, .29);
      const startPoint = t < .6 ? mix(fork, elbow, t / .6) : mix(elbow, tip, (t - .6) / .85);
      const reach = (.57 + .16 * sin(t * 4.4 + .53) + (spread - .13) * t) * r(.85, 1.08);
      const y = .19 + .54 * t + r(-.043, .067) + .036 * sin(a - yaw);
      const bend = r(-.42, .42), end = offset([0, y, 0], a, reach, 0);
      const knee = offset(mix(startPoint, end, .31), a + 1.57, bend * .22, r(.013, .083));
      const joint = offset(mix(knee, end, .54), a - 1.57, bend * .13, r(-.04, .037));
      const thick = (1 - t * .31) * r(.79, 1.2);
      wood.push([[startPoint, knee, joint, end], [.079, .059, .037, .012].map(b => b * thick), 6]);
      const drift = r(-.075, .08);
      tuft(end, a, r(.292, .396), drift);
      // One upright fork, one pendant outer twig, and an infill spray at the crotch.
      for (let j = 0; j < 2; j++) {
        const b = a + (j ? -1 : 1) * r(.69, 1.42);
        const origin = j ? joint : knee;
        const bud = offset(origin, b, j ? r(.18, .29) : r(.19, .32), j ? r(.01, .137) : r(.121, .218));
        const spur = offset(mix(origin, bud, .57), b + 1.57, r(-.042, .044), .032);
        wood.push([[origin, spur, bud], [j ? .031 : .043, .022, .007], 4]);
        tuft(bud, b, r(.227, .326), drift + r(-.055, .05));
      }
      if (i % 2 === 0) tuft(joint, a - .24, .28, -.085);
    }
    tuft(tip, yaw, .36, .087);
    tuft(elbow, yaw - .8, .47, -.13);

    let y0 = Infinity, y1 = -Infinity, diameter = 0;
    const boxMin = [Infinity, Infinity], boxMax = [-Infinity, -Infinity];
    for (let i = start; i < row.length; i++) {
      const m = row[i].m, [bottom, top] = extent(m, 4, spray.p);
      y0 = min(y0, bottom); y1 = max(y1, top);
      for (let k = 0; k < 2; k++) {
        const [lo, hi] = extent(m, k * 8, spray.p);
        boxMin[k] = min(boxMin[k], lo); boxMax[k] = max(boxMax[k], hi);
        diameter = max(diameter, boxMax[k] - boxMin[k]);
      }
    }
    const sy = span / (y1 - y0), sx = 2 * R / diameter;
    const branchBase = min(2.56 + .106 * gauge, floor + span * .16);
    const toWorld = p => [x + p[0] * sx, max(branchBase, floor + (p[1] - y0) * sy), z + p[2] * sx];
    for (let i = start; i < row.length; i++) {
      const entry = row[i], m = entry.m;
      const light = (m[7] + .55 * m[5] - y0) / (y1 - y0);
      const side = -.82 * (m[3] + .55 * m[1]) + .52 * (m[11] + .55 * m[9]);
      entry.color = hue(.12 + face + .72 * light + .19 * side + entry.f);
      transformRow(m, 0, sx, x);
      transformRow(m, 4, sy, floor - sy * y0);
      transformRow(m, 8, sx, z);
    }

    const root = [x, 0, z], neck = toWorld(fork);
    const trunk = [root, offset(root, yaw, .004, .067), offset(root, yaw, .012, .234),
      offset(root, yaw, .046, .75),
      offset(root, yaw + 1.77, .062, neck[1] * .62), neck, toWorld(elbow), toWorld(tip)];
    limb(trunk, [.244, .202, .165, .146, .128, .142, .097, .026].map(b => b * gauge), low ? 12 : 16, yaw, null, height);
    for (const [path, widths, sides] of wood) {
      limb(path.map(toWorld), widths.map(b => b * gauge), sides, r(0, tau), null, height);
    }
  }

  // A continuous, mitred stone profile including recessed plinth, cap and soil.
  function trough(x, z, width, depth, rim) {
    function ring(inset, y) {
      const w = width / 2 - inset, d = depth / 2 - inset, c = min(.046, w * .22, d * .22);
      return [[-w+c,-d],[w-c,-d],[w,-d+c],[w,d-c],[w-c,d],[-w+c,d],[-w,d-c],[-w,-d+c]]
        .map(([u,v]) => [x + u, y, z + v]);
    }
    let prev = ring(rim * .74, 0);
    function band(inset, y, base, top, flat) {
      const next = ring(inset * rim, y), c = rgb(base), t = rgb(top);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8, n = solid.p.length / 3;
        const light = flat ? 1 : .82 - .13 * sin(i * tau / 8) - .065 * cos(i * tau / 8);
        const a = tint(c, light), b = tint(t, light);
        vertex(prev[i], a); vertex(prev[j], a); vertex(next[j], b); vertex(next[i], b);
        quad(n, n + 1, n + 2, n + 3);
      }
      prev = next;
    }
    band(.74, .068, 0x444b68, 0x697996);
    band(.28, .068, 0x74819d, 0x8495b1, true);
    band(.16, .084, 0xa3b1cb, 0xc8d1de);
    band(.16, .117, 0xc8d1de, 0xbac7d9);
    band(.16, .531, 0xc3d1e6, 0xf1f2f5);
    band(.16, .551, 0xced8e8, 0xbac8dc);
    band(.16, .566, 0x64758f, 0x8396ae);
    band(0, .574, 0x9eacc6, 0xd8ddec);
    band(0, .646, 0xdbe4f4, 0xfff6f1);
    band(.13, .66, 0xfff6f0, 0xfffcf2);
    band(.91, .66, 0xfffaf7, 0xe4e5ef, true);
    band(1, .649, 0xcdd7e6, 0xb6c5d7);
    band(1, .606, 0x758299, 0x47576c);
    const n = solid.p.length / 3;
    vertex([x, .606, z], rgb(0x485159));
    for (const p of prev) vertex(p, rgb(0x373c4d));
    for (let i = 0; i < 8; i++) solid.indices.push(n, n + 1 + (i + 1) % 8, n + 1 + i);
  }

  function planter(x, z, width, depth) {
    if (finished) throw new Error('Place planters before garden.finish()');
    if (![x, z, width, depth].every(Number.isFinite) || width <= 0 || depth <= 0) {
      throw new RangeError('Garden planters need finite coordinates and positive dimensions');
    }
    const r = random(x, z, 0xf217), phase = r(0, tau);
    const rim = min(.096, .15 * width, .15 * depth);
    trough(x, z, width, depth, rim);
    const w = width - rim * 2, d = depth - rim * 2, step = low ? .29 : .246;
    const nx = Math.ceil(w / step), nz = Math.ceil(d / step);
    const palette = [[0, 1, 3], [1, 2, 0], [4, 1, 0], [3, 0, 1]][Math.floor(r(0, 4))];
    const apex = Math.floor(r(0, nx * nz));
    // Keep the greenery within the footprint, even for a narrow median strip.
    function fit(m, points) {
      for (const k of [0, 8]) {
        const [a, b] = extent(m, k, points), center = m[k + 3];
        const lo = k ? z - depth / 2 : x - width / 2;
        const hi = k ? z + depth / 2 : x + width / 2;
        const f = min(1, (hi - center) / max(1e-8, b - center), (center - lo) / max(1e-8, center - a));
        if (f < 1) transformRow(m, k, f, center * (1 - f));
      }
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const u = ((i + r(.28, .72)) / nx - .5) * w, v = ((j + r(.28, .72)) / nz - .5) * d;
      const p = [x + u, .635, z + v], a = r(0, tau), high = i * nz + j === apex;
      const mound = .5 + .27 * sin(u * 4.2 + v * 3.7 + phase) + .23 * cos(v * 7.1 - u * 2.9);
      const count = low ? 4 : 6;
      for (let k = 0; k < count; k++) {
        const angle = a + k * 2.4, pitch = k ? r(.42, 1.2) : r(1.25, 1.67);
        const l = (.215 + .079 * mound) * r(.91, 1.11);
        const m = frame(p, r(.23, .36) * (low ? 1.2 : 1), l, angle, pitch, r(-.66, .66));
        const top = extent(m, 4, spray.p)[1];
        if (top > .947) {
          const s = (.947 - p[1]) / (top - p[1]);
          transformRow(m, 4, s, (1 - s) * p[1]);
        }
        fit(m, spray.p);
        const shade = .24 + .15 * pitch + .28 * mound - .095 * cos(angle) + r(-.09, .13);
        batches.hedge.push({ m, color: shrub(shade) });
      }
      // Colour drifts cross the planting grid. Some shrubs are left unflowered.
      const wave = sin(3.6 * u + 4.9 * v + phase), drift = wave > .55 ? 2 : wave < -.24 ? 1 : 0;
      const flowers = high ? 3 : r() < .34 ? 0 : 1 + Math.floor(r(0, low ? 2 : 4));
      for (let k = 0; k < flowers; k++) {
        const angle = k * 2.4 + a, diameter = r(.063, .113);
        const head = offset(p, angle, r(.036, .131), 0);
        head[0] = clamp(head[0], x - w / 2, x + w / 2);
        head[2] = clamp(head[2], z - d / 2, z + d / 2);
        const m = frame(head, diameter, diameter, angle, -r(.15, 1.18), r(-.6, .6));
        const top = high && !k ? .96 : min(.958, .862 + .072 * mound + r(-.023, .048));
        m[7] += top - extent(m, 4, blossom.p)[1];
        head[1] = m[7];
        fit(m, blossom.p);
        const c = petals[palette[r() < .8 ? drift : 1]];
        batches.flower.push({ m, color: tint(c, r(.85, 1.09)) });
        limb([[p[0], .601, p[2]], head], [.005, .003], 3, angle, shrub(.64));
      }
    }
  }

  function geometry({ p, colors, indices, uv }) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    return geo;
  }

  // One static mesh and at most four instanced batches for the whole street.
  function finish() {
    if (finished) return;
    finished = true;
    const options = { vertexColors: true, side: T.DoubleSide, toneMapped: false };
    if (solid.indices.length) {
      const hard = new T.Mesh(geometry(solid), new T.MeshBasicMaterial(options));
      hard.name = 'Garden / wood, stone & stems';
      kit.group.add(hard);
      solid = null;
    }
    for (const kind of Object.keys(batches)) {
      const items = batches[kind];
      if (!items.length) continue;
      const mat = new T.MeshBasicMaterial({ ...options, map: foliageMap(kind), alphaTest: .35 });
      const mesh = new T.InstancedMesh(geometry(kind === 'flower' ? blossom : spray), mat, items.length);
      const matrix = new T.Matrix4(), color = new T.Color();
      mesh.name = 'Garden / ' + kind;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        matrix.set(...item.m, 0, 0, 0, 1);
        color.setRGB(...item.color);
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      if (mesh.computeBoundingSphere) mesh.computeBoundingSphere();
      else mesh.frustumCulled = false;
      kit.group.add(mesh);
      items.length = 0;
    }
  }
  return { tree, planter, finish };
}

// A single cabinet face shared by the four drinks kiosks.
function schaleDrinks({box,glow,art,panel,poly,text,brand},half){
  const night='#1a2e51',sky='#20bde4',cream='#fff2bf';
  const label=art(288,588,(p,w,h)=>{
    const shade=p.createLinearGradient(0,0,140,h);
    for(const [at,f] of [[0,'#16367e'],[.44,'#34bddb'],[1,'#1479ce']])shade.addColorStop(at,f);
    p.fillStyle=shade;p.fillRect(0,0,w,h);
    for(let i=0;i<12;i++)poly(p,'#eefffe27',0,i*64,w,i*64-126,w,i*64-96,0,i*64+30);
    for(let i=0;i<28;i++){
      p.strokeStyle='#ffffff70';p.lineWidth=i%3+1;p.beginPath();p.arc((i*83)%282,(i*127)%588,4+i%7*3,0,7);p.stroke();
    }
    brand(p,144,233,107,'#edffff');text(p,'SODA',144,388,82,cream,900,'center');text(p,'BLUE   CITRUS',144,427,29,'white',800,'center');
    p.fillStyle='white';p.fillRect(52,448,184,4);
  });
  const stock=art(512,384,(p,w,h)=>{
    p.fillStyle=night;p.fillRect(0,0,w,h);
    const colors=['#65d5e4','#ffd663','#47a887','#357ebc','#ff703c','#f092a2','#b795e0'];
    for(let j=0;j<3;j++){
      const y=8+124*j,lit=p.createLinearGradient(0,y,0,y+101);
      lit.addColorStop(0,'#dfffff');lit.addColorStop(1,'#45648d');p.fillStyle=lit;p.fillRect(8,y,w-16,95);
      for(let i=0;i<9;i++){
        const x=18+i*54,cap=[1,3,6].includes(i)!==(j===1);
        p.fillStyle=night;p.fillRect(x+2,y+28,38,67);
        p.fillStyle='#eaffff';p.beginPath();p.roundRect(x,cap?y+18:y+28,38,cap?75:65,cap?10:4);p.fill();
        p.fillStyle=colors[(i+j*4)%7];p.fillRect(x,y+36,38,48);p.fillRect(x+(cap?9:2),y+(cap?10:25),cap?21:34,8);
        p.fillStyle='#fff8';p.fillRect(x+4,y+32,5,56);
        p.fillStyle='#152b512f';p.fillRect(x+27,y+32,10,58);
        brand(p,x+19,y+59,14,'white');
        p.fillStyle=i===j*3?'#ff9255':'#b9fff8';p.fillRect(x+2,y+104,35,5);
      }
    }
    poly(p,'#ffffff2f',20,0,137,0,361,h,268,h);poly(p,'#ffffff2f',326,0,359,0,w,254,w,338);
  });
  return (x,z,s)=>{
    const y=s===1?0:Math.PI;
    panel(stock,x,1.48,z+s*.436,1.142,.841,y);
    box(x,1.48,z+s*.405,1.22,.91,.05,night);
    for(const i of [-1,1]){
      panel(label,x+i*.654,1.047,z,.807,1.824,i*half);
      box(x+i*.606,1.04,z+s*.43,.05,1.83,.05,'#96daed');
    }
    box(x,.095,z,1.32,.19,.86,night);
    glow(x,1.937,z+s*.442,1.175,.041,.046,'#bdfbff');
    box(x,.465,z+s*.423,.956,.305,.06,'#9ac4df');
    box(x,.474,z+s*.46,.886,.204,.026,night);
    box(x,.385,z+s*.486,.879,.024,.078,'#46679d');
    box(x+s*.362,.842,z+s*.438,.35,.286,.06,night);
    glow(x+s*.362,.903,z+s*.474,.275,.073,.038,'#78ffee');
    box(x+s*.362,.804,z+s*.477,.19,.043,.023,cream);
    for(let i=0;i<4;i++)box(x-s*.325,.766+i*.052,z+s*.42,.41,.019,.02,night);
  };
}

// Contact shade, tactile paths and glazed stone inlays are baked once in the existing ground atlas.
function schaleTiles(g){
  const ink=g.ground?.uniforms?.uMarks?.value,cv=ink?.image;
  if(!cv?.getContext)return false;
  if(ink.userData.cityPainted)return true;
  ink.userData.cityPainted=true;
  const p=cv.getContext('2d'),n=cv.width,s=n/88,tau=2*Math.PI;
  p.save();p.setTransform(s,0,0,s,n/2,n/2);
  const rect=(x,z,w,d,c)=>{p.fillStyle=c;p.fillRect(x-w*.5,z-d*.5,w,d)};
  const oval=(x,z,r,a,t,c)=>{p.fillStyle=c;p.beginPath();p.ellipse(x,z,r,a,t,0,tau);p.fill()};
  const ring=(x,z,r,w,c)=>{p.lineWidth=w;p.strokeStyle=c;p.beginPath();p.arc(x,z,r,0,tau);p.stroke()};
  let seed=917;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const grey='#415377',gold='#fff0bc',teal='#3b9094';
  // Staggered paving, with a narrow brass reveal, under the two shopping rows.
  for(const f of [-1,1]){
    for(const [x0,x1] of [[-40,-5],[5,22.5]]){
      const mid=(x0+x1)/2,w=x1-x0;
      rect(mid,1.5+f*7.1,w,2.03,'#798aa2');
      for(let j=0;j<5;j++){
        const z=1.5+(6.26+j*.422)*f;
        for(let x=x0-.37*(j%2);x<x1;x+=.76){
          const a=Math.max(x,x0),b=Math.min(x+.76,x1);
          rect((a+b)*.5,z,b-a-.034,.387,['#bdc6d1','#b8c2d1','#c3cfdc','#bdc9da'][Math.floor(rand()*4)]);
        }
      }
      const z=1.5+6.86*f;
      rect(mid,z,w,.282,'#c39251');
      for(let i=0;i<3;i++)rect(mid,z+(i-1)*.082,w,.048,'#ffde85');
      for(let x=x0;x<x1;x+=.48)rect(x,z,.027,.3,'#7c6452');
      for(let x=x0+1.8;x<x1;x+=4.4){
        for(const sign of [-1,1]){
          p.save();p.translate(x,1.5+4.32*f);p.rotate(.82*sign*f);
          rect(0,sign*.093,.128,.48,'#d0e8e8');p.restore();
        }
      }
    }
    for(const t of [-1,1]){
      rect(f*5.32,1.5+7.49*t,.46,1.71,'#e1ac68');
      for(let j=0;j<3;j++)for(let k=0;k<12;k++)oval(f*5.32+(j-1)*.145,1.5+7.49*t+(k-5.5)*.144,.046,.046,0,gold);
    }
  }
  // Mosaic and fitted radial coping around the A relay.
  p.save();p.translate(-16.3,18.1);
  for(const [x,z,w,d] of [[-.8,1.29,5.01,17.5],[.4,0,23.1,4.85]]){
    p.save();p.beginPath();p.rect(x-w/2,z-d/2,w,d);p.clip();
    rect(x,z,w,d,'#b88d7b');
    for(let j=-14;j<19;j++)for(let i=-14;i<15;i++){
      const xx=i*.91+.455*(j&1),zz=j*.53;
      if(Math.abs(xx-x)<w/2+.51&&Math.abs(zz-z)<d/2+.31)
        rect(xx,zz,.871,.49,['#deb493','#e9c4a0','#e1b797','#ebcdad'][Math.floor(rand()*4)]);
    }p.restore();
  }
  for(const [r,c] of [[5.42,'#896964'],[5.32,'#f6dfa9'],[5.18,'#c48468'],[4.65,teal],[4.49,gold],[4.38,'#e7bea6'],[3.6,'#b9725b'],[3.5,'#f7deb5']])oval(0,0,r,r,0,c);
  for(let i=0;i<56;i++){
    p.save();p.rotate(i*tau/56);rect(4.9,0,.56,.044,'#965b58');
    rect(4,.008,.81,.04,'#b48071');
    if(i%2===0){p.translate(4.91,.27);p.rotate(.81);rect(0,0,.223,.223,gold)}
    p.restore();
  }
  for(let i=0;i<12;i++){
    p.save();p.rotate(i*tau/12);
    rect(2.47,0,2.04,.045,'#ba957f');
    p.rotate(tau/24);oval(2.64,.18,.38,.107,.42,teal);oval(2.64,-.18,.38,.107,-.42,teal);
    oval(2.32,0,.113,.113,0,'#df8969');p.restore();
  }
  ring(0,0,3.28,.045,'#c78d78');ring(0,0,1.92,.092,'#d69163');
  ring(0,0,1.7,.19,teal);ring(0,0,1.29,.061,'#ba8366');p.restore();
  // Station platform. Ribbed yellow threshold, tile edges and loading zones.
  for(let i=-6;i<7;i++)for(let j=0;j<6;j++)rect(i,-16.7-j,.951,.951,(i+j)%3?'#9cabbe':'#afbed1');
  rect(0,-16.43,12.97,.43,'#f5b24e');
  for(let i=-37;i<=37;i++)rect(i*.17,-16.43,.082,.32,gold);
  for(let f of [-1,1]){
    rect(f*3.6,-18.41,3.91,.128,grey);rect(f*3.6,-18.6,3.91,.162,'#55c1c7');
  }
  p.save();p.globalCompositeOperation='multiply';
  const shade=(x,z,w,d,b,strength)=>{
    for(let j=1;j<=7;j++){
      const a=b*j*j/49;
      p.fillStyle='#1e244c';p.globalAlpha=strength*(1-j*.08)/5;
      p.beginPath();p.roundRect(x-w/2-a,z-d/2-a,w+2*a,d+2*a,a+.08);p.fill();
    }
  };
  const trees=[];
  for(const {min,max,tag} of g.physics.boxes){
    if(min.y>.11||max.y<.19||tag.includes('边界'))continue;
    const x=(min.x+max.x)*.5,z=(min.z+max.z)*.5,w=max.x-min.x,d=max.z-min.z;
    if(tag==='行道树'){
      trees.push([x,z]);shade(x,z,1.43,1.43,.32,.78);
      for(let j=0;j<58;j++) {
        const a=rand()*tau,b=rand()*2.26;
        p.globalAlpha=.058;oval(x+b*Math.cos(a),z+Math.sin(a)*b,.33+rand()*.37,.31,rand()*tau,'#3c5471');
      }
    }else if(tag==='市街车辆'||tag.includes('接驳巴士')){
      shade(x,z,w*.9,d*.87,.85,1.6);
      const a=w>d?1:0,b=1-a,bus=w>6;
      for(const side of [-1,1])for(const end of [-1,1]){
        const h=end*(bus?3:1.38),k=side*(bus?1.05:.79);
        shade(x+a*h+b*k,z+a*k+b*h,a*.36+.28,b*.36+.28,.37,1.26);
      }
    }else if(tag==='长椅'){
      shade(x,z,w-.06,d,.48,.82);
      for(const side of [-1,1])shade(x+.94*side,z,.12,.52,.25,.88);
    }else if(tag.includes('中继站')){
      shade(x,z,1.17,1.17,.52,1.13);
    }else if(tag==='街灯'){
      shade(x,z,.39,.39,.27,.97);
    }else{
      const big=w+d>8;
      shade(x,z,w,d,big?1.17:.43,big?1.08:.86);
      if(big)shade(x,z,w,d,.31,.63);
    }
  }
  p.restore();
  for(const [x,z] of trees)for(let i=0;i<46;i++){
    const a=rand()*tau,r=.73+rand()**2*1.89;
    oval(x+r*Math.cos(a),z+r*Math.sin(a),.029+rand()*.052,.029,a+rand(),i%4?'#fff0eccb':'#d57b86aa');
  }
  p.restore();ink.needsUpdate=true;return true;
}

function schaleStreetLife(S){
  const {T,kit,g,half,root,updateList}=S,{box,rod,glow,art,panel}=kit;
  const metal='#536e8d',blue='#304769',navy='#192a47',silver='#9ab2c8',white='#eff3ef',yellow='#ffc657';
  if(!schaleTiles(g)){
    let baked=false;
    updateList.push(()=>{if(!baked)baked=schaleTiles(g)});
  }
  // Low curbs stay flush across the accessible crossings.
  for(const f of [-1,1]){
    for(const [a,b] of [[-40,-7.41],[-5.24,-4.96],[4.96,5.24],[7.41,20.36]]){
      const count=Math.ceil((b-a)/1.14),l=(b-a)/count;
      for(let i=0;i<count;i++)box(a+(i+.5)*l,.033,1.5+f*5.988,l-.022,.066,.214,i%4?'#d9e4ed':'#b4ccdf');
    }
    for(const t of [-1,1])for(let j=0;j<6;j++)box(f*4.985,.035,1.5+t*(9.01+j*1.19),.2,.07,1.168,j%3?white:'#cccdd1');
  }
  const leds=[false,true].map(on=>art(128,128,(p,w,h)=>{
    const haze=p.createRadialGradient(61,53,0,64,64,63);
    haze.addColorStop(0,on?'#ffb481':'#425372');haze.addColorStop(.81,on?'#fa3030':'#1d2c47');haze.addColorStop(1,'#111c33');
    p.beginPath();p.arc(64,64,63,0,Math.PI*2);p.clip();p.fillStyle=haze;p.fillRect(0,0,w,h);
    p.fillStyle=on?'#fff7c6':'#7791a5';
    for(let x=16;x<120;x+=8)for(let y=16;y<120;y+=8)if((x-64)**2+(y-64)**2<2430){p.beginPath();p.arc(x,y,on?2.6:1.35,0,7);p.fill()}
    p.fillStyle='#c1dcff3c';p.beginPath();p.ellipse(46,27,26,8,-.36,0,7);p.fill();
  }));
  for(const x of [-29,-17,-5.7,5.7,17.8,25.5])for(const s of [-1,1]){
    const z=1.5+s*6.45;
    rod(x,.07,z,x,.15,z,.228,metal);rod(x,.58,z,x,.641,z,.196,yellow);
    rod(x,.68,z,x,.827,z,.126,metal);
    box(x,5.997,z-2.23*s,.35,.051,1.062,silver);
    if(Math.abs(x)!==5.7){
      rod(x,2.942,z,x,2.942,z+s*1.03,.027,blue);continue;
    }
    rod(x,5.49,z,x,4.96,z-s*2.09,.037,blue);
    const mid=z-s*3.86;
    box(x,4.69,mid,.463,.513,1.73,metal);
    for(let i=-1;i<2;i++){
      const zz=mid-s*i*.553;
      rod(x-.294,4.695,zz,x+.294,4.695,zz,.218,navy);
      for(const f of [-1,1]){
        panel(leds[+(i===1)],x+f*.302,4.695,zz,.377,.377,f*half);
        box(x+f*.307,4.901,zz,.266,.037,.396,blue);
      }
    }
  }
  for(const j of [-1,1]){
    box(-17,5.02+j*.758,-1.66,.363,.063,6.722,silver);
    box(-17,5.02,-1.66+j*3.31,.385,1.54,.082,metal);
    box(-17+j*.2,5.805,-1.66,.107,.12,6.69,blue);
    for(const z of [-4.3,-1.7,1.02]){
      rod(-17,5.79,z,-17+j*.41,5.96,z,.036,metal);
      box(-17+j*.41,5.951,z,.195,.106,.637,blue);
      glow(-17+j*.41,5.892,z,.157,.029,.571,'#fff2c1');
    }
  }
  // Insulated cabinets, two-sided handrails and louvres, clear of the animated status light.
  for(const [x,z,tint,other] of [[-16.3,18.1,'#52d6bd',false],[0,-18.6,'#4abfef',false],[24.6,-4.83,'#ffbd43',true]]){
    const pt=(u,v)=>other?[x+v,z+u]:[x+u,z+v];
    const part=(u,y,v,w,h,d,c)=>{
      const [a,b]=pt(u,v);box(a,y,b,w,h,d,c,other?half:0);
    };
    part(0,.052,0,1.26,.103,1.26,navy);
    part(0,.312,0,1.207,.045,1.211,silver);
    part(0,1.577,0,1.044,.116,.778,blue);
    part(0,1.839,0,1.02,.073,.698,white);
    part(0,2.159,0,2.03,.057,.195,metal);
    for(const sign of [-1,1]){
      part(sign*.54,.969,0,.096,1.16,.678,metal);
      part(sign*.595,1.041,0,.035,.769,.523,navy);
      for(let i=0;i<5;i++)part(sign*.615,.78+i*.087,0,.032,.038,.412,silver);
      part(sign*.615,1.318,0,.037,.077,.389,tint);
      part(sign*1.076,2.59,0,.047,.743,.199,metal);
      part(sign*.442,.556,sign*.361,.085,.174,.057,yellow);
      part(sign*.47,1.056,-sign*.361,.038,1.015,.046,metal);
      const [a,b]=pt(sign*.71,0);rod(x,1.901,z,a,2.174,b,.042,metal);
    }
  }
  schaleGardenLights(S);
}

// Sculpted gate and catenaries. Small curved fittings share vertex colours and one geometry.
function schaleGardenLights({T,root,g,kit}){
  const {box,rod,glow}=kit,p=[],colors=[],idx=[],color=new T.Color(),tau=Math.PI*2;
  const deep='#14555c',green='#278b81',sage='#83d4b9',gold='#ffbc5d',light='#fff4cf',rose='#ff9c99',wood='#85533e';
  let seed=8701;const rnd=()=>((seed=(Math.imul(seed,22695477)+1)>>>0)/4294967296);
  function point(x,y,z,c,tone=1){
    p.push(x,y,z);color.set(c).multiplyScalar(tone);colors.push(color.r,color.g,color.b);
    return p.length/3-1;
  }
  function ball(x,y,z,a,b,d,c,r=0,q=8){
    const cs=Math.cos(r),sn=Math.sin(r);
    for(let i=0;i<=4;i++)for(let j=0;j<q;j++){
      const v=(i-2)*tau/8,t=j*tau/q,u=a*Math.cos(v)*Math.cos(t),h=b*Math.sin(v);
      const k=point(x+cs*u-sn*h,y+sn*u+cs*h,z+d*Math.cos(v)*Math.sin(t),c,.96+Math.sin(v)*.27);
      if(i){
        const l=j===q-1?k+1-q:k+1;
        if(i>1)idx.push(k-q,k,l-q);
        if(i<4)idx.push(l-q,k,l);
      }
    }
  }
  // Rolled fascia on both sides, with a brass cap along the springing.
  function crown(t){return 3.853+1.144*(1-t*t)}
  for(const [v,h,w,tint] of [[0,.125,.384,deep],[.115,.112,.426,green],[.192,.043,.443,gold]]){
    let j;
    for(let i=0;i<=32;i++){
      const t=i/16-1,x=-17.5+t*3.472,y=crown(t)+v;
      const k=point(x,y-h/2,11-w/2,tint);
      point(x,y+h/2,11-w/2,tint);point(x,y+h/2,11+w/2,tint);point(x,y-h/2,11+w/2,tint);
      if(i)for(let m=0;m<4;m++){const u=(m+1)%4;idx.push(j+m,j+u,k+m,k+m,j+u,k+u)}
      if(!i||i===32)idx.push(k,k+1,k+2,k,k+2,k+3);j=k;
    }
  }
  box(-17.5,3.946,11,6.1,.129,.404,deep);
  for(const sign of [-1,1]){
    const x=-17.5+sign*3.03;
    box(x,.778,11,.439,.109,.445,deep);box(x,3.686,11,.523,.173,.576,green);
    for(const t of [-1,1]){
      box(x,2.084,11+t*.163,.068,2.45,.041,sage);
      box(x,3.346,11+t*.193,.298,.34,.136,deep);
      ball(x,3.355,11+t*.244,.1,.1,.052,gold);
    }
    rod(x,2.782,11,x-sign*.81,3.579,11,.076,deep);
    for(let j=1;j<=5;j++){
      const u=sign*(.67+j*.362),top=crown(u/3.472);
      rod(-17.5+u,3.98,11,-17.5+u,top,11,.024,green);
      ball(-17.5+u,4.066,11,.057,.057,.057,light,0,6);
    }
    for(let j=0;j<9;j++){
      const u=sign*(2.131+.128*j),y=crown(u/3.472)+.235;
      ball(-17.5+u,y,10.821,.164,.074,.093,[deep,'#78b45b','#519663'][j%3],sign*(.76*Math.sin(j*3)-.39),6);
      if(j%3===0)ball(-17.5+u,y+.062,10.746,.084,.088,.084,j%2?rose:light,0,6);
    }
    // Twin enamel rabbit medallions above the entrance.
    const z=11+sign*.211;
    ball(-17.5,4.481,z,.684,.672,.085,gold,0,20);ball(-17.5,4.481,z+sign*.04,.635,.621,.079,deep,0,20);
    ball(-17.5,4.393,z+sign*.103,.411,.305,.108,light,0,14);
    for(const k of [-1,1]){
      ball(-17.5+k*.19,4.767,z+sign*.133,.104,.314,.074,light,-k*.25,10);
      ball(-17.5+k*.193,4.799,z+sign*.198,.048,.196,.021,rose,-k*.25,8);
      ball(-17.5+k*.138,4.409,z+sign*.213,.032,.045,.025,deep);
      ball(-17.5+k*.243,4.345,z+sign*.202,.056,.028,.02,rose);
    }
    ball(-17.5,4.355,z+sign*.214,.035,.02,.019,wood);
    for(let j=0;j<12;j++){
      const x=-20.11+j*.475;
      box(x,2.835,z,.426,.084,.088,j%2?green:sage);
    }
  }
  function line(a,b,h,n,start){
    let prev;
    const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz),u=.167*dx/l,v=.167*dz/l;
    for(let j=0;j<=n;j++){
      const t=j/n,x=a[0]+dx*t,y=a[1]+(b[1]-a[1])*t-4*h*t*(1-t),z=a[2]+dz*t;
      const k=point(x,y,z,deep);point(x,y+.026,z,deep);point(x-.066*v,y+.019,z+.066*u,deep);
      if(j)idx.push(prev,k,prev+1,prev+1,k,k+1,prev+2,k+2,k,prev+2,k,prev);
      prev=k;
      if(j>0&&j<n){
        const c=[gold,rose,'#46cbbf',light,'#ef7674','#ffcd61'][(j+start)%6];
        if(j%3!==1){
          const a=point(x-u,y,z-v,c);point(x+u,y,z+v,c);point(x+.033,y-.354-rnd()*.095,z+.039,c,.77);
          idx.push(a,a+1,a+2);
        }else{
          ball(x,y-.034,z,.046,.073,.046,deep,0,5);
          ball(x,y-.158,z,.079,.124,.079,light,0,7);
        }
      }
    }
  }
  const A=[-20.53,3.91,11],B=[-14.47,3.91,11],C=[-23.6,4.47,19.4],D=[-6.7,4.57,21.5],E=[-17.8,4.47,26];
  line(A,C,.543,14,1);line(B,D,.66,18,2);line(C,E,.654,13,5);line(E,D,.601,17,2);
  line(C,D,.828,24,4);
  // Reinforced tent binding, small folding camp lanterns, arm rests on existing benches.
  for(const s of [-1,1]){
    const z=23.6+s*1.819;
    for(const k of [-1,1]){
      rod(-23,2.277,z,-23+1.88*k,.062,z,.032,wood);
      if(s===1)rod(-23+1.88*k,.062,z,-23+1.88*k,.062,z-3.636*s,.041,deep);
    }
    if(s===1)rod(-23,2.29,z,-23,2.29,z-3.638*s,.042,wood);
    rod(-23,2.263,z,-23,2.069,z,.017,deep);
    ball(-23,1.967,z,.114,.145,.114,'#ffda83');box(-23,2.101,z,.23,.061,.23,deep);
    box(-23,1.824,z,.221,.048,.22,deep);
  }
  for(const [x,z,dir] of [[-14,23,-1],[-10.2,14,1],[-21.8,14.65,1],[21.7,-9.68,1],[12,-25,1]]){
    box(x,.395,z,2.264,.094,.106,deep);
    for(const k of [-1,1]){
      const u=x+k*.951;
      rod(u,.494,z+dir*.213,u,.717,z+dir*.213,.037,deep);
      box(u,.727,z,.096,.067,.593,wood);
      box(u,.039,z,.193,.078,.654,deep);
    }
  }
  // Bent blades and small daisies around tree grates only. No opaque cards in the sightline.
  for(const {min,max,tag} of g.physics.boxes){
    if(tag!=='行道树'||min.z<10||min.x<-28||max.x>-4)continue;
    const x=(min.x+max.x)*.5,z=(min.z+max.z)*.5;
    for(let i=0;i<(g.quality.name==='low'?22:58);i++){
      const t=rnd()*tau,r=.93+rnd()*.59,xx=x+Math.cos(t)*r,zz=z+Math.sin(t)*r;
      if(Math.abs(xx+17.1)<2.5||Math.abs(zz-18.1)<2.45)continue;
      for(let j=0;j<5;j++){
        const c=['#7fc264','#588e59','#a2c961'][j%3],h=.08+rnd()*.21;
        const k=point(xx,.009,zz,c,.46);point(xx+Math.sin(j)*.058,.009,zz+Math.cos(j)*.058,c,.62);
        point(xx+Math.cos(j)*h*.7,h,zz-Math.sin(j)*h*.71,c,1.26);idx.push(k,k+1,k+2);
      }
      if(i%4===0)ball(xx,.195,zz,.06,.046,.06,i%3?light:gold,0,5);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
  const decor=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.73,side:T.DoubleSide}));
  decor.receiveShadow=true;decor.name='小兔公园 / 珐琅门徽与吊灯';root.add(decor);
}

