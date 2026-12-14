// Native full-body choreography for the cheer-squad mortar. The launch cue is the
// recoil beat just after the shell has disappeared into the top of the prop.
const mortarCues={
  deploy:{clip:'Normal_Attack_ReadyStart',seconds:.74,from:0,to:.82},
  ready:{clip:'Normal_Attack_ReadyIdle',seconds:1,from:0,to:1},
  attack:{clip:'Normal_Attack_Ing',seconds:1.44,from:.04,to:.95},
  pack:{clip:'Normal_Attack_ReadyEnd',seconds:.61,from:0,to:1}
};
const mortarRelease=.55;
function mortarPose(stage,time){
  const m=mortarCues[stage];if(!m)return null;
  const t=stage==='ready'?(time/m.seconds)%1:Math.min(time/m.seconds,1);
  return {clip:m.clip,phase:m.from+t*(m.to-m.from)};
}
function mortarPreview(t){
  t%=mortarCues.deploy.seconds+.30+mortarCues.attack.seconds+.18+mortarCues.pack.seconds+.45;
  for(const [stage,duration] of [['deploy',mortarCues.deploy.seconds],['ready',.30],['attack',mortarCues.attack.seconds],['ready',.18],['pack',mortarCues.pack.seconds]]){
    if(t<duration)return mortarPose(stage,t);t-=duration;
  }
  return {clip:'Normal_Idle',phase:null};
}
function createMortarSequence(){
  let stage='carry',time=0,pending=false,released=false;
  const enter=state=>{stage=state;time=0;};
  function reset(){enter('carry');pending=released=false;}
  return {reset,get stage(){return stage;},get pose(){return mortarPose(stage,time);},
    update(dt,{planted,press,aim,load}){
      if(!planted){reset();return false;}
      if(press&&stage!=='attack')pending=true;
      const wanted=aim||pending||load;
      if(stage==='carry'&&wanted)enter('deploy');
      if(stage==='pack'&&pending){enter('deploy');}
      time+=dt;
      if(stage==='deploy'&&time>=mortarCues.deploy.seconds)enter('ready');
      if(stage==='ready'){
        if(pending){pending=false;released=false;enter('attack');}
        else if(!wanted)enter('pack');
      }
      if(stage==='attack'){
        if(!released&&mortarPose(stage,time).phase>=mortarRelease){released=true;return true;}
        if(time>=mortarCues.attack.seconds)enter('ready');
      }
      if(stage==='pack'&&time>=mortarCues.pack.seconds)enter('carry');
      return false;
    }};
}

// Short procedural game cues. All go through Saltline's normal volume and pause mixer.
function studentSoundBank(){
  // envelope length, low tone, pitch sweep, thump decay, noise colour, noise decay, noise gain
  const voices={
    SG:[.45,52,144,9,.21,17,1.35], AR:[.14,105,158,33,.54,49,.91],
    SR:[.56,69,219,10,.45,24,1.08], HG:[.16,163,206,33,.78,44,.63],
    SMG:[.105,138,163,43,.60,60,.68], MG:[.18,64,150,27,.38,39,1.0],
    GL:[.31,81,137,15,.13,22,.56], RL:[.47,55,137,10,.23,12,.89],
    MT:[.40,62,105,12,.17,17,.66], RG:[.56,84,450,8,.19,17,.19],
    FT:[.24,43,32,18,.105,7,.98], spin:[.30,94,0,8,.12,10,.3],
    cycle:[.16,121,0,48,.63,39,.92]
  };
  const bank={};
  for(const [code,settings] of Object.entries(voices)){
    const [length,base,sweep,decay,color,hiss,noiseGain]=settings;
    bank['student_'+code]={sr:32000,n:2,peak:code==='FT'?.43:code==='cycle'?.50:.91,bus:'near',max:5,pri:8,
      gen(sr,rng){
        const tailed=!['spin','cycle','FT'].includes(code),tail=tailed?.2:0;
        const out=new Float32Array(Math.ceil((length+tail)*sr));let phase=0,noise=0;
        const dry=Math.ceil(length*sr);
        const seed=rng()*.035+.985;
        for(let i=0;i<dry;i++){
          const t=i/sr;
          noise+=(rng()*2-1-noise)*color;
          let hz=base+sweep*Math.exp(-t*29),amp=Math.exp(-t*decay);
          if(code==='spin'){hz=base*(1+3.2*t/length);amp=.43*Math.sin(Math.PI*t/length);}
          phase+=Math.PI*2*hz*seed/sr;
          const tone=(Math.sin(phase)+.21*Math.sin(phase*2.01))*(code==='FT'?.12:1)*amp;
          let body=tone+3*noiseGain*noise*Math.exp(-t*hiss);
          if(code==='SG')body+=.35*Math.sin(phase*.56)*Math.exp(-t*8);
          if(code==='MG')body*=.83+.17*Math.cos(88*t);
          if(code==='RG'){
            const chirp=2*Math.PI*(490*t+15*(1-Math.exp(-t*65)));
            body=.76*body+.48*Math.sin(chirp)*Math.exp(-t*16)+.34*Math.sin(2*Math.PI*96*t)*Math.exp(-t*8);
            body+=.19*Math.sin(2*Math.PI*739*t)*Math.sin(Math.PI*Math.min(1,t/.12)/2)*Math.exp(-t*7);
          }
          if(code==='cycle')body*=t<.045?.62:Math.exp(-Math.abs(t-.083)*55)+.2;
          if(tailed){
            body+=(rng()*2-1)*.85*Math.exp(-t*900);                 // mechanical crack
            body+=.55*Math.sin(2*Math.PI*(48+30*Math.exp(-t*40))*t)*Math.exp(-t*(decay*.6+6)); // sub thump
          }
          out[i]=Math.tanh(body*1.08)*Math.min(1,t*1100)*Math.min(1,(length-t)*50);
        }
        if(tailed){
          // harbor slap-back: two low-passed reflections off the containers
          let lp=0;const d1=Math.floor(sr*.071),d2=Math.floor(sr*.137);
          for(let i=0;i<out.length;i++){
            const a=i>=d1?out[i-d1]:0,b=i>=d2?out[i-d2]:0;
            lp+=((a*.24+b*.12)-lp)*.32;out[i]+=lp;
          }
          for(let i=out.length-Math.floor(sr*.03);i<out.length;i++)out[i]*=(out.length-i)/(sr*.03);
        }
        return out;
      }};
  }
  bank.student_orb_contact={sr:24000,n:1,peak:.64,bus:'world',max:4,pri:5,gen(sr){
    const out=new Float32Array(Math.ceil(sr*.23));
    for(let i=0;i<out.length;i++){
      const t=i/sr,phase=2*Math.PI*(285*t+5*(1-Math.exp(-t*40)));
      out[i]=(Math.sin(phase)*Math.exp(-t*27)+.34*Math.sin(phase*2.58)*Math.exp(-t*20))*Math.min(1,t*420);
    }
    return out;
  }};
  bank.student_charge={sr:24000,n:1,loop:1,peak:.72,bus:'near',gen(sr){
    const out=new Float32Array(sr/2);
    for(let i=0;i<out.length;i++){
      const t=2*Math.PI*i/sr;
      out[i]=.56*Math.sin(132*t)+.24*Math.sin(264*t)+.14*Math.sin(396*t+.35*Math.sin(4*t))+.06*Math.sin(660*t);
    }
    return out;
  }};
  return bank;
}

const studentLoadouts=[
  {key:'Hoshino',short:'星野',name:'小鸟游星野',school:'阿拜多斯 · 对策委员会',code:'SG',kind:'霰弹枪',weapon:'荷鲁斯之眼',mode:'扇面散射',
    desc:'点按打出七枚散弹。枪身抬起、准星张开，随后是回位声。准星旁会显示这一发有几枚命中。',mag:7,reserve:70,damage:14,pellets:7,gap:.74,fireTime:.53,reload:1.9,spread:.088,focus:.68,range:45,kick:.084,flash:0xffc15e,colors:['#ffc79c','#fff0c9','#ffd15f']},
  {key:'Shiroko',short:'白子',name:'砂狼白子',school:'阿拜多斯 · 对策委员会',code:'AR',kind:'突击步枪',weapon:'白子特制突击步枪',mode:'连续射击',
    desc:'按住连发，松手后准星收拢。瞄准时视野拉近，按 X 检视装备。',mag:30,reserve:180,damage:23,auto:true,gap:.115,fireTime:.16,reload:1.65,spread:.014,focus:.33,range:140,kick:.007,flash:0x9ce8ff,colors:['#8bd9ec','#d9f4fa','#a0e7f8']},
  {key:'Aru',short:'阿露',name:'陆八魔阿露',school:'格黑娜 · 便利屋 68',code:'SR',kind:'狙击步枪',weapon:'酒红色的优雅',mode:'第一人称镜瞄',
    desc:'按住瞄准，切进第一人称圆镜。镜心单发伤害高，镜内击发后会短暂上扬，再落回目标。',mag:5,reserve:40,damage:92,gap:1.08,fireTime:.7,reload:2.2,spread:.038,focus:.015,range:290,kick:.052,flash:0xff9ba9,colors:['#eda9bd','#ffe0dc','#ffaebe']},
  {key:'Akane',short:'茜',name:'室笠茜',school:'千年科学学园 · C&C',code:'HG',kind:'手枪',weapon:'安静的解决方案',mode:'节奏点射',
    desc:'每次点按击发一次。准星回收快、换弹短，适合边走边连续点射。',mag:12,reserve:96,damage:32,gap:.22,fireTime:.2,reload:.95,spread:.018,focus:.36,range:80,kick:.017,flash:0xffd892,colors:['#c6b3df','#f7eafa','#e3c2ef']},
  {key:'Yuuka',short:'优香',name:'早濑优香',school:'千年科学学园 · 研讨会',code:'SMG',kind:'冲锋枪',weapon:'逻辑与理性',mode:'持续连射',
    desc:'按住即可连射。近处转火轻巧，距离一远弹点就会分开。',mag:40,reserve:240,damage:13,auto:true,gap:.07,fireTime:.13,reload:1.4,spread:.048,focus:.62,range:64,kick:.006,flash:0xa7abff,colors:['#acb4e9','#eceafb','#c6bdf5']},
  {key:'Nonomi',short:'野宫',name:'十六夜野宫',school:'阿拜多斯 · 对策委员会',code:'MG',kind:'机枪',weapon:'迷你 No.5',mode:'预转连射',
    desc:'按住先让转轮提速，再进入密集连射。轻放片刻能保留部分转速，大弹匣适合持续扫过机械群。',mag:72,reserve:288,damage:16,auto:true,gap:.066,fireTime:.13,reload:2.85,spread:.032,focus:.54,range:120,kick:.009,flash:0xffdf80,colors:['#b7dbc1','#eaf6d6','#c4e7a2']},
  {key:'Chise',short:'千世',name:'和乐千世',school:'百鬼夜行 · 阴阳部',code:'GL',kind:'榴弹发射器',weapon:'575 式榴弹发射器',mode:'抛射爆破',
    desc:'点按抛出一枚青色榴弹，沿弯曲弹道飞行，在碰到机械或场景时爆开。',mag:5,reserve:35,damage:74,gap:.78,fireTime:.48,reload:1.95,spread:.019,focus:.65,range:75,kick:.038,flash:0x7aeedb,colors:['#a8dae4','#e7f6f8','#9ce9dc']},
  {key:'Misaki',short:'美咲',name:'戒野美咲',school:'阿里乌斯 · 小队',code:'RL',kind:'火箭发射器',weapon:'神圣掠夺者',mode:'直航爆破',
    desc:'点按发射一枚带尾迹的火箭。弹体直线飞行，命中时形成比榴弹更大的冲击圈。',mag:1,reserve:18,damage:126,gap:1.04,fireTime:.62,reload:1.65,spread:.011,focus:.5,range:145,kick:.057,flash:0xff9766,colors:['#a8bcc4','#ebf0e9','#f5bc91']},
  {key:'Hibiki',short:'响',name:'猫冢响（应援团）',school:'千年科学学园 · 工程部',code:'MT',kind:'迫击炮',weapon:'华丽之光',mode:'落点标记',
    desc:'停稳后点按射击，响会跪下架设并发射。按住瞄准可提前架好，金环标出落点。发射前移动或起跳可取消。',mag:1,reserve:20,damage:148,gap:.85,fireTime:.66,reload:1.85,spread:.02,focus:.55,range:70,kick:.034,flash:0xffdc63,colors:['#e0c392','#fff2cb','#f6d46f']},
  {key:'Arisu',short:'爱丽丝',name:'天童爱丽丝',school:'千年科学学园 · 游戏开发部',code:'RG',kind:'轨道炮',weapon:'光之剑 · 超新星',mode:'蓄力光球',
    desc:'按住攻击，青蓝光球会在炮口逐渐变大。松手后，光球沿直线飞出，可贯穿沿途的对手，碰到掩体时碎开。蓄力越满，弹体越大、伤害越高。',mag:4,reserve:32,damage:112,gap:.64,fireTime:.55,reload:2.15,spread:.009,focus:.25,range:180,kick:.044,flash:0x84eaff,colors:['#9ccfe9','#e5f3ff','#86e2ec']},
  {key:'Megu',short:'惠久',name:'下仓惠久',school:'格黑娜 · 温泉开发部',code:'FT',kind:'火焰喷射器',weapon:'岩浆之力！',mode:'持续扇面',
    desc:'按住喷出橙红火流，同时灼烧近处扇面内的机械。短射程、大覆盖，松手火流立即收束。',mag:60,reserve:240,damage:10,auto:true,gap:.105,fireTime:.2,reload:2.1,spread:.11,focus:.83,range:11,kick:.003,flash:0xff864a,colors:['#f2ab8f','#ffe7ca','#ffba79']}
];
for(const profile of studentLoadouts)profile.pellets??=1;
