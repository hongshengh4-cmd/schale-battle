'use strict';
(() => {
  const root = document.documentElement;
  const current = () => document.fullscreenElement || document.webkitFullscreenElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  const buttons = [];
  // The embedding page can also put the iframe itself in fullscreen on launch.
  let hostActive = false;
  const active = () => current() === root || hostActive;
  const notice = document.createElement('div');
  notice.id = 'fullscreen-notice';
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  document.getElementById('app').append(notice);
  let timer;
  function explain(text) {
    clearTimeout(timer);
    notice.textContent = text;
    notice.hidden = false;
    timer = setTimeout(() => { notice.hidden = true; }, 4200);
  }
  function sync() {
    const full = active();
    const label = full ? '退出全屏' : '进入全屏';
    for (const button of buttons) {
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(full));
      button.title = full ? '退出全屏（Esc）' : '进入浏览器全屏';
      button.querySelector('span').textContent = label;
    }
    notice.hidden = true;
  }
  async function exit() {
    if (current() === root) {
      try { await leave.call(document); }
      catch { explain('未能退出全屏，请按 Esc 或使用系统返回键。'); }
    } else if (hostActive) {
      window.storyNotify?.('exit-fullscreen');
    }
  }
  async function toggle() {
    if (active()) return exit();
    if (!request || document.fullscreenEnabled === false || document.webkitFullscreenEnabled === false) {
      explain('当前浏览器或嵌入窗口未开放全屏，请在支持全屏的浏览器中打开。');
      return;
    }
    try {
      // This must run directly in the click handler, before any asynchronous work.
      await request.call(root, {navigationUI: 'hide'});
    } catch {
      explain('浏览器拒绝了全屏请求，请检查此页面的全屏权限后重试。');
    }
  }
  function mount(container, id) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = id;
    button.dataset.nativeFullscreen = '';
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>' +
      '<path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/></svg><span></span>';
    button.addEventListener('click', toggle);
    buttons.push(button);
    container.append(button);
    sync();
  }
  window.schaleFullscreen = {
    exit,
    setHostActive(value) { hostActive = value === true; sync(); },
  };
  for (const name of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(name, sync);
  }
  // One Escape should leave fullscreen without also closing the story or the report.
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !active() || document.querySelector('dialog[open]')) return;
    e.stopImmediatePropagation();
    if (!e.repeat) exit();
  }, true);
  mount(document.querySelector('#roster .utility'), 'native-fullscreen');
  // The engine builds the pause card after loading, including on the linked page.
  const ui = document.getElementById('ui');
  const observer = new MutationObserver(attachPause);
  function attachPause() {
    const card = ui.querySelector('.menu .m-card[data-s="paused"]');
    if (!card) return;
    observer.disconnect();
    mount(card, 'pause-fullscreen');
  }
  observer.observe(ui, {childList:true, subtree:true});
  attachPause();
})();
