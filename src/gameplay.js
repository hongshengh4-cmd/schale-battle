function createStudentWeapon(G, academy, remote=false,actorStage=null) {
  const T=G.THREE, group=new T.Group(), actors=new T.Group(), stage=remote?null:new T.Scene();
  if(stage)stage.add(actors);
  group.name='学员与装备';group.visible=false;G.scene.add(group);
  const pos=new T.Vector3(), direction=new T.Vector3(), aim=new T.Vector3();
  const muzzle=new T.Vector3(), ray=new T.Vector3(), offset=new T.Vector3();
  const right=new T.Vector3(), up=new T.Vector3();
  const effects=createTrainingEffects(G,remote,stage||actorStage), landing=new T.Vector3();
  const down=new T.Vector3(0,-1,0);
  const optic=document.getElementById('sniper-optic'), cycle=document.getElementById('weapon-cycle');
  const meter=cycle.querySelector('i'), caption=cycle.querySelector('span'), recoilMark=document.getElementById('shotgun-mark');
  const clamp=T.MathUtils.clamp;
  const groundShadow=studentContactShadow(T);group.add(groundShadow);
  let view=null;
  const inEye=()=>!remote&&!!profile&&academy.eyeView;
  const streak=new T.Vector3();
  function firstView(){if(!view)view=createPortView(G,rig,profile);return view;}

  let rig=null, profile=null, cooldown=0, reloadLeft=0, held=false;
  let runTime=0,shotPose=0, audioClock=0, active=false;
  let age=10,charge=0,spin=0,bloom=0,firstPerson=false,cycleText='',railPower=0;
  const mortar=createMortarSequence();
  let braceHint=0,flameHeld=0,flameOut=0,turn=0,landingTime=-1,airborne=false,airPhase=0,followY=null;
  // 升级版：程序化动作层
  let leanX=0,bankZ=0,upperRoll=0,recoilPulse=0,hurtPulse=0,hurtSign=1,lastHealth=null,landPulse=0,airTime=0,turnRate=0;
  const recoilPitch={AR:.05,SMG:.034,HG:.09,MG:.028,SR:.17,GL:.12,RL:.15,RG:.13,SG:0,FT:0,MT:0};
  const hurtEdge=remote?null:(()=>{const el=document.createElement('div');el.id='hurt-edge';document.getElementById('app').appendChild(el);return el;})();
  function setMeter(label,value=0){
    if(remote)return;
    cycle.hidden=!label;
    if(label!==cycleText){caption.textContent=label;cycleText=label;}
    if(label)meter.style.transform='scaleX('+clamp(value,0,1).toFixed(3)+')';
  }
  function closeSights(){
    firstPerson=false;effects.aimMarker(landing,false);effects.charging(null);
    if(remote)return;
    optic.hidden=true;recoilMark.hidden=true;
    document.body.classList.remove('in-scope','using-shotgun');
    setMeter('');
  }
  G.events.on('game:state',({state})=>{
    if(state!=='playing'){closeSights();held=false;charge=spin=flameHeld=flameOut=0;mortar.reset();}
  });
  let shade=0, shadeTarget=0, nextLightCheck=0;
  const api={
    name:'',magSize:0,ammo:0,reserve:0,ads:0,spread:.015,state:'idle',damage:0,
    root:group,shotsFired:0,raysFired:0,lastPattern:0,
    get rig(){return rig;},get profile(){return profile;},
    get eyeView(){return inEye();},
    examine(){if(active&&inEye())firstView().preview();},
    changeView(){if(inEye())firstView().reset();},
    get actorGroup(){return actors;},get actorStage(){return stage;},
    get scoped(){return firstPerson;},get charge(){return charge;},get spin(){return spin;},
    equip(next,data){
      if(view&&rig!==next){view.release();view=null;}
      if(rig)rig.root.removeFromParent();
      rig=next;profile=data;
      actors.add(rig.root);group.visible=active;rig.root.visible=true;
      rig.root.rotation.set(0,0,0);rig.root.rotation.order='YXZ';rig.root.position.set(0,0,0);
      rig.prepareSurface.rim?.(data.colors[2],.3);
      this.magSize=data.mag;this.name=data.weapon+' · '+data.kind;this.damage=data.damage;
      this.reset();
    },
    reset(){
      if(!profile)return;
      this.ammo=profile.mag;this.reserve=profile.reserve;this.ads=0;this.spread=profile.spread;
      this.state='idle';this.shotsFired=0;this.raysFired=0;
      cooldown=reloadLeft=shotPose=runTime=0;held=false;audioClock=3;
      age=10;charge=spin=bloom=railPower=0;effects.clear();closeSights();
      mortar.reset();braceHint=flameHeld=flameOut=turn=airPhase=0;landingTime=-1;airborne=false;followY=null;rig.root.rotation.y=0;
      shade=shadeTarget=nextLightCheck=0;rig.reset();group.visible=active;
      leanX=bankZ=upperRoll=recoilPulse=hurtPulse=landPulse=airTime=turnRate=0;lastHealth=null;
      rig.root.rotation.x=rig.root.rotation.z=0;rig.prepareSurface.flash?.(0);
      if(inEye())firstView().reset();
    },
    clearProjectiles(){effects.clear();},
    releaseSeat(){if(remote){rig?.root.removeFromParent();rig=null;profile=null;}},
    setVisible(value){active=!!value;actors.visible=active;group.visible=active&&!!rig;if(!active){effects.clear();closeSights();}},
    prepareActor(depth,cam){
      effects.prepare(G.renderer,depth,G.render.post);
      if(active&&rig?.root.visible&&rig.root.parent===actors){
        const energy=profile.code==='RG'?Math.max(charge*.9,railPower*Math.exp(-age*12)*1.45):0;
        rig.prepareSurface(G.renderer,depth,G.render.post,cam,G.render.sunDir,shade,energy,energy?this.muzzleWorld(pos):null);
      }
    },
    drawActor(depth=null){
      if(!active||!stage)return;
      this.prepareActor(depth,G.camera);
      if(academy.duel?.active)academy.duel.prepare(depth,G.camera);
      if(depth)G.renderer.clearDepth();
      G.renderer.render(stage,G.camera);
      if(inEye()&&view)view.render();
    },
    addAmmo(count){this.reserve+=Math.max(0,Math.floor(count));},
    muzzleWorld(target=new T.Vector3()){return rig?rig.muzzle.getWorldPosition(target):target.copy(G.player.eye);},
    reloadNow(){
      if(!profile||!G.player.alive||reloadLeft>0||!this.reserve||this.ammo>=this.magSize)return false;
      if(profile.code==='MT'&&(!G.player.onGround||G.player.speed>.24||mortar.stage!=='ready'))return false;
      reloadLeft=profile.reload;charge=spin=0;this.state='reloading';closeSights();
      G.events.emit('weapon:reload',{phase:'start',empty:this.ammo===0,near:inEye()});
      return true;
    },
    update(dt){
      const player=G.player, input=G.input;
      if(!rig||!active)return;
      nextLightCheck-=dt;
      if(nextLightCheck<=0){
        shadeTarget=G.physics.raycast(player.eye,G.render.sunDir,36)?1:0;nextLightCheck=.22;
      }
      shade+=(shadeTarget-shade)*(1-Math.exp(-dt*6));
      if(lastHealth!==null&&player.alive&&player.health<lastHealth-.5){
        hurtPulse=Math.min(1,hurtPulse+.55+(lastHealth-player.health)/60);hurtSign=G.rng()<.5?-1:1;
      }
      lastHealth=player.health;
      hurtPulse*=Math.exp(-dt*8.5);recoilPulse*=Math.exp(-dt*15);landPulse*=Math.exp(-dt*6.5);
      rig.prepareSurface.flash?.(hurtPulse*hurtPulse*1.2);
      if(hurtEdge)hurtEdge.style.opacity=(enabledFlag()?Math.min(.9,hurtPulse*1.1):0).toFixed(3);
      const remainder=cooldown>0?Math.max(0,dt-cooldown):0;
      cooldown=Math.max(0,cooldown-dt);shotPose=Math.max(0,shotPose-dt);audioClock+=dt;
      const enabled=player.enabled&&player.alive&&G.game.state==='playing';
      const fire=enabled&&input.fire, pressed=enabled&&(input.pressed('fire')||(fire&&!held));
      const released=held&&!fire, code=profile.code, free=reloadLeft<=0&&this.ammo>0&&enabled;
      const planted=enabled&&player.onGround&&player.speed<=.24;
      braceHint=Math.max(0,braceHint-dt);
      if(code==='MT'&&!planted){reloadLeft=0;if(pressed)braceHint=.8;}
      held=fire;
      const oldAge=age;age+=dt;
      bloom=Math.max(0,bloom-dt*(code==='AR'?2.15:3.8));
      if(code==='SG'&&oldAge<.50&&age>=.50&&enabled){
        G.audio.play('student_cycle',{gain:.67});
        G.fx.shell(rig.grip.getWorldPosition(pos),ray.set(1.4,1.8,.25).applyQuaternion(group.quaternion));
      }
      if(code==='SR'&&oldAge<.54&&age>=.54&&enabled){
        G.audio.play('reload_bolt',{gain:.52,pitch:.82});
        G.fx.shell?.(rig.grip.getWorldPosition(pos),ray.set(1.2,1.9,.3).applyQuaternion(group.quaternion));
      }
      this.ads+=(Number(enabled&&input.ads&&reloadLeft<=0)-this.ads)*(1-Math.exp(-dt*16));
      this.spread=profile.spread*T.MathUtils.lerp(1,profile.focus,this.ads)*(1+bloom)*(player.onGround?1:1.35);
      if(enabled&&input.pressed('reload'))this.reloadNow();
      if(reloadLeft>0){
        const prior=reloadLeft;
        reloadLeft-=dt;
        if(inEye())playStudentCues(G,profile,prior,reloadLeft);
        if(reloadLeft<=0){
          reloadLeft=0;const fill=Math.min(this.magSize-this.ammo,this.reserve);
          this.ammo+=fill;this.reserve-=fill;this.state='idle';
          if(!inEye())G.events.emit('weapon:reload',{phase:'magin',empty:false});
          G.events.emit('weapon:reload',{phase:'done'});
        }
      }
      let trigger=profile.auto?(fire||pressed):pressed;
      if(code==='MG'){
        if(pressed&&free&&spin<.15)G.audio.play('student_spin',{gain:.5,pitch:1.05});
        spin=clamp(spin+(free&&fire?dt/.40:-dt/.56),0,1);
        trigger=fire&&spin>=.995;
      }
      if(code==='RG'){
        if(!free||input.cancelledFire)charge=0;
        if(pressed&&free&&cooldown<=0&&!input.cancelledFire)charge=.04;
        if(fire&&charge>0)charge=Math.min(1,charge+dt/.82);
        trigger=enabled&&charge>0&&(released||(pressed&&!fire));
        if(trigger){railPower=charge;charge=0;}
      }
      if(code==='MT'){
        trigger=mortar.update(dt,{planted,press:pressed&&free&&cooldown<=0,aim:enabled&&input.ads,
          load:reloadLeft>0||(this.ammo===0&&this.reserve>0)});
      }
      if(code==='FT'){
        if(free&&(fire||pressed)){flameHeld+=dt;flameOut=0;}
        else{
          if(flameHeld>0)flameOut=.34;
          flameHeld=0;flameOut=Math.max(0,flameOut-dt);
        }
      }
      const fired=trigger&&cooldown<=0&&reloadLeft<=0&&this.ammo>0;
      if(fired)recoilPulse=1;
      if(fired){
        cooldown=profile.gap-(profile.auto&&!pressed?remainder:0);shotPose=profile.fireTime;age=0;
        if(code==='SG')bloom=1.1;
        if(code==='AR'||code==='SMG')bloom=Math.min(1.45,bloom+(code==='AR'?.37:.36));
      }
      if(enabled&&this.ammo===0&&this.reserve===0&&academy.duel?.active)this.addAmmo(this.magSize);
      if(enabled&&this.ammo===0&&reloadLeft===0&&cooldown<=0)this.reloadNow();
      group.position.copy(player.pos);group.rotation.y=player.yaw;
      actors.position.copy(group.position);actors.quaternion.copy(group.quaternion);actors.updateMatrixWorld();
      const kick=code==='SG'?Math.exp(-10*age):0;
      const settle=code==='SG'?Math.exp(-Math.pow((age-.45)/.084,2)):0;
      rig.root.position.z=.19*kick-.028*settle+.07*recoilPulse*(recoilPitch[code]||0)/.1;
      const clearance=animateActor(dt,enabled,fired,kick,settle);
      groundShadow.visible=clearance!==null&&!inEye();
      if(groundShadow.visible){
        groundShadow.position.y=.016-clearance;
        groundShadow.scale.setScalar(1+.17*clearance);
        groundShadow.material.opacity=1-T.MathUtils.smoothstep(clearance,0,1.4);
      }
      this.state=reloadLeft>0?'reloading':shotPose>0?'firing':'idle';
      const cam=G.camera;
      if(remote){
        firstPerson=false;rig.root.visible=true;cam.position.copy(player.eye);
      }else if(inEye()){
        firstPerson=true;
        cam.position.copy(player.eye);rig.root.visible=false;
        if(code==='SR'){
          const normal=Number(G.params.fov)||player.baseFov;
          cam.fov=T.MathUtils.lerp(normal,22,this.ads);cam.updateProjectionMatrix();
        }
        optic.hidden=!enabled||code!=='SR'||reloadLeft>0||this.ads<.12;
        if(!optic.hidden)optic.style.opacity=T.MathUtils.smoothstep(this.ads,.12,.77).toFixed(3);
        document.body.classList.toggle('in-scope',!optic.hidden&&this.ads>.39);
        if(code==='SG')cam.rotateZ(-.013*kick+.005*settle);
      }else{
        // The movement controller supplies the eye pose every tick. Only the camera orbits.
        const sight=code==='SR'?T.MathUtils.smoothstep(this.ads,.06,.76):0;
        offset.set(.88-.41*this.ads,.20-.08*this.ads,3.05-1.60*this.ads+.31*kick).multiplyScalar(1-sight).applyQuaternion(cam.quaternion);
        if(followY===null||(!airborne&&landingTime<0))followY=player.eye.y;
        else followY+=(player.eye.y-followY)*(1-Math.exp(-dt*18));
        offset.y+=clamp(followY-player.eye.y,-.18,.13)*(1-sight);
        offset.y-=.075*landPulse*(1-sight);
        const length=offset.length();offset.normalize();
        const wall=length>.001?G.physics.raycast(player.eye,offset,length+.14):null;
        const distance=wall?Math.min(length,Math.max(.025,wall.dist-.15)):length;
        cam.position.copy(player.eye).addScaledVector(offset,distance);
        firstPerson=enabled&&code==='SR'&&input.ads&&reloadLeft<=0&&sight>=.999;
        rig.root.visible=distance>.46&&!firstPerson;
        if(code==='SR'){
          const normal=Number(G.params.fov)||player.baseFov;
          cam.fov=T.MathUtils.lerp(normal,22,this.ads);cam.updateProjectionMatrix();
        }
        optic.hidden=!enabled||code!=='SR'||reloadLeft>0||this.ads<.12;
        if(!optic.hidden)optic.style.opacity=T.MathUtils.smoothstep(this.ads,.12,.77).toFixed(3);
        document.body.classList.toggle('in-scope',!optic.hidden&&this.ads>.39);
        if(code==='SG')cam.rotateZ(-.013*kick+.005*settle);
      }
      cam.updateMatrixWorld(true);
      if(inEye())firstView().update(dt,this,reloadLeft,age,fired,landPulse,hurtPulse,shade,mortar,flameHeld);
      if(code==='MT'){
        cam.getWorldDirection(direction);effects.mark(cam,player.eye,direction,profile.range,landing);
        if(inEye())view?.landmark?.(landing);
        effects.aimMarker(landing,enabled&&(input.ads||mortar.stage==='attack'||mortar.stage==='deploy')&&reloadLeft<=0);
      }
      effects.update(dt);
      const spraying=enabled&&code==='FT'&&flameHeld>0;
      const aimingOrb=enabled&&code==='RG'&&(charge>0||fired||shotPose>0||this.ads>.35);
      if(fired||spraying||aimingOrb||(enabled&&code==='FT'&&this.ads>.35)){
        sightTarget();
        if(!inEye()&&(code==='FT'||aimingOrb))rig.faceEmitterAt(aim);
        if(code==='RG'&&charge>0&&inEye())effects.charging(null);
        if(code==='RG'&&charge>0&&!inEye()){
          this.muzzleWorld(muzzle);resolveMuzzle();effects.charging(muzzle,charge,ray.subVectors(aim,muzzle).normalize());
        }
        if(spraying){
          if(inEye())view.origin(muzzle);else this.muzzleWorld(muzzle);
          resolveMuzzle();
          direction.subVectors(aim,muzzle).normalize();effects.stream(muzzle,direction,dt);
        }
        if(fired)shoot();
      }
      if(code==='RG'&&!charge)effects.charging(null);
      if(!spraying&&code==='FT')effects.stream(null);
      if(remote)return;
      recoilMark.hidden=!(enabled&&code==='SG'&&reloadLeft<=0);
      document.body.classList.toggle('using-shotgun',!recoilMark.hidden);
      if(!recoilMark.hidden){
        recoilMark.style.setProperty('--opening',(.88+kick*.82-this.ads*.20).toFixed(3));
        if(age>.46)delete recoilMark.dataset.hits;
      }
      if(!enabled)setMeter('');
      else if(reloadLeft>0)setMeter('装填中',1-reloadLeft/profile.reload);
      else if(code==='MT'&&(braceHint>0||(input.ads&&!planted)))setMeter('停稳后架设',0);
      else if(code==='MT'&&mortar.stage==='deploy')setMeter('架设中',mortar.pose.phase/.82);
      else if(code==='MT'&&mortar.stage==='attack'&&mortar.pose.phase<mortarRelease)setMeter('准备发射',mortar.pose.phase/mortarRelease);
      else if(code==='RG'&&charge>0)setMeter(charge>=1?'充能完成 · 松开发射':'光球蓄能',charge);
      else if(code==='MG'&&spin>0)setMeter(!fire?'转轮减速':spin>=.995?'转速稳定':'转轮提速',spin);
      else if((code==='SG'||code==='SR')&&cooldown>.015)setMeter(code==='SG'?'回位':'待击',1-cooldown/profile.gap);
      else setMeter('');
    }
  };
  function animateActor(dt,enabled,fired,kick,settle){
    const p=G.player,code=profile.code,moving=p.speed>.32;
    const busy=reloadLeft>0||shotPose>0||charge>0||spin>.05||api.ads>.15;
    const travel=Math.atan2(-p.vel.x,-p.vel.z)-p.yaw;
    const facing=moving&&!busy?travel:0;
    const diff=Math.atan2(Math.sin(facing-turn),Math.cos(facing-turn));
    const turnStep=diff*(1-Math.exp(-dt*(busy?22:14)));
    turn+=turnStep;rig.root.rotation.y=turn;
    turnRate+=((dt>0?turnStep/dt:0)-turnRate)*(1-Math.exp(-dt*10));
    // lean into running and bank into turns, in the character's own frame
    {
      const ang=p.yaw+turn,fx=-Math.sin(ang),fz=-Math.cos(ang),rx=Math.cos(ang),rz=-Math.sin(ang);
      const fwd=p.vel.x*fx+p.vel.z*fz,lat=p.vel.x*rx+p.vel.z*rz,grounded=p.onGround&&p.alive;
      const leanT=grounded?clamp(fwd/7,-.5,1)*(p.sprinting?.12:.075)+.09*landPulse:0;
      const bankT=grounded&&moving?clamp(-lat/7,-1,1)*.075+clamp(turnRate*.028,-.09,.09):0;
      const k=1-Math.exp(-dt*7);
      leanX+=(leanT-leanX)*k;bankZ+=(bankT-bankZ)*k;
      upperRoll+=((busy&&moving?clamp(-lat/7,-1,1)*.07:0)-upperRoll)*k;
      rig.root.rotation.x=-leanX+.05*hurtPulse;rig.root.rotation.z=bankZ+.05*hurtPulse*hurtSign;
    }
    let jumpPhase=null,floorGap=null;
    if(!p.alive){airborne=false;landingTime=-1;airPhase=0;airTime=0;}
    else if(!p.onGround){
      airTime+=dt;
      const gravity=p.tuning.gravity,lift=Math.sqrt(2*gravity*p.tuning.jumpApex);
      const below=G.physics.raycast(p.pos,down,1.4);
      let t=clamp(.5-p.vel.y/(2*lift),0,1);
      if(below){
        floorGap=below.dist;
        if(p.vel.y<0){
          const remaining=(Math.sqrt(p.vel.y*p.vel.y+2*gravity*floorGap)+p.vel.y)/gravity;
          t=Math.max(t,1-remaining/(2*lift/gravity));
        }
      }
      airPhase=Math.max(airborne?airPhase:0,jumpContact*t);
      jumpPhase=airPhase;airborne=true;landingTime=-1;
    }else{
      if(airborne){
        landingTime=0;airborne=false;airPhase=0;
        if(airTime>.18){landPulse=clamp(airTime/.75,.35,1);effects.landDust(p.pos,landPulse);}
        airTime=0;
      }
      if(landingTime>=0){
        jumpPhase=jumpContact+(1-jumpContact)*Math.min(1,landingTime/jumpRecovery);
        landingTime+=dt;if(landingTime>jumpRecovery)landingTime=-1;
      }
      if(jumpPhase!==null||moving)floorGap=0;
    }
    const kneel=rig.clips.has('Kneel_Idle')?'Kneel_Idle':'Stand_Idle';
    const jumping=jumpPhase!==null&&jumpPhase<jumpRelease;
    let legs=jumping?'Harbor_Jump':moving?'Move_Ing':p.crouching&&rig.clips.has(kneel)?kneel:'Normal_Idle';
    let arms=legs,armRate=1,phase=null;
    if(reloadLeft>0){
      arms='Normal_Reload';armRate=rig.clips.get(arms).duration/profile.reload;
    }else if(code==='MT'&&mortar.pose){
      const cue=mortar.pose;arms=legs=cue.clip;phase=cue.phase;
    }else if(code==='FT'&&(flameHeld>0||flameOut>0)){
      arms=flameOut>0?'Normal_Attack_End':flameHeld<.22?'Normal_Attack_Start':'Normal_Attack_Ing';
      if(arms!=='Normal_Attack_Ing')armRate=rig.clips.get(arms).duration/(flameOut>0?.34:.22);
    }else if(shotPose>0&&code!=='MT'&&code!=='FT'){
      arms='Normal_Attack_Ing';armRate=rig.clips.get(arms).duration/profile.fireTime;
    }else if(api.ads>.35&&p.onGround&&code!=='MT')arms='Normal_Idle';
    if(inEye()&&p.alive){
      if(code==='MT'&&!mortar.pose&&reloadLeft<=0)arms='Normal_Idle';
      if(reloadLeft>0){phase=1-reloadLeft/profile.reload;runTime=0;}
      else if(code!=='MT'&&!(code==='FT'&&(flameHeld>0||flameOut>0))){
        arms='Normal_Attack_Ing';
        if(code==='RG'&&charge>0)phase=.34*charge;
        else if(shotPose>0&&code!=='FT'){
          if(profile.auto){
            const span=rig.clips.get(arms).duration;
            phase=runTime/span%1;
            if(G.input.fire)runTime+=dt;
            else runTime=span*Math.min(.999,phase+(1-phase)*Math.min(1,dt/(shotPose+.0001)));
          }else {
            const start=code==='RG'?.34*railPower:0;
            phase=Math.min(.999,start+(1-start)*age/profile.fireTime);
          }
        }else {phase=0;runTime=0;}
      }
    }
    if(!jumping&&!moving&&p.onGround&&arms!==legs&&(!p.crouching||code==='MT'))legs=arms;
    if(!p.alive)arms=legs='Vital_Death';
    else if((G.game.state==='complete'||academy.duel?.winning(G))&&rig.clips.has('Victory_End'))arms=legs='Victory_End';
    const backwards=busy&&Math.cos(travel)<-.65;
    const gait=(p.sprinting?1.35:1)*(backwards?-1:1);
    const legRate=legs==='Move_Ing'?gait:arms===legs?armRate:1;
    const idle=!moving&&!busy&&p.onGround&&p.alive;
    let extra=.10*hurtPulse;
    if(code!=='MT'){
      extra+=recoilPulse*(recoilPitch[code]||0);
      if(code==='MG'&&shotPose>0)extra+=.012*Math.sin(G.time.t*58);
      if(code==='FT'&&flameHeld>0)extra+=.008*Math.sin(G.time.t*41);
      if(idle)extra+=.013*Math.sin(G.time.t*1.7);
    }
    rig.pose(legs,arms,dt,{legRate,armRate,jumpPhase,eyeUpper:inEye()?arms:null,alignUpper:p.alive&&(inEye()||/^Normal_(Attack|Reload)/.test(arms)||api.ads>.15),clipPhase:phase,floorGap,
      restart:!inEye()&&fired&&code!=='FT'&&code!=='MT',pitch:inEye()?0:(enabled&&code!=='MT'?p.pitch+.28*kick-.08*settle:0)+(p.alive?extra:0),
      roll:!inEye()&&p.alive&&code!=='MT'?upperRoll+.14*hurtPulse*hurtSign:0});
    return p.onGround?0:floorGap;
  }
  function enabledFlag(){return G.player.enabled&&G.player.alive&&G.game.state==='playing';}
  function sightTarget(){
    const cam=G.camera;
    cam.getWorldDirection(direction);
    const wall=G.physics.raycast(cam.position,direction,profile.range);
    const enemy=G.enemies.raycast(cam.position,direction,wall?wall.dist:profile.range);
    if(enemy||wall)aim.copy((enemy||wall).point);
    else aim.copy(cam.position).addScaledVector(direction,profile.range);
  }
  function resolveMuzzle(){
    const p=G.player;
    const path=pos.copy(muzzle).sub(p.eye),dist=path.length();
    if(dist>.001){
      const obstruction=G.physics.raycast(p.eye,path.multiplyScalar(1/dist),dist);
      if(obstruction) muzzle.copy(p.eye).addScaledVector(path,Math.max(0,obstruction.dist-.045));
    }
  }
  function shoot(){
    const p=G.player,cam=G.camera,code=profile.code;
    api.ammo--;api.shotsFired++;api.lastPattern=profile.pellets;
    if(firstPerson)muzzle.copy(p.eye);
    else if(code==='SMG'&&api.shotsFired%2===0&&rig.secondMuzzle)rig.secondMuzzle.getWorldPosition(muzzle);
    else api.muzzleWorld(muzzle);
    resolveMuzzle();
    direction.subVectors(aim,muzzle).normalize();
    right.set(1,0,0).applyQuaternion(cam.quaternion);up.crossVectors(right,direction).normalize();
    const spin=G.rng()*Math.PI*2;let pelletHits=0;
    if(['GL','RL','MT'].includes(code))effects.launch(profile,muzzle,direction,code==='MT'?landing:aim);
    else if(code==='RG')effects.fireOrb(profile,muzzle,direction,railPower);
    else if(code==='FT')effects.flame(profile,muzzle,direction,api.ads);
    else for(let n=0;n<profile.pellets;n++){
      // A central shot and six spread points make the shotgun readable at game scale.
      const fan=profile.pellets>1;
      const theta=fan?spin+n*2.399963:G.rng()*Math.PI*2;
      const radius=fan?(n===0?0:Math.sqrt(n/(profile.pellets-1))):Math.sqrt(G.rng());
      const cone=radius*api.spread;
      ray.copy(direction).addScaledVector(right,Math.cos(theta)*cone).addScaledVector(up,Math.sin(theta)*cone).normalize();
      const result=G.combat.playerShot(muzzle,ray,{damage:profile.damage,range:profile.range});
      if(result?.enemy)pelletHits++;
      const end=result?.point||pos.copy(muzzle).addScaledVector(ray,profile.range);
      api.raysFired++;
      if(inEye()&&(code==='SG'||code==='SR'))view.origin(streak);
      if(code==='SR'){
        effects.tracer(inEye()?streak:muzzle,end,profile.flash,{beam:true,width:.034,life:.55,core:0xfff3f6,glowGain:2});
        effects.tracer(inEye()?streak:muzzle,end,0xffd4de,{beam:true,width:.11,life:.32,core:0x000000,glowGain:.55,taper:.1});
        const span=muzzle.distanceTo(end);
        for(let s=1.2;s<Math.min(span,40);s+=1.6)effects.smoke(offset.copy(muzzle).lerp(end,s/span),null,1,0xeae4e4,.07,.5,1.1);
      }else if(code==='SG')effects.tracer(inEye()?streak:muzzle,end,0xffc86a,{speed:300,length:3,width:n===0?.016:.011});
      else if(inEye()){
        view.origin(streak);
        if(end.distanceToSquared(muzzle)>1.2)effects.tracer(streak,end,profile.flash,{speed:236,length:4.4,width:.009});
      }else effects.tracer(muzzle,end,profile.flash,{speed:code==='HG'?230:260,length:code==='MG'?5.5:code==='SMG'?3.4:4.2,width:code==='MG'?.014:code==='SMG'?.01:.012});
      if(result?.point){
        const back=offset.copy(ray).negate();
        if(result.enemy){
          const weak=result.part==='weak';
          effects.impact(result.point,back,profile,true,weak,n);
          effects.number(result.enemy,result.point,profile.damage*(weak?2.2:1),weak,!!result.killed);
        }else if(!(code==='SG'&&n%2)){
          effects.impact(result.point,result.normal||back,profile,false,false,n);
        }
      }
    }
    if(code==='SG'&&!remote){
      if(pelletHits>0)recoilMark.dataset.hits='命中 ×'+pelletHits;else delete recoilMark.dataset.hits;
    }
    if(!firstPerson&&code!=='FT'&&code!=='RG'){
      const scale=code==='SG'?1.12:code==='HG'||code==='SMG'?.36:.65;
      const flashDir=code==='MT'?ray.copy(muzzle).sub(rig.grip.getWorldPosition(pos)).normalize():direction;
      if(['GL','RL','MT'].includes(code))G.fx.muzzleFlash(muzzle,flashDir,{color:profile.flash,scale:scale*.5});
      effects.muzzleFx(profile,muzzle,flashDir);
    }
    if(!inEye()&&['AR','SMG','HG','MG'].includes(code)){
      const from=code==='SMG'&&api.shotsFired%2===0&&rig.secondMuzzle?rig.grip.getWorldPosition(pos):rig.grip.getWorldPosition(pos);
      G.fx.shell?.(from,ray.set(1.3+G.rng()*.6,1.7+G.rng()*.5,.2+G.rng()*.3).applyQuaternion(group.quaternion));
    }
    G.events.emit('weapon:fire',{code,origin:muzzle.clone(),dir:direction.clone(),muzzle:muzzle.clone(),ads:api.ads});
    p.addRecoil(profile.kick*(api.ads>.5?(code==='SG'?.83:.66):1),(G.rng()-.5)*profile.kick*.26);
    p.addShake(code==='SG'?.37:code==='SR'?.19:profile.kick*2);
    if(!remote&&audioClock>9){academy.voice(profile.key,'shoot');audioClock=0;}
  }
  return api;
}

function createPracticeRange(G){
  const T=G.THREE,slots=[],eye=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3();
  const home=new T.Vector3(-32,0,1.5);
  const badges=new T.Group(),shape=new T.RingGeometry(.56,.59,48);
  const badgePaint=new T.MeshBasicMaterial({color:0x98f5ef,toneMapped:false,transparent:true,opacity:.82,side:T.DoubleSide,depthWrite:false});
  G.scene.add(badges);badges.visible=false;
  for(let i=0;i<4;i++)badges.add(new T.Mesh(shape,badgePaint));
  function refill(slot){
    slot.enemy=G.enemies.spawn('gull',slot.at,{passive:true,hover:slot.at.y,patrolRadius:.04});
    if(slot.enemy){slot.enemy.hp=58;slot.id=slot.enemy.id;}
    slot.wait=0;
  }
  function begin(){
    const p=G.player;G.enemies.clear();slots.length=0;
    const demo=G.weapon.eyeView||G.weapon.profile.key==='Shiroko';
    home.set(-32,0,1.5);
    eye.copy(home);eye.y=demo?1.68:1.55;forward.set(1,0,0);badges.visible=true;
    const best=G.physics.raycast(eye,forward,39)?.dist??39;
    right.crossVectors(forward,new T.Vector3(0,1,0)).normalize();
    p.reset({pos:home,yaw:Math.atan2(-forward.x,-forward.z)});p.pitch=0;p.invulnerable=true;
    // One target straight ahead on entry, a second on the same sightline, then two side targets.
    const targets=demo?[[6.8,-2.07,1.92],[11.1,0,1.68],[9.25,2.18,2.45],[17.6,-2.14,3.16]]:[[7,.88,1.83],[13,0,1.65],[21,0,1.65],[12,-2.25,1.72]];
    for(const [depth,side,height] of targets){
      const at=eye.clone().addScaledVector(forward,Math.min(depth,best*.86)).addScaledVector(right,side);
      at.y=height;const delta=at.clone().sub(eye),limit=delta.length();delta.normalize();
      const wall=G.physics.raycast(eye,delta,limit);
      if(wall)at.copy(eye).addScaledVector(delta,Math.max(1,wall.dist-.72));
      const slot={at,enemy:null,id:0,wait:0,badge:badges.children[slots.length]};slots.push(slot);refill(slot);
    }
    G.hud.setMarkers([]);G.hud.setPrompt(null);G.hud.clearRadio();
    G.hud.setObjective(demo?'自由试射':G.input.touch?'自由试射 · 暂停可换人':'自由试射 · Tab 更换成员');
  }
  function tick(dt){
    if(!G.player.invulnerable)begin();
    if(G.weapon.reserve<G.weapon.magSize)G.weapon.addAmmo(G.weapon.profile.reserve);
    for(const slot of slots){
      const alive=slot.enemy?.alive&&slot.id===slot.enemy.id;
      slot.badge.visible=!!alive;
      if(alive){slot.badge.position.copy(slot.enemy.pos);slot.badge.quaternion.copy(G.camera.quaternion);continue;}
      slot.wait+=dt;if(slot.wait>=1.1)refill(slot);
    }
  }
  return {begin,tick,end(){badges.visible=false;}};
}
