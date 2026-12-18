'use strict';
// Only the embedding window can supply a lineup. No story text is sent to the server.
let storyConfig, settlement;
(() => {
  const key = location.hash.slice(1);
  const channel = 'schale-story-1';
  const el = id => document.getElementById(id);
  const port = new MessageChannel();
  window.storyNotify = (status, data) => port.port1.postMessage({channel,key,status,data});
  function stop(reason) {
    document.documentElement.classList.add('load-failed');
    el('boot-msg').textContent = reason;
    el('boot-retry').hidden = true;
    storyNotify('error');
  }
  if (parent === window || !/^[a-f0-9]{32}$/.test(key)) {
    stop('请从角色卡正文中的「夏莱争夺战」入口开始选人。');
    return;
  }
  const fail = setTimeout(()=>stop('连接超时，请从正文重新打开本局。'),20000);
  function config({mode,party}) {
    const duel = typeof mode==='string' && /^[1-3]v[1-3]$/.test(mode);
    if(!duel) {
      if(!['mission','range'].includes(mode))throw Error('mode');
      return {duel,mode,party:null,label:mode==='range'?'自由试射':'夺回夏莱'};
    }
    const {names,heroes}=party;
    const roles=new Set(studentLoadouts.map(s=>s.short));
    if(![names,heroes].every(a=>Array.isArray(a)&&a.length===2))throw Error('teams');
    mode.split('v').map(Number).forEach((n,t)=>{
      const players=names[t],picks=heroes[t];
      if(![players,picks].every(a=>Array.isArray(a)&&a.length===n)
        || !players.every(x=>typeof x==='string'&&/^[^\u0000-\u001f<>]{1,12}$/u.test(x))
        || !picks.every((x,i)=>t||i?roles.has(x):x==='')
        || new Set(picks).size!==n)throw Error('seats');
      Object.freeze(players);Object.freeze(picks);
    });
    return {duel,mode,party:Object.freeze({names:Object.freeze(names),heroes:Object.freeze(heroes)}),label:mode+' · 逐人三命'};
  }
  function load(src) {
    return new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s);
    });
  }
  function pause(){
    const g=window.__G;
    if(g?.game?.state==='playing')g.game.pause();
    g?.input?.exitLock();
    window.schaleFullscreen?.exit();
  }
  port.port1.onmessage=async e=>{
    const msg=e.data;
    if(msg?.channel!==channel || msg.key!==key)return;
    if(storyConfig) {
      if(msg.type==='pause')pause();
      if(msg.type==='host-fullscreen')window.schaleFullscreen?.setHostActive(msg.data===true);
      if(msg.type==='fill-ack')settlement?.ack(msg.data);
      return;
    }
    if(msg.type!=='start')return;
    clearTimeout(fail);
    try{
      storyConfig=Object.freeze(config(msg.data));
      window.schaleFullscreen?.setHostActive(msg.data.hostFullscreen===true);
      settlement=createSettlement(storyConfig, msg.data.fillResult===true, window.storyNotify);
      document.documentElement.classList.toggle('story-solo',!storyConfig.duel);
      const lobby=el('roster'),report=el('duel-result');
      for(const id of ['sortie','fp-start'])el(id).inert=true;
      if(!storyConfig.duel)el('duel-rule').textContent='';
      function notify(){
        if(!lobby.hidden){settlement.reset();storyNotify('choose');}
        else if(!report.hidden)settlement.duel();
        else {settlement.reset();storyNotify('fight');}
      }
      const observer=new MutationObserver(notify);
      for(const n of [lobby,report])observer.observe(n,{attributes:true,attributeFilter:['hidden']});
      addEventListener('keydown',e=>{
        if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&!lobby.hidden
            && !document.fullscreenElement && !document.webkitFullscreenElement){
          e.preventDefault();e.stopImmediatePropagation();storyNotify('exit');
        }
      },true);
      await load('./story/roster.js?v=return-1');
      await load('./vendor/runtime.js');
      notify();
    }catch{stop('无法启动本局，请检查阵容或网络后重试。')}
  };
  parent.postMessage({channel,key,status:'connect'},'*',[port.port2]);
})();
