// 白子 · 独立近景。所有网格均为画面道具，沿用游戏原有的判定及对战数值。
// First-person cues follow the animator's beats, independent of the simulation clock.
const actionSounds={
  SG:[[.204,'reload_magout',.36,.82],[.572,'student_cycle',.46,1.04],[.802,'reload_magin',.43,.83]],
  AR:[[.312,'reload_magout',.6,1],[.673,'reload_magin',.62,1],[.807,'student_cycle',.36,.9]],
  SR:[[.22,'reload_magout',.43,.74],[.377,'ui_hover',.22,1.26],[.604,'ui_click',.37,1.21],[.723,'reload_magin',.48,.82]],
  HG:[[.135,'student_cycle',.32,1.45],[.512,'ui_hover',.51,1.41],[.749,'reload_magin',.45,1.29]],
  SMG:[[.29,'reload_magout',.38,1.14],[.617,'reload_magin',.5,1.1]],
  MG:[[.241,'reload_magout',.59,.63],[.399,'impact_metal',.2,.71],[.609,'student_spin',.34,.77],[.735,'reload_magin',.62,.68],[.818,'student_cycle',.42,.73]],
  GL:[[.26,'reload_magout',.42,.89],[.74,'reload_magin',.51,.88]],
  RL:[[.237,'reload_magout',.6,.64],[.494,'student_cycle',.35,.85],[.703,'reload_magin',.71,.77],[.812,'impact_metal',.15,.7]],
  MT:[[.21,'ui_hover',.18,1.13],[.731,'student_cycle',.23,.88]],
  RG:[[.13,'ui_click',.21,.65],[.214,'telegraph',.24,.81],[.487,'ui_hover',.43,1.3],[.681,'ui_click',.45,1.48],[.812,'reload_magin',.41,1.16]],
  FT:[[.182,'reload_magout',.37,.84],[.29,'student_spin',.29,.62],[.393,'step_water',.35,.74],[.537,'student_spin',.36,.78],[.715,'reload_magin',.48,1.16]]
};
function playStudentCues(G,profile,before,after){
  for(const [phase,key,gain,pitch] of actionSounds[profile.code]){
    const at=(1-phase)*profile.reload;
    if(before>at&&after<=at){
      G.audio.play(key,{gain,pitch});
      G.events.emit('student:motion',{key,gain,pitch});
    }
  }
}

// All geometry is display-only. The scene and student statistics stay in the game simulation.
// Axes, origin, pose keys and colors refer to the meshes delivered with the original game.
const harborWardrobe={
 Hoshino:{axes:[-2,-1,-3],pivot:[-.17,4.84,2],s:1.37,tip:[0,.58,-42],hip:[15.46,-12.34,-46,.129,.236,-.078],focus:[0,-7.12,-37,.003,0,0],look:[15,-7,-44,.04,1.10,-.17],color:0xff779b,lamp:0xffe18d,trim:0xffc454,ink:0x293149,coat:0xfcfafa,band:0x68cce5,glove:0x26324a,tips:0xffd2bc,style:'shirt',mark:'whale',label:'HORUS',impact:1.48},
 Aru:{axes:[-2,-1,-3],pivot:[0,0,3.6],s:1.25,tip:[0,.8,-69],hip:[16.58,-16.5,-51,.143,.168,-.086],focus:[0,-7.16,-31,0,0,0],look:[16,-7.8,-51,.04,.98,-.20],color:0xb12647,lamp:0xff99ae,trim:0xf8c467,ink:0x47172a,coat:0x59273d,band:0x221e2b,glove:0xfaf0eb,tips:0xfff6ee,style:'fur',mark:'rose',label:'P.S. 68',impact:1.45},
 Akane:{axes:[-2,3,-1],pivot:[0,-2.99,10],s:1.49,tip:[0,-.32,-23],hip:[10.5,-8.86,-38.5,.098,.202,-.085],focus:[0,-4.88,-34,.0,0,0],look:[9.6,-3.2,-35,.05,1.03,-.55],color:0x41d6eb,lamp:0x87fcff,trim:0xe6bb72,ink:0x252739,coat:0x373448,band:0xe1c8ba,glove:0xfff8f4,tips:0xfff6f2,style:'lace',mark:'tea',label:'C&C',impact:1.1},
 Yuuka:{axes:[-2,3,-1],pivot:[0,1.46,0],s:1.14,tip:[0,-.16,-21.35],hip:[15.5,-8.2,-50,.072,.219,-.29],focus:[11.65,-8.75,-42,.11,.192,-.205],look:[18.3,-5.4,-47,.054,.82,-.17],color:0x349de9,lamp:0x80efff,trim:0xa1acff,ink:0x292b47,coat:0xf4f7ff,band:0x008bcf,glove:0x25293e,tips:0x4b5176,style:'seminar',mark:'calc',label:'LOGIC',impact:.72},
 Nonomi:{axes:[-1,2,-3],pivot:[0,.33,-7.6],s:.81,tip:[0,0,-42],hip:[18.04,-17.41,-50,.133,.208,-.083],focus:[12,-19.3,-41,.148,.12,-.145],look:[13,-7,-52,-.02,1.11,-.17],color:0xa2de38,lamp:0xc2ff76,trim:0xf9cb54,ink:0x22323a,coat:0xffe5aa,band:0xeeb859,glove:0x262d38,tips:0x3a4348,style:'knit',mark:'clover',label:'MINI • 05',impact:.65},
 Chise:{axes:[-2,-1,-3],pivot:[0,-1.27,-.84],s:1.39,tip:[0,.02,-23.7],hip:[16.4,-11.34,-48,.133,.251,-.115],focus:[0,-8.78,-41.6,0,0,0],look:[13.5,-3,-48,.071,1.09,-.22],color:0x2463c8,lamp:0x73efff,trim:0xf1c581,ink:0x23335c,coat:0xf6f8ff,band:0x3d75d6,glove:0xffdbca,tips:0xffdbca,style:'yukata',mark:'flower',label:'花 鳥 風 月',impact:1.12},
 Misaki:{axes:[2,-1,3],pivot:[.1,5.84,-9],s:.99,tip:[0,0,-44],hip:[21.05,-15.81,-52,.136,.215,-.132],focus:[10.92,-16.5,-48,.147,.13,-.07],look:[15,-4,-53,.066,1.055,-.15],color:0x9299e4,lamp:0xd6c5ff,trim:0xf39374,ink:0x1a2137,coat:0xe6edf7,band:0x414a68,glove:0x292e3c,tips:0xfacabb,style:'wrap',mark:'cross',label:'ARIUS',impact:1.42},
 Hibiki:{axes:[2,1,-3],pivot:[0,0,-21],s:1.02,tip:[0,0,-39],hip:[19.7,-17.7,-52,.202,.237,-.129],focus:[18.32,-20,-46,.525,.16,-.11],look:[13,-6,-49,.073,1.132,-.28],color:0xffaf28,lamp:0xffec85,trim:0x60dafa,ink:0x3c3444,coat:0xffdc52,band:0xf9faff,glove:0xffdcc9,tips:0xffd8c2,style:'cheer',mark:'star',label:'CHEER!',impact:.93},
 Arisu:{axes:[-2,-1,-3],pivot:[0,-.85,-6],s:.717,tip:[0,0,-34],hip:[19.2,-16.75,-51,.133,.244,-.124],focus:[13.4,-19.3,-43,.156,.128,-.1],look:[11.5,-7,-56,.074,1.09,-.14],color:0x1ebae9,lamp:0x65f9ff,trim:0x9db9ff,ink:0x293b67,coat:0xf3f6ff,band:0x5272b7,glove:0x1d2c49,tips:0x435777,style:'pixel',mark:'pixel',label:'SUPER NOVA',impact:1.26},
 Megu:{axes:[2,1,-3],pivot:[-.62,-43,-32],s:1.33,tip:[0,0,-35.4],hip:[14.11,-13.66,-43.4,.16,.17,-.10],focus:[8.2,-11.3,-36,.12,.115,-.034],look:[13,-6,-42,.08,1.075,-.275],color:0xe3383d,lamp:0xff9336,trim:0xffc55d,ink:0x392837,coat:0x442735,band:0xc73336,glove:0x342635,tips:0x5b3340,style:'spa',mark:'steam',label:'MAGMA',impact:.48}
};

// The subject in this scene is a cut of the supplied animated rig. There is no second pose mixer.
function createPortView(G,rig,profile){
 const T=G.THREE,K=profile.code;
 const {min,max,abs,exp,sin,cos,PI}=Math,{clamp,lerp:mix,smoothstep:step}=T.MathUtils;
 const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),scene=new T.Scene(),cam=new T.PerspectiveCamera(57,1,.018,8);
 const mount=new T.Group(),inv=new T.Group();
 scene.add(mount);mount.add(inv);inv.matrixAutoUpdate=false;
 const hud=G.previewOnly?null:document.getElementById('fp-hud'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const sizes={
   SG:[.17,-.162,-.47,.117,.22],AR:[.169,-.16,-.439,.17,.206],SR:[.172,-.162,-.47,.092,.177],
   HG:[.093,-.117,-.338,.081,.184],SMG:[.159,-.126,-.589,-.034,.308],MG:[.211,-.287,-.595,.173,.233],
   GL:[.151,-.156,-.417,.013,.16],RL:[.196,-.18,-.575,-.045,.193],MT:[.142,-.175,-.56,.23,.21],
   RG:[.234,-.246,-.616,.123,.177],FT:[.161,-.167,-.475,.155,.285]
 };
 const cache=[],owned=new Set();
 const home=vec(...({SG:[.221,.823,-.146],AR:[.036,.724,-.192],SR:[.152,.615,-.228],HG:[.012,.947,-.471],SMG:[.176,.857,-.163],MG:[.149,.459,-.149],GL:[.103,.961,-.112],RL:[.162,.702,-.145],RG:[.228,.619,-.074],FT:[.063,.628,-.034],MT:[.1,0,-.4]})[K]);
 const reloadFrame=({SG:[.08,-.039,-.613,.54],AR:[.081,-.066,-.529,.55],SR:[.047,-.073,-.813,.237],HG:[.048,-.072,-.562,.381],SMG:[.049,-.052,-.595,.58],MG:[.062,-.145,-.861,.246],GL:[.041,-.026,-.69,.395],RL:[.062,-.098,-.831,.358],FT:[.102,-.115,-.903,-.091],RG:[.058,-.102,-.848,.305]})[K];
 const outlineSize={value:new T.Vector2(.0014,.0026)};
 const joinColor=new T.Color(({SMG:0x23283c,MG:0x283049,MT:0xf7e6dc,HG:0xf6f7ff,FT:0xf5f8ff,AR:0xc9ec31,GL:0xffdecd,SR:0xf6eef2,RL:0x212633,SG:0x2a3244,RG:0x1e2946})[K]);
 const outline=new T.MeshBasicMaterial({color:0x1c2b46,side:T.BackSide,fog:false,toneMapped:false,depthWrite:false});
 outline.onBeforeCompile=s=>{
   s.uniforms.outlineSize=outlineSize;
   s.vertexShader='uniform vec2 outlineSize;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     vec2 dir=transformedNormal.xy;
     gl_Position.xy+=dir*inversesqrt(.01+dot(dir,dir))*outlineSize*gl_Position.w;
     gl_Position.z+=.00012*gl_Position.w;`)
 };
 owned.add(outline);
 const uniforms={edgeJoin:{value:joinColor},shade:{value:0},fade:{value:0},shot:{value:0},hurt:{value:0},tint:{value:new T.Color(profile.flash)}};
 const V=vec(),P=vec(),Q=vec(),tip=vec(),eye=vec(),raw=vec(),endpoint=vec(),head=vec(),hand=vec(),other=vec();
 const L=rig.root.getObjectByName('Bip001_L_Hand'),R=rig.root.getObjectByName('Bip001_R_Hand');
 const find=b=>b.name;
 const closeDetail=K==='RG'||K==='MT'||K==='FT';
 function cut(src,arm,back=false){
   const mesh=src.geometry,attr=mesh.attributes,index=mesh.index,bones=src.skeleton.bones.map(find);
   const ids=[],n=attr.position.count,keep=new Uint8Array(n);
   const joints=arm?['L','R'].map(k=>src.skeleton.boneInverses[bones.indexOf('Bip001_'+k+'_Hand')]?.clone().invert()):[];
   const seed=vec(),center=vec(),fan=new Map();
   for(let i=0;i<n;i++){
     const bone=bones[attr.skinIndex.getX(i)];
     if(!arm){const rear=K==='FT'&&/hose|backpack|spine|clavicle|upperarm/i.test(bone);
       keep[i]=(rear===back&&!(K==='SMG'&&/_L$/.test(bone)));continue}
     keep[i]=/_(Hand|Wrist|Finger\d*)$/i.test(bone)?1:0;
     if(!keep[i]&&K!=='SMG'&&/ForeArm/i.test(bone)){
       const joint=joints[bone.includes('_L_')?0:1];
       if(joint){
         seed.fromBufferAttribute(attr.position,i).applyMatrix4(src.bindMatrix);
         keep[i]=seed.distanceTo(center.setFromMatrixPosition(joint))*rig.scale<.053;
       }
     }
   }
   // Some source cuffs are separate shells whose leading vertices are painted to the palm.
   // Detect them by island connectivity, including split normals and UV seams.
   if(arm&&index){
     const link=new Int32Array(n),joins=new Map(),families=new Map();
     const owner=i=>{while(link[i]!==i){link[i]=link[link[i]];i=link[i]}return i};
     for(let i=0;i<n;i++){
       link[i]=i;
       if(!keep[i]&&!/Forearm/i.test(bones[attr.skinIndex.getX(i)]))continue;
       const k=seed.fromBufferAttribute(attr.position,i).toArray().map(x=>Math.round(x*1e5)).join('/');
       if(joins.has(k))link[i]=joins.get(k);else joins.set(k,i);
     }
     for(let k=0;k<index.count;k+=3){
       const a=owner(index.getX(k)),b=owner(index.getX(k+1)),c=owner(index.getX(k+2));
       link[b]=link[c]=a;
     }
     let found=false;
     for(let i=0;i<n;i++){
       const part=owner(i),bone=bones[attr.skinIndex.getX(i)],f=families.get(part)||0;
       const mask=f|(/Finger/i.test(bone)?1:/Forearm/i.test(bone)?2:/_Hand$/i.test(bone)?4:0);
       families.set(part,mask);if((mask&5)===5)found=true;
     }
     if(found)for(let i=0;i<n;i++)if(families.get(owner(i))===6)keep[i]=0;
   }
   for(let i=0;i<(index?index.count:n);i+=3){
     const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
     if(keep[a]&&keep[b]&&keep[c]){ids.push(a,b,c);continue}
     if(arm&&keep[a]+keep[b]+keep[c]===2){
       const out=!keep[a]?a:!keep[b]?b:c,m=a===out?b:a,s=c===out?b:c;
       const side=Number(bones[attr.skinIndex.getX(m)].includes('_R_'));
       if(!joints[side])continue;
       const ring=fan.get(out)||{side,inside:new Set()};
       ring.inside.add(m);ring.inside.add(s);fan.set(out,ring);ids.push(a,b,c);
     }
   }
   if(!ids.length)return;
   const geo=mesh.clone();geo.clearGroups();geo.setIndex(ids);owned.add(geo);
   // Close the open hand boundary in bind space. The new ring follows the original wrist exactly.
   const stitch=new Float32Array(n);geo.setAttribute('joinLine',new T.BufferAttribute(stitch,1));
   if(fan.size){
     const a=geo.attributes,unwind=src.bindMatrix.clone().invert();
     for(const [i,{side,inside}] of fan){
       stitch[i]=1;
       center.setFromMatrixPosition(joints[side]).applyMatrix4(unwind);
       a.position.setXYZ(i,center.x,center.y,center.z);
       a.skinIndex.setXYZW(i,bones.indexOf(side?'Bip001_R_Hand':'Bip001_L_Hand'),0,0,0);
       a.skinWeight.setXYZW(i,1,0,0,0);
       const first=inside.values().next().value;
       a.uv.setXY(i,a.uv.getX(first),a.uv.getY(first));
       if(a.normal)a.normal.setXYZ(i,a.normal.getX(first),a.normal.getY(first),a.normal.getZ(first));
     }
   }
   const mat=new T.MeshBasicMaterial({map:src.material.map,color:src.material.color,side:T.DoubleSide,toneMapped:false,fog:false,alphaTest:.38});
   if(mat.map)mat.map.anisotropy=8;
   mat.customProgramCacheKey=()=>arm?'port-limb-1':'port-art-1';
   mat.onBeforeCompile=s=>{
     Object.assign(s.uniforms,uniforms);
     s.vertexShader='attribute float joinLine;varying float edgeT;varying vec3 inkN;\n'+s.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       inkN=normalize(transformedNormal);edgeT=joinLine;
`);
     s.fragmentShader='varying float edgeT;uniform vec3 edgeJoin;varying vec3 inkN;uniform float shade,fade,hurt,shot; uniform vec3 tint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       outgoingLight=mix(outgoingLight,edgeJoin*(.9-.32*edgeT),smoothstep(0.,.028,edgeT));
       vec3 N=normalize(inkN);float ndl=dot(N,vec3(-.47,.74,.48));
       float rim=pow(1.-abs(N.z),3.);
       outgoingLight*=mix(vec3(.56,.62,.77),vec3(1.048,1.045,1.061),smoothstep(-.18,.08,ndl))*(.88+.089*N.y);
       outgoingLight+=rim*vec3(.041,.063,.107)*(.6+.4*ndl);
       outgoingLight+=vec3(.16,.18,.2)*pow(max(0.,dot(N,normalize(vec3(-.31,.61,.72)))),26.)*${arm?'.26':'.92'};
       outgoingLight=mix(outgoingLight,vec3(.020,.038,.066),.24*smoothstep(.55,1.,rim));
       outgoingLight*=mix(vec3(1.),vec3(.7,.76,.87),shade);
       outgoingLight+=shot*tint*(.041+.14*max(0.,-N.z));
       float high=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
       outgoingLight*=mix(1.,.76+.18/(1.+high),smoothstep(.47,1.16,high));
       outgoingLight=mix(outgoingLight,vec3(1.,.43,.38),.22*hurt);
       #include <opaque_fragment>`).replace('#include <colorspace_fragment>','#include <colorspace_fragment>\ngl_FragColor.rgb*=1.-fade;')
   };
   owned.add(mat);
   const view=new T.SkinnedMesh(geo,mat);
   view.skeleton=src.skeleton;view.bindMatrix.copy(src.bindMatrix);
   view.updateMatrixWorld=T.Mesh.prototype.updateMatrixWorld;
   view.bindMatrixInverse.identity();view.frustumCulled=false;view.name=src.name;
   const trace=new T.SkinnedMesh(geo,outline);
   trace.skeleton=view.skeleton;trace.bindMatrix.copy(view.bindMatrix);trace.bindMatrixInverse.identity();
   trace.updateMatrixWorld=T.Mesh.prototype.updateMatrixWorld;trace.frustumCulled=false;
   trace.name=view.name;trace.renderOrder=-1;trace.userData.paperInk=true;
   inv.add(trace,view);cache.push([view,back,trace]);
 }
 rig.root.traverse(o=>{
   if(!o.isSkinnedMesh||o.userData.paperInk)return;
   const name=o.material?.name||'';
   if(!closeDetail&&/Body$/.test(name))cut(o,true);
   if(/Weapon$|Cheer$/i.test(name))cut(o,false);
 });
 const screenArt=document.createElement('canvas');screenArt.width=screenArt.height=192;
 const brush=screenArt.getContext('2d');
 const paintTint='#'+new T.Color(profile.flash).getHexString();
 brush.translate(96,96);
 const halo=brush.createRadialGradient(0,0,2,0,0,95);
 for(const [f,c] of [[0,'white'],[.16,'#fff9ed'],[.28,paintTint+'da'],[.65,paintTint+'41'],[1,paintTint+'00']])halo.addColorStop(f,c);
 brush.fillStyle=halo;brush.fillRect(-96,-96,192,192);
 for(let i=0;i<9;i++){
   brush.rotate(PI*2/9);brush.beginPath();brush.moveTo(5,-12);brush.lineTo(i%3===0?93:38+i*4,2);brush.lineTo(4,10);
   brush.fillStyle=i%3===1?paintTint+'bf':'#fffef5e7';brush.fill();
 }
 const flareTex=new T.CanvasTexture(screenArt);flareTex.colorSpace=T.SRGBColorSpace;
 const flareMat=new T.SpriteMaterial({map:flareTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false});
 const flare=new T.Sprite(flareMat);flare.renderOrder=24;scene.add(flare);owned.add(flareTex);owned.add(flareMat);
  function group(parent,name,x=0,y=0,z=0){
    const obj=new T.Group();obj.name=name;obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const palettes=new Map(), batches=new Map(), skinFx={
    uShade:{value:0},uFlash:{value:0},uSun:{value:vec()},uFade:{value:0},uHurt:{value:0}
  };
  const navy=0x20283b,deep=0x11172a,black=0x0e1522,carbon=0x2d394d,edge=0x52617b,
    gray=0x919fba,silver=0xc3d2e3,ice=0xe4edf9,white=0xf5f8ff,azure=0x00c6de,
    blue=0x0085aa,led=0x51f6ff,lemon=0xdaff38,gold=0xffc457;
  // A two-band shade, cool fill and warm sky highlights. Colours and finish are batched per moving part.
  const paint=new T.ShaderMaterial({uniforms:skinFx,toneMapped:false,vertexColors:true,
    vertexShader:`attribute float coat; varying vec3 tint,norm,toEye; varying float gloss;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.); norm=normalize(normalMatrix*normal);
        tint=color; gloss=coat; toEye=-p.xyz; gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float uShade,uFlash,uFade,uHurt;uniform vec3 uSun;
      varying vec3 tint,norm,toEye;varying float gloss;
      void main(){
        vec3 n=normalize(norm),v=normalize(toEye),l=normalize(vec3(-.5,.82,.28)+uSun*.46);
        float a=dot(n,l),b=clamp(dot(n,v),0.,1.),k=smoothstep(-.13,-.05,a),m=max(gloss,0.);
        vec3 base=tint*mix(vec3(.57,.635,.79),vec3(.99,1.01,1.02),k)*(.88+.17*max(a,0.));
        base*=.87+.22*smoothstep(-.7,.7,n.y);
        float p=max(dot(n,normalize(l+v)),0.);
        base+=(.025+.36*m)*vec3(.95,.97,1.)*(pow(p,25.)+.65*smoothstep(.97,.985,p));
        base+=vec3(.18,.45,.58)*pow(1.-b,4.)*(.10+.35*m)*(.45+.55*k);
        base+=(.012+.06*m)*smoothstep(.50,.52,reflect(-v,n).y)*vec3(.5,.76,1.);
        base*=mix(vec3(1.),vec3(.63,.74,.94),uShade);
        base+=uFlash*vec3(.09,.32,.46)*(.20+.8*max(0.,-n.z))*(.4+.6*k);
        if(gloss<0.)base=tint*1.15;
        base=mix(base,vec3(.96,.32,.31),uHurt*.26);
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=1.-uFade;
      }`});
  // Flatten the static parts into a single indexed draw per node.
  function part(root,geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,coat=.4){
    if(!batches.has(root))batches.set(root,{p:[],n:[],c:[],m:[],i:[]});
    const a=batches.get(root),start=a.p.length/3;
    if(!palettes.has(color))palettes.set(color,new T.Color(color));
    const col=palettes.get(color),q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    const pos=geo.attributes.position,n=geo.attributes.normal,t=vec();
    for(let k=0;k<pos.count;k++){
      t.fromBufferAttribute(pos,k).applyQuaternion(q);a.p.push(t.x+x,t.y+y,t.z+z);
      t.fromBufferAttribute(n,k).applyQuaternion(q);a.n.push(t.x,t.y,t.z);
      a.c.push(col.r,col.g,col.b);a.m.push(coat);
    }
    for(let k=0;k<(geo.index?.count??pos.count);k++)a.i.push(start+(geo.index?geo.index.getX(k):k));
    geo.dispose();
  }
  function box(root,c,x,y,z,w,h,d,b=0,rx=0,ry=0,rz=0,m=.45){
    b=min(w*.35,h*.35,d*.35,b);
    if(b===0)return part(root,new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz,m);
    const a=w*.5-b,t=h*.5-b;
    const g=extrude([[-a,-t],[a,-t],[a,t],[-a,t]],d,b);
    part(root,g,c,x,y,z,rx,ry,rz,m);
  }
  function shapeOf(points){const path=new T.Shape();points.forEach(([x,y],j)=>j?path.lineTo(x,y):path.moveTo(x,y));path.closePath();return path;}
  function extrude(poly,d,b=.08,hole=null){
    const shape=shapeOf(poly);
    if(hole)shape.holes.push(shapeOf(hole));
    const h=d-2*b;
    return new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:1,steps:1}).translate(0,0,-h*.5);
  }
  function flank(root,c,x,pts,w,b=.07,m=.42){
    part(root,extrude(pts,w,b),c,x,0,0,0,-PI/2,0,m);
  }
  function cylinder(root,c,x,y,z,r,d,axis='z',r2=r,count=24,m=.56){
    part(root,new T.CylinderGeometry(r,r2,d,count),c,x,y,z,axis==='z'?PI/2:0,0,axis==='x'?PI/2:0,m);
  }
  function screw(root,x,y,z,r,axis='x'){
    const off=axis==='x'?-1:0;
    cylinder(root,deep,x,y,z,r,.17,axis,r,12);
    cylinder(root,edge,x+off*.08,y,z+(1+off)*.08,r*.76,.13,axis,r*.76,12,.86);
    cylinder(root,black,x+off*.14,y,z+(1+off)*.14,r*.39,.06,axis,r*.39,6);
  }
  function decal(root,name,draw,x,y,z,w,h,ry=-PI/2,rx=0,tw=512,th=256){
    const cv=document.createElement('canvas');cv.width=tw;cv.height=th;
    const ctx=cv.getContext('2d');draw(ctx,tw,th);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,fog:false});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);mesh.name=name;
    mesh.rotation.set(rx,ry,0,'YXZ');mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }
  function graphic(ctx,fill,pts){
    ctx.fillStyle=fill;ctx.beginPath();for(let p of pts)ctx.lineTo(...p);ctx.closePath();ctx.fill();
  }
  function loft(root,c,rows,axis,roll=0,m=.07,count=16){
    const points=[],faces=[],A=vec(...axis).normalize();
    const B=vec(0,1,0);if(abs(B.dot(A))>.95)B.set(0,0,1);
    const U=vec().crossVectors(B,A).normalize().applyAxisAngle(A,roll),V=vec().crossVectors(A,U);
    const t=vec();
    for(let j=0;j<rows.length;j++){
      const [x,y,z,w,h=w]=rows[j];
      for(let k=0;k<count;k++){
        const a=k*PI*2/count;
        t.set(x,y,z).addScaledVector(U,w*cos(a)).addScaledVector(V,h*sin(a));points.push(t.x,t.y,t.z);
        const i=j*count+k,b=j*count+(k+1)%count;
        if(j)faces.push(i-count,b-count,b,b,i,i-count);
        if(k>0&&k<count-1){
          if(j===0)faces.push(0,b,i);
          if(j===rows.length-1)faces.push(j*count,i,b);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(faces);geo.computeVertexNormals();part(root,geo,c,0,0,0,0,0,0,m);
  }
  function bead(root,c,x,y,z,dx,dy,dz,rx=0,ry=0,rz=0,m=.12){
    part(root,new T.SphereGeometry(1,18,12).scale(dx,dy,dz),c,x,y,z,rx,ry,rz,m);
  }
  function finger(root,c,pts){
    const head=pts[0],tail=pts[pts.length-1];
    loft(root,c,pts,[tail[0]-head[0],tail[1]-head[1],tail[2]-head[2]],0,.04,12);
  }
  function rayline(root,c,pts,r=.1,coat=.18){
    const path=new T.CatmullRomCurve3(pts.map(p=>vec(...p)),false,'catmullrom',.32);
    part(root,new T.TubeGeometry(path,Math.max(8,pts.length*4),r,8,false),c,0,0,0,0,0,0,coat);
  }
  const skin=0xffd2bc;
  const design=harborWardrobe[profile.key]||{style:'wolf',coat:0x303d61,band:0xf5fdff,trim:0x9eddeb,glove:0xc5ee1d,tips:0x252e44,ink:0x1c263b,lamp:0x66e7ff,color:0x02bebf};
  const {style,glove,tips,band,coat,lamp,trim,ink,color:accent}=design;
  const seam=ink,ribbon=style==='cheer'||style==='yukata';
  const stripe=(root,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>box(root,c,x,y,z,w,h,d,.039,rx,ry,rz,-1);
  // Near-camera hand doubles. Use the actor's timing, poses and contact points without
  // editing its world skeleton. Each hand has one GPU palette for all 15 digit joints.
  const figures=[];
  function makeFigure(side,arm){
    const pixel=K==='RG',spa=K==='FT',cheer=K==='MT';
    const hand=group(scene,side<0?'左手 · 近景':'右手 · 近景');
    const tone=cheer?0xffdcc9:0xffdacb, lightSkin=cheer?0xffdace:0xffded2;
    const fabric=spa?0xfff8f0:pixel?0x202f52:0xf8fbff;
    const half=cheer&&side<0,covered=spa||half;
    const flesh=covered?fabric:tone;
    const cuff=pixel?0x253458:spa?0x771f32:0xfffdfa;
    const piping=pixel?0x6386cf:spa?0xe85148:0xffb524;
    const back=pixel?0x283c64:spa?0xfbf6f1:0xf8fbff;
    const jointColor=spa?0xffefe8:half?0xe9edfa:tone;
    const cuffS=cheer?.00945:pixel?.00992:.0098;
    const shape=(node,c,rows,m=.05,n=22)=>loft(node,c,rows.map(([x,r,h,y=0,z=0])=>[x,y,z*side,r,h]),[1,0,0],0,m,n);
    const strand=(node,c,arr,r,g=.12)=>rayline(node,c,arr.map(([x,y,z])=>[x,y,side*z]),r,g);
    // The glove and wrist share the same centre. The dorsal surface is flatter than the palm.
    shape(hand,flesh,[[-2,2.46,1.77],[-1.1,2.88,2.12],[.1,3.04,2.15],[1.2,3.15,2.07,-.06],[2.15,3.43,2.05,-.01],[3.32,3.71,2.06,.03,.04],[4.49,3.98,2.01,.06,.11],[5.76,4.04,1.87,.02,.16],[6.81,4.14,1.64,-.08,.17],[7.84,4.06,1.46,-.15,.24],[8.52,3.7,1.15,-.15,.32],[8.9,2.8,.65,-.21,.47],[9.06,1.52,.21,-.28,.57]],.046,28);
    bead(hand,flesh,3.96,1.03,1.77*side,2.96,1.31,1.57,0,-side*.296,.07,.034);
    bead(hand,flesh,4.93,1.11,-1.63*side,2.96,.97,1.55,0,.23*side,-.055,.025);
    bead(hand,flesh,7.3,.39,.21*side,1.24,1.03,3.39,0,-side*.07,-.1,.025);
    if(covered){
      // Close seams and a piped hem follow the glove instead of sliding along the sleeve.
      shape(hand,back,[[-.27,3.06,2.25],[.13,3.25,2.32],[.88,3.32,2.28],[1.52,3.29,2.19,-.05]],.14);
      shape(hand,spa?0xb22335:0x70cde5,[[.09,3.3,2.34],[.34,3.36,2.36],[.56,3.36,2.34]],.17);
      for(const sz of [-1,1])strand(hand,spa?0xd7bdb9:0xbacfe1,[[1.22,-1.88,1.32*sz],[3.89,-1.79,1.89*sz],[6.5,-1.67,1.82*sz+.27],[7.24,-1.54,1.96*sz+.26]],.043);
      if(spa){
        bead(hand,0xa32537,5.07,1.83,.24*side,2.25,.56,2.62,.035,-.22*side,-.09,.052);
        strand(hand,0xb62d35,[[.72,-2.26,1.1],[2.17,-2.01,.93],[3.55,-2,.46],[4.67,-1.97,-.7],[5.98,-1.83,-1.38]],.086);
        strand(hand,0xe04b40,[[.69,-2.31,.47],[2.18,-2.05,.22],[3.3,-1.99,-.14],[4.51,-1.93,-1.02]],.074);
        bead(hand,0x98223a,3.75,-2.015,.37*side,.85,.112,.85,0,0,.036,.1);
        bead(hand,0xffbd6e,3.75,-2.11,.37*side,.55,.09,.55,0,0,0,.62);
      }else{
        strand(hand,0x6ad8ef,[[1.05,-2.23,0],[1.86,-2.13,-.12],[3.41,-2.06,-.04],[5.58,-1.87,.46],[7.29,-1.65,.58]],.146);
        box(hand,0xfdbb34,4.89,-1.945,.44*side,1.46,.21,1.46,.09,0,.7854,0);
      }
    }else if(pixel){
      // A slim dark gauntlet ends before the knuckles.
      shape(hand,0x1e3055,[[-2.31,2.74,2.01],[-1.31,3.19,2.37],[-.46,3.28,2.35],[.57,3.43,2.38,-.03],[1.36,3.5,2.29,-.03],[1.66,3.49,2.21,-.04]],.15);
      shape(hand,0x4c6699,[[.7,3.48,2.4,-.02],[.83,3.53,2.41,-.02],[.99,3.54,2.39,-.02]],.18);
      shape(hand,0x152342,[[1.27,3.53,2.31,-.02],[1.56,3.54,2.30,-.02],[1.72,3.44,2.2,-.02]],.14);
      box(hand,0x263e69,1.09,-2.265,.12*side,1.55,.39,2.72,.15,0,0,.085);
      for(let j=-1;j<=1;j++)box(hand,j===0?0x73e5ff:0x789adb,1.08,-2.48,(.12+j*.61)*side,.65,.055,.37,.02,0,-.22,.085,-1);
    }
    // Round finger sections are articulated at the metacarpal and two knuckles.
    const links=[],mats=[new T.Matrix4()];
    function link(parent,x,y,z){
      const node=new T.Object3D();node.position.set(x,y,z);const m=new T.Matrix4();
      links.push({node,m,base:parent>=0?mats[parent]:mats[0]});mats.push(m);
      return {node,idx:mats.length-1};
    }
    const fingerList=[];
    function phalanx(dst,len,r,tip,pad,c,thumb=false){
      const base=thumb?1.1:1;
      const rows=tip?[[ -r*.59,.54,.57],[-r*.26,.87,.89],[0,.99,.98],[len*.32,1,1],[len*.61,.929,.975],[len*.79,.81,.845],[len*.93,.55,.53],[len,.215,.215],[len+.02,.038,.046]]:
        [[-r*.71,.39,.42],[-r*.42,.81,.8],[-r*.1,.99,1.005],[.16*len,1.027,1],[.53*len,.941,.92],[len*.88,.903,.94],[len,.898,.932],[len+r*.42,.73,.71],[len+r*.64,.49,.51],[len+r*.71,.27,.27]];
      shape(dst,c,rows.map(([x,z,y])=>[x,z*r,y*r*base,x>0&&tip?.04*x:0]),.048,12);
      if(tip&&!spa){
        const nail=cheer?(side>0?0xffc452:0x96e4ff):0xffbbb2;
        bead(dst,nail,len*.53,-r*.887,0,len*.32,r*.147,r*.62,0,0,.115,.24);
        bead(dst,cheer?0xfff4c6:0xffede1,len*.626,-r*1.016,.15*r,len*.105,r*.036,r*.21,0,0,.135,.29);
      }
      if(spa){
        const t=tip?len*.49:len*.57;
        bead(dst,0xb12436,t,r*.797,0,len*(tip?.343:.418),r*.23,r*.736,0,0,tip?-.052:0,.09);
        if(tip)strand(dst,0xe1c8bf,[[.05,-.54*r,-.86*r],[len*.37,-.58*r,-.809*r],[len*.72,-.49*r,-.73*r]],.037);
      }
    }
    for(let j=0;j<4;j++){
      const [x,y,z,r,len,splay]=[[8.02,-.22,3.146,1.017,7.14,.085],[8.38,-.38,1.088,1.024,7.52,.008],[8.04,-.33,-.972,.966,6.96,-.056],[7.45,-.07,-2.868,.84,5.83,-.128]][j];
      const a=link(-1,x,y,z*side),b=link(a.idx,len*.432,0,0),d=link(b.idx,len*.302,0,0);
      const exposed=half?tone:flesh;
      phalanx(a.node,len*.432,r,false,true,exposed);phalanx(b.node,len*.302,r*.902,false,true,exposed);phalanx(d.node,len*.266,r*.831,true,true,exposed);
      bead(hand,flesh,x-.69,y-.18,z*side,1.36,r*.841,r*.984,0,-side*splay,0,.04);
      if(half){shape(a.node,0x303147,[[-.28,r*1.028,r*1.06],[.28,r*1.09,r*1.06],[1.4,r*1.039,r*1.00],[1.77,r*.999,r*.989]],.09,14);}
      fingerList.push({a:a.node,b:b.node,d:d.node,splay});
    }
    const t0=link(-1,2.85,1.04,2.04*side),t1=link(t0.idx,3.02,0,0),t2=link(t1.idx,2.47,0,0);
    shape(t0.node,flesh,[[-1.44,.86,.84],[-.72,1.33,1.2],[.4,1.69,1.51],[1.53,1.61,1.51],[2.65,1.29,1.36],[3.64,1.1,1.1]],.041,16);
    phalanx(t1.node,2.47,1.16,false,true,half?tone:flesh,true);phalanx(t2.node,2.42,1.038,true,true,half?tone:flesh,true);
    const block=batches.get(hand);block.joint=Array(block.p.length/3).fill(0);
    for(const {node} of links){
      const src=batches.get(node),base=block.p.length/3,id=block.joint[block.joint.length-1]+1;
      for(const attr of ['p','n','c','m'])block[attr].push(...src[attr]);
      for(const i of src.i)block.i.push(base+i);
      block.joint.push(...Array(src.p.length/3).fill(id));batches.delete(node);
    }
    // Baked contact shading gives the knuckles a softer edge with no shadow map.
    for(let j=0;j<block.joint.length;j++){
      const id=block.joint[j],x=block.p[3*j],y=block.p[3*j+1],z=block.p[3*j+2], t=id>0&&(id-1)%3===2;
      const k=id===0 ? .83+.17*step(x,-1.36,2.54)-.064*step(y,.23,1.51) :
        (.844+.156*step(x,-.61,.66))*(1-.089*step(y,.06,.86))*(t?1:.944+.056*step(abs(z),.1,.86));
      block.c[j*3]*=k;block.c[j*3+1]*=k*k;block.c[j*3+2]*=k*mix(1,k,.7);
    }
    const fingersMaterial=paint.clone();fingersMaterial.uniforms={...skinFx,uFingers:{value:mats}};
    fingersMaterial.vertexShader=`attribute float digit;
      uniform mat4 uFingers[${mats.length}];\n`+paint.vertexShader.replace(
      'vec4 p=modelViewMatrix*vec4(position,1.); norm=normalize(normalMatrix*normal);',
      `mat4 digitFrame=uFingers[int(digit+.5)];
       vec4 p=modelViewMatrix*digitFrame*vec4(position,1.);
       norm=normalize(normalMatrix*mat3(digitFrame)*normal);`);
    fingersMaterial.fragmentShader=paint.fragmentShader.replace('smoothstep(-.13,-.05,a)','smoothstep(-.32,.115,a)').replace('vec3(.57,.635,.79)','vec3(.626,.657,.795)').replace('vec3(.99,1.01,1.02)','vec3(1.,.984,.966)').replace('float p=max','base*=mix(vec3(.555,.488,.648),vec3(1.),smoothstep(.0,.47,b));float p=max');
    hand.userData.fabric=fingersMaterial;owned.add(fingersMaterial);
    // Match each student's sleeve and jewelry, in local centimetres from the wrist.
    const ring=(c,...rr)=>loft(arm,c,rr.map(([z,a,b=a*.89])=>[0,0,z,a,b]),[0,0,1],0,.086,28);
    function welt(c,z,r,w=.28,ratio=.89){ring(c,[z,r-.07,(r-.07)*ratio],[z+w*.16,r,r*ratio],[z+w*.79,r,r*ratio],[z+w,r-.055,(r-.055)*ratio]);}
    const gem=(c,x,y,z,r)=>{cylinder(arm,0x572639,x,y,z,r*1.19,.32,'y',r*1.19,18,.48);cylinder(arm,c,x,y+.18,z,r,.26,'y',r*.872,20,.69);};
    const cloth=cheer?0xfffcf9:pixel?0xf4f7ff:0x4b2435;
    bead(arm,cheer?tone:spa?fabric:cuff,0,0,.35,3.02,2.49,2.02,0,0,0,.06);
    ring(cheer?tone:spa?fabric:cuff,[-1.14,2.70,2.0],[.2,3.12,2.36],[1.53,3.18,2.69],[3.33,3.38,2.95],[6.5,3.62],[10,3.96],[16,4.49],[20,4.23],[25,4.43]);
    if(cheer){
      ring(white,[.32,3.15,2.56],[.68,3.53,2.92],[1.37,3.61,3.21],[2.18,3.42],[2.81,3.71],[3.57,3.62],[4.33,3.87],[5.17,3.64]);
      welt(0xffce4d,1.21,3.7,.31,.87);welt(0x59ccec,2.72,3.78,.54);
      welt(0xeda735,4.01,3.94,.48);welt(0xffd365,4.17,3.96,.19);
      for(let j=0;j<12;j++){
        const a=j*PI/6,clr=j%3===0?0xffc626:j%3===1?0xfffaff:0xffe777;
        bead(arm,clr,3.79*sin(a),3.37*cos(a),5.51+.23*cos(2*a),1.075,.973,1.126,0,0,-a,.19);
      }
      ring(cloth,[15.21,4.65],[15.49,5.01],[16.06,5.09],[19.4,5.37],[23,5.51],[26,5.69],[29,5.99],[36,6.79],[56,7.57],[132,8.23]);
      welt(0x54cdea,15.98,5.16,.82);welt(0xffc23d,17.49,5.25,.37);
      for(let j=0;j<2;j++)box(arm,0xffc243,.48,4.75,18.68,2.09,.23,.64,.075,0,j===0?.785:-.785,.01);
    }else if(pixel){
      ring(0x212e50,[.55,3.26,2.64],[1.04,3.53,2.91],[3.26,3.51],[3.84,3.82],[4.77,3.88],[6.86,4.02]);
      welt(0x536ea3,1.29,3.59,.48,.844);welt(0x162440,2.57,3.66,.83,.88);welt(0x65c5ed,2.93,3.7,.21,.878);
      ring(0xfffcff,[4.02,3.93],[4.38,4.31],[6.93,4.52],[9.06,4.7]);
      ring(cloth,[7,4.76],[7.36,5.16],[8.14,5.28],[10.48,5.31],[12.06,5.54],[13.3,5.65],[13.97,5.42],[14.57,5.79],[17.32,5.98],[21,6.29],[24.24,6.37],[26,6.57],[29,6.82],[34,7.13],[57,8.43],[137,10.26]);
      welt(0x111f3c,6.79,4.83,.45);welt(0x325585,7.14,5.21,.98);welt(0x3ad6fe,7.84,5.29,.3);welt(0x26395e,8.11,5.35,.31);
      welt(0x293e67,13.77,5.68,.47);welt(0x618acc,14.25,5.72,.17);
      box(arm,0x637fa7,.04,4.69,10.74,4.74,.695,3.2,.24);box(arm,0x1a2b4d,.04,4.92,10.74,4.41,.51,2.91,.19);
      for(let n=-1;n<=1;n++)box(arm,n===1?0x39cdeb:0x8dfcff,.04+1.06*n,5.19,10.76,.54,.13,1.56,.05,0,-.105,0,-1);
      for(let m of [-1,1])rayline(arm,0xb8d1ef,[[m*2.8,4.55,14.69],[m*3.3,4.66,17.3],[m*3.74,4.61,21.1]],.06);
    }else{
      ring(0xfffbfa,[.33,3.26,2.53],[.97,3.69,3.05],[2.12,3.76,3.22],[2.8,3.61],[4.38,3.88],[6.02,4.06],[9.35,4.32]);
      welt(0x991e31,1.61,3.85,.32,.85);welt(0xb02531,2.33,3.87,.78,.87);welt(0xffbb5a,2.56,3.94,.249,.863);
      ring(0x4d2538,[4.31,4.02],[4.77,4.34],[5.28,4.27],[6.61,4.53],[8.73,4.46]);
      welt(0xfab552,4.91,4.41,.49);welt(0x963349,5.76,4.54,.23);
      ring(cloth,[6.64,4.62],[7.17,5.22],[8.24,5.47],[10.32,5.47],[11.75,5.73],[13.02,5.43],[13.48,5.75],[17,5.94],[21,6.27],[25,6.47],[29,6.49],[35,7.21],[69,8.17],[132,9.78]);
      welt(0x391d2d,6.93,5.26,.74);welt(0xbe2b39,7.48,5.51,1.08);welt(0xf3524d,8.21,5.55,.27);
      gem(0xffc567,.03,4.92,8.13,.803);cylinder(arm,0xdf7836,.03,5.258,8.13,.338,.081,'y',.336,16,.32);
      welt(0x2e1c2e,12.66,5.62,.44);welt(0xbc2739,13.19,5.94,1.55);welt(0xeb4845,13.49,5.98,.237);
      for(let s of [-1,1])rayline(arm,0x70324b,[[s*2.19,4.91,14.8],[s*2.34,5.14,18],[s*2.63,5.23,22.65]],.079);
    }
    hand.scale.setScalar(cuffS);arm.scale.setScalar(cuffS);
    return {hand,links,fingerList,t0:t0.node,t1:t1.node,t2:t2.node,initial:false,cuffS,
      point:vec(),roll:0,phase:-1};
  }
  const sleeves=[];
  for(const side of [-1,1]){
    const arm=group(scene,side<0?'左腕':'右腕');
    const elbow=rig.root.getObjectByName(side<0?'Bip001_L_Forearm':'Bip001_R_Forearm');
    const finger=rig.root.getObjectByName(side<0?'Bip001_L_Finger0':'Bip001_R_Finger0');
    const curve=vec(0,0,1);
    const tailor=paint.clone();
    tailor.uniforms={...skinFx,uCurve:{value:curve}};
    tailor.vertexShader='uniform vec3 uCurve;'+tailor.vertexShader.replace(
      'vec4 p=modelViewMatrix*vec4(position,1.); norm=normalize(normalMatrix*normal);',
      `float z=position.z;
       float f=smoothstep(17.,30.,z);
       vec3 axis=vec3(0.,0.,1.);
       vec3 tangent=normalize(mix(axis,uCurve,f));
       vec3 center=axis*z+(uCurve-axis)*(max(0.,z-23.5)+1.45*(1.-smoothstep(0.,6.5,abs(z-23.5))));
       vec3 lateral=normalize(vec3(tangent.z,0.,-tangent.x));
       mat3 basis=mat3(lateral,cross(tangent,lateral),tangent);
       vec3 joint=center+basis*vec3(position.xy,0.);
       vec4 p=modelViewMatrix*vec4(joint,1.);
       norm=normalize(normalMatrix*basis*normal);`);
    arm.userData.fabric=tailor;owned.add(tailor);
    const suit={arm,side,elbow,finger,curve};sleeves.push(suit);
    if(closeDetail){
      suit.pose=makeFigure(side,arm);figures.push(suit.pose);
      continue;
    }
    const bindColor=K==='FT'||K==='MT'?white:K==='SMG'?0x171d2d:K==='MG'?0x1f2835:glove;
    bead(arm,bindColor,0,0,.12,3.28,3.19,3.02,0,0,0,.04);
        const L=(c,...rings)=>loft(arm,c,rings.map(([z,u,v=u*.92,offset=0])=>[offset,0,z,u,v]),[0,0,1],.13,.07,24);
      const bandAt=(c,z,b,h=.43)=>L(c,[z,b],[z+h,b+.022]);
      const snap=(c,x,y,z,rad)=>{cylinder(arm,ink,x,y,z,rad*1.17,.23,'y',rad*1.16,16);cylinder(arm,c,x,y+.19,z,rad,.29,'y',rad*.94,18,.68)};
      L(bindColor,[-1.34,2.28],[.23,3.1],[1.83,3.38],[4.15,3.43]);
      L(skin,[2.74,3.15],[4.54,3.32],[11.75,4.12],[22,4.17],[31,4.91],[56,6.32],[145,7.88]);
      if(!ribbon){
        L(seam,[1.8,3.34],[2.2,3.63],[3.62,3.75],[4.14,3.47]);
        bandAt(band,2.53,3.75,.52);
        L(white,[4.09,3.77],[4.36,4.12],[7.15,4.46],[9.62,4.62]);
      }
      if(style==='cheer'){
        L(white,[3.42,3.71],[3.86,4.18],[6.59,4.26],[7,3.94]);
        bandAt(trim,3.91,4.21,.48);bandAt(accent,5.74,4.29,.7);
        for(let i=0;i<8;i++){
          let a=i*.785;
          box(arm,accent,sin(a)*4.36,cos(a)*4.01,5.1,.84,.34,.8,.065,0,0,-a);
          bead(arm,i%2?white:coat,sin(a)*4.51,cos(a)*4.28,7.36,1.49,1.23,1.72,.24,0,-a);
        }
        L(white,[16,4.97],[16.32,5.17],[24,5.37],[40,7.2],[57,7.86],[137,9.24]);
        bandAt(trim,17.5,5.21,.9);bandAt(accent,19.02,5.27,.6);
      }else if(style==='yukata'){
        L(ink,[2.82,3.53],[3.3,3.81],[5.2,4.16],[7.81,4.4]);
        bandAt(trim,3.16,3.92,.32);bandAt(band,4.55,4.18,.68);
        L(coat,[5.4,5.38],[6.4,6.08],[9.26,6.5],[18,7.02],[27,8.72],[50,11.76],[130,13.56]);
        bandAt(ink,5.68,6.02,.36);bandAt(band,6.34,6.27,1.19);bandAt(trim,7.62,6.50,.22);
        for(let i=0;i<7;i++){
          const a=i*PI*2/7;
          const at=group(arm,'樱纹');at.rotation.z=a;
          for(let f=0;f<5;f++)bead(at,band,sin(f*1.257)*1.09,6.08,10.43+cos(f*1.257)*1.05,.54,.27,.9,0,f*1.257,0);
          bead(at,trim,0,6.17,10.43,.53,.29,.53);
        }
      }else{
        L(coat,[6.9,4.85],[7.53,5.47],[10.2,5.44],[13.28,5.81],[14.52,5.62],[15.16,5.86],[18.7,5.74],[22.7,6.37],[28,6.14],[34,7.13],[57,8.43],[137,10.26]);
        if(style==='shirt'){
          bandAt(ice,7.12,5.52,.72);bandAt(band,8.22,5.57,.25);
          L(ice,[9.14,5.33],[10.26,5.72],[11.86,5.42]);
          snap(silver,.25,5.1,10.3,.81);snap(white,.25,5.41,10.3,.55);
          rayline(arm,ice,[[-.56,5.28,12],[-.6,5.43,15.43],[-.74,5.63,20]],.12);
        }else if(style==='fur'||style==='lace'){
          for(let j=0;j<14;j++){
            const a=j*PI/7,sat=style==='fur';
            bead(arm,sat?(j%2?0x5a374a:0x3a243d):ice,4.5*sin(a),4.38*cos(a),5.78,1.39,sat?1.96:1.27,sat?3.15:1.98,.46,.12,-a,.04);
            if(!sat)bead(arm,white,4.9*sin(a),4.84*cos(a),5.63,1.21,1.05,1.48,.41,0,-a);
          }
          bandAt(ink,7.9,5.83,1.09);bandAt(trim,8.66,5.95,.32);
          for(let i=0;i<3;i++)snap(trim,.17,5.24,10.2+i*2.02,.65);
        }else if(style==='knit'){
          bandAt(band,6.93,5.39,.47);
          for(let j=0;j<28;j++){
            const a=j*PI/14;
            bead(arm,j%2?coat:0xffce83,5.47*sin(a),5.06*cos(a),9.2,.64,.43,2.46,0,0,-a,.05);
          }
          L(coat,[10.87,5.6],[12.23,6.23],[14.95,6.55],[17.38,6],[18.7,6.31],[20.63,6.11]);
        }else if(style==='wrap'){
          for(let j=0;j<6;j++)cylinder(arm,j%2?silver:white,0,0,3.8+j*.78,3.8+j*.33,1.16,'z',3.93+j*.33,24,.03);
          bandAt(band,8.6,5.72,1.61);bandAt(ink,9.76,5.8,.44);
          for(let i=0;i<3;i++)box(arm,ink,0,5.4,12+i*1.02,2.4,.24,.54,.06,0,.6);
        }else{
          L(band,[6.67,4.97],[7.22,5.55],[8.72,5.63],[9.18,5.48]);
          bandAt(ink,7.28,5.62,.42);bandAt(accent,8.12,5.68,.34);
          if(style==='spa'){
            bandAt(trim,4.94,4.54,.54);
            snap(trim,.1,5.17,8.05,.9);bandAt(band,13.72,5.94,1.6);
          }else{
            box(arm,ink,.12,5.18,11.2,4.71,.55,3.04,.28);
            for(let j=0;j<3;j++)stripe(arm,lamp,-1.13+j*1.14,5.52,11.23,.53,.15,1.72,0,0,-.1);
            bandAt(ink,14.22,5.94,.46);
          }
        }
      }

    if(!ribbon){
      bandAt(ink,.52,3.28,.25);bandAt(trim,1.4,3.42,.22);
      if(style==='seminar'||style==='pixel'||style==='wolf'){
        for(let d=0;d<2;d++)stripe(arm,band,-.63+1.23*d,3.64,3.17,.71,.17,.3);
      }
    }
  }
  const axis=vec(0,0,1),move=vec(),pole=vec(),toward=vec(),pull=vec(),reach=vec();
  const backQ=new T.Quaternion(),fingerDir=vec();
  // View space posing. X points along the metacarpals, Y into the palm, Z across it.
  // Drive the centre of the curl from the original motion. Reconstruct the wrist behind
  // it instead of turning the fingers around the sleeve anchor.
  const phX=vec(),phY=vec(),phZ=vec(),phM=new T.Matrix4(),phA=vec(),phB=vec(),phW=vec(),phS=vec();
  const phD=vec(),phTarget=vec(),phTmp=vec(),phHandQ=new T.Quaternion(),phArmQ=new T.Quaternion();
  function beat(u,start,peak,out,end){return step(u,start,peak)*(1-step(u,out,end))}
  // Surface anchors on the embedded character doubles. Only read points from the near
  // mesh, so switching cameras, moving the avatar and lowering the view remain independent.
  const storyArt=cache.find(([mesh,back])=>!back&&/weapon/i.test(mesh.name))?.[0];
  function onArt(art,i,j,t,output){
    if(!art||art.geometry.attributes.position.count<=max(i,j))return output;
    art.getVertexPosition(i,output);art.getVertexPosition(j,phS);
    return output.lerp(phS,t).applyMatrix4(art.matrixWorld);
  }
  function shapePose(suit,u,re,dt,mortar){
    const {arm,side,curve,pose:f}=suit, {hand:h}=f;
    const left=side<0,rg=K==='RG',ft=K==='FT',mt=K==='MT';
    const source=left?L:R;
    phM.multiplyMatrices(inv.matrixWorld,source.matrixWorld);
    phA.set(1,0,0).transformDirection(phM);phB.set(0,1,0).transformDirection(phM);
    const at=phTarget.setFromMatrixPosition(phM).addScaledVector(phA,.084).addScaledVector(phB,.034);
    phTmp.copy(at);
    const forward=phX.set(-side*.57,.38,-.723),normal=phY.set(-side*.77,-.233,-.55);
    let curl=.78,index=.67,thumb=.66,fan=0,depth=.086,pad=.034,roll=0,twirl=0,unfurl=0;
    let locked=0;
    const mp=mortar?.pose?.phase??0,stage=mortar?.stage;
    if(rg){
      if(left){
        const press=beat(u,.17,.27,.34,.49),release=beat(u,.518,.619,.712,.828);
        forward.set(.49+.095*press,.145+.219*press-.09*release,-.784);
        normal.set(.28,-1,-.12+.18*press);
        onArt(storyArt,6500,6307,.416,at);at.y+=.004;at.z-=.006;locked=1;
        curl=.72+.146*press-.07*release;index=.63+.19*press-.11*release;
        thumb=.76+.18*press;roll=-.21+.12*release;
      }else{
        const low=beat(u,.16,.27,.388,.505),high=beat(u,.422,.542,.685,.772),out=beat(u,.675,.733,.774,.854);
        forward.set(-.539-.178*high+.015*low,.45+.191*low-.123*high,-.826+.146*high);
        normal.set(-.858+.092*high,-.221-.082*high,-.742+.174*low);
        twirl=.063*low+.157*high-.12*out;unfurl=out;
        onArt(storyArt,857,869,.539+.076*low-.098*high+.059*out,at);
        at.x+=.009-.004*high;at.y+=.004;at.z+=.016+.011*high+.019*out;locked=1;
        pad=.031;depth=.091;
        curl=.841+.058*low-.18*out-.052*high;index=.668+.198*low+.063*high-.314*out;
        thumb=.735+.15*low+.109*high-.246*out;roll=.24-.29*high+.142*low;
      }
    }else if(ft){
      if(left){
        // Ease the grip open before the hand travels down and back. A slightly
        // higher return path lets the open fingers lead the wrist into contact.
        const open=beat(u,.007,.116,.841,.96),clear=beat(u,.039,.144,.822,.921);
        const reach=beat(u,.065,.436,.498,.91),returning=step(u,.44,.498);
        const arc=4*reach*(1-reach),loose=beat(u,.127,.28,.628,.823);
        onArt(storyArt,915,223,.53,at);
        at.x-=.014+.046*clear+.407*reach+.026*arc;
        at.y-=.003+.022*clear+.18*reach*reach-.021*arc*returning;
        at.z+=-.003+.024*clear+.263*reach-.029*arc*returning;
        locked=1;
        forward.set(.648+.05*clear-.324*reach,.36+.044*clear-.027*reach,-.614-.251*reach);
        normal.set(.585+.08*reach,.881-.27*reach,.307-.10*reach);
        twirl=.083*clear+.35*reach+.29*loose;roll=-.15+.2*reach+.15*loose+.066*arc*returning;
        curl=.82-.51*open+.109*loose;
        index=.73-.493*beat(u,.002,.098,.865,.978)+.109*loose;
        thumb=.81-.489*beat(u,.014,.107,.879,.982)+.135*loose;
        fan=.147*open-.124*loose;unfurl=open;
      }else{
        forward.set(-.394,.43,-.799);normal.set(-.912,-.17,-.24);
        onArt(storyArt,1004,1019,.281,at);at.x+=.006;at.y-=.006;at.z-=.012;locked=1;
        curl=.827;index=.46;thumb=.842;roll=.154;
      }
    }else if(mt){
      if(left){
        forward.set(.626,.368,-.703);normal.set(.84,.14,.376);
        at.x-=.002;at.z-=.009;at.y+=.004;locked=.91;
        curl=.82+.045*beat(u,.274,.383,.633,.78);index=.71;thumb=.81;roll=-.33;
      }else{
        const up=beat(u,.031,.172,.821,.997),toward=beat(u,.155,.347,.531,.82);
        const dip=beat(u,.265,.414,.51,.697),tip=beat(u,.491,.66,.683,.834),rise=beat(u,.66,.798,.843,.94);
        const begin=stage==='attack'?beat(mp,.082,.16,.265,.346):0;
        const touch=stage==='attack'?beat(mp,.25,.32,.423,.476):0;
        const back=stage==='carry'||!stage?1:stage==='deploy'?1-step(mp,0,.38):stage==='pack'?step(mp,.6,1):0;
        forward.set(-.411-.306*begin-.19*touch+.14*up-.25*toward+.22*rise,
          .52+.395*up-.164*toward-.156*begin-.30*touch-.19*back,-.62+.27*up-.12*tip-.17*touch);
        normal.set(-.77-.18*begin+.64*touch+.76*up-.54*tip,-.4-.56*touch+.14*up,-.57+.27*touch-.4*up+.09*tip);
        at.z+=.006;at.y+=.008*back;at.x+=.01*back;
        unfurl=up*(1-dip)+touch*.68;
        const contact=beat(u,.192,.369,.527,.764);
        if(up){
          at.x-=.086*up-.019*rise;
          at.y+=.024*up+.022*toward+.013*tip;
          at.z-=.047*up+.076*toward;
          onArt(storyArt,713,715,.183,phTmp);
          phTmp.x+=.032+.015*tip;phTmp.y+=.004+.019*(1-dip);phTmp.z+=.016;
          at.lerp(phTmp,contact);
        }
        const settle=beat(u,.80,.934,.95,.999);
        at.x-=.042*settle;at.y-=.096*settle;at.z-=.023*settle;
        locked=max(begin,touch,contact*.92);
        curl=.76-.56*up+.438*dip+.094*tip-.25*touch;
        index=.68-.585*up+.125*dip-.445*touch;thumb=.73-.57*up+.51*dip+.27*tip;
        fan=.52*up-.18*dip+.17*rise;roll=.25-.42*up+.6*tip-.42*touch;
        pad=.033-.017*up+.011*dip;
      }
    }
    if(!left&&mt&&u>0)at.x-=.074*beat(u,.06,.147,.176,.32)*step(1.57-cam.aspect,0,.8);
    forward.normalize();normal.addScaledVector(forward,-normal.dot(forward)).normalize();if(twirl)normal.applyAxisAngle(forward,twirl);
    phZ.crossVectors(forward,normal).normalize();normal.crossVectors(phZ,forward).normalize();
    phHandQ.setFromRotationMatrix(phM.makeBasis(forward,normal,phZ));
    // The hand, cuff and elbow use the same animated frame, including at clip crossfades.
    const seek=!f.initial||dt>=.077||Math.abs(f.phase-u)>.14||dt<0;
    const relax=seek?1:1-exp(-dt*(mt?37:46));
    if(seek){h.quaternion.copy(phHandQ);f.point.copy(at);f.roll=roll;f.initial=true;}
    else{h.quaternion.slerp(phHandQ,relax);f.point.lerp(at,1-(1-locked)*exp(-dt*(mt&&stage==='attack'?77:63)));f.roll=mix(f.roll,roll,relax);}
    f.phase=u;
    forward.set(1,0,0).applyQuaternion(h.quaternion);normal.set(0,1,0).applyQuaternion(h.quaternion);phZ.set(0,0,1).applyQuaternion(h.quaternion);
    const p=h.position.copy(f.point).addScaledVector(forward,-depth).addScaledVector(normal,-pad);
    arm.position.copy(p);
    const proximal=phD.set(side*(rg&&!left?.204:.399)-.174*p.x,-.498-.094*p.y,clamp(-p.z*.815,.298,.612)).normalize();
    phW.copy(forward).negate();
    // Separate flexion and lateral deviation measured in the plane of the hand.
    const den=max(.48,proximal.dot(phW));
    let pitchTerm=clamp(.78*proximal.dot(normal)/den,-.479,.49),yawTerm=clamp(.66*proximal.dot(phZ)/den,-.336,.336);
    const scale=max(1,Math.hypot(pitchTerm/.445,yawTerm/.322));
    move.copy(phW).addScaledVector(normal,pitchTerm/scale).addScaledVector(phZ,yawTerm/scale).normalize();
    // Transport the cuff pattern on the same hemisphere, avoiding Euler seams.
    phArmQ.setFromUnitVectors(axis,move);arm.quaternion.copy(phArmQ);arm.rotateZ(-side*.17+f.roll);
    // Let the bracelet and fabric turn with the palm around the forearm axis.
    const dorsal=phS.copy(normal).negate().applyQuaternion(backQ.copy(arm.quaternion).invert());
    arm.rotateZ(-dorsal.x*(mt?.35:.235));
    curve.set(side*.31,-.37,.129).sub(p).normalize().lerp(proximal,.568).normalize().applyQuaternion(backQ.copy(arm.quaternion).invert());
    curve.z=max(.56,curve.z);curve.normalize();
    const action=sin(PI*2*(u-.06))*re;
    for(let j=0;j<4;j++){
      const {a,b,d,splay}=f.fingerList[j];
      // A small offset for each finger keeps the pinky soft and closes it first.
      const cascade=ft&&left ? unfurl*[-.008,-.013,.016,.048][j]
        +(j-1)*(.042*beat(u,.023,.06,.064,.139)+.059*beat(u,.817,.885,.898,.966))
        : unfurl*[-.025,-.048,.032,.107][j];
      const strength=clamp((j===0?index:curl+.027*(j-1)+.029*action*(j-2))+cascade,.027,.98);
      const split=1-.81*strength+fan;
      a.rotation.set(side*(j-1.4)*.075,-side*splay*split,.035+strength*(j===0?.997:1.054)+(j-1)*.015,'YZX');
      b.rotation.set(0,-side*splay*.141,.092+1.433*strength+(j>1?.076:0),'YZX');
      d.rotation.set(0,0,.039+.911*strength);
    }
    const thumbOpen=1-clamp(thumb,0,1);
    f.t0.rotation.set(-side*(1.08+.231*thumb),-side*(.385+.387*thumbOpen),.483+.412*thumb,'ZYX');
    f.t1.rotation.set(-.134*side,.086*side,.07+.544*thumb,'ZYX');
    f.t2.rotation.set(.011,.067*side,.21+.634*thumb,'ZYX');
    for(const {node,m,base} of f.links){node.updateMatrix();m.multiplyMatrices(base,node.matrix);}
  }
  function dress(body,reloadWeight,u,dt,mortar){
    for(const suit of sleeves){
      const {arm,side,elbow,finger,curve}=suit;
      if(suit.pose){shapePose(suit,u,reloadWeight,dt,mortar);continue}
      const joint=side<0?hand:other;
      arm.position.copy(joint).sub(body).applyQuaternion(mount.quaternion).add(mount.position);
      const p=arm.position;
      // A wrist target plus the captured elbow plane determine the forearm. The sleeve returns toward the camera at its elbow.
      toward.set(side*.239,-.273,.028).sub(p);
      const span=max(.065,toward.length());
      toward.normalize();
      pole.set(side*.46,-.88,.064);
      if(elbow){
        const fold=local(elbow,raw).sub(joint).applyQuaternion(mount.quaternion).normalize();
        pole.lerp(fold,.34*step(pole.dot(fold),-.86,.09));
      }
      pole.addScaledVector(toward,-pole.dot(toward));
      if(pole.lengthSq()<.047)pole.set(side*.43,-.9,.2);
      pole.normalize();
      const along=clamp((span*span+.314*.314-.334*.334)/(.628*span),.25,.883);
      reach.copy(toward).multiplyScalar(along).addScaledVector(pole,Math.sqrt(1-along*along)).normalize();
      pull.set(side*.34-.15*p.x,-.552-.44*p.y,.43*max(.15,-p.z)).normalize();
      move.copy(pull).lerp(reach,.48).normalize();
      if(elbow)move.lerp(raw,mix(.256,.55,reloadWeight)*step(raw.dot(move),-.77,.26)).normalize();
      arm.quaternion.setFromUnitVectors(axis,move);
      let twist=0;
      if(finger){
        fingerDir.copy(local(finger,Q)).sub(joint).applyQuaternion(mount.quaternion).normalize();
        twist=.32*fingerDir.x+.17*side*fingerDir.y;
      }
      arm.rotateZ(-side*.135+mix(twist,twist*.55,reloadWeight));
      curve.copy(toward).lerp(pull,.42).normalize().applyQuaternion(backQ.copy(arm.quaternion).invert());
      curve.z=max(.45,curve.z);curve.normalize();
      arm.scale.setScalar(K==='MT'?.011:K==='SR'?.0125:K==='AR'?.012:.0116);
    }
    skinFx.uSun.value.set(.23,.78,-.51);
    skinFx.uFlash.value=uniforms.shot.value;skinFx.uFade.value=uniforms.fade.value;
    skinFx.uShade.value=uniforms.shade.value;skinFx.uHurt.value=uniforms.hurt.value;
  }
function buildAbydos(root,glass,mark){
  // In this display mesh the rear rim is the origin. All eight faces are
  // hollow, so the opening remains clear from oblique inspection angles.
  const oct=(w,h,r)=>[[-w,-h+r],[-w+r,-h],[w-r,-h],[w,-h+r],[w,h-r],[w-r,h],[-w+r,h],[-w,h-r]];
  function ring(c,z,d,w,h,iw,ih,r,b,m=.52){
    const v=[],cut=r-.58*Math.min(w-iw,h-ih),front=d*.5,back=-front;
    const loops=[[w-b,h-b,r,front],[w,h,r,front-b],[w,h,r,back+b],[w-b,h-b,r,back],
      [iw+b,ih+b,cut,back],[iw,ih,cut,back+b],[iw,ih,cut,front-b],[iw+b,ih+b,cut,front]]
      .map(([x,y,k,l])=>oct(x,y,k).map(([a,t])=>[a,t,l]));
    for(let j=0;j<8;j++){
      const a=loops[j],o=loops[(j+1)%8];
      for(let k=0;k<8;k++){
        const next=(k+1)%8;
        v.push(...a[k],...o[k],...a[next],...o[k],...o[next],...a[next]);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geo.computeVertexNormals();
    part(root,geo,c,0,0,z,0,0,0,m);
  }
  // Porcelain sleeve over a dark faceted tunnel, with separate stepped lips.
  ring(navy,-4.15,7.30,3.72,3.48,3.12,2.87,1.30,.11);
  ring(white,-4.31,4.63,3.90,3.65,3.55,3.29,1.35,.10);
  ring(blue,-1.85,.37,3.82,3.58,3.51,3.25,1.32,.055);
  ring(deep,-.46,.82,3.75,3.50,3.07,2.82,1.26,.092);
  ring(edge,-.048,.096,3.53,3.27,3.40,3.14,1.15,.016,.66);
  ring(black,-.67,.16,3.12,2.88,3.00,2.76,.91,.022);
  ring(0x027fa3,-7.05,.38,3.17,2.92,2.98,2.73,.94,.035);
  ring(azure,-6.80,.15,3.12,2.86,2.92,2.68,.89,.021,-1);
  ring(deep,-7.41,.53,3.80,3.56,3.08,2.82,1.29,.082);
  ring(led,-7.72,.12,3.58,3.33,3.51,3.26,1.18,.013,-1);
  glass(root,oct(3.10,2.85,.85),-5.22,0x42dff9,.075);
  // Keep reflections to the edge of the pane.
  mark(root,'海蓝镀膜',(ctx,w,h)=>{
    ctx.beginPath();
    for(const [x,y] of oct(3.07,2.82,.85))ctx.lineTo(w*(.5+x/6.16),h*(.5-y/5.68));
    ctx.closePath();ctx.clip();
    const g=ctx.createRadialGradient(256,256,75,256,256,323);
    for(const [n,c] of [[0,'#8cfaff00'],[.51,'#02d4ea0c'],[.78,'#16d9ff66'],[1,'#0164bfa6']])g.addColorStop(n,c);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    graphic(ctx,'#c7ffff35',[[0,0],[275,0],[0,292]]);
    graphic(ctx,'#edffff24',[[314,0],[345,0],[0,393],[0,359]]);
    graphic(ctx,'#d3ffff23',[[268,h],[w,249],[w,353],[353,h]]);
  },0,0,-4.98,6.16,5.68,0,0,512,512);
  box(root,azure,0,3.21,.017,.94,.16,.085,.021,0,0,0,-1);
  // The lower saddle, luminous stripe and inset meter form a single broad base.
  box(root,deep,0,-5.38,-3.72,5.95,.84,8.08,.16);
  box(root,carbon,0,-4.28,-3.74,5.67,1.94,7.84,.22);
  box(root,azure,0,-4.48,-3.74,5.72,.26,7.91,.048,0,0,0,-1);
  box(root,edge,0,-3.64,-3.68,5.38,.29,7.79,.072);
  box(root,navy,0,-4.27,.19,4.36,1.46,.25,.085);
  for(const s of [-1,1]){
    box(root,led,s*3.455,0,.019,.21,1.12,.085,.025,0,0,0,-1);
    screw(root,s*2.02,-3.19,-.046,.243,'z');
    box(root,carbon,3.87*s,-.17,-4.15,.96,2.53,3.02,.22);
    cylinder(root,black,4.32*s,-.17,-4.15,1.13,.42,'x',1.13,20);
    cylinder(root,edge,4.555*s,-.17,-4.15,.92,.14,'x',.92,20);
    cylinder(root,deep,4.65*s,-.17,-4.15,.68,.1,'x',.68,12);
    box(root,s<0?lemon:led,4.704*s,-.17,-4.15,.05,.83,.13,.014,.35,0,0,-1);
    for(let j=0;j<3;j++)box(root,navy,3.91*s,1.63,-3.24-.61*j,.135,.58,.25,.024,.32);
    box(root,gray,2.84*s,-4.42,-2.42,.54,1.46,2.62,.12);
    box(root,deep,3.115*s,-4.42,-2.42,.16,.92,1.86,.052);
    box(root,lemon,s*2.42,-3.96,.195,.30,.095,.049,.012,0,0,0,-1);
  }
  const display=mark(root,'余量',()=>{},0,-4.27,.326,4.06,1.18,0,0,384,112);
  const texture=display.material.map,ctx=texture.image.getContext('2d');
  let last=-1,limit=0;
  return (ammo,capacity)=>{
    const n=Math.max(0,Math.floor(ammo||0)),cap=Math.max(1,capacity||30);
    if(n===last&&cap===limit)return;
    last=n;limit=cap;
    ctx.fillStyle='#0d192c';ctx.fillRect(0,0,384,112);
    ctx.fillStyle=n===0?'#ff6161':n<=cap*.2?'#ffc05a':'#71ffff';
    ctx.font='bold 106px Consolas,monospace';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(String(n).padStart(2,'0'),91,62,151);
    for(let i=0;i<5;i++){
      ctx.globalAlpha=n*5>cap*i?1:.17;
      ctx.fillRect(179+i*38,21,24,70);
    }
    ctx.globalAlpha=1;texture.needsUpdate=true;
  };
}

// Paint on the source material in bind space. The mesh, its UVs, outline
  // and all animation data stay exactly as supplied, even during inspection.
  function polishOriginal(mesh,boneIndex){
    const art=document.createElement('canvas');art.width=art.height=512;
    const c=art.getContext('2d'),s=256;
    c.translate(s,s);c.lineCap='round';c.lineJoin='round';
    function line(color,width,...points){
      c.beginPath();for(const pt of points)c.lineTo(...pt);
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    function disc(x,y,r,color){
      c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=color;c.fill();
    }
    function text(str,x,y,color,font){
      c.textAlign='center';c.textBaseline='middle';c.font=font;c.fillStyle=color;c.fillText(str,x,y);
    }
    if(K==='HG'){
      // The original turquoise end face catches a soft sky reflection.
      const g=c.createLinearGradient(-80,-250,24,245);
      for(const [f,v] of [[0,'#baffff'],[.32,'#66e4f6'],[.6,'#44c8dd'],[1,'#1982a1']])g.addColorStop(f,v);
      disc(0,0,256,'#126582');disc(0,0,233,'#c5faff');disc(0,0,226,g);
      for(const sign of [-1,1]){
        line('#155779a8',4,[sign*94,1],[sign*156,1]);
        line('#edffffcf',4,[sign*94,6],[sign*156,6]);
        graphic(c,'#e2ffff',[[sign*168,2],[sign*181,-10],[sign*194,2],[sign*181,14]]);
      }
      text('C&C',0,8,'#c4faff','bold italic 80px Georgia,serif');
      text('C&C',0,4,'#114760','bold italic 80px Georgia,serif');
      graphic(c,'#dcffffaa',[[-174,-86],[-104,-151],[14,-143],[96,-96],[-12,-118]]);
    }else if(K==='SG'){
      // Fine rose pinstripes on the existing white finish.
      for(const sign of [-1,1]){
        line('#786c89ae',7,[sign*160,-248],[sign*160,-122],[sign*133,-83],[sign*133,176]);
        line('#fb88a1',13,[sign*142,-240],[sign*142,-135],[sign*115,-94],[sign*115,-32]);
        for(let i=0;i<3;i++)line('#fa789b',10,[sign*110,75+23*i],[sign*77,96+23*i]);
      }
      const ink='#91475e';
      graphic(c,ink,[[0,-128],[44,-74],[0,-17],[-44,-74]]);
      graphic(c,'#ffd087',[[0,-116],[33,-74],[0,-29],[-33,-74]]);
      line('#fff8df',10,[-14,-74],[14,-74]);line('#fff8df',10,[0,-94],[0,-54]);
      text('HORUS',0,23,'#465473','italic bold 42px Arial,sans-serif');
    }else{
      // Blue enamel edge and three progress stripes match the character's cuff.
      for(const side of [-1,1]){
        line('#141931',28,[side*193,199],[side*193,-73],[side*119,-167],[side*50,-167]);
        line('#56ddf8',8,[side*190,139],[side*190,-73],[side*119,-161],[side*50,-161]);
        disc(side*151,-49,18,'#151c34');disc(side*151,-49,12,'#8294ae');
        line('#2d3850',6,[side*145,-44],[side*157,-54]);
      }
      line('#0e1425',53,[-82,-111],[82,-111]);
      for(let i=0;i<5;i++)line(i<3?'#60faff':'#a8acff',20,[-75+i*35,-98],[-65+i*35,-124]);
    }
    const map=new T.CanvasTexture(art);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;owned.add(map);
    const toArt=new T.Matrix4().makeScale(100*rig.scale,-100*rig.scale,-100*rig.scale)
      .multiply(mesh.skeleton.boneInverses[boneIndex]).multiply(mesh.bindMatrix);
    const mat=mesh.material,base=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>'port-enamel-2-'+K;
    mat.onBeforeCompile=shader=>{
      base(shader);
      shader.uniforms.toArt={value:toArt};
      shader.uniforms.enamel={value:map};
      shader.vertexShader='uniform mat4 toArt; varying vec3 artPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n artPos=(toArt*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 artPos; uniform sampler2D enamel;\n#define SKIN_'+K+'\n'+shader.fragmentShader.replace(
        'outgoingLight=mix(outgoingLight,edgeJoin*',`
        vec3 b=artPos;
        vec2 st;
        float onSurface;
        #ifdef SKIN_HG
          st=(b.xy-vec2(-.09,3.0))/5.82+.5;
          onSurface=step(14.39,b.z);
        #elif defined(SKIN_SG)
          st=vec2((b.x-.12)/4.52+.5,1.-(b.z+1.6)/6.05);
          onSurface=step(.0,b.y)*step(b.y,5.1);
        #else
          st=(b.xy-vec2(0,10.10))/7.7+.5;
          onSurface=step(abs(b.z-7.24),.10);
        #endif
        vec4 foil=texture2D(enamel,clamp(st,vec2(.002),vec2(.998)));
        onSurface*=step(max(abs(st.x-.5),abs(st.y-.5)),.5);
        outgoingLight=mix(outgoingLight,foil.rgb,foil.a*onSurface);
        vec3 enamelNormal=normalize(inkN);
        float sky=pow(clamp(.64+.35*enamelNormal.y+.26*enamelNormal.z,0.,1.),4.);
        vec3 cool=vec3(.022,.052,.085);
        #ifdef SKIN_SMG
          float dark=1.-smoothstep(.09,.25,outgoingLight.b);
          outgoingLight+=dark*sky*cool*.54;
          if(b.z>8. && b.y>7. && b.y<12.4){
            float band=abs(b.z-19.88);
            float join=abs(b.z-14.77);
            outgoingLight*=.68+.32*smoothstep(.08,.18,join);
            outgoingLight=mix(outgoingLight,vec3(.026,.57,.74),1.-smoothstep(.05,.12,band));
            float seam=abs(abs(b.x)-.70);
            outgoingLight+=vec3(.06,.078,.11)*(1.-smoothstep(.025,.068,seam))*step(11.5,b.y);
          }
          if(b.y>14.85 && b.z>-.2 && b.z<6.){
            float glint=smoothstep(15.82,16.,b.y)*(1.-smoothstep(16.07,16.17,b.y));
            outgoingLight=mix(outgoingLight,vec3(.48,.9,.98),glint*step(.29,abs(b.x)));
          }
        #elif defined(SKIN_HG)
          if(b.z<14.36 && b.z>12.96)outgoingLight*=.72;
          outgoingLight+=sky*cool*.34;
        #else
          if(b.y>6.3 && b.z>-5.2 && b.z<-1.9){
            outgoingLight+=cool*sky*.68;
            float tag=smoothstep(7.55,7.70,b.y)*(1.-smoothstep(7.8,7.94,b.y));
            outgoingLight=mix(outgoingLight,vec3(1.,.26,.37),tag);
          }
        #endif
        outgoingLight=mix(outgoingLight,edgeJoin*`);
    };
  }

function makeSight(){
    // Anchor in deformed rig space, not camera pixels. Match the artwork of each model.
    // The three unscoped models use a transform only. Their own silhouettes stay intact.
    // [vertical offset, longitudinal offset, eye distance, lift, lower]
    const design={
      AR: [.086,-.028,.229,.313,.248],
      HG: [.078,.105,.265,.226,.203],
      SMG:[.180,.014,.319,.265,.213],
      SG: [.096,-.054,.305,.388,.298]
    }[K];
    if(!design||!storyArt)return null;
    const [h,along,distance,enter,leave]=design;
    const boneIndex=storyArt.skeleton.bones.indexOf(rig.grip);
    if(boneIndex<0)return null;
    if(K==='AR'){
      // Remove only the opaque legacy optic on this first-person geometry clone.
      // Evaluate in bind space so reload poses or entering from third person are immaterial.
      const {geometry:geo,bindMatrix,skeleton}=storyArt,idx=geo.getIndex(),pos=geo.attributes.position;
      const toBone=new T.Matrix4().multiplyMatrices(skeleton.boneInverses[boneIndex],bindMatrix);
      const v=vec(),hidden=new Uint8Array(pos.count),keep=[];
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).applyMatrix4(toBone).multiplyScalar(rig.scale);
        hidden[j]=-v.y>.031&&v.z>-.023&&v.z<.169;
      }
      for(let j=0;j<idx.count;j+=3){
        const a=idx.getX(j),b=idx.getX(j+1),c=idx.getX(j+2);
        if(!(hidden[a]||hidden[b]||hidden[c]))keep.push(a,b,c);
      }
      geo.setIndex(keep);
    }else polishOriginal(storyArt,boneIndex);
    function glass(parent,poly,z,color,opacity){
      const g=new T.ShapeGeometry(shapeOf(poly));
      const mat=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,toneMapped:false});
      const pane=new T.Mesh(g,mat);pane.position.z=z;pane.renderOrder=1;parent.add(pane);
      owned.add(g);owned.add(mat);
    }
    function mark(parent,name,draw,x,y,z,w,h,ry=0,rx=0,tw=512,th=256){
      const m=decal(parent,name,draw,x,y,z,w,h,ry,rx,tw,th);m.renderOrder=2;
      owned.add(m.geometry);owned.add(m.material);owned.add(m.material.map);return m;
    }
    const root=group(mount,profile.key+' / aim pivot');
    let display;
    if(K==='AR'){
      root.scale.setScalar(.01);
      display=buildAbydos(root,glass,mark);
      box(root,deep,0,-6.02,-2.61,5.18,.95,11.75,.11);
      box(root,carbon,0,-6.31,4.1,4.83,.91,4.22,.11);
      for(let j=0;j<6;j++)box(root,edge,0,-5.65,.57+j*.83,4.29,.51,.58,.069);
      box(root,navy,0,-6.76,6.75,4.92,1.6,2.19,.18);
      box(root,edge,0,-5.93,6.75,4.50,.19,1.63,.05);
      for(const s of [-1,1]){
        box(root,deep,s*1.91,-6.76,7.85,.64,1.23,.13,.05);
        screw(root,1.91*s,-6.73,7.92,.235,'z');
        box(root,white,s*2.52,-6.28,5.22,.31,.77,4.25,.1);
      }
      box(root,black,0,-6.72,7.84,2.7,.53,.14,.05);
      box(root,led,0,-6.71,7.95,1.76,.115,.09,.025,0,0,0,-1);
    }
    // A screen-centred game cursor independent of the model and its animations.
    const glyph=mark(scene,'Focus / '+K,(ctx,w)=>{
      ctx.translate(w/2,w/2);ctx.scale(w/100,w/100);ctx.lineCap='round';ctx.lineJoin='round';
      function stroke(tint,weight,draw){
        ctx.beginPath();draw();ctx.lineWidth=weight+2.1;ctx.strokeStyle='#0a213ac9';ctx.stroke();
        ctx.lineWidth=weight;ctx.strokeStyle=tint;ctx.stroke();
      }
      if(K==='AR'){
        for(let j=0;j<4;j++)stroke('#50faff',2.8,()=>ctx.arc(0,0,17,j*PI/2+.22,(j+1)*PI/2-.22));
      }else if(K==='HG'){
        for(const s of [-1,1])stroke('#91f7ff',2.75,()=>{ctx.moveTo(s*18,1);ctx.lineTo(s*10,1)});
      }else if(K==='SMG'){
        for(const s of [-1,1])stroke('#83ffff',3,()=>{ctx.moveTo(s*11,0);ctx.lineTo(s*23,0)});
        stroke('#ddfaff',2.8,()=>{ctx.moveTo(0,-11);ctx.lineTo(0,-19)});
      }else{
        for(const s of [-1,1])stroke('#ffdfad',3.1,()=>{ctx.moveTo(s*23,-6);ctx.lineTo(s*18,0);ctx.lineTo(s*23,6)});
      }
      ctx.beginPath();ctx.arc(0,0,K==='HG'?3.5:4.3,0,PI*2);
      ctx.fillStyle=K==='SG'?'#fff5bb':K==='SMG'?'#eaffff':'#ff5051';ctx.strokeStyle='#381e2c';ctx.lineWidth=3;
      ctx.stroke();ctx.fill();
    },0,0,-.1,.009,.009,0,0,256,256);
    glyph.material.depthTest=false;glyph.renderOrder=29;glyph.visible=false;
    const anchor=vec(0,h,along),target=vec(),eyeAt=vec(),m=new T.Matrix4();
    const flip=new T.Quaternion(1,0,0,0),rot=new T.Quaternion(),kickRot=new T.Quaternion(),angle=new T.Euler();
    let phase=0;
    const spread=K==='SG'&&hud?document.getElementById('shotgun-mark'):null;
    function reset(){
      phase=0;glyph.visible=false;
      hud?.classList.remove('in-lens');
      spread?.classList.remove('in-lens');
    }
    function align(dt,api,age,re,body,reloadLeft,fired){
      m.multiplyMatrices(worldToRig,rig.grip.matrixWorld);
      m.extractRotation(m);
      root.quaternion.setFromRotationMatrix(m).multiply(flip).normalize();
      root.position.copy(anchor).applyQuaternion(root.quaternion).add(P).sub(body);
      const wanted=G.input.ads&&G.player.alive&&G.player.enabled&&reloadLeft<=0;
      phase=clamp(phase+dt*(wanted?1/enter:-1/leave)*(reduced?1.4:1),0,1);
      const p=phase,arc=sin(PI*p)*(reduced?.22:1),shot=reduced?.28:1;
      let a=step(p,0,1),dx=0,dy=0,dz=0,bank=0,lift=0,tilt=0,eyeX=0,eyeY=0,eyeZ=0;
      if(K==='AR'){
        // Direct, squared approach. Brief axial pulse and a shallow spring return.
        const pulse=shot*exp(-age*22)*cos(age*25);
        dx=-.019*arc;dy=.015*arc;dz=-.013*arc;bank=-.050*arc;
        lift=.033*pulse;eyeY=.0031*pulse;eyeZ=.014*pulse;
      }else if(K==='HG'){
        // Lead with the wrist. The cyan strip stays just below the cursor.
        const snap=shot*exp(-age*14)*sin(age*26+.44);
        a=1-(1-p)**3;dx=-.013*arc;dy=.027*arc;bank=-.23*arc;dz=-.043*arc;
        lift=.176*snap;tilt=-.035*snap;eyeY=.015*snap;eyeZ=.018*snap;eyeX=-.003*snap;
      }else if(K==='SMG'){
        // Cant in from the side, with short alternating lateral impulses.
        // shoot() increments shotsFired after the pose is evaluated this tick.
        const tap=shot*exp(-age*28),side=((api.shotsFired+Number(fired))%2?-1:1)*tap;
        a=step(p**.84,0,1);dx=.012*arc;dy=-.019*arc;bank=.212*arc;dz=.034*arc;
        lift=.022*tap;tilt=.023*side;eyeX=.0032*side;eyeY=.002*tap;eyeZ=.009*tap;
      }else{
        // Swing the heavy fore-end up late, then let it settle in two beats.
        const rock=shot*exp(-age*7.8)*cos(15*age),returning=shot*beat(age,.38,.51,.54,.73);
        a=step(p**1.17,0,1);dy=-.027*arc;dx=-.038*arc;dz=-.044*arc;bank=-.103*arc;
        lift=.098*rock-.041*returning;tilt=-.023*rock;eyeY=.012*rock-.009*returning;eyeZ=.036*rock-.013*returning;
      }
      a*=1-re;
      if(a>0){
        rot.copy(root.quaternion).invert();
        if(K==='HG'){lift+=.004;bank-=.036}
        if(K==='SMG'){lift+=.006;bank+=.070}
        if(K==='SG'){lift+=.010;bank-=.015}
        kickRot.setFromEuler(angle.set(lift,tilt,bank,'YXZ'));
        rot.premultiply(kickRot);
        eyeAt.set(eyeX,eyeY,-distance+eyeZ);
        target.copy(root.position).applyQuaternion(rot).negate().add(eyeAt);
        mount.quaternion.slerp(rot,a);
        mount.position.lerp(target,a);
        mount.position.x+=dx*(1-re);mount.position.y+=dy*(1-re);mount.position.z+=dz*(1-re);
      }
      glyph.visible=a>.77&&G.player.enabled&&!reloadLeft;
      glyph.material.opacity=step(a,.77,.955);
      const r=1+(K==='SG'?.48:.09)*exp(-age*12);
      glyph.scale.setScalar(r*clamp(690/G.renderer.domElement.clientHeight,.86,1.45));
      const focused=glyph.visible&&glyph.material.opacity>=.5;
      hud?.classList.toggle('in-lens',focused);
      spread?.classList.toggle('in-lens',focused);
      return a;
    }
    return {align,reset,display};
  }
  const sight=makeSight();

function drawArisu(c,s){
  const q=Math.min(1,Math.max(0,s.charge||0)), t=s.reduce?0:s.t, a=s.a;
  const burst=s.reduce?0:Math.max(0,1-s.age*3.6), lit=q>.985;
  const ink='#142049',blue='#4976ee',cyan='#45f8ff',snow='#eaffff',gold='#ffcb54';
  const rect=(k,x,y,w,h)=>{c.fillStyle=k;c.fillRect(x,y,w,h);};
  function sparkle(x,y,r,k){
    const p=Math.max(1,Math.round(r/4));
    rect(ink,x-p-1,y-r-1,2*p+2,2*r+2);rect(ink,x-r-1,y-p-1,2*r+2,2*p+2);
    rect(k,x-p,y-r,2*p,2*r);rect(k,x-r,y-p,2*r,2*p);
    rect(snow,x-p,y-p,2*p,2*p);
  }
  function gem(x,y,k){
    for(let j=-3;j<=3;j++){
      const r=7-2*Math.abs(j);
      rect(ink,x-r-1,y+2*j-1,2*r+2,4);
    }
    for(let j=-2;j<=2;j++){
      const r=5-2*Math.abs(j);
      rect(j<0?snow:k,x-r,y+2*j,2*r,2);
    }
    rect(ink,x-2,y-1,4,4);
  }
  c.save();
  // Four stepped crystal tips contract as the blade fills.
  const gap=Math.round(19+9*(1-a)-7*q+12*burst);
  for(let i=0;i<4;i++){
    rect(ink,-2,-gap-14,4,15);rect(ink,-5,-gap-9,10,7);rect(ink,-8,-gap-7,16,3);
    rect(lit?gold:cyan,-1,-gap-12,2,12);
    rect(lit?gold:cyan,-4,-gap-8,8,5);rect(snow,-2,-gap-6,4,4);
    if(i%2){
      rect(ink,-2,-gap-25,4,7);rect(cyan,-1,-gap-24,2,5);
      for(let j=0;j<3;j++){
        const y=-gap-33-8*j;
        rect(ink,-3,y-1,6,6);rect(q*3>j?cyan:blue,-2,y,4,4);
      }
    }
    c.rotate(Math.PI/2);
  }
  rect(ink,-3,-3,6,6);rect(snow,-2,-2,4,4);
  // A tiny two-tone sabre doubles as the charge meter, pommel to point.
  c.translate(0,Math.round(-92-8*(1-a)+2*Math.sin(t*3)-6*burst));
  c.save();
  c.scale(3,3);
  function blade(x,y,n,k){
    rect(k,x,-y,n,2*y);
    rect(k,x+n,-y+1,2,2*y-2);
    if(y>2)rect(k,x+n+2,-y+2,2,2*y-4);
  }
  blade(-17,4,42,ink);
  rect(ink,29,-1,2,2);
  blade(-17,3,41,'#82cfff');
  rect(snow,-16,-3,40,1);rect(blue,-16,2,40,1);
  rect('#223265',-17,-2,41,4);rect('#294787',-17,-2,41,1);
  rect('#4461ac',24,-1,2,2);
  const cells=Math.round(q*43);
  if(cells){
    c.save();c.beginPath();c.rect(-17,-4,cells,8);c.clip();
    rect('#19bff7',-17,-2,41,4);rect(cyan,-17,-2,41,3);
    rect(snow,-17,-1,43,1);rect(cyan,24,0,2,1);
    rect(snow,cells-18,-2,1,4);
    const sweep=Math.floor(t*25)%58-25;
    for(let j=0;j<4;j++)rect('#ffffffa8',sweep-j,-2+j,2,1);
    c.restore();
  }
  for(let j=0;j<4;j++) rect(cells>8*(j+1)?snow:'#6274bc',-9+j*8,1,1,1);
  if(lit){rect(snow,26,-1,2,2);rect(cyan,-14,2,38,1);}
  // Indigo grip, stepped wings and a faceted gem set into the guard.
  rect(ink,-31,-2,16,4);rect(blue,-30,-1,11,2);
  for(let x=-29;x<-21;x+=2)rect('#9ab8ff',x,-1,1,1);
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign);
    rect(ink,-31,0,4,3);rect(gold,-30,0,2,2);
    rect(ink,-20,0,5,7);rect(ink,-19,5,6,3);rect(ink,-16,6,5,2);
    rect(blue,-19,0,3,6);rect(cyan,-18,4,2,3);rect(snow,-17,6,5,1);
    rect(ink,-23,0,10,2);rect(ink,-22,1,8,2);rect(ink,-21,2,6,2);
    rect('#6554d4',-22,0,8,1);rect(blue,-21,1,6,1);rect(cyan,-20,2,4,1);
    rect(gold,-20,0,4,1);rect(gold,-19,1,2,1);
    c.restore();
  }
  rect(snow,-19,-1,1,1);c.restore();
  if(q>.02) sparkle((cells-17)*3,-10,lit?7:4,lit?gold:cyan);
  for(const sign of [-1,1])gem(sign*(109+Math.round(5*burst)),0,lit?gold:cyan);
  for(let i=0;i<6;i++){
    const u=(t*.62+i*.381)%1, x=(i%2?1:-1)*(123+(i*7)%20);
    const y=Math.round(17-u*45-54*burst);
    const r=Math.round((2+3*q+2*burst)*Math.sin(Math.PI*u));
    if(r>1)sparkle(x,y,r,i%3?cyan:gold);
  }
  c.restore();
}

function drawAru(c,s){
  const pi=Math.PI, tau=pi*2, half=s.w/2, big=Math.hypot(half,360)+12;
  const opening=s.reduce?0:(1-s.a)**2, t=s.reduce?0:s.t;
  const flash=Math.exp(-s.age*11)*(s.reduce?.22:1), kick=1-Math.exp(-s.age*8);
  const r=Math.min(308,half-32)*(1-.19*opening)-3*flash;
  const gold='#ffdc96', pearl='#fff4d1', red='#ff5776', ink='#190e1e', claret='#81203e';
  const fill=f=>{c.fillStyle=f;c.fill()};
  const pen=(f,n)=>{c.lineWidth=n;c.strokeStyle=f;c.stroke()};
  const arc=(d,a,b,f,n)=>{c.beginPath();c.arc(0,0,d,a,b);pen(f,n)};
  const path=(f,...pts)=>{c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath();fill(f)};
  const gem=(x,y,w,h,f)=>path(f,x-w,y,x,y-h,x+w,y,x,y+h);
  const radial=(from,to,colors)=>{
    const g=c.createRadialGradient(0,0,from,0,0,to);
    for(const [p,color] of colors)g.addColorStop(p,color);return g;
  };
  c.save();c.lineJoin='round';
  c.save();c.beginPath();c.rect(-half-2,-362,s.w+4,724);c.arc(0,0,r,0,tau,true);c.clip('evenodd');
  c.fillStyle=radial(r,big,[[0,'#0d0814'],[.19,'#190f1e'],[.58,'#230d1fea'],[1,'#6c1733ba']]);
  c.fillRect(-half-2,-362,s.w+4,724);
  // The blades turn under a stationary enamel bezel.
  c.save();c.rotate(.38*opening+.13*flash);
  for(let i=0;i<12;i++){
    c.rotate(pi/6);c.beginPath();c.moveTo(r,-3);
    c.bezierCurveTo(r+17,86,r+90,147,r+191,185);
    c.lineTo(r+33,289);c.quadraticCurveTo(r-44,196,r*.86,r*.50);
    c.arc(0,0,r,.524,0,true);fill(i%2?'#9e365319':'#db666f14');pen('#090712a8',2);
    c.beginPath();c.moveTo(r+14,33);c.quadraticCurveTo(r+41,105,r+140,160);pen('#f8986e39',1);
  }
  c.restore();c.restore();
  c.fillStyle=radial(r*.57,r,[[0,'#4d162300'],[.69,'#4d16230a'],[.91,'#65173128'],[1,'#10081b8a']]);
  c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  const metal=c.createLinearGradient(-r,-r*.65,r,r*.65);
  ['#b87341','#ffedaf','#cca161','#fff1c0','#bd754a','#ffcf82'].forEach((f,i)=>metal.addColorStop(i/5,f));
  arc(r+8,0,tau,ink,18);arc(r+9,0,tau,claret,11);arc(r+14,0,tau,metal,1.8);
  arc(r+4,0,tau,'#ed7581',1.2);arc(r,0,tau,metal,2.2);arc(r-7,0,tau,'#ffe3ab96',.9);
  c.save();c.rotate(opening*.4);
  for(let i=0;i<8;i++){
    c.rotate(pi/4);
    arc(r+9,.046,.74,'#f589834d',4);
    arc(r+19,.15,.635,'#ffdc9580',1);
    for(let j=1;j<12;j++){
      const q=j*pi/48, l=j===6?10:j%3===0?6:3;
      c.beginPath();c.moveTo((r-9)*Math.cos(q),(r-9)*Math.sin(q));
      c.lineTo((r-9-l)*Math.cos(q),(r-9-l)*Math.sin(q));pen(j%3===0?gold:'#ffe6bd94',j===6?2:1);
    }
    gem(r+9,0,7,12,ink);gem(r+9,0,4.6,8,metal);gem(r+9,0,2.4,4,claret);
  }
  c.restore();
  // A crown of swept feathers, with fine mirrored tendrils.
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(0,-r-8);
    path(ink,0,7,24,-15,51,-5,96,-12,66,5,32,11);
    path(metal,4,4,24,-12,51,-3,88,-9,65,1,48,3,25,-5);
    path('#ea5b69',14,4,27,-2,57,5,33,8);
    c.beginPath();c.moveTo(9,-5);c.bezierCurveTo(38,-45,58,-5,75,-22);
    c.bezierCurveTo(84,-33,59,-36,67,-22);pen(gold,1.4);
    gem(49,-22,2.5,5,gold);gem(95,-10,4,3,pearl);c.restore();
    c.save();c.scale(side,1);c.translate(r,0);
    path(ink,-26,0,5,-14,26,-37,20,0,26,37,5,14);
    path(metal,-23,0,6,-11,21,-26,16,0,21,26,6,11);
    path(claret,-17,0,9,-9,14,0,9,9);
    gem(2,0,7,3.4,pearl);c.restore();
  }
  gem(0,-r-8,18,27,ink);gem(0,-r-8,14,23,metal);gem(0,-r-8,10,17,claret);
  gem(0,-r-9,6,12,red);gem(-2,-r-14,2,5,pearl);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    path(metal,0,r-13,47,r-13,73,r-1,43,r+15,0,r+15);
    path(ink,0,r-11,46,r-11,67,r-1,42,r+13,0,r+13);
    gem(49,r,4,4,red);c.restore();
  }
  c.textAlign='center';c.textBaseline='middle';c.font='italic bold 16px Georgia,serif';
  c.fillStyle=pearl;c.fillText('P. S.  68',0,r+1);
  for(let i=0;i<5;i++)gem((i-2)*14,r+24,5,3.3,s.ammo*5>s.mag*i?gold:'#874052');
  // Broken rose-gold hairlines leave a clear central aperture.
  for(let i=0;i<4;i++){
    c.rotate(pi/2);
    c.beginPath();c.moveTo(10,0);c.lineTo(r-27,0);pen('#fff1cd93',2.6);pen('#230f20e8',1.3);
    path(ink,r-25,-3,r-25,3,r*.57,0);path(gold,r-32,-1,r-32,1,r*.73,0);
    gem(36,0,6,3,ink);gem(36,0,3,1.7,gold);
    gem(9+flash*4,0,4.2,2.6,ink);gem(9+flash*4,0,3,1.6,red);
    if(flash>.01){
      c.save();c.globalAlpha*=flash;c.rotate(pi/4);
      gem(24+kick*76,0,11+kick*13,3,pearl);gem(48+kick*81,0,4,2,red);
      arc(r-3,-.28,.28,'#fff6be',5);c.restore();
    }
  }
  for(const q of [-2.27,.47]){
    const p=q+Math.sin(t*.72)*.034, y=Math.sin(t*2.1+q)*.35+.72;
    c.save();c.translate((r+5)*Math.cos(p),(r+5)*Math.sin(p));c.scale(y,y);
    c.rotate(.18);gem(0,0,16,1.9,pearl);gem(0,0,2,13,pearl);gem(8,7,2,4,gold);c.restore();
  }
  c.restore();
}

function drawChise(c,s){
  const ink='#12375c', blue='#206999', paper='#fff9df', mist='#9bdedc', jade='#68ffd7', blush='#ffd2d9';
  const {PI,sin,cos,exp}=Math, t=s.reduce?0:s.t, breath=s.reduce?0:sin(t*1.45);
  const pulse=s.reduce?0:exp(-6*s.age), opening=s.reduce?1:s.a;
  const fill=(p,col)=>{c.fillStyle=col;c.fill(p)};
  const line=(p,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(p)};
  const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill()};
  const petal=new Path2D('M0 0 Q-10 -7 -3 -15 L0 -12 L3 -15 Q10 -7 0 0Z');
  function leaf(x,y,a,size,col){
    c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);
    line(petal,ink,3.5);fill(petal,col);c.restore();
  }
  function sakura(x,y,size,angle){
    for(let i=0;i<5;i++)leaf(x,y,angle+i*2*PI/5,size,i%2?blush:paper);
    disc(x,y,5*size,ink);disc(x,y,2.7*size,jade);
  }
  c.save();c.lineJoin=c.lineCap='round';
  // A single dry brush stroke under the fan trails into three curling waves.
  c.save();c.translate(0,8*(1-opening)+4*pulse+breath);
  const tide=new Path2D('M-106 76 C-63 72 -53 107 13 90 C60 79 47 51 83 51 Q98 51 101 65 C77 54 86 89 32 98 C-37 112 -57 79 -106 76Z');
  line(tide,paper,3.8);fill(tide,ink);
  fill(new Path2D('M-35 96 C39 108 59 42 92 59 C70 56 77 90 21 96 Q-6 101 -35 96Z'),blue);
  fill(new Path2D('M-18 96 C52 95 51 42 90 54 C76 52 74 60 69 65 L70 58 Q48 95 -18 96Z'),paper);
  const foam=new Path2D('M26 95 C67 89 67 61 82 62 Q92 63 85 70 Q81 73 81 68');
  line(foam,mist,2.7);
  const echo=new Path2D('M39 103 C86 97 89 68 115 80 Q97 80 84 92 Q67 104 39 103Z');
  line(echo,paper,3);fill(echo,ink);
  sakura(108,64,.92,.35+.04*breath);sakura(125,49,.52,-.4);
  // Five notched petals sit between the ribs. The printed silhouette stays when empty.
  c.save();c.translate(-86,85);c.rotate(.11+.025*breath-.10*pulse);
  const step=.376*(.64+.36*opening-.07*pulse);
  function fan(outer,inner,start,end){
    const p=new Path2D();
    const point=(r,i)=>[r*sin(i*step),-r*cos(i*step)];
    p.moveTo(...point(inner,start));
    for(let i=start;i<=end;i++)p.lineTo(...point(outer,i));
    for(let i=end;i>=start;i--)p.lineTo(...point(inner,i));
    p.closePath();return p;
  }
  const edge=fan(61,19,-2.5,2.5);
  line(edge,paper,6);line(edge,ink,3.8);fill(edge,blue);
  fill(fan(59,56,-2.5,2.5),paper);fill(fan(34,25,-2.5,2.5),mist);
  const ribs=new Path2D();
  for(let i=-2.5;i<=2.5;i++){
    ribs.moveTo(0,0);ribs.lineTo(61*sin(i*step),-61*cos(i*step));
  }
  line(ribs,ink,3.7);line(ribs,paper,1.5);
  const charge=Math.ceil(5*s.ammo/Math.max(1,s.mag));
  for(let i=0;i<5;i++){
    const a=(i-2)*step;
    leaf(38*sin(a),-38*cos(a),a,1.04,i<charge?jade:ink);
  }
  disc(0,0,6,paper);disc(0,0,4.6,ink);disc(0,0,2.4,jade);c.restore();c.restore();
  // Seven lights climb out of the foam, each with its own cadence.
  const lights=[[83,42],[71,32],[98,17],[122,-6],[106,-29],[78,-40],[84,-65]];
  lights.forEach(([x,y],i)=>{
    x+=4*sin(.93*t+i)+pulse*(i-3);y+=5*cos(1.14*t+i*3)-8*pulse;
    const r=2.6+.8*cos(2*t+2*i);
    disc(x,y,r*2.7,'#32ffcf44');disc(x,y,r+1.5,ink);disc(x,y,r,jade);disc(x-.5,y-.4,r*.48,paper);
  });
  // Five windblown petals. Each follows a short looping arc clear of the focus.
  const petals=[[-113,-17],[-82,-43],[-91,-77],[-50,-68],[37,-84]];
  petals.forEach(([x,y],i)=>{
    const a=t*.78+2.35*i;
    leaf(x+9*sin(a),y+7*cos(a*.71)-pulse*11,.65+i*1.76+.63*sin(a),.63+.19*cos(a),i%2?paper:blush);
  });
  disc(0,0,5.2,ink);disc(0,0,3.6,paper);disc(0,0,2.35,jade);
  c.restore();
}

// Small artwork shared by the animated gauges. All dimensions use a 720-high design plane.
  function inkLine(c,ink,w,...pts){
    c.beginPath();for(const p of pts)c.lineTo(...p);c.lineWidth=w;c.strokeStyle=ink;c.stroke();
  }
  function burstStar(c,x,y,r,tint,outline,rotation=0,count=5){
    c.save();c.translate(x,y);c.rotate(rotation);c.beginPath();
    for(let j=0;j<count*2;j++){
      const b=j*PI/count,p=j%2?r*(count===4?.29:.50):r;
      c.lineTo(sin(b)*p,-cos(b)*p);
    }
    c.closePath();if(outline){c.lineWidth=3;c.strokeStyle=outline;c.stroke()}
    c.fillStyle=tint;c.fill();c.restore();
  }
  function coloredDot(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=color;c.fill();
  }
  function cheerRibbon(c,x,y,angle,r,col,rim){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
    c.beginPath();for(const p of [[-4,-6],[24,-6],[20,0],[24,6],[-4,6]])c.lineTo(...p);c.closePath();
    c.strokeStyle=rim;c.lineWidth=3;c.stroke();c.fillStyle=col;c.fill();c.restore();
  }
  function drawHibiki(c,s){
    const {a,ready,stage,progress,age}=s;
    const dark='#4b3041',lemon='#ffe04d',orange='#ff9e31',ivory='#fff9eb',sky='#6bfbff';
    const pop=s.reduce?0:exp(-age*4.4), t=s.reduce?0:s.t;
    const settle=stage==='ready'||stage==='attack';
    const cheer=stage==='attack'?step(progress,.12,.60):0;
    const d=55+17*(1-a)+8*(1-ready)-7*cheer+13*pop;
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.translate(d,0);
      // Streamers fold outward as the character switches from carrying to the stage pose.
      const shift=6*(1-ready)+2*sin(t*3);
      cheerRibbon(c,4,-10,-.34-.14*cheer,.95,lemon,dark);
      cheerRibbon(c,3,2,.24+.24*cheer,.76,sky,dark);
      burstStar(c,1,-3,13,ivory,dark,.25);
      burstStar(c,1,-3,9,settle?lemon:orange,null,.25);
      inkLine(c,dark,6,[-19,-21-shift],[-8,-27-shift],[-3,-25-shift]);
      inkLine(c,ivory,3,[-19,-21-shift],[-8,-27-shift],[-3,-25-shift]);
      for(let k=0;k<3;k++){
        c.save();c.rotate(.33+k*.29);c.translate(-.25*d,k*4+21);
        c.fillStyle=dark;c.fillRect(-3,-5,12,10);
        c.fillStyle=ready*3>k+.1?lemon:'#8b839a';c.fillRect(-1,-3,8,6);c.restore();
      }
      c.restore();
    }
    const wave=2*sin(t*3);
    burstStar(c,0,-45+wave-7*cheer,13+3*cheer,settle?lemon:ivory,dark,.03);
    for(const sign of [-1,1])burstStar(c,sign*20,-39+wave,6,sky,dark,.07*sign,4);
    coloredDot(c,0,0,5,dark);coloredDot(c,0,0,3.2,ivory);
    if(s.ground){
      // The flag follows the existing in-game golden marker, including camera motion.
      c.save();c.translate(s.ground.x,s.ground.y);
      if(abs(s.ground.y)<45)c.translate(0,22);
      const h=23+4*sin(t*4)+pop*12;
      c.beginPath();c.ellipse(0,0,29+14*pop,6+3*pop,0,0,2*PI);
      c.strokeStyle=dark;c.lineWidth=4;c.stroke();c.lineWidth=2;c.strokeStyle=lemon;c.stroke();
      c.beginPath();c.moveTo(-7,-10);c.lineTo(0,-1);c.lineTo(7,-10);
      c.lineWidth=4;c.strokeStyle=ivory;c.stroke();
      burstStar(c,0,-h,9+4*pop,lemon,dark,.25*sin(t*4));
      c.restore();
    }
    if(pop>.01&&age<.72){
      c.save();c.globalAlpha*=min(1,pop*5);
      const palette=[lemon,sky,'#ff806a',ivory];
      for(let i=0;i<22;i++){
        const ang=(i*2.4), r=46+age*(126+i%5*35);
        c.save();c.translate(cos(ang)*r,sin(ang)*r*.65-104*age+180*age*age);
        c.rotate(i+age*13);c.fillStyle=palette[i%4];c.fillRect(-3,-5,5,10);c.restore();
      }
      c.restore();
    }
  }
  function drawNonomi(c,s){
    const ink='#143c37',green='#a1fb73',gold='#ffdb61',ivory='#fffbe9';
    const {spin,angle,a}=s, pulse=s.reduce?0:exp(-s.age*32),turn=s.reduce?0:angle;
    const r=70-14*a-7*spin+2*pulse;
    function sweep(radius,from,to,col,weight){
      c.beginPath();c.arc(0,0,radius,from,to);c.lineWidth=weight;c.strokeStyle=col;c.stroke();
    }
    // A split flywheel winds up with the actual spin value. Petals become luminous in order.
    for(let i=0;i<2;i++){
      const from=i*PI+.42,to=from+PI-.84;
      sweep(r,from,to,ink,8);sweep(r,from,to,'#89bbac',3);
      if(spin>.005)sweep(r,from,from+(to-from)*spin,spin>.985?gold:green,4.6);
      for(let j=0;j<6;j++){
        const b=from+.12+j*.41;
        sweep(r+9,b,b+.17,ink,6);sweep(r+9,b,b+.17,spin*6>j?ivory:'#83baa6',2.8);
      }
    }
    for(let i=0;i<5;i++){
      const q=turn+i*PI*.4;
      sweep(r-11,q,q+.48,'#213837cb',4.5);
      sweep(r-11,q,q+.48,spin>.98?'#ceff8e':ivory,2);
      if(spin>.2)sweep(r-11,q-.15,q-.07,gold,2.8);
    }
    for(const side of [-1,1]){
      c.save();c.translate(side*(r+6),0);
      for(let j=0;j<4;j++){
        c.save();c.rotate(PI*j/2+PI/4+.20*spin*side);
        c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-15,-5,-6,-17,0,-11);c.bezierCurveTo(6,-17,15,-5,0,1);
        c.lineWidth=3;c.strokeStyle=ink;c.stroke();c.fillStyle=spin*4>=j+.2?gold:green;c.fill();
        c.restore();
      }
      coloredDot(c,0,0,3,ivory);c.restore();
    }
    const gap=8+4*(1-spin)+pulse*3;
    for(let j=0;j<4;j++){
      c.rotate(PI*.5);
      inkLine(c,ink,5,[gap,0],[gap+7,0]);inkLine(c,ivory,2,[gap,0],[gap+7,0]);
    }
    coloredDot(c,0,0,4.4,ink);coloredDot(c,0,0,2.6,gold);
  }
  function drawMegu(c,s){
    const ink='#501a2b',fire='#ff6135',honey='#ffc654',pearl='#fff5bc',heat=s.heat;
    const t=s.reduce?0:s.t,wide=72+heat*48+(1-s.a)*27;
    // Fan-shaped embers widen with the live stream and fold back when it stops.
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(let j=0;j<3;j++){
        const x=wide+j*14,y=j*3;
        c.beginPath();c.moveTo(25+j*7,28+y*1.6);c.quadraticCurveTo(x*.91,22+y,x,-20+j*10);
        c.lineWidth=6;c.strokeStyle=ink;c.stroke();c.lineWidth=3.3;c.strokeStyle=[pearl,honey,fire][j];c.stroke();
      }
      c.translate(wide+7,-31);
      const flick=sin(9*t)*3*heat;
      c.beginPath();c.moveTo(-2,9);c.bezierCurveTo(-20,5,-7,-4,-8,-11);c.lineTo(-3,-7);
      c.quadraticCurveTo(1,-14,-3,-22-flick);c.bezierCurveTo(11,-12,17,3,2,9);c.closePath();
      c.strokeStyle=ink;c.lineWidth=4;c.stroke();c.fillStyle=fire;c.fill();
      c.beginPath();c.moveTo(-1,-7);c.quadraticCurveTo(9,4,0,8);c.quadraticCurveTo(-8,6,-1,-7);
      c.fillStyle=pearl;c.fill();c.restore();
    }
    for(let i=0;i<13;i++){
      const a=(i-6)*.132,x=sin(a)*94,y=cos(a)*66-22;
      c.save();c.translate(x,y);c.rotate(-a);c.fillStyle=ink;c.fillRect(-5,-5,10,10);
      c.fillStyle=heat*7>=abs(i-6)?(abs(i-6)>3?fire:honey):'#bf9382';c.fillRect(-3,-3,6,6);c.restore();
    }
    if(!s.reduce&&heat>.05){
      for(let i=0;i<16;i++){
        const f=(t*(.68+i%4*.13)+i*.283)%1;
        c.save();c.globalAlpha*=heat*sin(f*PI);
        burstStar(c,(i%2?-1:1)*(47+i%5*16+f*24),26-110*f,3+i%3,i%2?honey:pearl,null,i+f,4);
        c.restore();
      }
    }
    for(const side of [-1,1]){
      inkLine(c,ink,6,[side*21,1],[side*11,6]);inkLine(c,pearl,3,[side*21,1],[side*11,6]);
    }
    coloredDot(c,0,0,5.2,ink);coloredDot(c,0,0,3,pearl);
  }
  function drawMisaki(c,s){
    const ink='#171833',ice='#dce7ff',violet='#b4adff',clay='#ff8666';
    const f=s.reduce?0:exp(-s.age*7), w=69+27*(1-s.a)+38*f;
    const shift=s.reduce?0:sin(s.t*2)*2.2;
    // Inward folding torn-paper corners and a single fading echo after release.
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      for(const v of [-1,1]){
        c.save();c.scale(1,v);c.translate(w,43+shift);
        graphic(c,ink,[[-34,3],[-7,3],[5,-12],[5,-31],[-3,-22],[-4,-14],[-16,-5],[-26,-5]]);
        graphic(c,v>0?ice:violet,[[-30,0],[-8,0],[2,-12],[2,-23],[-11,-3],[-25,-3]]);
        graphic(c,clay,[[-7,-15],[-17,-7],[-13,-7],[-5,-11]]);
        c.restore();
      }
      inkLine(c,ink,5,[w-5,0],[w+14,0]);inkLine(c,violet,2.5,[w-5,0],[w+14,0]);
      inkLine(c,ink,5,[12,0],[18,0]);inkLine(c,ice,2.5,[12,0],[18,0]);
      c.restore();
    }
    c.save();c.translate(0,-50-shift);
    graphic(c,ink,[[-24,-10],[-5,-5],[0,-10],[5,-5],[24,-10],[10,2],[3,2],[0,10],[-3,2],[-10,2]]);
    graphic(c,violet,[[-19,-7],[-5,-3],[-2,1],[-9,0]]);
    graphic(c,ice,[[19,-7],[5,-3],[2,1],[9,0]]);
    graphic(c,clay,[[0,-7],[3,-3],[0,5],[-3,-3]]);c.restore();
    if(f>.01){
      c.save();c.globalAlpha*=f;const r=27+60*(1-f);
      inkLine(c,clay,3,[0,-r],[r,0],[0,r],[-r,0],[0,-r]);c.restore();
    }
    inkLine(c,ink,5,[0,-7],[7,0],[0,7],[-7,0],[0,-7]);
    inkLine(c,clay,2.6,[0,-7],[7,0],[0,7],[-7,0],[0,-7]);
    coloredDot(c,0,0,2.1,ice);
  }

// Enamel on the original skinned surfaces, driven by each character's animation.
  // No new mesh or extra camera attachment. Coordinates are model-space artwork UVs.
  function accentInk(mesh,state){
    if(!mesh||!['RG','FT','MG','MT','RL'].includes(K))return;
    const bone=mesh.skeleton.bones.indexOf(rig.grip);
    if(bone<0)return;
    const mat=mesh.material,old=mat.onBeforeCompile;
    const toLocal=new T.Matrix4().makeScale(100*rig.scale,-100*rig.scale,-100*rig.scale)
      .multiply(mesh.skeleton.boneInverses[bone]).multiply(mesh.bindMatrix);
    const glow=new T.Vector4();
    mat.customProgramCacheKey=()=>'near-skin-'+K;
    mat.onBeforeCompile=shader=>{
      old(shader);
      shader.uniforms.artBasis={value:toLocal};shader.uniforms.energy={value:glow};
      shader.vertexShader='uniform mat4 artBasis;varying vec3 uvArt;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n uvArt=(artBasis*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 uvArt; uniform vec4 energy;\n#define ART_'+K+'\n'+shader.fragmentShader.replace(
        'outgoingLight=mix(outgoingLight,edgeJoin*',`
        vec3 q=uvArt;
        float u=abs(q.x);
        float z=q.z;
        float shine=energy.x;
        #ifdef ART_RG
          if(q.y>4.0&&z<6.0){
            float stripe=abs(u-8.3);
            float k=1.-smoothstep(.32,.47,stripe);
            vec3 base=vec3(.043,.096,.22);
            float charge=step(-z,energy.y*106.)*step(0.,-z);
            float cells=step(.8,mod(-z,6.));
            float inner=1.-smoothstep(.64,.86,stripe);
            outgoingLight=mix(outgoingLight,base,inner*.93);
            outgoingLight=mix(outgoingLight,mix(vec3(.075,.46,.77),vec3(.19,1.,1.),charge),k*cells);
            float panel=abs(u-12.8);
            if(z< -9.&&z> -69.&&panel<1.32){
              float dash=1.-smoothstep(2.1,2.4,abs(mod(z+q.x*.26,8.)-4.));
              outgoingLight=mix(outgoingLight,base,dash*.92);
            }
            outgoingLight+=vec3(.01,.20,.28)*charge*exp(-stripe*.48);
          }
        #elif defined(ART_FT)
          float vent=1.-smoothstep(.45,.7,abs(mod(z,4.)-2.));
          if(z< -34.)outgoingLight+=vec3(.78,.20,.018)*energy.z*(.42+vent*.59);
          if(z> -13.&&z< -4.&&q.y>2.)outgoingLight+=vec3(.33,.10,.016)*energy.z*vent;
        #elif defined(ART_MG)
          if(q.y< -34.){
            float stripe=abs(q.y+56.);
            if(stripe<1.6||abs(q.y+66.)<.6)outgoingLight=mix(outgoingLight,vec3(.42,.81,.028),.72);
            outgoingLight+=vec3(.16,.20,.036)*energy.w*(.5+.5*cos(q.y*1.6+shine*8.));
          }
        #elif defined(ART_MT)
          if(z< -24.&&z> -86.&&q.y> -18.&&outgoingLight.r>.50&&outgoingLight.g>.33){
            float edge=abs(z+69.);
            if(edge<1.14||abs(edge-3.3)<.53)outgoingLight=mix(outgoingLight,vec3(1.,.44,.032),.82);
            if(abs(z+54.)<5.&&abs(q.x)<6.&&mod(z+q.x*.62,5.)<1.82)outgoingLight=mix(outgoingLight,vec3(1.,.98,.83),.86);
          }
        #elif defined(ART_RL)
          if(z>1.&&z<30.&&q.y>-.65){
            float b=abs(z-12.0);
            if(b<1.3||abs(b-3.)<.37)outgoingLight=mix(outgoingLight,vec3(.033,.035,.076),.88);
            if(b<.49&&mod(u,2.9)>.58)outgoingLight=mix(outgoingLight,vec3(.48,.46,.85),.92);
          }
        #endif
        outgoingLight=mix(outgoingLight,edgeJoin*`);
    };
    return ()=>glow.set(state.angle,state.charge,state.heat,state.spin);
  }

function createFocusOverlay(){
    const draw={RG:drawArisu,MG:drawNonomi,MT:drawHibiki,FT:drawMegu,GL:drawChise,RL:drawMisaki,SR:drawAru}[K];
    if(!draw||!hud)return null;
    const layer=document.createElement('canvas'),ctx=layer.getContext('2d');
    if(!ctx)return null;
    layer.className='student-focus';layer.setAttribute('aria-hidden','true');layer.hidden=true;hud.prepend(layer);
    const original=K==='SR'?document.getElementById('sniper-optic'):null;
    const state={w:1280,a:0,t:0,reduce:reduced,angle:0,heat:0,ready:0,ground:null};
    const projected=vec(),paintInk=accentInk(storyArt,state);
    const duration={RG:.29,MG:.365,MT:.265,FT:.245,GL:.31,RL:.28,SR:.14}[K];
    let progress=0;
    function reset(){
      layer.hidden=true;progress=state.a=state.angle=state.heat=0;state.ground=null;
      hud.classList.remove('individual-focus');original?.classList.remove('custom-scope');
    }
    function release(){reset();layer.remove()}
    function update(dt,api,age,re,load,mortar,flame){
      const active=G.player.enabled&&G.player.alive&&G.game.state==='playing'&&load<=0;
      const want=active&&G.input.ads;
      progress=clamp(progress+dt*(want?1/duration:-1/.185),0,1);
      const a=active?(K==='SR'?step(api.ads,.115,.72):step(progress,0,1)*(1-re)):0;
      const spin=api.spin,charge=api.charge;
      state.t=time;state.age=age;state.charge=charge;state.spin=spin;state.a=a;
      state.ready=mortar?.stage==='deploy'?step(mortar.pose.phase,mortarCues.deploy.from,mortarCues.deploy.to):mortar?.stage==='carry'?0:1;
      state.stage=mortar?.stage;state.progress=mortar?.pose?.phase||0;
      state.angle=(state.angle+dt*(.28+spin*6.8))%(PI*2);
      state.heat=mix(state.heat,flame>0?1:0,1-exp(-dt*(flame>0?8:12)));
      paintInk?.();
      if(a<=.001)return;
      const life=reduced?.20:1,pulse=life*exp(-age*13),bow=sin(PI*a)*life;
      const v=mount.position,r=mount.rotation;
      // Give large props room below the HUD, preserving the original grips and playback.
      switch(K){
        case 'RG':
          v.x+=a*.065;v.y-=a*(.070-.018*charge);v.z-=a*(.034-.021*charge+.013*pulse);
          r.z-=a*(.042+.028*charge);r.x+=a*(.038*pulse+.008*charge);
          break;
        case 'MG':
          v.x+=a*.050;v.y-=a*.054+.011*bow;v.z-=a*.031;
          r.z+=a*(.037+.0042*life*spin*sin(59*time));r.y-=a*.023;
          v.y+=life*a*spin*.0024*cos(46*time);
          break;
        case 'MT':
          v.x+=a*(.066+.022*state.ready);v.y-=a*(.026+.024*state.ready);v.z-=.048*a;
          r.z-=a*(.051+.031*state.ready);break;
        case 'FT':
          v.x+=a*(.017+.022*state.heat);v.y-=a*.034+.014*bow;
          v.z-=a*.015;r.z-=a*(.091+.026*state.heat);r.y+=a*.017*life*sin(4*time)*state.heat;
          break;
        case 'GL':
          v.x-=a*.036;v.y-=a*.041;v.z-=.022*bow;
          r.z+=.141*bow+.031*a;r.x+=a*(.063*pulse-.011);r.y-=.022*a;
          break;
        case 'RL':
          v.x+=a*.043;v.y-=a*.065;v.z-=a*(.039-.043*pulse);
          r.z-=.09*bow+.049*a;r.x+=.045*pulse*a;r.y-=.031*a;break;
      }
    }
    function landmark(point){
      projected.copy(point).project(G.camera);
      state.ground=projected.z<1&&projected.z>0&&abs(projected.x)<1&&abs(projected.y)<1?
        {x:projected.x*cam.aspect*360,y:-projected.y*360}:null;
    }
    function paintFrame(){
      const a=state.a,show=a>.006&&G.player.enabled&&G.player.alive&&G.game.state==='playing';
      layer.hidden=!show;
      hud.classList.toggle('individual-focus',show&&a>.38);
      original?.classList.toggle('custom-scope',show);
      if(!show)return;
      const w=720*cam.aspect,h=min(1080,max(520,G.renderer.domElement.height));
      const width=min(2560,Math.round(h*cam.aspect));
      if(layer.width!==width||layer.height!==h){layer.width=width;layer.height=h}
      state.w=w;state.ammo=G.weapon.ammo;state.mag=G.weapon.magSize;
      ctx.clearRect(0,0,width,h);ctx.save();
      ctx.setTransform(width/w,0,0,h/720,width*.5,h*.5);
      ctx.lineCap='round';ctx.lineJoin='round';ctx.globalAlpha=a;
      draw(ctx,state);ctx.restore();
    }
    return {reset,release,update,landmark,paintFrame};
  }
  const feedback=createFocusOverlay();
  for(const [root,a] of batches){
    const geo=new T.BufferGeometry();
    for(const [key,d,k] of [['position',a.p,3],['normal',a.n,3],['color',a.c,3],['coat',a.m,1]])geo.setAttribute(key,new T.Float32BufferAttribute(d,k));
    if(a.joint)geo.setAttribute('digit',new T.Float32BufferAttribute(a.joint,1));
    geo.setIndex(a.i);owned.add(geo);owned.add(paint);
    const mesh=new T.Mesh(geo,root.userData.fabric||paint);mesh.frustumCulled=false;root.add(mesh);
  }
  batches.clear();palettes.clear();

 const toOrigin=new T.Matrix4(),worldToRig=new T.Matrix4();
 const local=(o,v)=>v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(worldToRig);
 let strafe=0,carry=0,focusHold=0,drift=0,time=0,peek=0,look=0,scope=false,ready=0,zoom=0,stride=0,bob=0,lower=0;
 function reset(){feedback?.reset();sight?.reset();for(const f of figures)f.initial=false;strafe=carry=focusHold=drift=time=peek=look=ready=zoom=stride=bob=lower=0;scope=false;hud?.classList.remove('looking','busy')}
 function preview(){if(G.player.enabled&&G.player.alive&&!G.input.fire&&!G.input.ads&&G.weapon.state!=='reloading')peek=peek>0?0:2.84}
 function update(dt,api,reloadLeft,age,fired,land,hurt,shade,mortar,flameHeld){
   time+=dt;const camera=G.camera,p=G.player;
   const smooth=(x,y,s)=>mix(x,y,1-exp(-dt*s));
   cam.aspect=camera.aspect;cam.updateProjectionMatrix();outlineSize.value.set(.00287/cam.aspect,.00287);
   const z=step(api.ads,.009,.97),narrow=clamp(cam.aspect/1.52,.35,1);
   scope=K==='SR'&&api.ads>.72;
   const u=reloadLeft>0?clamp(1-reloadLeft/profile.reload,0,1):0;
   const re=K==='FT'?0:step(u,0,.146)*(1-step(u,.81,1));
   if(fired||G.input.fire||api.ads>.035||reloadLeft>0||!p.alive){peek=0;look=0}
   else if(p.sprinting)peek=min(peek,.31);
   peek=max(0,peek-dt);look=smooth(look,step(peek,0,.47),10);
   const xray=look*step(2.84-peek,0,.29);
   ready=smooth(ready,K==='MT'&&mortar?.stage!=='carry'?1:0,7);
   rig.root.updateMatrixWorld(true);
   worldToRig.copy(rig.root.matrixWorld).invert();
   if(rig.portraitCorrection)worldToRig.multiply(rig.portraitCorrection);
   local(rig.grip,P);local(rig.muzzle,tip);local(rig.head,head);local(L,hand);local(R,other);
   const [x,y,d,rx,ry]=sizes[K];
   const body=V.copy(P);
   let pitch=rx,yaw=ry,roll=-.036;
   let X=x,Y=y,Z=d;
   if(K==='MT'){
     const mp=mortar?.pose?.phase??0,st=mortar?.stage;
     const lift=st==='deploy'?step(mp,.001,.18)*(1-step(mp,.21,.45)):0;
     const reach=st==='attack'?step(mp,.105,.245)*(1-step(mp,.28,.454)):0;
     body.set(.092,.58,-.217);
     X=.19+.07*ready-.099*re-.044*reach;
     Y=-.166-.073*ready-.082*lift+.014*re;Z=-.786-.116*lift-.072*reach-.076*re;
     pitch=-.149-.024*ready-.035*lift;yaw=.084-.041*ready+.323*re;
   }else{
     // Preserve animation translation against a stationary reference. Only soften the widest arcs.
     Q.copy(home).sub(P).clampLength(0,.158);
     body.addScaledVector(Q,(K==='RL'?.28:K==='FT'?.34:.76)*(1-re));
     body.addScaledVector(raw.copy(hand).sub(P),.22);
     const [xx,yy,zz,pan]=reloadFrame;
     X=mix(x,xx,re);Y=mix(y,yy,re);Z=mix(d,zz,re);
     pitch=rx-.115*re;yaw=ry+pan*re;
     const focus=(sight||(feedback&&K!=='SR'))?0:z*(1-re),heavy=K==='RL'||K==='RG'||K==='MG';
     X=mix(X,heavy?.135:.029,focus);Y=mix(Y,y+(heavy?-.022:K==='SMG'?-.071:.004),focus);
     yaw=mix(yaw,heavy?.114:.036,focus);pitch=mix(pitch,heavy?rx*.82:rx*.48,focus);
     Z+=focus*(heavy?.013:K==='HG'?.005:.046);
     roll+=.036*focus;
   }
   if(K==='RG'){
     const arc=beat(u,.066,.15,.827,.944),float=beat(u,.21,.285,.391,.476);
     Y+=.024*arc+.034*float;Z-=.043*arc;X-=.016*arc;
     roll+=.049*arc-.081*float;
   }else if(K==='MT'){
     const lift=beat(u,.055,.27,.755,.948);
     X-=.081*lift;Y+=.074*lift;Z+=.107*lift;roll-=.081*lift;
   }
   const lateral=(p.vel?.x||0)*cos(p.yaw||0)-(p.vel?.z||0)*sin(p.yaw||0);
   const busy=G.input.fire||G.input.ads||api.ads>.04||reloadLeft>0||age<profile.fireTime+.16||api.charge>.01||flameHeld>0;
   const speed=min(9,p.speed||0);
   stride=(stride+dt*(1.8+speed*1.74))%(2*PI);
   strafe=smooth(strafe,clamp(lateral/5,-1,1),11);
   focusHold=smooth(focusHold,busy?1:0,busy?30:8);
   const precision=busy?1:focusHold;
   const motion=(reduced?.19:1)*(1-.8*z)*(1-.81*re)*(1-.88*xray);
   const sway=motion*(1-.59*precision);
   bob=smooth(bob,step(speed,.14,5.15)*(p.onGround?1:0),11);
   lower=smooth(lower,p.sprinting&&!busy?1:0,busy?27:8);
   carry=smooth(carry,p.crouching?1:0,9);
   drift=smooth(drift,clamp((p.vel?.y||0)*.1,-1,1),12);
   const sh=sin(stride),wh=cos(stride*2),sprint=lower*(1-.8*precision)*motion;
   X+=(.0028*sin(time*1.59)+(.012*sh-.008*strafe)*bob)*sway+.013*sprint;
   Y+=(.0027*cos(time*2.62)+.0073*wh*bob-.014*drift-.026*land)*sway-.043*sprint-.005*carry;
   Z+=.003*bob*sin(stride*2)*sway-.028*sprint;
   roll+=(.0085*sh*bob-.012*strafe)*sway-.05*sprint;
   pitch+=.055*sprint+(.007*drift+.003*wh*bob)*sway;
   yaw+=.053*sprint+.004*strafe*sway;
   X*=narrow;Z-=(1-narrow)*.24;
   if(K==='SMG'){
     const arc=step(2.84-peek,.83,1.73);
     yaw+=xray*mix(.966,-1.112,arc);
     X-=xray*(.106+.088*arc);
     pitch+=.21*xray;
   }else yaw+=xray*(.84+.18*sin(time*3));
   roll-=xray*.17;Y+=xray*.078;pitch-=xray*.12;Z-=xray*.125;
   mount.position.set(X,Y,Z);mount.rotation.set(pitch,yaw,roll,'YXZ');
   const liftAmount=sight?.align(dt,api,age,re,body,reloadLeft,fired)??z;
   feedback?.update(dt,api,age,re,reloadLeft,mortar,flameHeld);
   toOrigin.makeTranslation(-body.x,-body.y,-body.z);
   inv.matrix.multiplyMatrices(toOrigin,worldToRig);inv.matrixWorldNeedsUpdate=true;
   mount.updateMatrixWorld(true);
   endpoint.copy(tip).sub(body).applyQuaternion(mount.quaternion).add(mount.position);
   const scale=.9*Math.tan(camera.fov*PI/360)/Math.tan(cam.fov*PI/360)/max(.12,-endpoint.z);
   eye.set(endpoint.x*scale,endpoint.y*scale,-.9).applyQuaternion(camera.quaternion).add(camera.position);
   uniforms.shade.value=shade;uniforms.fade.value=G.render.post?.fade||0;uniforms.hurt.value=hurt;
   uniforms.shot.value=exp(-age*26)+api.charge*.55;
   const light=K==='RG'&&api.charge>0;
   flare.visible=!scope&&endpoint.z<-.1&&(age<.086||light)&&!xray;
   if(flare.visible){
     flare.position.copy(endpoint);
     flareMat.opacity=(reduced?.58:.91)*(sight?1-.53*liftAmount:feedback?1-.39*z:1)*(light?(.31+.52*api.charge):1-step(age,.013,.086));
     flareMat.rotation=light?time*2.3:api.shotsFired*1.93;
     const width=(light?.125+.212*api.charge:K==='SMG'||K==='HG'?.186:K==='MT'?.428:K==='RG'?.601:.305);
     flare.scale.setScalar(width*(sight?1-.35*liftAmount:1)*(light?1+.12*sin(time*23):.88+age*5.16));
   }
    dress(body,re,u,dt,mortar);
   if(hud){
     hud.classList.toggle('looking',liftAmount>.81);hud.classList.toggle('busy',look>.2||reloadLeft>0||!p.enabled);
     hud.style.setProperty('--splay',((4+api.spread*214)*(1-.65*z)).toFixed(1)+'px');hud.style.setProperty('--focus',z.toFixed(3))
   }
 }
 function render(){
   feedback?.paintFrame();
   if(!G.player.alive||G.game.state==='complete'||scope)return;
   sight?.display?.(G.weapon.ammo,G.weapon.magSize);
   const rr=G.renderer,old=rr.autoClear;rr.autoClear=false;rr.clearDepth();rr.render(scene,cam);rr.autoClear=old
 }
 function release(){feedback?.release();sight?.reset();for(const item of owned)item.dispose();scene.clear()}
 return {reset,preview,update,render,release,landmark:feedback?.landmark,origin:out=>out.copy(eye)};
}
