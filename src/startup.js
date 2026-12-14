// Until the roster is ready, show the title and a useful message on loading errors.
(() => {
  const root = document.documentElement;
  const local = location.protocol === 'file:';
  let problem = '';
  function render() {
    const label = document.getElementById('boot-msg');
    if (!label || !problem) return;
    const boot = document.getElementById('boot');
    boot.hidden = false;
    boot.classList.remove('done');
    root.classList.add('load-failed');
    label.textContent = problem;
    const retry = document.getElementById('boot-retry');
    retry.hidden = local;
    retry.onclick = () => location.reload();
  }
  addEventListener('error', event => {
    if (local || !root.classList.contains('starting')) return;
    if (event.target?.matches?.('script[data-game], link[rel="stylesheet"]') ||
        event.filename && /\/(src|vendor)\//.test(event.filename)) {
      problem = '未能加载游戏文件，请检查网络后重试。';
      render();
    }
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    if (local) problem = '这是网站入口。Windows 请双击同目录的 preview.cmd，或通过静态服务器打开。';
    if (problem) render();
    else root.classList.remove('starting');
  });
})();
