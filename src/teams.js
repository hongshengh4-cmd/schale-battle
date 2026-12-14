function createHarborField(G){
  const T=G.THREE,physics=G.physics,nav=physics.nav;
  const atGround=(x,z)=>new T.Vector3(x,physics.groundHeight(x,z,.5),z);
  const homes=[atGround(-7.35,1),atGround(7.35,1)];
  const spawns=[],eye=new T.Vector3();
  function addSpawn(x,z){
    const pos=atGround(x,z);
    if(pos.y<-.1||![[0,0],[-.6,0],[.6,0],[0,.6],[0,-.6]].every(([dx,dz])=>nav.isWalkable(x+dx,z+dz)))return;
    const occupied=physics.boxes.some(b=>!b.bulletOnly&&b.max.y>pos.y+.04&&b.min.y<pos.y+G.player.tuning.standHeight&&
      x+.34>b.min.x&&x-.34<b.max.x&&z+.34>b.min.z&&z-.34<b.max.z);
    if(occupied)return;
    if(spawns.every(p=>p.distanceToSquared(pos)>8))spawns.push(pos);
  }
  for(const {pos,type} of G.level.enemySpawns)if(type==='ground')addSpawn(pos.x,pos.z);
  addSpawn(G.level.playerStart.pos.x,G.level.playerStart.pos.z);
  const {min,max}=physics.bounds;
  for(let z=min.z+4;z<max.z-2;z+=5)for(let x=min.x+4;x<max.x-2;x+=5)addSpawn(x,z);
  function nextStep(from,goal,out){
    if(nav.clearLine(from,goal))return out.copy(goal);
    const route=nav.findPath(from,goal);
    if(!route?.length)return out.copy(from);
    return out.copy(route.find(p=>Math.hypot(p.x-from.x,p.z-from.z)>.32)||route[route.length-1]);
  }
  // Assign separate, walkable starting spots on the avenue. Keep the original solo starts.
  const lines=homes.map((origin,side)=>{
    const order=[origin];
    for(const lane of [-1,1]){
      const target=origin.clone();target.x+=side?-1.74:1.74;target.z+=lane*2.35;
      const candidates=[];
      for(let dx=-2;dx<=2;dx+=.5)for(let dz=-2;dz<=2;dz+=.5){
        const x=target.x+dx,z=target.z+dz;
        if(![[0,0],[-.42,0],[.42,0],[0,.42],[0,-.42]].every(([a,b])=>nav.isWalkable(x+a,z+b)))continue;
        const pos=atGround(x,z);
        if(pos.y<-.1||order.some(p=>p.distanceToSquared(pos)<3.25))continue;
        if(physics.boxes.some(b=>!b.bulletOnly&&b.max.y>pos.y+.04&&b.min.y<pos.y+G.player.tuning.standHeight&&x+.35>b.min.x&&x-.35<b.max.x&&z+.35>b.min.z&&z-.35<b.max.z))continue;
        candidates.push(pos);
      }
      const best=(candidates.length?candidates:spawns.filter(p=>order.every(o=>p.distanceToSquared(o)>4))).sort((a,b)=>a.distanceToSquared(target)-b.distanceToSquared(target))[0];
      order.push(best);
    }
    return order;
  });
  const RESPAWN_SAFE=18,RESPAWN_PREFERRED=23;
  function enemyGap(pos,rivals){
    return rivals.reduce((best,p)=>Math.min(best,Math.hypot(pos.x-p.pos.x,pos.z-p.pos.z)),Infinity);
  }
  function respawnPosition(rivals,fallen,living,team){
    const choices=[];
    for(const pos of spawns){
      if(living.some(p=>p.pos.distanceToSquared(pos)<6))continue;
      const nearest=rivals.reduce((best,p)=>!best||pos.distanceToSquared(p.pos)<pos.distanceToSquared(best.pos)?p:best,null);
      const goal=nearest?.pos??homes[1-team],gap=enemyGap(pos,rivals);
      eye.copy(pos);eye.y+=1.15;
      const visible=rivals.some(p=>physics.lineOfSight(p.eye,eye));
      const gapCost=Number.isFinite(gap)?Math.max(0,RESPAWN_PREFERRED-gap)*2.4+Math.max(0,gap-RESPAWN_PREFERRED)*.08:0;
      const cost=gapCost+(visible?30:0)+Math.max(0,25-pos.distanceTo(fallen.pos))*.18+pos.distanceTo(homes[team])*.08+G.rng()*1.4;
      choices.push({pos,goal,cost,gap,visible});
    }
    const hidden=choices.filter(choice=>choice.gap>=RESPAWN_SAFE&&!choice.visible);
    const safe=choices.filter(choice=>choice.gap>=RESPAWN_SAFE);
    const ranked=hidden.length?hidden.sort((a,b)=>a.cost-b.cost||b.gap-a.gap):safe.length?safe.sort((a,b)=>a.cost-b.cost||b.gap-a.gap):choices.sort((a,b)=>b.gap-a.gap||a.cost-b.cost);
    for(const {pos,goal} of ranked)if(nav.clearLine(pos,goal)||nav.findPath(pos,goal)?.length)return pos;
    return ranked[0]?.pos??homes[team];
  }
  return {homes,home:(team,seat)=>lines[team][seat],nextStep,respawnPosition};
}

function makeDuelTarget(T,unit,source,canDamage,onKnockout){
  const actor=unit.player,rig=unit.ctx.weapon.rig;
  const root=rig.root,head=rig.head,hip=root.getObjectByName('Bip001_Pelvis');
  const bones=name=>root.getObjectByName('Bip001_'+name);
  const zones=[[head,null,.32,.19],[hip,head,.235,.01],[hip,null,.24,0]];
  for(const side of ['L','R']){
    const knee=bones(side+'_Calf'),foot=bones(side+'_Foot');
    zones.push([hip,knee,.18,0],[knee,foot,.14,0],[foot,null,.13,0]);
  }
  const ray=new T.Ray(),sphere=new T.Sphere(),q=new T.Vector3(),point=new T.Vector3(),b=new T.Vector3();
  const target={type:'student',unit,pos:actor.pos,get alive(){return !unit.eliminated&&actor.alive;},get hp(){return actor.health;},
    center(out){hip.getWorldPosition(out);return out.lerp(head.getWorldPosition(b),.77);},
    damage(amount){
      if(!canDamage()||!target.alive)return false;
      actor.damage(Math.max(1,Math.round(amount)),source.pos);
      if(actor.alive)return false;
      onKnockout();return true;
    },
    _raycast(from,axis,range,hit){
      if(!target.alive)return;
      ray.set(from,axis);q.copy(actor.pos);q.y+=.83;
      const pad=hit.orbRadius||0;
      if(ray.distanceSqToPoint(q)>(Math.sqrt(2.7)+pad)**2)return;
      for(const [one,two,radius,rise] of zones){
        one.getWorldPosition(sphere.center);if(two)sphere.center.lerp(two.getWorldPosition(b),.5);
        sphere.center.y+=rise;sphere.radius=radius+pad;
        if(pad&&sphere.containsPoint(from))point.copy(from);
        else if(!ray.intersectSphere(sphere,point))continue;
        const dist=point.distanceTo(from);
        if(dist>range||dist>=hit.dist)continue;
        hit.dist=dist;hit.point.copy(point);hit.normal.subVectors(point,sphere.center).normalize();
        hit.enemy=target;hit.part='body';
      }
    }
  };
  return target;
}

function createDuelBrain(G,bot,field){
  const T=G.THREE,keys=bot.input,p=bot.player;
  const preferred={SG:5.0,AR:10,SR:13.8,HG:8,SMG:6.5,MG:10,GL:10,RL:11,MT:12,RG:12,FT:4.7};
  const goal=new T.Vector3(),step=new T.Vector3(),aim=new T.Vector3(),remembered=new T.Vector3();
  const delta=new T.Vector3(),side=new T.Vector3(),forward=new T.Vector3();
  let walkClock=0,directionClock=0,sign=1,cadence=0,burst=0,seen=0,searchClock=0,hop=3,clock=0,visible=false;
  function reset(){
    clock=walkClock=directionClock=cadence=burst=seen=searchClock=0;sign=G.rng()<.5?-1:1;hop=3;visible=false;
    bot.enemies.target.center(remembered);keys.clear();
  }
  function update(dt){
    clock+=dt;hop-=dt;walkClock-=dt;directionClock-=dt;cadence-=dt;
    const w=bot.weapon,code=w.profile.code,foe=bot.enemies.target;
    foe.center(aim);visible=G.physics.lineOfSight(p.eye,aim);
    if(visible){
      remembered.lerp(aim,1-Math.exp(-dt*5.6));seen+=dt;searchClock=.85;
    }else{
      seen=burst=0;searchClock-=dt;
      if(searchClock<=0){foe.center(remembered);searchClock=1.1;}
    }
    if(directionClock<=0){sign*=-1;directionClock=1.25+G.rng()*1.25;}
    const range=Math.hypot(remembered.x-p.pos.x,remembered.z-p.pos.z),ideal=preferred[code];
    const hurt=p.hurtPulse>.18||p.health<p.maxHealth*.42;
    const anchored=code==='MT'?(w.ammo===0||(visible&&range<18)):
      visible&&range<ideal+2&&((code==='SR'&&seen>.36&&cadence<.34)||(code==='RG'&&burst>0));
    if(walkClock<=0){
      walkClock=.22;
      forward.subVectors(remembered,p.pos);forward.y=0;forward.normalize();side.set(-forward.z,0,forward.x);
      goal.copy(p.pos);
      if(!visible){
        const searchRadius=T.MathUtils.clamp(3.8+range*.16,3.8,6.4);
        goal.copy(remembered).addScaledVector(forward,-searchRadius).addScaledVector(side,sign*2.8);
      }else if(hurt&&range<ideal+7){
        goal.addScaledVector(forward,-T.MathUtils.clamp(7.2-range*.16,3.8,6.6)).addScaledVector(side,sign*2.4);
      }else if(range>ideal+3){
        goal.copy(remembered).addScaledVector(forward,-T.MathUtils.clamp(range-ideal,1.5,3.6));
        goal.addScaledVector(side,sign*(code==='SR'||code==='RG'?2.2:2.8));
      }else{
        goal.addScaledVector(forward,T.MathUtils.clamp(range-ideal,-2.8,2.4));
        goal.addScaledVector(side,sign*(code==='SR'||code==='RG'?1.5:2.6));
      }
      field.nextStep(p.pos,goal,step);
    }
    const jitter=visible?(code==='SR'?.28:code==='RG'?.5:code==='AR'?.62:code==='SMG'?.76:.84):0;
    if(visible){
      aim.copy(remembered);
      const lead=code==='SR'?.22:code==='RG'?.17:code==='AR'?.11:.075;
      if(foe.unit?.player?.vel)aim.addScaledVector(foe.unit.player.vel,lead);
    }else{aim.copy(step);aim.y=p.eye.y;}
    aim.x+=jitter*(.23+range*.023)*Math.sin(clock*2.9+.6);
    aim.z+=jitter*(.27+range*.023)*Math.sin(clock*2.15);
    aim.y+=jitter*(.11+range*.008)*Math.sin(clock*2.65);
    delta.subVectors(aim,p.eye);
    const yaw=Math.atan2(-delta.x,-delta.z),pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));
    const turn=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw));
    p.yaw+=T.MathUtils.clamp(turn,-dt*4.6,dt*4.6);
    p.pitch+=T.MathUtils.clamp(pitch-p.pitch,-dt*2.25,dt*2.25);
    delta.subVectors(step,p.pos);delta.y=0;const length=delta.length();
    if(!anchored&&length>.22){
      delta.multiplyScalar(1/length);
      keys.move.x=delta.x*Math.cos(p.yaw)-delta.z*Math.sin(p.yaw);
      keys.move.y=-delta.x*Math.sin(p.yaw)-delta.z*Math.cos(p.yaw);
    }else keys.move.x=keys.move.y=0;
    keys.jump=visible&&p.hurtPulse>.12&&hop<=0&&p.onGround&&!anchored&&['HG','AR','SMG','SG'].includes(code);
    if(keys.jump)hop=3.8+G.rng()*2.8;
    keys.ads=visible&&(range<ideal+5.5||anchored);
    keys.sprint=(!visible&&range>ideal+2)||range>ideal+5||hurt;keys.tap=false;
    const allowed=visible&&seen>.38&&Math.abs(turn)<.22&&range<Math.min(w.profile.range*.95,ideal+8)&&w.ammo>0&&w.state!=='reloading';
    if(!allowed){keys.fire=false;burst=0;return;}
    if(code==='RG'||w.profile.auto){
      if(burst<=0&&cadence<=0){
        burst=code==='RG'?.88:code==='MG'?1.20+G.rng()*.42:.30+G.rng()*.48;
        cadence=burst+(code==='RG'?.74:.49+G.rng()*.78);
      }
      keys.fire=burst>0;burst=Math.max(0,burst-dt);
    }else{
      keys.fire=keys.tap=cadence<=0&&(!anchored||p.speed<.24);
      if(keys.tap)cadence=code==='MT'?1.35:w.profile.gap+.19+G.rng()*.27;
    }
  }
  return {reset,update};
}

// A member waiting to respawn still counts towards the team's remaining roster.
function createHarborDuel(G,makePlayer,makeCombat,academy,image){
  const T=G.THREE,field=createHarborField(G),realEnemies=G.enemies;
  const HULL=200,LIVES=3,WAIT=2.35,$=id=>document.getElementById(id);
  const board=$('duel-board'),signal=$('duel-signal'),result=$('duel-result'),tags=$('squad-tags');
  const watch=$('duel-watch'),countEls=[$('player-score'),$('bot-score')],rows=[$('blue-row'),$('red-row')];
  const push=new T.Vector3(),point=new T.Vector3(),projected=new T.Vector3(),entryLook=new T.Vector3();
  const pool=[];
  let phase='off',elapsed=0,cue=0,winner=-1,savedMax=100,units=[],teams=[[],[]],format='';
  const remaining=side=>teams[side].reduce((n,u)=>n+Number(!u.eliminated),0);
  const lossesText=u=>u.losses+'/'+LIVES;
  const sideName=side=>side?'对方':'我方';
  function botAt(i){
    if(pool[i])return pool[i];
    // Allocate a given seat only once. Its scene effects are cleared between games.
    const bot=Object.create(G),listeners=new Map();
    bot.camera=new T.PerspectiveCamera(74,1,.05,250);
    bot.render=Object.create(G.render);bot.render.post={};
    bot.input={move:{x:0,y:0},look:{dx:0,dy:0},clear(){this.move.x=this.move.y=0;this.fire=this.ads=this.tap=this.sprint=this.jump=false;},
      pressed(k){return k==='fire'?this.tap:k==='jump'?this.jump:false;},crouch:false};
    bot.input.clear();
    bot.events={
      on(k,f){if(!listeners.has(k))listeners.set(k,[]);listeners.get(k).push(f);},
      emit(k,v){
        for(const f of listeners.get(k)||[])f(v);
        if(k==='weapon:fire')bot.audio.play('student_'+v.code,{gain:.7});
        if(k==='impact'&&!v.enemy)G.events.emit(k,{...v,from:'enemy'});
      }
    };
    bot.audio={play(name,opt={}){return G.audio.play(name,{...opt,pos:opt.pos??bot.player.pos,gain:(opt.gain??1)*.72});},
      loop(name,opt){return G.audio.loop(name,opt);}};
    bot.player=makePlayer(bot);bot.weapon=createStudentWeapon(bot,academy,true,G.weapon.actorStage);bot.combat=makeCombat(bot);
    pool[i]=bot;return bot;
  }
  // Each participant receives only the other side's targets, including for area effects.
  function opponents(source){
    // Keep the original pacing for each lineup size.
    const pace=source.local?1:1/(1+.46*(units.length-2));
    const list=teams[1-source.team].map(other=>{
      const target=makeDuelTarget(T,other,source.player,
        ()=>phase==='live'&&!source.eliminated&&other.shield<=0,()=>knockout(other,source));
      const apply=target.damage;
      target.damage=amount=>apply(amount*pace);
      return target;
    });
    return {list,target:list[0],clear(){},spawn(){return null;},alert(){},update:updateBots,
      aliveCount(){return list.reduce((n,t)=>n+Number(t.alive),0);},
      raycast(from,dir,limit=300){
        const hit={dist:Infinity,point:new T.Vector3(),normal:new T.Vector3(),part:'body',enemy:null};
        for(const t of list)if(t.alive)t._raycast(from,dir,Math.min(limit,hit.dist),hit);
        return hit.enemy?hit:null;
      }};
  }
  function label(el,value){if(el.textContent!==value)el.textContent=value;}
  function notice(text,duration=.82){cue=duration;label(signal,text);signal.hidden=false;}
  function buildBoard(){
    tags.replaceChildren();rows.forEach(row=>row.replaceChildren());
    label($('match-goal'),format+' · 剩余人数');
    for(const u of units){
      const tile=document.createElement('div');tile.className='side-member'+(u.local?' controlled':'');
      tile.innerHTML='<img alt=""><div><b></b><em></em><small class="life-count"></small></div><span><i></i></span>';
      tile.setAttribute('role','group');u.counter=tile.querySelector('.life-count');
      tile.querySelector('img').src=image(u.profile.key,'face');tile.querySelector('b').textContent=u.local?'我':u.profile.short;
      u.tile=tile;u.hp=tile.querySelector('em');u.fill=tile.querySelector('i');rows[u.team].append(tile);
      if(!u.local){
        const tag=document.createElement('div');tag.className='squad-tag '+(u.team?'red':'blue');
        tag.innerHTML='<b></b><span><i></i></span>';tag.querySelector('b').textContent=u.profile.short;
        tag.hidden=true;u.tag=tag;u.tagBar=tag.querySelector('i');tags.append(tag);
      }
    }
  }
  function status(){
    for(let i=0;i<2;i++)label(countEls[i],String(remaining(i)));
    for(const u of units){
      const p=u.player,hp=Math.max(0,Math.ceil(p.health));
      const state=u.eliminated?'出局':p.alive?String(hp):Math.ceil(u.wait)+'s';
      if(u.last===state&&u.lastShield===(u.shield>0)&&u.lastLosses===u.losses)continue;
      u.last=state;u.lastShield=u.shield>0;u.lastLosses=u.losses;
      label(u.counter,lossesText(u));u.tile.classList.toggle('eliminated',u.eliminated);
      u.tile.setAttribute('aria-label',u.profile.short+(u.local?'（我）':'')+'，失分 '+lossesText(u)+'，'+(p.alive?'耐久 '+hp:u.eliminated?'已出局':'复活倒计时 '+state));
      label(u.hp,state);u.tile.classList.toggle('fallen',!p.alive);u.tile.classList.toggle('shielded',u.shield>0);
      const value='scaleX('+hp/HULL+')';u.fill.style.transform=value;
      if(u.tag){u.tagBar.style.transform=value;u.tag.classList.toggle('shielded',u.shield>0);}
    }
  }
  const placedTags=[];
  function updateTags(){
    placedTags.length=0;
    const width=G.renderer.domElement.clientWidth||1,height=G.renderer.domElement.clientHeight||1;
    const gapX=width<=820?46:56,gapY=height<=470?26:31;
    const camera=G.camera,show=phase==='live'||phase==='ready';
    for(const u of units){
      if(!u.tag)continue;
      const tag=u.tag;
      if(!show||!u.player.alive||u===watching){tag.hidden=true;continue;}
      u.ctx.weapon.rig.head.getWorldPosition(point);
      if(!G.physics.lineOfSight(camera.position,point)){tag.hidden=true;continue;}
      point.y+=.53;projected.copy(point).project(camera);
      if(Math.abs(projected.x)>.961||Math.abs(projected.y)>.91||Math.abs(projected.z)>1){tag.hidden=true;continue;}
      const x=(projected.x*.5+.5)*width;
      let y=(.5-projected.y*.5)*height;
      // Offset only when two nameplates would overlap. Keep tags out of the score bar.
      for(let j=0;j<placedTags.length;j++){
        const near=placedTags.find(a=>Math.abs(a.tx-x)<gapX&&Math.abs(a.ty-y)<gapY-1);
        if(!near)break;
        y=near.ty-gapY;
      }
      if(y<gapY+3||(y<(height<=470?68:90)&&Math.abs(x-width*.5)<Math.min(317,width*.38))){tag.hidden=true;continue;}
      u.tx=x;u.ty=y;placedTags.push(u);
      tag.style.left=x.toFixed(1)+'px';tag.style.top=y.toFixed(1)+'px';tag.hidden=false;
    }
  }
  G.events.on('game:state',event=>{
    if(phase==='off')return;
    for(const u of units)if(!u.local)u.ctx.events.emit('game:state',event);
    const pause=event.state!=='playing';board.hidden=tags.hidden=pause;
    if(pause)signal.hidden=watch.hidden=true;
  });
  function place(u,pos,facing,respawning=false){
    const p=u.player,w=u.ctx.weapon,dx=facing.x-pos.x,dz=facing.z-pos.z;
    const shoulder=u.local&&!w.eyeView?Math.asin(Math.min(.22,.88/Math.max(1,Math.hypot(dx,dz)))):0;
    p.maxHealth=HULL;p.reset({pos,yaw:Math.atan2(-dx,-dz)+shoulder});
    p.pitch=-.058;p.enabled=respawning;p.invulnerable=true;u.shield=respawning?1.05:0;u.wait=0;u.last=null;u.rethink=0;
    w.reset();w.setVisible(true);if(!u.local)u.ctx.input.clear();p.update(0);w.update(0);
  }
  function start(){
    phase='ready';elapsed=0;winner=-1;stopWatching();
    result.hidden=true;document.body.classList.remove('duel-finished');
    G.game.start({skipIntro:true});G.fx.clear?.();
    for(const u of units){
      u.losses=0;u.kills=0;u.ctx.combat.reset();
      place(u,field.home(u.team,u.seat),field.homes[1-u.team]);
    }
    for(const u of units)if(!u.local){u.ctx.enemies.target=null;choose(u);}
    G.hud.setMarkers([]);G.hud.setPrompt(null);G.hud.clearRadio();G.hud.message('',0);G.hud.setObjective('每人 3 次机会，淘汰对方全员');
    board.hidden=tags.hidden=false;notice('3',2.4);status();
    G.audio.setIntensity?.(.42);$('view').focus({preventScroll:true});
  }
  function begin(lineup,rigs){
    savedMax=G.player.maxHealth;phase='setup';realEnemies.clear();format=lineup.map(x=>x.length).join('v');
    let n=0;units=[];
    teams=lineup.map((group,team)=>group.map((profile,seat)=>{
      const local=n===0,ctx=local?G:botAt(n-1),rig=rigs[n++];
      if(!local){ctx.weapon.equip(rig,profile);G.weapon.actorStage.add(ctx.weapon.actorGroup);}
      const unit={local,team,seat,profile,ctx,player:ctx.player,wait:0,shield:0,losses:0,kills:0,
        get eliminated(){return this.losses>=LIVES;}};
      units.push(unit);return unit;
    }));
    for(const u of units){
      u.ctx.enemies=opponents(u);
      if(!u.local)u.brain=createDuelBrain(G,u.ctx,field);
    }
    document.body.classList.add('in-duel');buildBoard();start();
  }
  function choose(u){
    const {ctx,player:p}=u,foes=ctx.enemies;
    let best=null,low=Infinity;
    for(const t of foes.list){
      if(!t.alive)continue;
      t.center(point);
      const cost=p.pos.distanceTo(t.pos)+(G.physics.lineOfSight(p.eye,point)?0:13)+(t.unit.shield>0?18:0)
        -(foes.target===t?3:0)-(t.unit.seat===u.seat?1.6:0);
      if(cost<low){best=t;low=cost;}
    }
    if(best!==foes.target){foes.target=best;if(best)u.brain.reset();else ctx.input.clear();}
    u.rethink=.24+.13*G.rng();
  }
  function finish(lastOut,source){
    winner=1-lastOut.team;phase='ending';notice(sideName(winner)+'获胜',.92);
    for(const u of units){u.player.enabled=false;u.player.invulnerable=true;if(!u.local)u.ctx.input.clear();}
    result.classList.toggle('clear',winner===0);
    label($('result-title'),winner?'对战落败':'对战胜利');
    label($('result-cause'),lastOut.profile.short+' 失分 '+lossesText(lastOut)+'，'+sideName(lastOut.team)+'全员出局。');
    label(result.querySelector('.result-kicker'),'夏莱街区　/　'+format+' 逐人三命');
    teams.forEach((group,side)=>{
      const box=$('result-side-'+side);box.replaceChildren();
      const top=document.createElement('div');top.className='side-tally';top.innerHTML='<span></span><b></b>';
      top.firstChild.textContent=sideName(side);top.lastChild.textContent=side===winner?'剩 '+remaining(side)+' 人':'全员出局';box.append(top);
      for(const u of group){
        const row=document.createElement('div');row.className='side-record';row.classList.toggle('eliminated',u.eliminated);
        row.innerHTML='<img alt=""><span></span><b><small></small><small></small></b>';
        row.firstChild.src=image(u.profile.key,'face');row.children[1].textContent=u.profile.short+(u.local?' · 我':'');
        row.lastChild.firstChild.textContent='击倒 '+u.kills;
        row.lastChild.lastChild.textContent='失分 '+lossesText(u);box.append(row);
      }
    });
    const speaker=source??teams[winner].find(u=>!u.eliminated);
    academy.voice(speaker.profile.key,'win');
  }
  function knockout(u,source){
    if(phase!=='live'||u.player.alive||u.wait>0||u.eliminated)return;
    u.losses++;
    if(source)source.kills++;
    u.player.enabled=false;u.wait=u.eliminated?0:WAIT;u.shield=0;
    if(!u.local){u.ctx.input.clear();u.ctx.enemies.target=null;u.tag.hidden=true;}
    const name=u.local?'你':sideName(u.team)+u.profile.short;
    if(u.eliminated){
      if(u.local){
        // The local renderer also draws every other member. Hide only our own model.
        G.weapon.actorGroup.visible=G.weapon.root.visible=false;G.weapon.clearProjectiles();
      }else u.ctx.weapon.setVisible(false);
      if(!remaining(u.team))finish(u,source);
      else notice(name+'已出局　'+sideName(u.team)+'还剩 '+remaining(u.team)+' 人',1.2);
    }else{
      const actor=source?(source.local?'你':sideName(source.team)+source.profile.short):'';
      notice((actor?actor+' 击倒 '+name:name+' 因场地损伤倒地')+'　失分 '+lossesText(u));
    }
    status();
  }
  function respawn(u){
    if(phase!=='live'||u.eliminated||u.wait>0||u.player.alive)return;
    const living=units.filter(v=>!v.eliminated&&v.player.alive);
    const rivals=living.filter(v=>v.team!==u.team).map(v=>v.player);
    const pos=field.respawnPosition(rivals,u.player,living.map(v=>v.player),u.team);
    const goal=rivals.sort((a,b)=>pos.distanceToSquared(a.pos)-pos.distanceToSquared(b.pos))[0]?.pos??field.homes[1-u.team];
    field.nextStep(pos,goal,entryLook);
    place(u,pos,entryLook.distanceToSquared(pos)>.5?entryLook:goal,true);
    if(u.local)notice('已复活　剩余 '+(LIVES-u.losses)+' 次机会',.85);
    else{u.ctx.enemies.target=null;choose(u);}
  }
  function tick(dt){
    document.body.classList.toggle('touch-duel',G.input.touch);cue-=dt;
    if(phase==='ready'){
      signal.hidden=false;
      if(cue<=0){phase='live';notice('开始',.5);for(const u of units){u.player.enabled=true;u.player.invulnerable=false;}}
      else label(signal,String(Math.ceil(cue)));
    }else if(phase==='live'){
      elapsed+=dt;signal.hidden=cue<=0;
      for(const u of units){
        if(phase!=='live')break;
        if(u.eliminated)continue;
        if(!u.player.alive){
          // A fall outside of the normal hit callback costs a life, but awards no kill.
          if(!u.wait){knockout(u,null);continue;}
          u.wait=Math.max(0,u.wait-dt);if(!u.wait)respawn(u);
          else if(u.local&&cue<=0){signal.hidden=false;label(signal,'复活倒计时　'+u.wait.toFixed(1)+' s');}
        }else if(u.shield>0){u.shield=Math.max(0,u.shield-dt);u.player.invulnerable=u.shield>0;}
      }
    }else if(phase==='ending'&&cue<=0){
      phase='result';document.body.classList.add('duel-finished');G.game.pause();result.hidden=false;
      $('duel-again').focus({preventScroll:true});
    }
    status();
  }
  // Follow a surviving teammate from behind. Keep the last view if everyone is waiting.
  const watchOffset=new T.Vector3(),watchPosition=new T.Vector3(),watchRotation=new T.Quaternion();
  let watching=null,hasWatchView=false;
  function stopWatching(){
    watching=null;hasWatchView=false;watch.hidden=true;document.body.classList.remove('spectating');
  }
  function updateWatch(dt){
    if(!units[0].eliminated||(!hasWatchView&&phase!=='live'))return;
    const cam=G.camera,previous=watching;
    if(!watching?.player.alive)watching=teams[0].find(u=>!u.eliminated&&u.player.alive);
    if(watching){
      const p=watching.player;
      if(previous!==watching)watchRotation.copy(watching.ctx.camera.quaternion);
      else watchRotation.slerp(watching.ctx.camera.quaternion,1-Math.exp(-dt*9));
      watchOffset.set(.68,.52,3.45).applyQuaternion(watchRotation);
      const distance=watchOffset.length();watchOffset.normalize();
      const wall=G.physics.raycast(p.eye,watchOffset,distance+.15);
      watchPosition.copy(p.eye).addScaledVector(watchOffset,wall?Math.max(.04,wall.dist-.15):distance);
    }else if(!hasWatchView){
      watchPosition.copy(G.player.eye);watchRotation.setFromEuler(new T.Euler(0,G.player.yaw,0,'YXZ'));
    }
    hasWatchView=true;
    cam.position.copy(watchPosition);cam.quaternion.copy(watchRotation);
    const fov=Number(G.params.fov)||G.player.baseFov;
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix();}
    cam.updateMatrixWorld(true);
    const post=G.render.post;post.damage=post.lowHealth=post.ads=0;
    if(phase==='live'){
      document.body.classList.add('spectating');watch.hidden=false;
      label(watch,watching?'你已出局　·　观战 '+watching.profile.short:'你已出局　·　等待队友复活');
    }else watch.hidden=true;
  }
  function updateBots(dt){
    if(phase==='off'||phase==='result')return;
    for(const u of units){
      if(u.local||u.eliminated)continue;
      const bot=u.ctx;
      if(phase==='live'&&u.player.alive){
        u.rethink-=dt;if(u.rethink<=0||!bot.enemies.target?.alive)choose(u);
        if(bot.enemies.target)u.brain.update(dt);else bot.input.clear();
      }else bot.input.clear();
      bot.player.update(dt);bot.weapon.update(dt);
    }
    updateWatch(dt);status();updateTags();
  }
  function end(){
    if(phase==='off')return;
    phase='off';stopWatching();G.enemies=realEnemies;G.player.maxHealth=savedMax;
    G.player.invulnerable=false;G.weapon.clearProjectiles();
    for(const u of units)if(!u.local){
      const bot=u.ctx;bot.input.clear();bot.enemies=null;
      bot.weapon.setVisible(false);bot.weapon.actorGroup.removeFromParent();bot.weapon.releaseSeat();
    }
    units=[];teams=[[],[]];tags.replaceChildren();rows.forEach(row=>row.replaceChildren());
    board.hidden=signal.hidden=tags.hidden=result.hidden=true;
    document.body.classList.remove('in-duel','duel-finished','touch-duel');
  }
  function rematch(){if(phase==='off')return;G.audio.resume?.();G.input.requestLock();start();}
  $('duel-again').onclick=rematch;$('duel-select').onclick=()=>academy.showRoster();
  function separate(p,height){
    if(phase!=='live'||!p.alive)return;
    for(const {player:other,eliminated} of units){
      if(eliminated||p===other||!other.alive||Math.abs(p.pos.y-other.pos.y)>1.25)continue;
      push.subVectors(p.pos,other.pos);push.y=0;const d=push.length();if(d>=.8)continue;
      if(d<.001)push.set(Math.sin(p.yaw),0,Math.cos(p.yaw));else push.multiplyScalar(1/d);
      const into=p.vel.dot(push);if(into<0)p.vel.addScaledVector(push,-into);
      G.physics.moveCapsule(p.pos,push.multiplyScalar(.8-d),1,.32,height,p.onGround);
    }
  }
  return {begin,end,tick,rematch,separate,get active(){return phase!=='off';},get phase(){return phase;},get elapsed(){return elapsed;},
    prepare(depth,cam){for(const u of units)if(!u.local)u.ctx.weapon.prepareActor(depth,cam);},
    holds(rig){return units.some(u=>u.ctx.weapon.rig===rig);},
    winning(ctx){return phase==='ending'&&teams[winner].some(u=>!u.eliminated&&u.ctx===ctx);}};
}
