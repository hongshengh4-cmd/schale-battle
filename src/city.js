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
  function art(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;const p=c.getContext('2d');draw(p,w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,g.renderer.capabilities.getMaxAnisotropy());
    return new T.MeshBasicMaterial({map,fog:true,toneMapped:false,alphaTest:.1});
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
    instances(poles,new T.CylinderGeometry(1,1,1,12),shell,'D.U. / 金属与支架');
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
  g.scene.fog=new T.Fog(0xc3bdda,38,154);
  const kit=schaleKit(g,root),{box,rod,hit,block,glow,panel,art,text,brand,poly,sign}=kit;
  const updateList=[],objectives=[],extraction={pos:v(34.4,1.5),radius:1.92};
  const S={g,T,root,v,kit,updateList,objectives,extraction,half:Math.PI*.5};
  const glazing=schaleFacades(S);S.glazing=glazing;
  schaleHeadquarters(S);schaleStreets(S);schaleTransit(S);schalePark(S);schaleControls(S);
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
  const {art,box,panel,glow,block,hit,rod,brand,poly,text,sign}=kit;
  let seed=951;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const frame='#344a72',metal='#55769b',white='#e6f5ff',yellow='#ffe496';
  const glass=[['#accffd','#417da9','#21456e'],['#dfb9cb','#8b90bd','#445776'],['#5bb6d3','#275685','#16284c'],['#98afd9','#547198','#334568']].map(([a,b,c],j)=>{
    const m=art(640,512,(p,w,h)=>{
      const q=p.createLinearGradient(0,0,0,h);q.addColorStop(0,a);q.addColorStop(.46,b);q.addColorStop(1,c);p.fillStyle=q;p.fillRect(0,0,w,h);
      for(let i=0;i<16;i++){
        const x=rand()*650-100,y=rand()*180+55;poly(p,'#f7e1ed2a',x,y,x+68,y-21,x+164,y-32,x+131,y-23,x+244,y-29,x+78,y-3);
      }
      for(let x=0;x<w;x+=32){let height=rand()*130+80;p.fillStyle='#112a5133';p.fillRect(x,h-height,48,height);}
      for(let y=0;y<h;y+=128)for(let x=0;x<w;x+=80){
        const bright=rand()<[.18,.42,.055,.34][j];
        p.fillStyle=bright?(rand()<.78?'#ffcb92dc':'#81f3ffda'):(rand()<.4?'#10275328':'#cde4ff12');p.fillRect(x,y,80,128);
        if(bright){p.fillStyle='#fff5cd';p.fillRect(x+4,y+18,72,7);p.fillStyle='#95575469';p.fillRect(x+7,y+26,8,83);
          for(let k=0;k<6;k++)p.fillRect(x+rand()*55,y+82+rand()*13,11,28);
        }else if(rand()<.44){p.fillStyle='#cceaff33';for(let n=0;n<rand()*14;n++)p.fillRect(x+3,y+13+n*6,74,2)}
        p.fillStyle='#081f3b6a';p.fillRect(x,y,3,128);p.fillRect(x,y+107,80,17);p.fillStyle='#b8d5ee88';p.fillRect(x+2,y+3,2,104);p.fillRect(x,y+124,80,3);
      }
      poly(p,'#ecffff18',178,0,351,0,106,h,-52,h);poly(p,'#fffafa1f',364,0,377,0,143,h,130,h);
    });m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.name='玻璃幕墙 '+j;return m;
  });
  const displays=[0,1,2].map(j=>art(1024,320,(p,w,h)=>{
    p.fillStyle=['#303857','#754958','#324674'][j];p.fillRect(0,0,w,h);
    const grad=p.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#31405a');grad.addColorStop(.22,j===1?'#ffc899':'#adc6dc');grad.addColorStop(.82,'#495569');grad.addColorStop(1,'#213859');p.fillStyle=grad;p.fillRect(0,0,w,h);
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
    for(let x=44;x<1020;x+=233){fill('#162c53',x,150,121,138);fill(j===1?'#e28273':'#42babb',x+5,156,111,110);fill('#ffd589',x+8,169,104,5);text(p, j===0?'24h':j===1?'COFFEE':'D.U.',x+61,224,26,'white',900,'center',95)}
    fill('#14417b3e',0,0,w,h);for(let x=-100;x<w;x+=390)poly(p,'#ebfaff33',x+160,0,x+315,0,x+160,h,x,h);
    for(let i=0;i<=6;i++){fill('#152445',i*171-6,0,10,h);fill('#8aadcb',i*171-6,0,2,h)}
    fill('#1c3154',0,286,w,34);fill('#c9faffb0',0,282,w,3);fill('#dff8ff48',0,195,w,10);
  }));
  const storeNames=[['MOMO  24','便利店   /   OPEN 24 HOURS','#099698','#fffdf1','#ffbf2a'],['CAFÉ   17','雨后咖啡   /   COFFEE  &  BAKERY','#fff1ce','#bc4b55','#ffe2ad'],['ORBIT   BOOKS','环线书店   /   BOOKS   +   MUSIC','#fbfcff','#334971','#57defc'],['D.U.   POST','联邦邮局   /  POST OFFICE','#f8ffff','#1672bd','#9ff2ff'],['KIVOTOS','都市快讯   /   D.U. NEWS','#fffeef','#262e58','#ff878b']];
  const banners=storeNames.map(a=>sign(...a));
  function curtain(x,y,z,w,h,d,k=0){
    box(x,y,z,w,h,d,frame);
    const mat=glass[k%4];const rows=Math.max(1,Math.round(h/2.8))/4;
    for(let side of [-1,1]){
      panel(mat,x,y,z+side*(d/2+.022),w,h,side===1?0:Math.PI,Math.max(1,Math.round(w/1.34))/8,rows);
      panel(mat,x+side*(w/2+.022),y,z,d,h,side*half,Math.max(1,Math.round(d/1.34))/8,rows);
    }
  }
  function building(x,z,w,d,h,k=0,dir=1,shop=true){
    const c=[white,'#c6cce0','#f8ebdc','#b4cada','#e2d6ec'][k],edge=[frame,'#a76876','#375674','#2476af','#525877'][k];
    const bottom=shop?4.4:1.1;
    hit(x,h*.5,z,w,h,d,'街区 / '+storeNames[k][0]);
    box(x,bottom/2,z,w,bottom,d,frame);curtain(x,(h+bottom)/2,z,w,h-bottom,d,k);
    const front=z+dir*d/2,yaw=dir===1?0:Math.PI;
    if(shop){
      const parts=Math.max(1,Math.round(w/10));
      for(let j=0;j<parts;j++){
        const cx=x-w/2+(j+.5)*w/parts,sw=w/parts;
        panel(displays[k%3],cx,1.53,front+.03*dir,sw-.25,3.03,yaw);
        panel(banners[k],cx,3.65,front+.046*dir,sw-.25,1.15,yaw);
      }
      for(const side of [-1,1]){
        panel(displays[k%3],x+side*(w/2+.03),1.55,z,d-.31,3,side*half);
        panel(banners[k],x+side*(w/2+.046),3.65,z,d-.3,1.15,side*half);
      }
      box(x,3.03,front+.43*dir,w,.19,1.04,edge);glow(x,2.92,front+.85*dir,w-.25,.055,.055,yellow);
      for(let j=-1;j<=1;j+=2){
        const s=x+j*(w-.25)*.5;box(s,1.54,front+.06*dir,.24,3.1,.3,c);
        for(let i=0;i<3;i++)box(s,.18+i*.31,front+.07*dir,.26,.05,.32,edge);
      }
    }
    box(x,bottom,z,w+.44,.39,d+.44,c);
    for(let i=0;i<5;i++){
      let xx=x-w*.49+i*w*.245;box(xx,(bottom+h)/2,z,.19,h-bottom,d+.24,c);
    }
    for(let i=0;i<3;i++)box(x,(bottom+h)/2,z-d*.48+i*d*.48,w+.26,h-bottom,.19,c);
    if(k%2)for(let y=bottom+2.9;y<h-.8;y+=2.85)box(x,y,z,w+.42,.19,d+.45,c);
    box(x,h,z,w+.6,.35,d+.58,c);box(x,h+.2,z,w+.28,.13,d+.2,edge);
    box(x+w*.19,h+.69,z,w*.36,1.18,d*.43,'#6e82a2');
    for(let n=0;n<3;n++)box(x+w*.19,h+.4+n*.23,z+dir*(d*.215+.012),w*.32,.08,.1,frame);
    rod(x-w*.28,h,z,x-w*.28,h+3.5,z,.048,metal);glow(x-w*.28,h+3.5,z,.13,.12,.13,'#ff665c');
  }
  return {building,curtain,glass,displays,banners};
}

function schaleHeadquarters({T,kit,root,glazing,half,updateList,extraction,g}){
  const {box,block,hit,rod,glow,panel,art,poly,brand,text,sign}=kit;
  const {curtain,glass}=glazing,blue='#188dbc',navy='#1b395d',white='#e5f4ff',light='#64edff',gold='#ffcd6a',Z=1.5;
  // West-facing gate opens onto a recessed hall, an accessible final destination.
  block(39.1,2.12,Z,2,4.24,20,navy,'夏莱 / 后墙');
  for(const s of [-1,1]){
    const z=Z+7.15*s;
    block(35.25,2.2,z,6.5,4.4,5.7,navy,'夏莱 / 侧厅');
    panel(glass[2],31.98,2.1,z,5.7,4.2,-half,.5,.35);
    panel(glass[2],35.1,2.1,Z+9.99*s,6,4.2,s===1?0:Math.PI,.62,.32);
    box(32,2.24,Z+s*4.3,.62,4.5,.53,white);glow(31.67,2.05,Z+s*4.3,.035,4.1,.14,light);
    hit(32,2.24,Z+s*4.3,.62,4.5,.53,'夏莱门柱');
    // Stepped fins on either side of the public atrium.
    curtain(36.8,10.75,Z+s*8.9,8.2,13.1,5.1,0);
    hit(36.8,10.75,Z+s*8.9,8.2,13.1,5.1,'夏莱 / 侧翼');
    for(let j=0;j<5;j++){
      const hh=13.5-j*.59,zz=Z+s*(6.65+j*1.17);
      box(36,4.2+hh/2,zz,8.56,hh,.27,white);glow(31.706,4.2+hh/2,zz,.04,hh-.3,.06,light);
    }
    for(let j=0;j<2;j++)box(36.9,5+j*11.95,Z+s*8.65,9.45,.42,5.92,white);
    block(29.3,2.1,Z+s*6.9,.49,4.2,.56,white,'雨棚支撑');
    glow(29.01,2.5,Z+s*6.9,.09,2.68,.13,light);
    for(const z of [Z+s*3.9,Z+s*5.85]){rod(26.8,0,z,26.8,.98,z,.125,navy);glow(26.8,.8,z,.26,.094,.26,light);hit(26.8,.5,z,.25,1,.25,'止车柱','metal')}
  }
  curtain(36.65,14.55,Z,8.65,20.74,13,2);hit(36.65,14.55,Z,8.65,20.74,13,'夏莱 / 主楼');
  for(let i=0;i<7;i++){
    const y=6+i*3.12;
    box(36.45,y,Z,8.94,.25,13.21,white);glow(31.95,y-.15,Z,.045,.079,12.94,light);
  }
  for(const s of [-1,1]){
    box(36.04,14.8,Z+s*6.23,9.76,21.5,.68,white);box(31.13,14.6,Z+s*6.23,.2,20.8,.34,blue);
    glow(31.02,14.6,Z+s*6.23,.05,20.7,.085,light);
    for(let j=0;j<3;j++)box(32.16,15,Z+s*(2.55+1.17*j),.5,19,.11,'#9fbcd5');
  }
  box(36.2,25.27,Z,9.88,.91,13.73,white);box(36.35,25.79,Z,9.7,.19,13.51,blue);
  box(36.4,26.25,Z,6.58,1.02,7.04,navy);
  for(const dz of [-3.1,3.1]){rod(34,26,Z+dz,34,29.51,Z+dz,.073,white);glow(34,29.55,Z+dz,.13,.18,.13,'#ff7175')}
  // Elliptical roof crown and a custom orbit insignia on the glass core.
  for(const [r,h,th] of [[8.2,27.2,.128],[7.9,27.45,.055],[9.65,27.1,.038]]){
    const ring=new T.Mesh(new T.TorusGeometry(r,th,7,84),new T.MeshBasicMaterial({color:light,toneMapped:false}));
    ring.rotation.set(half-.08,0,.14);ring.position.set(35.45,h,Z);root.add(ring);
  }
  const seal=art(512,512,(p,w,h)=>{p.fillStyle='#174972';p.fillRect(0,0,w,h);brand(p,256,238,197,'#d9fbff');text(p,'S  C  H  A  L  E',256,470,40,light,800,'center')});
  box(31.84,19.45,Z,.85,5.7,5.7,navy);panel(seal,31.38,19.45,Z,5.53,5.53,-half);
  const banner=art(1536,300,(p,w,h)=>{
    const grad=p.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#154675');grad.addColorStop(1,'#13284c');p.fillStyle=grad;p.fillRect(0,0,w,h);
    poly(p,'#1faad6',0,0,283,0,175,h,0,h);poly(p,'#47e6ff',297,0,309,0,200,h,188,h);brand(p,123,148,97,white);
    text(p,'S C H A L E',345,194,167,'#f3feff',900,'left',1060);text(p,'联 邦 搜 查 部     /     F E D E R A L    I N V E S T I G A T I O N    C L U B',349,258,35,light,700,'left',1060);
    for(let j=0;j<3;j++)poly(p,light,1499-j*41,32,1527-j*41,32,1492-j*41,118,1464-j*41,118);
  });
  box(31.33,7.58,Z,1.88,3,14.8,white);panel(banner,30.369,7.58,Z,14.43,2.73,-half);
  block(30.2,4.35,Z,5.94,.49,16.7,white,'夏莱 / 门厅顶棚');
  box(27.22,4.29,Z,.17,.33,16.82,blue);glow(27.119,4.31,Z,.03,.09,16.71,light);
  for(let x=28;x<38;x+=1.4)glow(x,4.08,Z,.14,.05,8.3,'#fff9d4');
  panel(banner,38.08,2.35,Z,7.55,1.47,-half);
  box(37.36,.45,Z,1,.89,6.4,white);box(37.36,.91,Z,1.09,.08,6.8,navy);glow(36.848,.72,Z,.025,.08,6.27,light);
  hit(37.36,.48,Z,1.08,.96,6.77,'前台');
  for(const d of [-1,1]){box(37,1.2,Z+d*2,.16,.39,.64,navy);glow(36.911,1.2,Z+d*2,.01,.33,.59,light)}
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
    text(p,'夏莱大楼',149,106,67,'white');text(p,'SCHALE   HQ',153,160,34,'#bcedff');text(p,'↑',428,135,100,'white');
    text(p,'小兔公园',570,106,67,'white');text(p,'KOUSAGI  PARK',573,160,34,'#bcedff');text(p,'→',865,133,100,'white');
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
      glow(x+s*dx*1.29,1.151,z+s*dz*1.29,.135,.14,.14,'#ff593e');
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
      for(let i=-1;i<2;i++)for(const f of [-1,1])glow(x+f*.225,4.695,z-s*(3.86+i*.553),.056,.296,.305,i===1?'#ff5043':'#3a485d');
    }
  }
  box(-17,5.02,-1.66,.32,1.51,6.6,navy);hit(-17,5.02,-1.66,.32,1.51,6.6,'方向牌','metal');
  panel(board,-17.17,5.02,-1.66,6.53,1.44,-half);panel(metro,-16.827,5.02,-1.66,6.51,1.42,half);
  for(const [x,z] of [[-12,-6.38],[9,8.63],[15,-22.35],[-36.5,-18.2]]){
    const facing=z>0?Math.PI:0;
    block(x,1,z,1.3,2,.82,blue,'售货机','metal');panel(glazing.displays[0],x,1.49,z+Math.cos(facing)*.426,1.16,.83,facing);
    box(x,.48,z+Math.cos(facing)*.42,.88,.21,.06,navy);glow(x+.39,.872,z+Math.cos(facing)*.43,.27,.097,.045,mint);
  }
}

function schaleTransit({g,T,root,kit,glazing,half,updateList}){
  const {box,rod,block,hit,panel,art,glow,sign,text,brand,poly}=kit;
  const sky='#58dbed',silver='#b7cee0',navy='#253b5a',white='#f5fbff',violet='#6971a7',Z=-20.1;
  // The station is open below the suspended guideway. Players can pass beneath the concourse.
  for(const x of [-37,-25,-12,8,20,35]){
    block(x,3.45,Z,1.21,6.9,1.61,silver,'高架桥墩');box(x,6.67,Z,2.98,.71,3.91,navy);
    for(const f of [-1,1])rod(x,4.2,Z,x,6.86,Z+1.64*f,.25,silver);
    for(const dy of [1.18,1.47,4.21])box(x,dy,Z,1.24,.16,1.64,dy===1.47?white:violet);
  }
  block(0,7.16,Z,96,.7,3.96,silver,'高架线');
  for(const f of [-1,1]){
    box(0,7.4,Z+f*1.97,96,.36,.19,navy);glow(0,7.46,Z+2.07*f,96,.089,.036,sky);
    box(0,7.63,Z+f*.88,96,.24,.25,navy);
  }
  for(const x of [-5.32,5.32]){
    block(x,1.8,-17.7,1,3.6,.92,navy,'车站雨棚');glow(x,2,-17.195,.19,2.91,.05,sky);
    box(x,3.6,-18.7,1,.28,3.35,silver);
  }
  block(0,4.18,-18.74,12.51,.34,5.75,white,'车站雨棚');
  box(0,4.42,-15.88,12.65,.45,.2,navy);glow(0,3.99,-15.96,11.93,.06,.11,'#fffada');
  const m=sign('夏莱站    01','SCHALE  STATION    /    D.U.  LINE',white,'#2760a4',sky);
  panel(m,0,4.68,-15.76,6.28,1.47,0);panel(m,0,4.68,-16.028,6.28,1.47,Math.PI);
  box(0,4.68,-15.9,6.35,1.54,.22,navy);
  const notice=art(384,512,(p,w,h)=>{
    p.fillStyle='#1c3654';p.fillRect(0,0,w,h);text(p,'SERVICE',23,65,49,'white');text(p,'SUSPENDED',23,124,45,'#ff8969');
    p.fillStyle='#ff7749';p.fillRect(27,152,322,8);text(p,'全线停运',24,225,53,'#ffad87');
    for(let i=0;i<5;i++){p.fillStyle=[sky,'#ffad77','#79e8af',white,'#9993f9'][i];p.fillRect(32,276+i*45,116,15);p.fillRect(156,276+i*45,54,15);p.fillRect(229,276+i*45,124,15)}
  });
  for(const x of [-5.32,5.32])panel(notice,x,1.64,-17.14,.84,1.24,0);
  // A stopped commuter train, with lit compartments and end cabs.
  const train=art(1280,256,(p,w,h)=>{
    const grd=p.createLinearGradient(0,0,0,h);grd.addColorStop(0,'#829fc1');grd.addColorStop(.23,'#fff9ed');grd.addColorStop(.86,'#dceafa');grd.addColorStop(1,'#9caccb');p.fillStyle=grd;p.fillRect(0,0,w,h);
    p.fillStyle='#107ec2';p.fillRect(0,188,w,39);p.fillStyle=sky;p.fillRect(0,228,w,8);
    for(let i=0;i<10;i++){
      const x=i*128,door=i===2||i===7;
      if(door){p.strokeStyle=navy;p.lineWidth=3;p.strokeRect(x+5,23,120,227);p.fillStyle=navy;p.fillRect(x+62,24,3,225)}
      for(let j=0;j<(door?2:1);j++){
        const xx=x+12+j*58,ww=door?44:105;p.fillStyle=navy;p.beginPath();p.roundRect(xx,46,ww,98,8);p.fill();
        p.fillStyle=i%4?'#ffdeaa':'#b1edff';p.fillRect(xx+4,52,ww-8,77);
        p.fillStyle='#23385777';p.fillRect(xx+17,52,5,77);p.fillRect(xx+7,94,ww-14,30);
        p.fillStyle='white';p.fillRect(xx+6,61,ww-12,6);
      }
    }
    text(p,'D.U.  /  01',60,220,28,white);
  });
  for(let j=-1;j<=1;j++){
    const x=j*14.2-3;box(x,9,Z,13.9,2.66,2.76,white);hit(x,9,Z,13.9,2.66,2.76,'市电','metal');
    for(const s of [-1,1]){panel(train,x,9,Z+s*1.39,13.91,2.61,s===1?0:Math.PI);box(x+s*3.64,10.47,Z,2.45,.29,1.95,navy);}
    box(x,7.72,Z,13.61,.37,2.39,navy);
  }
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
    p.fillStyle=cream;for(const [x,y,a,b,t] of [[117,138,56,43,0],[93,84,15,53,-.22],[139,84,15,51,.25]]){p.beginPath();p.ellipse(x,y,a,b,t,0,Math.PI*2);p.fill()}
    p.fillStyle=dark;for(let x of [98,134]){p.beginPath();p.arc(x,137,5,0,Math.PI*2);p.fill()}
    text(p,'小兔公园',220,150,115,cream,900);text(p,'KOUSAGI',731,103,46,cream);text(p,'P A R K',732,157,43,'#b6f4c1');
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
  for(const s of [-1,1]){
    const mesh=new T.Mesh(new T.BoxGeometry(2.92,.09,3.55),new T.MeshStandardMaterial({color:s===1?0x7a937c:0x63887d,roughness:.85}));
    mesh.position.set(-23+s*.92,1.12,23.6);mesh.rotation.z=-s*.878;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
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
      text(p,letter,117,191,201,navy,950,'center');text(p,'中继站    /    '+zone,255,68,43,hue,800);text(p,title,246,180,103,white,850);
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
