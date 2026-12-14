const HarborTouch=(()=>{
  const root=document.documentElement,app=document.getElementById('app');
  const names={stick:'移动摇杆',fire:'攻击',ads:'瞄准',reload:'换弹',jump:'跳跃',interact:'交互'};
  const prefKey='saltline.touch.v2',prefs={enabled:true};
  for(const key in names)prefs[key]=true;
  try{
    const saved=JSON.parse(localStorage.getItem(prefKey));
    for(const key in prefs)if(typeof saved?.[key]==='boolean')prefs[key]=saved[key];
  }catch{}
  let pad=null,session=false,rotated=false,ownsFull=false,locked=false,entry=0;
  const touchLike=e=>e.pointerType==='touch'||e.pointerType==='pen';
  function syncLayout(){
    const turn=session&&innerHeight>innerWidth;
    if(turn===rotated)return;
    rotated=turn;app.classList.toggle('touch-rotated',turn);
    pad?.reset();
    requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
  }
  addEventListener('resize',syncLayout);
  screen.orientation?.addEventListener?.('change',()=>{pad?.reset();syncLayout();});
  function local(x,y){
    const rect=app.getBoundingClientRect();
    return rotated?{x:y-rect.top,y:rect.right-x}:{x:x-rect.left,y:y-rect.top};
  }
  function fullscreen(){return document.fullscreenElement||document.webkitFullscreenElement;}
  function exitOwnedFullscreen(){
    if(ownsFull&&fullscreen()===root){
      try{const exit=document.exitFullscreen||document.webkitExitFullscreen;exit?.call(document)?.catch?.(()=>{});}catch{}
    }
    ownsFull=false;
  }
  async function enter(){
    if(session||!root.classList.contains('is-touch'))return;
    const id=++entry;
    session=true;app.classList.add('touch-session');syncLayout();
    try{
      const request=root.requestFullscreen||root.webkitRequestFullscreen;
      if(!fullscreen()&&request&&document.fullscreenEnabled!==false){
        await request.call(root);ownsFull=fullscreen()===root;
        if(!session){exitOwnedFullscreen();return;}
      }
    }catch{}
    if(id!==entry||!session)return;
    try{
      if(screen.orientation?.lock){
        await screen.orientation.lock('landscape');
        if(session)locked=true;else screen.orientation.unlock();
      }
    }catch{}
  }
  function leave(){
    if(!session)return;
    ++entry;session=false;app.classList.remove('touch-session');syncLayout();
    if(locked){try{screen.orientation.unlock();}catch{}locked=false;}
    exitOwnedFullscreen();
  }
  // The same switches are available before deployment and in the pause panel.
  function settings(){
    const box=document.createElement('fieldset');box.className='touch-prefs';
    const legend=document.createElement('legend');legend.textContent='屏幕按键';box.append(legend);
    for(const [key,name] of Object.entries({enabled:'显示屏幕按键',...names})){
      const label=document.createElement('label'),input=document.createElement('input');
      input.type='checkbox';input.dataset.touchPref=key;input.checked=prefs[key];
      const track=document.createElement('i');track.setAttribute('aria-hidden','true');
      const text=document.createElement('span');text.textContent=name;label.append(input,text,track);
      label.classList.toggle('master',key==='enabled');box.append(label);
      label.toggleAttribute('data-disabled',key!=='enabled'&&!prefs.enabled);
      input.disabled=key!=='enabled'&&!prefs.enabled;
      input.onchange=()=>{
        prefs[key]=input.checked;
        try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch{}
        for(const field of document.querySelectorAll('[data-touch-pref]')){
          const k=field.dataset.touchPref;
          field.checked=prefs[k];field.disabled=k!=='enabled'&&!prefs.enabled;
          field.parentNode.toggleAttribute('data-disabled',field.disabled);
        }
        pad?.refresh();
      };
    }
    return box;
  }
  // Icons use the same line weight and silhouette in both screen orientations.
  const paths={
    fire:'M12 2v4m0 12v4M2 12h4m12 0h4 M18.7 8.2a7.7 7.7 0 1 0 1 5.5 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    ads:'M3 9V5h4m10 0h4v4m0 6v4h-4M7 19H3v-4 M3 12s3.8-4.6 9-4.6 9 4.6 9 4.6-3.8 4.6-9 4.6S3 12 3 12z M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
    reload:'M20 8a8.1 8.1 0 1 0 .5 7 M20 3.5V8h-4.5 M10 9l4-1 2 7-4 1z',
    jump:'M5 12l7-7 7 7 M12 5v12 M4 18v2h16v-2',
    interact:'M4 11V5h6m4 0h6v6m0 3v6h-6m-4 0H4v-6 M8 12h8m-4-4v8',
    pause:'M8 5v14m8-14v14'
  };
  function mount({canvas,host,activate,playing,press,look}){
    const layer=document.createElement('div');layer.className='touch';
    const stick=document.createElement('div');stick.className='t-stick';stick.dataset.a='stick';
    stick.setAttribute('aria-label','移动摇杆');stick.innerHTML='<i class="t-ring"></i><i class="t-nub"></i>';
    layer.append(stick);host.append(layer);
    const nub=stick.lastElementChild,buttons={stick};
    for(const [key,path] of Object.entries(paths)){
      const b=document.createElement('button');b.type='button';b.className='t-btn t-'+key;b.dataset.a=key;
      const name=names[key]||'暂停';b.setAttribute('aria-label',name);
      b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'+(key==='pause'?'':'<span>'+name+'</span>');
      if(key==='ads')b.setAttribute('aria-pressed','false');
      buttons[key]=b;layer.append(b);
    }
    let x=0,y=0,aim=false,cancelledFire=false;
    const contacts=new Map(),owners=new Map();
    function activateTouch(){
      activate();root.classList.add('is-touch');layer.classList.toggle('on',playing());
    }
    function setAim(active){
      aim=active;buttons.ads.classList.toggle('active',aim);buttons.ads.setAttribute('aria-pressed',String(aim));
    }
    function center(){
      x=y=0;nub.style.transform='';stick.classList.remove('on');
    }
    function finish(id,cancel=false){
      const c=contacts.get(id);if(!c)return;
      contacts.delete(id);owners.delete(c.key);
      if(c.key==='stick')center();
      else if(c.key!=='look'&&c.key!=='ads'){
        buttons[c.key].classList.remove('active');press(c.key,false,cancel);
        if(cancel&&c.key==='fire')cancelledFire=true;
      }
      if(c.el.hasPointerCapture?.(id))try{c.el.releasePointerCapture(id);}catch{}
    }
    function reset(){
      for(const id of [...contacts.keys()])finish(id,true);
      center();setAim(false);
    }
    function refresh(){
      for(const key in names){
        const hide=!prefs.enabled||!prefs[key];buttons[key].hidden=hide;
        if(hide&&owners.has(key))finish(owners.get(key),true);
        if(hide&&key==='ads')setAim(false);
      }
    }
    function moveStick(c,p){
      const dx=p.x-c.cx,dy=p.y-c.cy,dist=Math.hypot(dx,dy),radius=stick.clientWidth*.32;
      const scale=dist>radius?radius/dist:1;
      const moved=Math.min(dist/radius,1),weight=dist>0?Math.max(0,(moved-.075)/.925)/dist:0;
      x=dx*weight;y=-dy*weight;
      nub.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
    }
    function start(e){
      if(!touchLike(e)||!playing())return;
      const el=e.target.closest('[data-a]')||canvas,key=el.dataset.a||'look';
      if(el.hidden||owners.has(key)||(el!==canvas&&!layer.contains(el)))return;
      e.preventDefault();const p=local(e.clientX,e.clientY);
      const c={key,el,x:p.x,y:p.y};contacts.set(e.pointerId,c);owners.set(key,e.pointerId);
      try{el.setPointerCapture(e.pointerId);}catch{}
      if(key==='stick'){
        const box=stick.getBoundingClientRect(),origin=local(box.x+box.width/2,box.y+box.height/2);
        c.cx=origin.x;c.cy=origin.y;stick.classList.add('on');moveStick(c,p);
      }else if(key==='ads')setAim(!aim);
      else if(key!=='look'){
        if(key==='fire')cancelledFire=false;
        el.classList.add('active');press(key,true,false);
      }
    }
    function move(e){
      const c=contacts.get(e.pointerId);if(!c)return;
      const p=local(e.clientX,e.clientY);e.preventDefault();
      if(c.key==='stick')moveStick(c,p);
      if(c.key==='look'||(c.key==='fire'&&!owners.has('look')))look(p.x-c.x,p.y-c.y);
      c.x=p.x;c.y=p.y;
    }
    function end(e){
      if(!contacts.has(e.pointerId))return;
      if(e.cancelable)e.preventDefault();
      finish(e.pointerId,e.type!=='pointerup');
    }
    addEventListener('pointerdown',e=>{if(touchLike(e))activateTouch();},true);
    for(const surface of [canvas,layer]){
      surface.addEventListener('pointerdown',start);
      surface.addEventListener('pointermove',move);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,end);
      surface.addEventListener('contextmenu',e=>e.preventDefault());
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
    addEventListener('blur',reset);
    if(navigator.maxTouchPoints>0&&matchMedia('(pointer: coarse)').matches)activateTouch();
    pad={root:layer,btn:buttons,reset,refresh,get x(){return x;},get y(){return y;},get aim(){return aim;},
      get cancelledFire(){return cancelledFire;},endFrame(){cancelledFire=false;}};
    refresh();return pad;
  }
  return {mount,enter,leave,settings};
})();
