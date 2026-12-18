// 夏莱争夺战 · BA 主题层。图标为街区演习绘制，数据来自原来的编成对象。
const HarborBA=(()=>{
  const $=id=>document.getElementById(id), many=(s,r=document)=>[...r.querySelectorAll(s)];
  const art={
    crest:'<g fill="none" stroke="#2d4c72" stroke-width="2.2"><path d="M16 3 29 28H3Z"/><path d="M16 11 23 24H9Z"/><path d="M3 14 16 21 29 14M16 14V29"/></g>',
    place:'<path d="M16 29S5 18 5 12a11 11 0 0 1 22 0c0 6-11 17-11 17Z" fill="#72daff"/><circle cx="16" cy="12" r="4.8" fill="white"/>',
    info:'<path d="M7 4h17l3 4v20H5V6Z" fill="white"/><path d="M10 2h11v6H10Z" fill="#72daff"/><path d="M10 13h12m-12 5h12m-12 5h7"/>',
    help:'<path fill="white" d="M4 5Q4 3 8 3h16q5 0 5 5v12q0 4-5 4h-8l-8 6v-6q-5 0-5-4V8Z"/><path d="M12 11c0-5 9-5 9 0 0 3-5 3-5 6m0 3h.1" stroke-width="3" stroke="#218ab0"/>',
    gear:'<path d="M13 2h6l1 4 3 1 4-1 3 5-3 3v4l3 3-3 5-4-1-3 1-1 4h-6l-1-4-3-1-4 1-3-5 3-3v-4l-3-3 3-5 4 1 3-1Z" fill="white"/><circle cx="16" cy="16" r="5.5" fill="#72daff"/>',
    portrait:'<g transform="rotate(-10 16 16)"><rect x="3" y="5" width="24" height="23" rx="2.4" fill="#72daff"/><rect x="6" y="8" width="18" height="17" rx="1.5" fill="white"/><path d="M11 19a3 3 0 0 1 1-2 4.2 4.2 0 1 1 5 0q4 1 4 6H9q0-3 2-4" fill="#a8e7ff" stroke-width="1.6"/></g><path d="m26 2 1.2 3.3L31 7l-3.8 1.2-1.2 4L24.6 8 21 7l3.6-1.5Z" fill="#ffd340" stroke-width="1.3"/>',
    cube:'<path fill="white" d="m16 2 12 6v14l-12 7L4 22V8Z"/><path fill="#8cdeff" d="m16 14 12-6v14l-12 7Z"/><path fill="#eaf4ff" d="M4 8 16 14v15L4 22Z"/><path d="m10 5 12 6v5M1 21v5l6 3m24-8v5l-5 3"/>',
    voice:'<path d="M2 12h6l9-7v22l-9-7H2Z" fill="white"/><path d="M2 12h6v8H2ZM13 9l4-4v22l-4-3Z" fill="#72daff"/><path d="M22 11q5 5 0 10M26 6q9 10 0 20" stroke="#33749c" stroke-width="2.7"/>',
    play:'<path d="M3 8h26v19H3Z" fill="#90e2ff"/><path d="M3 8 28 2l1 5-25 6ZM3 13h26" fill="white"/><path d="m9 7-2 4m9-6-2 4m9-6-2 4"/><path fill="white" d="m13 16 8 4-8 4Z" stroke-width="1.45"/>',
    range:'<circle cx="16" cy="16" r="11" fill="white"/><circle cx="16" cy="16" r="5" fill="#72daff"/><path d="M16 1v7m0 16v7M1 16h7m16 0h7"/>',
    map:'<path d="m2 9 9-4 10 4 9-4v19l-9 4-10-4-9 4Z" fill="white"/><path d="m11 5 10 4v19l-10-4Z" fill="#b6e9ff"/><path d="M20 20s-6-7-6-11a6 6 0 0 1 12 0c0 4-6 11-6 11Z" fill="#ffd340"/><circle cx="20" cy="9" r="1.6"/>',
    stack:'<path d="m3 11 13-7 13 7-13 7ZM3 16l13 7 13-7M3 21l13 7 13-7" stroke-width="3"/>',
    bolt:'<path d="m18 2-13 17h9l-1 11 14-18H17Z" fill="#72daff"/>',
    dice:'<g transform="rotate(13 16 16)"><rect x="4" y="4" width="24" height="24" rx="5" fill="#eaf4ff"/><path stroke-width="4" d="M10 10h.1M22 10h.1M16 16h.1M10 22h.1M22 22h.1"/></g>'
  };
  function icon(name) {return '<svg class="ba-bottom-nav__icon" aria-hidden="true" focusable="false" viewBox="0 0 32 32" stroke="#2d4c72" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" fill="none">'+art[name]+'</svg>';}
  many('[data-icon]').forEach(el=>{
    if(el.closest('.utility'))el.innerHTML='<span>'+el.textContent+'</span>';
    el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const stage=$('roster'),still=$('poster'),motion=$('ba-reveal');
  for(let j=0;j<20;j++){
    const d=document.createElement('i');
    d.style.cssText='left:'+(j*37%97)+'%;top:'+(j*41%96)+'%;--d:'+(5+j*17%15)+'px;animation-delay:-'+(j*.81)+'s;animation-duration:'+(6+j%4)+'s';
    $('motes').append(d);
  }
  const pick=document.createElement('button');
  pick.type='button';pick.className='random-student';pick.setAttribute('aria-label','随机选择一名学生');
  pick.innerHTML=icon('dice')+'<strong>随机</strong>';
  function shuffle(select){
    $('crew-cards').append(pick);
    const hop=k=>{const pool=many('.crew-card:not(:disabled)'),at=pool.findIndex(c=>c.getAttribute('aria-pressed')==='true');
      const delta=k||1+Math.floor(Math.random()*(pool.length-1));pool[(at+delta+pool.length)%pool.length]?.click();};
    $('turn-prev').onclick=()=>hop(-1);$('turn-next').onclick=()=>hop(1);pick.onclick=()=>hop(0);
  }
  function student(x,index){
    $('hero-en').textContent=x.key.toUpperCase();
    const cards=many('.crew-card');cards.forEach((c,i)=>{c.setAttribute('aria-pressed',String(index===i));c.tabIndex=index===i?0:-1;});
    if(!reduced.matches)for(const node of [$('hero-art'),still.querySelector('.poster-signature')]){
      node.getAnimations().forEach(a=>a.cancel());
      node.animate([{opacity:.28,translate:'14px 0'},{opacity:1,translate:'0px 0'}],{duration:250,easing:'ease-out'});
    }
  }
  function tab(active){
    const a=active?'rig-tab':'art-tab',b=active?'art-tab':'rig-tab';
    $(a).setAttribute('aria-current','page');$(b).removeAttribute('aria-current');
  }
  let animation=null;
  function transition(id){
    if(reduced.matches||!window.BAMotion)return;
    animation?.cancel();
    const dpr=Math.min(1.5,devicePixelRatio||1),app=$('app');
    const aspect=app.clientWidth/Math.max(1,app.clientHeight);
    motion.width=Math.min(1920,Math.round(app.clientWidth*dpr));motion.height=Math.round(motion.width/aspect);
    motion.hidden=false;
    const opts={fit:id==='sweep'?'contain':'cover',speed:1.15};
    const intro=animation=BAMotion.play(motion.getContext('2d'),id,opts);
    intro.finished.finally(()=>{if(animation===intro){motion.hidden=true;animation=null;}});
  }
  function bind(G){
    const app=$('app'),menu=app.querySelector('.menu');
    if(storyConfig.mode==='mission')settlement.bindMission(G, menu);
    many('.touch,.hud,#view',app).forEach(h=>h.dataset.baFx='off');
    const addBtn=(btn,kind='')=>{btn.classList.add('ba-button');if(kind)btn.classList.add('ba-button--'+kind)};
    many('.m-actions .btn',menu).forEach(btn=>addBtn(btn,btn.classList.contains('primary')?'accent':btn.dataset.act==='restart'||btn.hasAttribute('data-change-crew')?'white':'secondary'));
    many('[data-change-crew]',menu).forEach(a=>a.textContent='返回编成');
    const panel=menu.querySelector('.panel'),head=panel.querySelector('.panel-h'),tabs=head.querySelector('.tabs'),close=head.querySelector('.btn');
    head.classList.add('ba-dialog__header');
    head.insertAdjacentHTML('afterbegin','<h2 class="ba-heading">演习设置</h2>');
    close.className='ba-dialog__close';close.setAttribute('aria-label','返回');close.innerHTML='<i class="ba-icon ba-icon--close"></i>';
    tabs.classList.add('ba-options-nav');head.after(tabs);
    many('.tab',tabs).forEach(el=>{el.className='tab ba-options-tab'});
    for(const input of many('input[type=range]',panel)){
      const update=()=>input.style.setProperty('--range',(100*(+input.value-(+input.min))/(+input.max-(+input.min)))+'%');
      input.addEventListener('input',update);
      new MutationObserver(update).observe(panel,{attributeFilter:['hidden']});
      G.events.on('game:state',()=>queueMicrotask(update));
      update();
    }
    const contents=panel.querySelector('[data-pane=controls]');
    contents.insertAdjacentHTML('afterbegin','<p class="player-manual"><b>全员视角</b>　V 切换视角，X 检视装备。触屏可点视角或检视。</p>');
    tabs.insertAdjacentHTML('beforeend','<span class="side-decoration" aria-hidden="true">△　×　＋　○</span>');
    many('[data-act=fullscreen]',panel).forEach(btn=>addBtn(btn,'secondary'));
    const prep=menu.querySelector('[data-s="paused"]');
    const title=prep.querySelector('.m-k');
    const badge=document.createElement('img');badge.className='actor-mark';badge.alt='';prep.prepend(badge);
    many('.m-card',menu).forEach(card=>{card.querySelector('.m-h').classList.add('ba-heading');});
    const pauseIcon=document.createElement('button');pauseIcon.className='pause-desktop';pauseIcon.type='button';
    pauseIcon.setAttribute('aria-label','暂停演习');pauseIcon.title='暂停演习（P）';pauseIcon.innerHTML='<kbd>P</kbd>暂停';
    G.hud.root.append(pauseIcon);
    const hud=G.hud.root;
    const ammo=hud.querySelector('.h-ammo');
    const shield=hud.querySelector('.h-health');
    shield.insertAdjacentHTML('beforeend','<div class="campus-tag"></div>');
    const type=document.createElement('b');type.className='battle-type';ammo.prepend(type);
    const name=ammo.querySelector('.h-wname');
    function fresh(){
      const x=G.weapon.profile;if(!x)return;
      const img=studentImage(x.key,'face');
      badge.src=img;type.textContent=x.code;
      title.textContent=x.name+'  /  '+(document.body.classList.contains('in-duel')?'逐人三命':document.body.classList.contains('on-range')?'自由试射':'夺回夏莱');
      shield.querySelector('.campus-tag').textContent=x.key.toUpperCase();
      for(const picture of many('.ops-id img'))picture.src=img;
      const who=shield.querySelector('.ops-id b');if(who)who.textContent=x.short;
      name.title=x.weapon;
    }
    G.events.on('game:state',({state})=>{
      if(state==='paused'||state==='playing')queueMicrotask(fresh);
      if(state==='complete')transition('sweep');
      if(state==='playing'&&animation){animation.cancel();motion.hidden=true;}
      if(state==='playing')window.baEffects?.clear();
    });
    const result=$('duel-result');
    new MutationObserver(()=>{if(!result.hidden){const win=result.classList.contains('clear');
      if(win)transition('sweep');else if(!reduced.matches)result.querySelector('.result-sheet').animate([{opacity:0,translate:'0 -16px'},{opacity:1,translate:'0 0'}],{duration:330});}
    }).observe(result,{attributeFilter:['hidden']});
    pauseIcon.onclick=()=>{if(G.game.state==='playing')G.game.pause();};
    fresh();
  }
  function progress(label,n){
    n=Number.isFinite(n)?n:0;
    const bar=document.querySelector('.loading-strip');
    bar.style.setProperty('--pct',(n*100).toFixed(1)+'%');bar.querySelector('b').textContent=Math.round(n*100)+'%';
  }
  function busy(wait,error){
    const bar=document.querySelector('.loading-strip');bar.classList.toggle('issue',!!error);
    bar.hidden=!wait&&!error;
  }
  $('ops-dialog').addEventListener('click',e=>{if(e.target===$('ops-dialog'))e.target.close();});
  return {student,shuffle,bind,busy,progress,tab,transition};
})();

requestAnimationFrame(()=>HarborBA.transition("arona"));
const Academy=(()=>{
  const crew=studentLoadouts;
  const byKey=new Map(crew.map(x=>[x.key,x])), cache=new Map();
  const $=id=>document.getElementById(id);
  const roster=$('roster'), poster=$('poster'), picks=poster.querySelector('.motion-picks');
  const data=id=>document.getElementById(id).textContent.trim();
  const image=studentImage;
  const subtitle=JSON.parse(data('student-subs'));
  let selected=crew[4],T,Loader,G,ready=false,three=false,pose='idle',currentAudio=null,toastTimer;
  let renderer,previewWorld,previewCam,previewActor,raf=0,lastTime=0,elapsed=0,rotation=-.22,dragX=null;
  let loadError='',pendingKey='',initError='',voiceLang='zh',closeup=false,headPoint=null;
  let harborSky,practice=false,range=null,duel=null,entering=false,previewPad=null;
  const loadedRigs=new Map(),pendingRigs=new Set();
  let useFirst=true;
  function syncView(){
    const hero=!!selected,show=hero&&roster.hidden;
    roster.classList.toggle('with-eye',hero);
    $('fp-card').hidden=!hero;
    $('fp-hud').hidden=!show||G?.game.state!=='playing';
    $('fp-inspect').hidden=!useFirst;
    $('fp-switch').querySelector('span').textContent=useFirst?'第一人称':'肩后视角';
    $('fp-switch').setAttribute('aria-label',useFirst?'切换至肩后视角':'切换至第一人称');
    $('fp-start').querySelector('b').textContent='自由试射';
    for(const b of document.querySelectorAll('[data-camera]'))b.setAttribute('aria-pressed',String(useFirst===(b.dataset.camera==='eye')));
    document.body.classList.toggle('has-eye',show);
    document.body.classList.toggle('eyes-on',show&&useFirst);
  }
  function changeView(){
    if(!G||G.game.state!=='playing'||!G.player.alive)return;
    useFirst=!useFirst;syncView();G.weapon.changeView();
  }
  for(const button of document.querySelectorAll('[data-camera]'))button.onclick=()=>{
    useFirst=button.dataset.camera==='eye';syncView();updateButton();
  };

  $('fp-switch').onclick=changeView;
  $('fp-inspect').onclick=()=>G?.weapon.examine();
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||roster.hidden===false||G?.game.state!=='playing')return;
    if(e.code!=='KeyV'&&e.code!=='KeyX')return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.repeat)return;
    if(e.code==='KeyV')changeView();else G.weapon.examine();
  },true);



  try{if(localStorage.getItem('saltline.voice.v1')==='ja')voiceLang='ja';}catch{}
  const jpCaption={
    Hoshino:{select:'既然是工作，也只能上啦。',deploy:'准备好了吗？出发吧。',win:'哈啊……随便打打也赢了呢。'},
    Shiroko:{select:'我准备好了。',deploy:'采用 B 阵型。',win:'这是战术的胜利。'},
    Aru:{select:'呵呵，真是明智的选择。',deploy:'来吧，各位员工。该开工了。',win:'交给便利屋，当然会办得完美。'}
  };
  function syncLanguage(){
    document.querySelectorAll('.voice-switch [data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===voiceLang)));
    $('audition').title='试听当前成员的'+(voiceLang==='ja'?'日语':'中文')+'配音';
  }
  function chooseLanguage(lang){
    if(lang!=='zh'&&lang!=='ja')return;
    voiceLang=lang;try{localStorage.setItem('saltline.voice.v1',lang);}catch{}
    syncLanguage();voice(selected.key,'select');
  }

  function voice(key,event) {
    if(G?.params.noaudio)return;
    if(!byKey.has(key)||!['select','deploy','shoot','win'].includes(event))return;
    const clip='./assets/voice/'+voiceLang+'/'+key+'/'+event+'.ogg';
    currentAudio?.pause();clearTimeout(toastTimer);$('voice-toast').hidden=true;
    const sound=new Audio(clip);
    sound.volume=Math.max(0,Math.min(1,G?.game?.menus?.settings?.volume??.7));
    currentAudio=sound;sound.lang=voiceLang==='ja'?'ja':'zh-CN';
    if(sound.volume===0)return;
    const line=(voiceLang==='ja'?jpCaption:subtitle)[key]?.[event];
    if(line&&event!=='shoot'){
      const toast=$('voice-toast');toast.querySelector('b').textContent=byKey.get(key).short;
      toast.querySelector('span').textContent=line;toast.hidden=false;
      toastTimer=setTimeout(()=>toast.hidden=true,4200);
      sound.addEventListener('ended',()=>{if(currentAudio===sound)toast.hidden=true;},{once:true});
    }
    sound.play().catch(()=>{});
  }
  function load(key,opponent=false) {
    const slot=opponent?'rival/'+key:key;
    if(cache.has(slot))return cache.get(slot);
    const promise=(async()=>{
      const raw=await studentModel(key);
      const gltf=await new Loader().parseAsync(raw,'');
      const rig=makeStudentRig(T,gltf,key);
      loadedRigs.set(slot,rig);
      for(const [id,old] of loadedRigs){
        if(loadedRigs.size<=6)break;
        if(id===slot||id===selected.key||old===G?.weapon?.rig||pendingRigs.has(id)||old===previewActor||duel?.holds(old))continue;
        const resources=new Set(),textures=new Set();old.root.removeFromParent();
        old.root.traverse(obj=>{
          if(!obj.isMesh)return;resources.add(obj.geometry);if(obj.skeleton)resources.add(obj.skeleton);
          for(const mat of [].concat(obj.material)){resources.add(mat);if(mat.map)textures.add(mat.map);}
        });
        for(const resource of resources)resource.dispose();
        for(const texture of textures){texture.dispose();texture.image?.close?.();}
        cache.delete(id);loadedRigs.delete(id);
      }
      return rig;
    })();
    cache.set(slot,promise);
    promise.catch(()=>cache.delete(slot));
    return promise;
  }
  function updateButton(){
    const busy=!ready||!T||pendingKey===selected.key||entering;HarborBA.busy(busy,initError||loadError);
    const start=$('sortie');
    start.disabled=busy||!!initError||!!loadError;

    $('duel-start').disabled=start.disabled;
    $('fp-start').disabled=busy||!!initError||!!loadError;
    $('fp-start').querySelector('b').textContent=(!ready&&!initError)?'正在准备街区…':entering?'正在出场…':('自由试射');
    document.querySelectorAll('.vs-panel button,.vs-panel select').forEach(e=>e.disabled=entering);
    start.querySelector('span').textContent='夺回夏莱';
    $('asset-retry').hidden=!(initError||loadError);
    $('ready-note').textContent=initError||loadError||(entering?'正在准备出场角色…':pendingKey?'正在载入角色…':'');
  }
  $('asset-retry').onclick=()=>{if(initError)location.reload();else refreshRig();};
  function refreshRig(){
    if(!T)return;
    const wanted=selected.key;pendingKey=wanted;loadError='';updateButton();
    load(wanted).then(rig=>{
      if(selected.key!==wanted)return;
      pendingKey='';updateButton();
      if(three&&!roster.hidden)displayRig(rig);
    }).catch(error=>{
      if(selected.key!==wanted)return;
      pendingKey='';loadError='角色模型读取失败，可重新选择角色再试。';updateButton();console.error(error);
    });
  }
  function select(index,speak=true){
    if(entering||!crew[index]||taken.has(crew[index]))return;
    const student=selected=crew[index];HarborBA.student(student,index);
    updateLineup();
    syncView();
    roster.style.setProperty('--hero',student.colors[0]);roster.style.setProperty('--wash',student.colors[1]);roster.style.setProperty('--signature',student.colors[2]);
    $('hero-art').src=image(student.key,'art');$('hero-art').alt=student.name+'的角色立绘';
    $('hero-name').textContent=student.name;$('affiliation').textContent=student.school;
    $('gun-code').textContent=student.code;$('gun-type').textContent=student.kind+' / '+student.mode;
    $('gun-name').textContent=student.weapon;$('gun-description').textContent=student.desc;
    $('capacity').innerHTML=student.mag+'<small>发</small>';
    $('power').innerHTML=(student.pellets===1?student.damage:student.damage+'×'+student.pellets)+'<small>点</small>';
    const mortar=student.code==='MT';
    $('interval').previousElementSibling.textContent=mortar?'架设时间':'射击间隔';
    $('interval').innerHTML=(mortar?mortarCues.deploy.seconds:student.gap)+'<small>秒</small>';

    if(previewActor) previewActor.root.removeFromParent();
    previewActor=null;elapsed=0;
    if(speak)voice(student.key,'select');
    refreshRig();
  }
  function previewFrame(now){
    raf=0;
    if(!three||roster.hidden||!renderer||!previewActor)return;
    const dt=Math.min(.05,(now-lastTime)/1000||.016);lastTime=now;elapsed+=dt;
    const rig=previewActor;
    let act={idle:'Formation_Idle',react:'Cafe_Reaction',run:'Move_Ing',fire:'Normal_Attack_Ing',jump:'Harbor_Jump',reload:'Normal_Reload'}[pose];
    let clipPhase=null,jumpPhase=null,jumpHeight=0;
    if(pose==='jump'){
      const gravity=G?.player?.tuning.gravity??21,apex=G?.player?.tuning.jumpApex??1;
      const flight=Math.sqrt(8*apex/gravity),t=elapsed%(flight+jumpRecovery+.52);
      if(t<flight){
        const progress=t/flight;jumpPhase=jumpContact*progress;jumpHeight=4*apex*progress*(1-progress);
      }else if(t<flight+jumpRecovery)jumpPhase=jumpContact+(1-jumpContact)*(t-flight)/jumpRecovery;
      else act='Normal_Idle';
      if(jumpPhase!==null&&jumpPhase>=jumpRelease)act='Normal_Idle';
    }else if(pose==='fire'&&rig.key==='Hibiki'){
      const cue=mortarPreview(elapsed);act=cue.clip;clipPhase=cue.phase;
    }else if(pose==='fire'&&rig.key==='Megu'){
      const t=elapsed%2.8;
      if(t<.22){act='Normal_Attack_Start';clipPhase=t/.22;}
      else if(t<2.1){act='Normal_Attack_Ing';clipPhase=((t-.22)/rig.clips.get(act).duration)%1;}
      else if(t<2.44){act='Normal_Attack_End';clipPhase=(t-2.1)/.34;}
      else act='Normal_Idle';
    }
    rig.root.position.y=jumpHeight;
    rig.root.rotation.y=rotation;
    rig.pose(act,act,dt,{clipPhase,jumpPhase,floorGap:pose==='jump'||pose==='run'?jumpHeight:null});
    const canvas=$('rig-view'),width=canvas.clientWidth,height=canvas.clientHeight;
    if(width>0&&height>0){
      const dpr=renderer.getPixelRatio();
      if(Math.abs(canvas.width-width*dpr)>1||Math.abs(canvas.height-height*dpr)>1)renderer.setSize(width,height,false);
      previewCam.aspect=width/height;
      const head=rig.head?.getWorldPosition(headPoint);
      const focusY=closeup&&head?head.y+.23:.86+jumpHeight*.58;
      const focusX=closeup&&head?head.x:0,focusZ=closeup&&head?head.z:0;
      const range=closeup?2.12:Math.max(3.38+jumpHeight*.52,2.85/previewCam.aspect);
      previewCam.position.set(focusX+.16,focusY+(closeup?.11:.27),focusZ-range);
      previewCam.lookAt(focusX,focusY,focusZ);previewCam.updateProjectionMatrix();
      rig.prepareSurface.rim?.(selected.colors[2],.34);
      if(previewPad){
        const c=selected.colors[2];
        previewPad.children.forEach((m,i)=>{m.material.color.set(c);if(i>=2)m.rotation.z=(i===2?0:Math.PI)+elapsed*.6;});
        previewPad.children[0].material.opacity=.55+.3*Math.sin(elapsed*2.2);
        previewPad.position.y=.002;
      }
      rig.prepareSurface(renderer);
      renderer.render(previewWorld,previewCam);
    }
    raf=requestAnimationFrame(previewFrame);
  }
  function displayRig(rig){
    if(!three||roster.hidden||rig.key!==selected.key)return;
    const canvas=$('rig-view');
    try{
      if(!renderer){
        renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
        renderer.setPixelRatio(Math.min(2.5,Math.max(1.4,devicePixelRatio)));renderer.setClearColor(0x000000,0);
        previewWorld=new T.Scene();previewCam=new T.PerspectiveCamera(35,1,.05,50);
        headPoint=new T.Vector3();const shadow=studentContactShadow(T);shadow.position.y=.003;previewWorld.add(shadow);
        previewPad=new T.Group();
        const padRing=new T.Mesh(new T.RingGeometry(.62,.66,96),new T.MeshBasicMaterial({transparent:true,opacity:.85,depthWrite:false,toneMapped:false,side:T.DoubleSide}));
        const padInner=new T.Mesh(new T.RingGeometry(.44,.455,96),padRing.material.clone());padInner.material.opacity=.45;
        const padTicks=new T.Mesh(new T.RingGeometry(.70,.74,48,1,0,Math.PI*.35),padRing.material.clone());
        const padTicks2=padTicks.clone();padTicks2.rotation.z=Math.PI;
        for(const m of [padRing,padInner,padTicks,padTicks2]){m.rotation.x=-Math.PI/2;previewPad.add(m);}
        previewPad.position.y=.002;previewWorld.add(previewPad);
      }
      if(previewActor&&previewActor!==rig)previewActor.root.removeFromParent();
      previewActor=rig;previewWorld.add(rig.root);rig.root.position.set(0,0,0);rig.root.visible=true;rig.reset();
      lastTime=performance.now();if(!raf)raf=requestAnimationFrame(previewFrame);
    }catch(e){
      setPreview(false);$('ready-note').textContent='当前浏览器无法额外创建动作预览画布，已切回立绘。';
    }
  }
  function setPreview(value) {HarborBA.tab(value);
    three=value;poster.classList.toggle('three',value);
    $('art-tab').setAttribute('aria-pressed',String(!value));$('rig-tab').setAttribute('aria-pressed',String(value));
    $('rig-view').hidden=!value;picks.hidden=!value;$('hero-art').hidden=value;$('portrait-zoom').hidden=!value;
    if(value)refreshRig();
    else{cancelAnimationFrame(raf);raf=0;if(previewActor)previewActor.root.removeFromParent();previewActor=null;}
  }
  function previewPose(value){
    pose=value;elapsed=0;
    picks.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pose===value)));
    if(previewActor)previewActor.reset();
  }
  function diagnostic(text){
    window.storyNotify('error');initError=text;updateButton();$('ready-note').textContent=text;
  }
  function enter(){
    const mode=storyConfig.duel?'duel':storyConfig.mode;
    if(!ready||pendingKey||initError||loadError||!G||roster.hidden||entering)return;
    const key=selected.key;
    const lineup=mode==='duel'?seats.map((group,i)=>group.slice(0,sizes[i])):[[selected],[]];
    // Pin all seats before starting any loads. A returning preview or an earlier request
    // must never evict a character while the current match is being prepared.
    HarborTouch.enter();G.audio.resume?.();G.input.requestLock();entering=true;updateButton();
    const slots=lineup.flatMap((team,side)=>team.map(profile=>({key:profile.key,red:!!side})));
    for(const s of slots)pendingRigs.add(s.red?'rival/'+s.key:s.key);
    Promise.all(slots.map(s=>load(s.key,s.red))).then(rigs=>{
      setPreview(false);$('voice-toast').hidden=true;
      practice=mode==='range';document.body.classList.toggle('on-range',practice);
      G.weapon.equip(rigs[0],byKey.get(key));roster.hidden=true;syncView();
      if(mode==='duel')duel.begin(lineup,rigs);
      else{G.game.start({skipIntro:true});if(practice)range.begin();}
      const tag=document.querySelector('.ops-id');
      if(tag){tag.querySelector('img').src=image(key,'face');tag.querySelector('b').textContent=byKey.get(key).short;}
      voice(key,'deploy');$('view').focus({preventScroll:true});
    }).catch(error=>{
      console.error(error);duel?.end();G.input.exitLock();HarborTouch.leave();roster.hidden=false;
      loadError='角色载入失败，请重新选择成员。';
    }).finally(()=>{pendingRigs.clear();entering=false;updateButton();});
  }
  function showRoster(){
    if(!G)return;
    if(G.game.state==='playing')G.game.pause();
    G.input.exitLock();HarborTouch.leave();G.audio.setPaused?.(true);roster.hidden=false;
    duel?.end();G.weapon.setVisible(false);practice=false;range.end();document.body.classList.remove('on-range');
    select(crew.indexOf(selected),false);$('duel-start').focus({preventScroll:true});
  }
  function dialog(kind){
    const modal=$('ops-dialog');$('dialog-name').textContent=kind==='manual'?'操作说明':'制作资料';
    const manual='<p><b>全员 · 第一人称</b></p><p>11 名成员均可使用第一人称。按 V 切换肩后视角，按 X 检视装备。触屏使用画面上方的视角键和检视键。</p><p><b>键盘与鼠标</b></p><p>WASD 移动，鼠标转向。左键射击，右键瞄准，R 换弹。空格跳跃，Shift 冲刺，C 蹲下，P 暂停。</p><p>靠近中继站并面向控制箱，按住 E 关闭信号。三座中继站全部关闭后，跟随夏莱标记，进入大楼一层门厅的光圈。</p><p><b>手机横屏</b></p><p>左手推动摇杆，右手滑动空白区域转向。按住攻击也可拖动瞄准。轻点瞄准键进入或退出瞄准，爱丽丝按住攻击蓄能、松手发射。右上角暂停后可在设置中单独开关按键。</p><p><b>自由试射</b></p><p>选择成员后点「自由试射」，前方的机械靶会自动补充。按 Tab，或在暂停菜单点「更换成员」可回到编成。</p>';
    const credits='<p>本作是《蔚蓝档案》非官方同人试玩，以最终篇第 1 章「夏莱夺还作战」中的 D.U. 戒严为灵感。夏莱街区为原创 3D 地图，延用 Saltline 的机械敌人与三座中继站玩法。角色模型与动作来自 <a href="https://bluearchive.wiki/wiki/Models" target="_blank" rel="noreferrer">Blue Archive Wiki 模型页</a>所列的<a href="https://github.com/lihaohong6/BlueArchiveModels" target="_blank" rel="noreferrer">模型库</a>，立绘和头像来自 <a href="https://github.com/SchaleDB/SchaleDB" target="_blank" rel="noreferrer">SchaleDB</a>。缺少专用跳跃的角色从自身携装奔跑动作取姿，随腾空阶段过渡。响使用应援团的整套架设、攻击与收起动作，野宫的展示动作取自她自己的战斗动作。</p><p>中文语音来自<a href="https://www.modelscope.cn/datasets/Kara251/blue-archive-voice-data" target="_blank" rel="noreferrer">角色语音档案</a>，日语语音来自各角色的 Wiki 语音页。响使用应援团服装及对应配音。</p><p>枪种与角色参照 <a href="https://game8.jp/blue-archive/655603" target="_blank" rel="noreferrer">Game8 枪种图鉴</a>和<a href="https://kamigame.jp/bluearchive/page/144128273029299568.html" target="_blank" rel="noreferrer">攻击范围资料</a>。射击反馈参考 <a href="https://www.youtube.com/watch?v=AJdEqssNZ-U" target="_blank" rel="noreferrer">Vlambeer 的游戏手感演示</a>，镜瞄参考 <a href="https://www.epicgames.com/help/c-34254770/c-33726977/fortnite-ads-a21409995" target="_blank" rel="noreferrer">Epic 的第一人称开镜说明</a>。镜头、伤害、节奏与音效为本试玩单独设计。渲染使用 Three.js（MIT）。</p>';
    $('dialog-body').innerHTML=kind==='manual'?'<p><b>夏莱街区 · 逐人三命</b></p><p>左边是我方人数，包含你自己。右边是对方人数。本局人数由正文决定。你只能选择自己的角色，带锁的头像已由队友选定。其余位置由 AI 操作。顶部状态栏显示玩家名、角色头像和剩余耐久。</p><p>每人有 3 次机会，每次登场有 200 耐久。倒地一次，个人失 1 分。前两次倒地会自动复活，第三次出局。场地造成的倒地也会失分，其他人不计击倒。</p><p>头像旁显示个人失分，中央显示双方剩余人数，等待复活的成员也算在内。蓝色是队友，红色是对手。你出局后会自动观战队友。对方全员出局时我方获胜。</p><p>按 P 暂停，按 Tab 返回编成。结算时可以用原阵容再战。</p>'+manual:credits;
        if(kind==='manual'){
      const box=$('dialog-body');
      if(!storyConfig.duel)box.innerHTML=manual;
      for(const p of [...box.querySelectorAll('p')]){
        if((storyConfig.mode!=='mission'&&p.textContent.includes('中继站'))||(storyConfig.mode!=='range'&&p.textContent.includes('自由试射')))p.remove();
      }
    }

    if(kind!=='manual'){
      $('dialog-body').insertAdjacentHTML('beforeend','<p><b>界面与动效</b></p><p>使用 <a href="https://github.com/Tommhy0/ba-frontend-style" target="_blank" rel="noopener noreferrer">Tommhy0 / ba-frontend-style</a> 的主题、标题生成器、点击光效与转场组件。本作是夏莱争夺战的非官方同人改编。</p><p><a href="./licenses/ui.txt" target="_blank" rel="noopener">界面许可与署名</a>　<a href="./licenses/three.txt" target="_blank" rel="noopener">Three.js 许可</a></p>');

    }
    modal.showModal();
  }
  crew.forEach((x,i)=>{
    const b=document.createElement('button');b.type='button';b.className='crew-card';
    b.setAttribute('aria-label','选择'+x.name);
    b.innerHTML='<span class="picture"><img alt=""></span><strong></strong><small></small>';
    b.querySelector('img').src=image(x.key,'face');b.querySelector('strong').textContent=x.short;
    b.querySelector('small').textContent=x.code;b.title=x.name+' · '+x.kind;
    b.addEventListener('click',()=>select(i));$('crew-cards').appendChild(b);
  });
  HarborBA.shuffle(select);$('art-tab').onclick=()=>setPreview(false);$('rig-tab').onclick=()=>setPreview(true);
  $('portrait-zoom').onclick=()=>{
    closeup=!closeup;$('portrait-zoom').setAttribute('aria-pressed',String(closeup));
    $('portrait-zoom').textContent=closeup?'返回全身':'面部特写';poster.classList.toggle('closeup',closeup);
  };
  picks.addEventListener('click',e=>{const b=e.target.closest('button');if(b)previewPose(b.dataset.pose);});
  $('rig-view').onpointerdown=e=>{dragX=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);};
  $('rig-view').onpointermove=e=>{if(dragX!==null){rotation+=(e.clientX-dragX)*.013;dragX=e.clientX;}};
  $('rig-view').onpointerup=$('rig-view').onpointercancel=()=>dragX=null;
  $('manual').onclick=()=>dialog('manual');$('credits').onclick=()=>dialog('credits');
  $('touch-settings').onclick=()=>{
    $('dialog-name').textContent='触屏设置';$('dialog-body').replaceChildren(HarborTouch.settings());
    $('ops-dialog').showModal();
  };
  $('dialog-close').onclick=()=>$('ops-dialog').close();$('audition').onclick=()=>voice(selected.key,'select');
    const party=storyConfig.party;
  const seats=party?party.heroes.map(group=>group.map(name=>crew.find(p=>p.short===name))):[[selected],[]];
  const sizes=seats.map(row=>row.length),taken=new Set(seats[0].slice(1));
  const available=crew.map((_,i)=>i).filter(i=>!taken.has(crew[i]));
  const allowedIndex=(from,dir)=>available[(available.indexOf(from)+dir+available.length)%available.length];
  const cards=[...document.querySelectorAll('.crew-card')];
  for(const [i,card] of cards.entries()){
    const profile=crew[i];
    card.dataset.key=profile.key;
    if(!taken.has(profile))continue;
    const owner=party.names[0][seats[0].indexOf(profile)];
    card.disabled=true;
    card.title=owner+' 已选'+profile.short;
    card.setAttribute('aria-label',card.title);
    const lock=document.createElement('i');lock.className='reserved';lock.setAttribute('aria-hidden','true');card.append(lock);
  }
  let ownSlot;
  if(party)for(let side=0;side<2;side++){
    const row=$(side?'red-picks':'blue-picks');row.classList.add('players');
    for(const [seat,p] of seats[side].entries()){
      const item=document.createElement('div'),face=document.createElement('img'),who=document.createElement('b'),role=document.createElement('small');
      item.className='player-seat';item.setAttribute('role','group');
      const name=party.names[side][seat];
      who.textContent=name;face.alt='';
      item.classList.toggle('long-name',name.length>3);
      item.append(face,who,role);row.append(item);
      const display=profile=>{
        face.src=image(profile.key,'face');role.textContent=profile.short;
        item.dataset.key=profile.key;item.dataset.name=name;
        item.title=name+' · '+profile.short;item.setAttribute('aria-label',item.title);
      };
      if(!side&&!seat){item.classList.add('self');ownSlot=display;}
      else display(p);
    }
  }
  function updateLineup(){
    seats[0][0]=selected;ownSlot?.(selected);
    $('match-name').textContent=storyConfig.label;
    $('match-cta').textContent=party?'开始对战':storyConfig.mode==='mission'?'夺回夏莱':'开始试射';
    document.querySelector('.member-head>span').textContent='我正在使用 '+selected.short;
  }


$('duel-start').onclick=()=>enter();
  addEventListener('keydown',e=>{
    if(roster.hidden){
      if(duel?.phase==='result'){
        e.stopImmediatePropagation();
        const choices=[...document.querySelectorAll('#duel-result .result-actions button:enabled')];
        const current=choices.indexOf(document.activeElement);
        if(e.key==='Tab'&&choices.length){
          e.preventDefault();
          choices[(current+(e.shiftKey?-1:1)+choices.length)%choices.length].focus();
        }
        if(e.key==='Escape'){e.preventDefault();showRoster();}
        if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat&&current>=0)choices[current].click();}
        return;
      }
      if((practice||duel?.active)&&G?.game.state==='playing'&&e.key==='Tab'){e.preventDefault();e.stopPropagation();showRoster();}
      return;
    }
    if($('ops-dialog').open){e.stopPropagation();return;}
    if(e.target.tagName==='SELECT'){e.stopPropagation();return;}
    if(/^[1-9]$/.test(e.key)){e.preventDefault();if(!e.repeat)select(Number(e.key)-1);}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();const i=allowedIndex(crew.indexOf(selected),e.key==='ArrowRight'?1:-1);
      select(i);$('crew-cards').children[i].focus({preventScroll:true});
    }
    if((e.key==='Enter'||e.key===' ')&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)enter();}
    e.stopPropagation();
  },true);
  document.addEventListener('click',e=>{
    if(duel?.active&&e.target.closest('[data-act=restart],[data-act=retry],[data-act=redeploy]')){
      e.preventDefault();e.stopImmediatePropagation();duel.rematch();
    }
  },true);
  document.addEventListener('click',e=>{
    const button=e.target.closest('.voice-switch [data-lang]');
    if(button)chooseLanguage(button.dataset.lang);
    if(e.target.closest('[data-change-crew]'))showRoster();
  });
  syncLanguage();previewPose('idle');select(taken.has(crew[4])?available[0]:4,false);
  return {voice,enter,showRoster,diagnostic,
    get practice(){return practice;},get duel(){return duel;},practiceTick(dt){if(practice)range.tick(dt);},
    get visible(){return !roster.hidden;},get selected(){return selected.key;},
    get previewRig(){return previewActor;},
    get eyeView(){return useFirst;},
    get harborSky(){return harborSky;},
    async setup(threeLib,loader){
      T=threeLib;Loader=loader;refreshRig();
      harborSky=await new T.TextureLoader().loadAsync('./assets/city/sky.webp');
      harborSky.colorSpace=T.SRGBColorSpace;harborSky.wrapS=T.RepeatWrapping;
    },
    makeWeapon(game){return createStudentWeapon(game,this);},
    bind(game,makePlayer,makeCombat){G=game;
      range=createPracticeRange(G);duel=createHarborDuel(G,makePlayer,makeCombat,this,image);
      G.hud.root.prepend($('sniper-optic'));
      G.hud.root.append($('fp-hud'));G.events.on('game:state',syncView);
      G.hud.root.append($('shotgun-mark'),$('weapon-cycle'));
      const settings=document.querySelector('[data-pane=settings]');
      if(settings){
        const row=document.createElement('div');row.className='row';
        const label=document.createElement('span');label.textContent='角色配音';row.append(label,document.querySelector('.crew-audio .voice-switch').cloneNode(true));
        settings.querySelector('[data-row=fs]').before(row,HarborTouch.settings());syncLanguage();
      }
      const hp=document.querySelector('.h-health');
      if(hp){const id=document.createElement('div');id.className='ops-id';id.innerHTML='<img alt=""><b></b>';hp.prepend(id);}
      G.events.on('extraction:reached',()=>voice(G.weapon.profile?.key||selected.key,'win'));HarborBA.bind(G);
    },
    prepared(){ready=true;updateButton();window.storyNotify('ready');},
    progress(label){if(!ready&&!initError)$('ready-note').textContent=label+'…';}
  };
})();
