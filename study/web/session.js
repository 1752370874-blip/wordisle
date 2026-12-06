'use strict';

// Browser edition uses one local study space on this origin.
const AccountSession = (() => {
  const key = 'wordisle.web.study.v1';
  let raw = null;

  async function start(run) {
    try {
      raw = localStorage.getItem(key);
    } catch (_) {
      document.querySelector('#web-storage-notice').hidden = false;
    }
    await run();
    document.body.classList.remove('account-pending');
    document.body.classList.add('account-ready');
    window.addEventListener('pagehide', () => {
      if (!saveTimer) return;
      clearTimeout(saveTimer);
      flushSave();
    });
  }

  async function save(value) {
    try {
      if (localStorage.getItem(key) !== raw) {
        const message = '另一个标签页已更新学习记录。请先导出当前进度，再刷新页面。';
        const notice = document.querySelector('#web-storage-notice');
        notice.textContent = message;
        notice.hidden = false;
        throw new Error(message);
      }
      localStorage.setItem(key, value);
      raw = value;
      return true;
    } catch (error) {
      const notice = document.querySelector('#web-storage-notice');
      if (!notice.hidden) throw error;
      notice.hidden = false;
      throw new Error('浏览器无法写入存储，请先导出 JSON 备份。');
    }
  }

  function settingsHtml() {
    return '<section class="panel"><h3>浏览器学习空间</h3><p class="muted">无需登录。词书、笔记和学习进度保存在当前浏览器。换设备前可在数据设置中导出 JSON。</p></section>';
  }

  return {
    start, save, settingsHtml, sync() {},
    flush: () => flushSave(),
    completeOnboarding: async () => null,
    get raw() { return raw; },
    get profile() { return null; }
  };
})();
