'use strict';

// The host owns the draft. Only an explicit click can request an insertion.
function createSettlement(config, canFill, notify) {
  const byId = id => document.getElementById(id);
  const text = node => node.textContent.trim().replace(/\s+/g, ' ');
  const controls = [];
  let report = '', serial = 0, pending = null;

  function hint(message) {
    for (const {note, button} of controls) {
      note.textContent = message;
      button.disabled = pending !== null;
    }
  }
  function reset() {
    if (pending) clearTimeout(pending.timer);
    pending = null;
    report = '';
    hint(canFill ? '将战报追加到输入框，确认后再发送。' : '返回后展开「本场战报」，点击「把战报填入输入框」。');
  }
  function publish(summary) {
    reset();
    report = summary.replace(/[<>]/g, '').slice(0,640);
    notify('result', report);
  }
  function returnToTavern() {
    if (!report || pending) return;
    window.__G?.input?.exitLock();
    window.schaleFullscreen?.exit();
    if (!canFill) {
      // Original cards already render a separate fill button on receiving result.
      notify('result', report);
      notify('exit');
      return;
    }
    const id = ++serial;
    pending = {id, timer:setTimeout(() => {
      pending = null;
      hint('没有收到酒馆确认。战报已保留，可以重试。');
    }, 3500)};
    hint('正在填入战报…');
    notify('fill-result', {id, report});
  }
  function ack(data) {
    if (!pending || data?.id !== pending.id) return;
    clearTimeout(pending.timer);
    pending = null;
    if (data.ok !== true) {
      hint('未找到酒馆输入框，战报已保留。请重试。');
      return;
    }
    hint('战报已填入，未自动发送。');
    notify('exit');
  }
  function addButton(actions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn ba-button ba-button--accent tavern-return';
    button.textContent = canFill ? '填入结果并返回酒馆' : '带战报返回酒馆';
    button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3"><path d="M4 11h12a5 5 0 0 1 5 5v3M10 5l-6 6 6 6"/></svg>');
    button.addEventListener('click', returnToTavern);
    const note = document.createElement('p');
    note.className = 'tavern-note';
    note.setAttribute('role','status');
    actions.append(button);
    actions.after(note);
    controls.push({button,note});
  }
  if (config.duel) {
    const replay = byId('duel-again');
    replay.classList.replace('ba-button--accent','ba-button--white');
    addButton(replay.parentElement);
  }
  function duel() {
    const sections = [text(byId('result-title')), text(byId('result-cause')).replace(/。$/,'')];
    for (const i of [0,1]) {
      const side = byId('result-side-'+i);
      const players = [...side.querySelectorAll('.side-record')].map(row => {
        const [kills, losses] = [...row.querySelectorAll('small')].map(text);
        return text(row.querySelector('span')).replace(' · ','／')+'（'+kills+'，'+losses+'）';
      });
      sections.push(text(side.querySelector('.side-tally span'))+'：'+players.join('、'));
    }
    publish(sections.join(' · '));
  }
  function bindMission(game, menu) {
    for (const state of ['complete','dead']) {
      const actions = menu.querySelector('[data-s="'+state+'"] .m-actions');
      addButton(actions);
    }
    game.events.on('game:state', ({state}) => {
      if (state==='playing' && report) {reset();notify('fight');}
      if (state!=='complete' && state!=='dead') return;
      const card = menu.querySelector('[data-s="'+state+'"]');
      const stats = [...card.querySelectorAll('.m-stats div')].map(row =>
        text(row.querySelector('dt'))+' '+text(row.querySelector('dd')));
      const rating = card.querySelector('[data-f="rating"]');
      if (rating) stats.unshift('评级 '+text(rating));
      publish([state==='complete'?'任务胜利':'任务失败', text(card.querySelector('.m-h')), ...stats].join(' · '));
    });
  }
  return {reset,duel,bindMission,ack};
}
