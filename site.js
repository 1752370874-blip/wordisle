(function () {
  var cfg = window.SITE_CONFIG || {};

  // 年份
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  // 下载按钮
  var tip = document.getElementById('downloadTip');
  function showTip(msg) {
    if (!tip) return;
    tip.textContent = msg;
    tip.hidden = false;
  }
  function urlFor(key) {
    if (key === 'install') return cfg.installDownload || '';
    if (key === 'win') return cfg.winDownload || '';
    if (key === 'mac') return cfg.macDownload || '';
    if (key === 'repo') return cfg.github || '';
    return '';
  }
  document.querySelectorAll('[data-download]').forEach(function (el) {
    var url = urlFor(el.getAttribute('data-download'));
    if (url) {
      el.setAttribute('href', url);
      el.removeAttribute('aria-disabled');
      el.setAttribute('rel', 'noopener');
    } else {
      el.setAttribute('href', cfg.winDownloadFallback || '#download');
      el.setAttribute('aria-disabled', 'true');
    }
  });
  document.querySelectorAll('[data-download]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      var key = el.getAttribute('data-download');
      var url = urlFor(key);
      if (url) {
        // 直链走 GitHub Releases：点击后告诉用户正在下载什么
        if (key === 'install') showTip('正在从 GitHub Releases 下载安装包（约 ' + (cfg.installSize || '450 MB') + '）…');
        if (key === 'win') showTip('正在从 GitHub Releases 下载绿色版（约 ' + (cfg.winSize || '484 MB') + '）…');
        if (key === 'mac') showTip('正在从 GitHub Releases 下载 Apple 芯片版 DMG…');
        return;
      }
      e.preventDefault();
      if (key === 'mac') {
        showTip('macOS 安装包链接暂不可用，请从 GitHub Releases 查看。');
      } else {
        showTip('安装包直链暂不可用，正在打开 GitHub Releases 页面…');
        if (cfg.winDownloadFallback) window.open(cfg.winDownloadFallback, '_blank', 'noopener');
      }
    });
  });

  // 体积文字
  document.querySelectorAll('[data-install-size]').forEach(function (el) {
    if (cfg.installSize) el.textContent = cfg.installSize;
  });
  document.querySelectorAll('[data-win-size]').forEach(function (el) {
    if (cfg.winSize) el.textContent = cfg.winSize;
  });

  // 离线增强包分卷
  if (cfg.enhance && Array.isArray(cfg.enhance.parts)) {
    document.querySelectorAll('[data-enhance]').forEach(function (el) {
      var index = parseInt(el.getAttribute('data-enhance'), 10);
      var part = cfg.enhance.parts[index];
      if (!part || !part.url) {
        el.setAttribute('aria-disabled', 'true');
        return;
      }
      el.setAttribute('href', part.url);
      el.setAttribute('rel', 'noopener');
      var sizeEl = el.querySelector('[data-enhance-size]');
      if (sizeEl && part.size) sizeEl.textContent = part.size;
    });
    document.querySelectorAll('[data-enhance-total]').forEach(function (el) {
      if (cfg.enhance.totalSize) el.textContent = cfg.enhance.totalSize;
    });
  }

  // 可选模型包（兼容旧配置）
  document.querySelectorAll('[data-model]').forEach(function (el) {
    var key = el.getAttribute('data-model');
    var item = cfg.models && cfg.models[key];
    if (!item || !item.url) {
      el.setAttribute('aria-disabled', 'true');
      return;
    }
    el.setAttribute('href', item.url);
    el.setAttribute('rel', 'noopener');
    var sizeEl = el.querySelector('[data-model-size]');
    if (sizeEl && item.size) sizeEl.textContent = item.size;
  });

  // 联系邮箱
  var mail = document.getElementById('mailLink');
  if (mail && cfg.email) {
    mail.href = 'mailto:' + cfg.email;
    mail.textContent = cfg.email;
    mail.hidden = false;
  }

  // 备案号
  var icpWrap = document.getElementById('icpWrap');
  var icp = document.getElementById('icp');
  if (icpWrap && icp && cfg.icp) {
    icp.textContent = cfg.icp;
    icpWrap.hidden = false;
  }

  // GitHub 仓库链接（页脚）
  var gh = document.getElementById('ghLink');
  if (gh && cfg.github) {
    gh.href = cfg.github;
    gh.hidden = false;
  }
})();
