(function () {
  'use strict';
  var cfg = window.SITE_CONFIG || {};
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js-ready');

  /* ==================== 1. 下载链接与站点配置（完全沿用 config.js） ==================== */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  var tip = document.getElementById('downloadTip');
  function showTip(msg) {
    if (!tip) return;
    tip.textContent = msg;
    tip.hidden = false;
  }

  function urlFor(key) {
    if (key === 'install') return cfg.installDownload || '';
    if (key === 'win') return cfg.winDownload || '';
    if (key === 'android') return cfg.androidDownload || '';
    if (key === 'repo') return cfg.github || '';
    return '';
  }

  document.querySelectorAll('[data-download]').forEach(function (el) {
    var key = el.getAttribute('data-download');
    var url = urlFor(key);
    if (url) {
      el.setAttribute('href', url);
      el.removeAttribute('aria-disabled');
      el.setAttribute('rel', 'noopener');
    } else {
      el.setAttribute('href', cfg.winDownloadFallback || '#download');
      el.setAttribute('aria-disabled', 'true');
    }
    el.addEventListener('click', function (e) {
      var u = urlFor(key);
      if (u) {
        if (key === 'install') showTip('正在从 GitHub Releases 下载安装包（约 ' + (cfg.installSize || '450 MB') + '）…');
        if (key === 'win') showTip('正在从 GitHub Releases 下载绿色版（约 ' + (cfg.winSize || '484 MB') + '）…');
        if (key === 'android') showTip('正在从 GitHub Releases 下载 Android 安装包 APK（约 ' + (cfg.androidSize || '40.4 MB') + '）…');
        return;
      }
      e.preventDefault();
      showTip('安装包直链暂不可用，正在打开 GitHub Releases 页面…');
      if (cfg.winDownloadFallback) window.open(cfg.winDownloadFallback, '_blank', 'noopener');

    });
  });

  document.querySelectorAll('[data-install-size]').forEach(function (el) {
    if (cfg.installSize) el.textContent = cfg.installSize;
  });
  document.querySelectorAll('[data-win-size]').forEach(function (el) {
    if (cfg.winSize) el.textContent = cfg.winSize;
  });
  document.querySelectorAll('[data-android-size]').forEach(function (el) {
    if (cfg.androidSize) el.textContent = cfg.androidSize;
  });

  if (cfg.enhance && Array.isArray(cfg.enhance.parts)) {
    document.querySelectorAll('[data-enhance]').forEach(function (el) {
      var idx = parseInt(el.getAttribute('data-enhance'), 10);
      var part = cfg.enhance.parts[idx];
      if (!part || !part.url) { el.setAttribute('aria-disabled', 'true'); return; }
      el.setAttribute('href', part.url);
      el.setAttribute('rel', 'noopener');
      var sizeEl = el.querySelector('[data-enhance-size]');
      if (sizeEl && part.size) sizeEl.textContent = part.size;
    });
    document.querySelectorAll('[data-enhance-total]').forEach(function (el) {
      if (cfg.enhance.totalSize) el.textContent = cfg.enhance.totalSize;
    });
  }

  var mail = document.getElementById('mailLink');
  if (mail && cfg.email) { mail.href = 'mailto:' + cfg.email; mail.textContent = cfg.email; mail.hidden = false; }
  var icpWrap = document.getElementById('icpWrap');
  var icp = document.getElementById('icp');
  if (icpWrap && icp && cfg.icp) { icp.textContent = cfg.icp; icpWrap.hidden = false; }
  var gh = document.getElementById('ghLink');
  if (gh && cfg.github) { gh.href = cfg.github; gh.hidden = false; }

  /* ==================== 2. 晨曦 / 星夜双主题一键切换 ==================== */
  var themeBtn = document.getElementById('siteThemeToggle');
  var themeMeta = document.getElementById('themeColorMeta');
  function applyTheme(night) {
    document.documentElement.classList.toggle('site-night', night);
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(night));
      var ic = themeBtn.querySelector('.theme-icon');
      var lb = themeBtn.querySelector('.theme-label');
      if (ic) ic.textContent = night ? '☀' : '☾';
      if (lb) lb.textContent = night ? '晨曦' : '星夜';
    }
    if (themeMeta) themeMeta.setAttribute('content', night ? '#0A0F22' : '#F5F6FC');
    try { localStorage.setItem('wordisle_site_night', night ? '1' : '0'); } catch (_) {}
  }
  try {
    if (localStorage.getItem('wordisle_site_night') === '1') applyTheme(true);
  } catch (_) {}
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      applyTheme(!document.documentElement.classList.contains('site-night'));
    });
  }

  /* ==================== 3. 二阶物理弹簧胶囊滑动器 ==================== */
  function moveSpringPill(host, pill, target, instant) {
    if (!host || !pill || !target) return;
    var hr = host.getBoundingClientRect();
    var tr = target.getBoundingClientRect();
    if (!tr.width || !tr.height) return;
    var toX = tr.left - hr.left;
    var toY = tr.top - hr.top;
    var prevX = parseFloat(pill.dataset.x || String(toX));
    var prevY = parseFloat(pill.dataset.y || String(toY));
    var prevW = parseFloat(pill.dataset.w || String(tr.width));
    pill.style.width = tr.width + 'px';
    pill.style.height = tr.height + 'px';
    pill.style.opacity = '1';
    pill.dataset.x = String(toX);
    pill.dataset.y = String(toY);
    pill.dataset.w = String(tr.width);

    if (instant || reducedMotion || typeof pill.animate !== 'function' || Math.abs(prevX - toX) < 1) {
      pill.style.transform = 'translate3d(' + toX.toFixed(1) + 'px,' + toY.toFixed(1) + 'px,0)';
      return;
    }

    var steps = 20, dur = 0.48, dt = dur / steps, k = 270, c = 16.4;
    var p = 0, v = 0, frames = [];
    for (var i = 0; i <= steps; i++) {
      if (i > 0) {
        for (var s = 0; s < 2; s++) {
          var a = (1 - p) * k - v * c;
          v += a * (dt * 0.5);
          p += v * (dt * 0.5);
        }
      }
      var x = prevX + (toX - prevX) * p;
      var w = prevW + (tr.width - prevW) * p;
      var speed = Math.min(1, Math.abs(v) / 6.5);
      var sx = (w / tr.width) * (1 + speed * 0.14);
      var sy = 1 / Math.sqrt(1 + speed * 0.14);
      frames.push({ transform: 'translate3d(' + x.toFixed(1) + 'px,' + toY.toFixed(1) + 'px,0) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')' });
    }
    frames[frames.length - 1] = { transform: 'translate3d(' + toX.toFixed(1) + 'px,' + toY.toFixed(1) + 'px,0) scale(1)' };
    pill.style.transform = 'translate3d(' + toX.toFixed(1) + 'px,' + toY.toFixed(1) + 'px,0)';
    pill.animate(frames, { duration: 480, easing: 'linear' });
  }

  var siteNav = document.getElementById('siteNav');
  var siteNavPill = document.getElementById('siteNavPill');
  if (siteNav && siteNavPill) {
    var navLinks = Array.prototype.slice.call(siteNav.querySelectorAll('a'));
    var syncTopNav = function (instant) {
      var cur = siteNav.querySelector('a.is-active') || navLinks[0];
      moveSpringPill(siteNav, siteNavPill, cur, instant);
    };
    navLinks.forEach(function (a) {
      a.addEventListener('click', function () {
        navLinks.forEach(function (x) { x.classList.remove('is-active'); });
        a.classList.add('is-active');
        syncTopNav(false);
      });
    });
    window.addEventListener('resize', function () { syncTopNav(true); }, { passive: true });
    requestAnimationFrame(function () { syncTopNav(true); });
  }

  /* ==================== 4. Hero 实机窗口多主题切换 ==================== */
  var heroSwitch = document.querySelector('.stage-switch');
  var heroImg = document.getElementById('heroShotImg');
  var heroTitle = document.getElementById('heroWinTitle');
  var HERO_VIEWS = {
    day: { src: 'assets/home.webp?v=4.0.3', title: '词屿 WordIsle v4.0 · 晨曦琉璃海岛' },
    night: { src: 'assets/home-night.webp?v=4.0.3', title: '词屿 WordIsle v4.0 · 星夜极光暗色模式' },
    study: { src: 'assets/study-night.webp?v=4.0.3', title: '词屿 WordIsle v4.0 · 语境唤醒与自然拼读音节' }
  };
  if (heroSwitch && heroImg) {
    var heroPill = heroSwitch.querySelector('.seg-pill');
    var heroBtns = Array.prototype.slice.call(heroSwitch.querySelectorAll('button'));
    var syncHeroPill = function (instant) {
      moveSpringPill(heroSwitch, heroPill, heroSwitch.querySelector('button.is-on'), instant);
    };
    heroBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-hero-theme');
        var item = HERO_VIEWS[key];
        if (!item) return;
        heroBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-selected', String(on));
        });
        syncHeroPill(false);
        heroImg.classList.add('is-swapping');
        setTimeout(function () {
          heroImg.src = item.src;
          if (heroTitle) heroTitle.textContent = item.title;
          heroImg.classList.remove('is-swapping');
        }, 120);
      });
    });
    window.addEventListener('resize', function () { syncHeroPill(true); }, { passive: true });
    requestAnimationFrame(function () { syncHeroPill(true); });
  }

  /* ==================== 5. 交互式在线试玩：4 模式科学背词 + Canvas 尘土随风消散 ==================== */
  var DEMO_WORDS = [
    {
      w: 'serendipity', syl: ['se', 'ren', 'di', 'pi', 'ty'], p: '/ˌser.ənˈdɪp.ə.ti/',
      m: 'n. 不期而遇的美好；意外发现珍宝的机缘',
      e: 'Finding this quiet island of words felt like pure serendipity.',
      t: '遇见这座宁静的词屿，宛如一场不期而遇的美好机缘。',
      distractors: ['n. 精确校准；精密仪器', 'adj. 持久坚韧的；不屈的', 'v. 迅速蒸发；逐渐消散']
    },
    {
      w: 'luminous', syl: ['lu', 'mi', 'nous'], p: '/ˈluː.mɪ.nəs/',
      m: 'adj. 熠熠生辉的；明澈动人的',
      e: 'Morning sunlight cast a luminous sheen across the harbor.',
      t: '晨光在海港水面洒下一层明澈熠熠的光泽。',
      distractors: ['adj. 含糊不清的；难以捉摸的', 'n. 漫长的航程；远行', 'v. 仔细审阅；核对校样']
    },
    {
      w: 'resilient', syl: ['re', 'sil', 'ient'], p: '/rɪˈzɪl.jənt/',
      m: 'adj. 具韧性的；能从容复原的',
      e: 'Steady daily habits build a calm and resilient mind.',
      t: '稳健的每日习惯会塑造出从容而具韧性的内心。',
      distractors: ['adj. 脆弱易碎的；短暂的', 'n. 宏伟建筑；地标奇观', 'v. 模仿效仿；复制样本']
    },
    {
      w: 'ephemeral', syl: ['e', 'phem', 'er', 'al'], p: '/ɪˈfem.ər.əl/',
      m: 'adj. 转瞬即逝的；朝生暮死的',
      e: 'Autumn twilight is brief and ephemeral, yet deeply memorable.',
      t: '秋日暮色短暂而转瞬即逝，却令人久久难忘。',
      distractors: ['adj. 永恒不变的；绵延不绝的', 'n. 语境线索；逻辑推演', 'v. 深入剖析；层层拆解']
    },
    {
      w: 'eloquence', syl: ['el', 'o', 'quence'], p: '/ˈel.ə.kwəns/',
      m: 'n. 雄辩；优雅而富有感染力的表达',
      e: 'Her quiet eloquence turned a complex idea into crystal clarity.',
      t: '她沉静而富有感染力的表达让复杂的思想瞬间澄明。',
      distractors: ['n. 沉默寡言；内敛克制', 'adj. 轻盈空灵的；超脱的', 'v. 精心编排；统筹规划']
    }
  ];

  var demoStage = document.getElementById('demoCardStage');
  var demoModesEl = document.getElementById('demoModes');
  var demoBarFill = document.getElementById('demoBarFill');
  var demoCounter = document.getElementById('demoCounter');
  var demoSpellSwitch = document.getElementById('demoSpellSwitch');
  var demoSpellLabel = document.getElementById('demoSpellLabel');
  var demoStatusBadge = document.getElementById('demoStatusBadge');
  var dustCanvas = document.getElementById('demoDustCanvas');
  var dustCtx = dustCanvas ? dustCanvas.getContext('2d') : null;

  var demoState = {
    mode: 'smart',
    spellOn: false,
    idx: 0,
    hint: false,
    revealed: false,
    typed: '',
    letterHint: 0,
    locked: false
  };

  var dustParticles = [];
  var dustRaf = 0;

  function stepDemoDust() {
    dustRaf = 0;
    if (!dustCtx || !dustCanvas) return;
    dustCtx.clearRect(0, 0, dustCanvas.width, dustCanvas.height);
    for (var i = dustParticles.length - 1; i >= 0; i--) {
      var p = dustParticles[i];
      p.vx = p.vx * 0.992 + 0.085;
      p.vy = p.vy * 0.99 - 0.036 + Math.sin(p.y * 0.025 + p.phase) * 0.09;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) { dustParticles.splice(i, 1); continue; }
      dustCtx.globalAlpha = p.alpha * p.life;
      dustCtx.fillStyle = p.color;
      var s = p.size * (0.5 + p.life * 0.55);
      dustCtx.fillRect(p.x, p.y, s, s);
    }
    dustCtx.globalAlpha = 1;
    if (dustParticles.length > 0) dustRaf = requestAnimationFrame(stepDemoDust);
  }

  function dissolveAndNext(statusText) {
    if (demoState.locked || !demoStage) return;
    demoState.locked = true;
    if (statusText && demoStatusBadge) demoStatusBadge.textContent = statusText;

    if (!reducedMotion && dustCanvas && dustCtx) {
      var shell = dustCanvas.parentElement;
      var sr = shell.getBoundingClientRect();
      var cr = demoStage.getBoundingClientRect();
      dustCanvas.width = Math.max(1, Math.round(sr.width));
      dustCanvas.height = Math.max(1, Math.round(sr.height));
      var ox = cr.left - sr.left;
      var oy = cr.top - sr.top;
      var night = document.documentElement.classList.contains('site-night');
      var colors = night
        ? ['#DCE6FF', '#96ACFF', '#BC98FF', '#5AE8CE']
        : ['#3A4672', '#5468F7', '#866CF6', '#24BFA6', '#B8C4EA'];
      for (var i = 0; i < 210; i++) {
        dustParticles.push({
          x: ox + Math.random() * cr.width,
          y: oy + Math.random() * cr.height,
          vx: 1.5 + Math.random() * 2.8,
          vy: -(0.35 + Math.random() * 1.45),
          size: 1.5 + Math.random() * 2.2,
          alpha: 0.85,
          life: 1,
          decay: 0.017 + Math.random() * 0.016,
          phase: Math.random() * 6.28,
          color: colors[(Math.random() * colors.length) | 0]
        });
      }
      if (!dustRaf) dustRaf = requestAnimationFrame(stepDemoDust);
      if (typeof demoStage.animate === 'function') {
        demoStage.animate([
          { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' },
          { opacity: 0, transform: 'translate3d(24px,-8px,0) scale(0.97)' }
        ], { duration: 290, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      }
    }

    setTimeout(function () {
      demoState.idx = (demoState.idx + 1) % DEMO_WORDS.length;
      demoState.hint = false;
      demoState.revealed = false;
      demoState.typed = '';
      demoState.letterHint = 0;
      demoState.locked = false;
      renderDemo(true);
    }, reducedMotion ? 80 : 300);
  }

  function effectiveDemoType() {
    if (demoState.mode === 'painless') return 'card';
    if (demoState.mode === 'choice') return 'choice';
    if (demoState.mode === 'spell') return 'spell';
    // smart 模式按进度与拼写开关自适应
    if (demoState.idx % 3 === 0) return 'card';
    if (demoState.idx % 3 === 1) return 'choice';
    return demoState.spellOn ? 'spell' : 'choice';
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function renderDemo(animateIn) {
    if (!demoStage) return;
    var item = DEMO_WORDS[demoState.idx];
    var type = effectiveDemoType();
    var pct = Math.round(((demoState.idx + 1) / DEMO_WORDS.length) * 100);
    if (demoBarFill) demoBarFill.style.width = pct + '%';
    if (demoCounter) demoCounter.textContent = (demoState.idx + 1) + ' / ' + DEMO_WORDS.length;

    var sylHtml = '<div class="demo-syllables">' + item.syl.map(function (s) { return '<span>' + escHtml(s) + '</span>'; }).join('<i>·</i>') + '</div>';
    var badgeLabel = type === 'card' ? (demoState.mode === 'painless' ? '无痛速刷' : '语境唤醒') : type === 'choice' ? '四选一提速' : '字母槽拼写';

    var html = '';
    if (type === 'card') {
      html =
        '<div class="demo-word-card">' +
          '<div class="demo-card-head"><span class="demo-tag">CET-6 / 雅思核心</span><span class="demo-tag soft">' + badgeLabel + '</span></div>' +
          '<h3 class="demo-word">' + escHtml(item.w) + '</h3>' +
          sylHtml +
          '<div class="demo-phon">' + escHtml(item.p) + '</div>' +
          (demoState.revealed
            ? '<div class="demo-meaning">' + escHtml(item.m) + '</div><div class="demo-clue">' + escHtml(item.e) + '<br><small>' + escHtml(item.t) + '</small></div>'
            : (demoState.hint ? '<div class="demo-clue"><strong>语境提示：</strong>' + escHtml(item.e) + '</div>' : '<div class="demo-clue">直接点「认识」一键化尘切题，或先点「例句提示」看语境。</div>')) +
        '</div>' +
        (!demoState.revealed
          ? '<div class="demo-scaffold"><button type="button" class="demo-mini-btn" data-demo-act="hint">例句提示</button><button type="button" class="demo-mini-btn" data-demo-act="reveal">看完整释义</button></div>'
          : '') +
        '<div class="demo-grade-row">' +
          '<button type="button" class="demo-grade again" data-demo-act="again">不认识</button>' +
          '<button type="button" class="demo-grade hard" data-demo-act="hard">模糊</button>' +
          '<button type="button" class="demo-grade good" data-demo-act="good">认识 ✦</button>' +
        '</div>';
    } else if (type === 'choice') {
      var opts = [{ text: item.m, ok: true }].concat(item.distractors.map(function (d) { return { text: d, ok: false }; }));
      // 稳定轮换选项位置
      var shift = demoState.idx % opts.length;
      opts = opts.slice(shift).concat(opts.slice(0, shift));
      html =
        '<div class="demo-word-card">' +
          '<div class="demo-card-head"><span class="demo-tag">选义强化</span><span class="demo-tag soft">' + badgeLabel + '</span></div>' +
          '<h3 class="demo-word">' + escHtml(item.w) + '</h3>' +
          sylHtml +
          '<div class="demo-phon">' + escHtml(item.p) + '</div>' +
        '</div>' +
        '<div class="demo-opts">' +
          opts.map(function (o, i) {
            return '<button type="button" class="demo-opt" data-demo-opt="' + (o.ok ? '1' : '0') + '"><span class="opt-n">' + (i + 1) + '</span><span>' + escHtml(o.text) + '</span></button>';
          }).join('') +
        '</div>';
    } else {
      var slots = item.w.split('').map(function (ch, i) {
        var u = demoState.typed[i] || '';
        var hinted = !u && i < demoState.letterHint;
        var cls = 'demo-slot' + (u ? (u.toLowerCase() === ch.toLowerCase() ? ' match' : ' typo') : hinted ? ' hinted' : '');
        return '<span class="' + cls + '">' + escHtml(u || (hinted ? ch : '')) + '</span>';
      }).join('');
      html =
        '<div class="demo-word-card">' +
          '<div class="demo-card-head"><span class="demo-tag">语境拼写</span><span class="demo-tag soft">' + badgeLabel + '</span></div>' +
          '<div class="demo-meaning">' + escHtml(item.m) + '</div>' +
          '<div class="demo-phon">' + escHtml(item.p) + ' · ' + item.w.length + ' 个字母</div>' +
          '<div class="demo-slots" id="demoSlots">' + slots + '</div>' +
          '<div class="demo-clue">' + escHtml(item.e.replace(new RegExp(item.w, 'i'), '________')) + '</div>' +
        '</div>' +
        '<div class="demo-spell-row">' +
          '<input id="demoSpellInput" class="demo-spell-input" autocomplete="off" spellcheck="false" placeholder="输入 ' + escHtml(item.w) + ' 体验实时字母槽…" value="' + escHtml(demoState.typed) + '">' +
          '<button type="button" class="btn btn-glass" data-demo-act="hint-letter">提示字母</button>' +
          '<button type="button" class="btn btn-primary" data-demo-act="check-spell">检查</button>' +
        '</div>';
    }

    demoStage.innerHTML = html;

    if (animateIn && !reducedMotion && typeof demoStage.animate === 'function') {
      demoStage.animate([
        { opacity: 0, transform: 'translate3d(0,22px,0) scale(0.95)' },
        { opacity: 1, transform: 'translate3d(0,-3px,0) scale(1.012)', offset: 0.6 },
        { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
      ], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    }
  }

  if (demoStage) {
    demoStage.addEventListener('click', function (e) {
      var opt = e.target.closest('[data-demo-opt]');
      if (opt && !demoState.locked) {
        var ok = opt.getAttribute('data-demo-opt') === '1';
        opt.classList.add(ok ? 'is-right' : 'is-wrong');
        if (ok) {
          setTimeout(function () { dissolveAndNext('答对了 · 已调度下次复习 ✦'); }, 180);
        } else if (demoStatusBadge) {
          demoStatusBadge.textContent = '再试一次 · 错词会在 3 词后自动回炉';
        }
        return;
      }

      var btn = e.target.closest('[data-demo-act]');
      if (!btn || demoState.locked) return;
      var act = btn.getAttribute('data-demo-act');
      var item = DEMO_WORDS[demoState.idx];
      if (act === 'hint') { demoState.hint = true; renderDemo(false); }
      else if (act === 'reveal') { demoState.revealed = true; renderDemo(false); }
      else if (act === 'good') { dissolveAndNext('一键直过 · 化尘切换下一词 ✦'); }
      else if (act === 'hard' || act === 'again') {
        if (!demoState.revealed) {
          demoState.revealed = true;
          if (demoStatusBadge) demoStatusBadge.textContent = act === 'again' ? '已安排 3 词后回炉巩固' : '已标为模糊 · 强化印象后继续';
          renderDemo(false);
        } else {
          dissolveAndNext('已记录巩固 · 进入下一词');
        }
      } else if (act === 'hint-letter') {
        demoState.letterHint = Math.min(item.w.length, Math.max(demoState.letterHint, demoState.typed.length) + 1);
        renderDemo(false);
      } else if (act === 'check-spell') {
        var inp = document.getElementById('demoSpellInput');
        var val = (inp ? inp.value : demoState.typed).trim();
        if (val.toLowerCase() === item.w.toLowerCase()) {
          dissolveAndNext('拼写完美 · 化尘切换下一词 ✦');
        } else {
          demoState.typed = val;
          if (demoStatusBadge) demoStatusBadge.textContent = '差一点！可点「提示字母」或直接输入 ' + item.w;
          renderDemo(false);
        }
      }
    });

    demoStage.addEventListener('input', function (e) {
      if (e.target.id !== 'demoSpellInput') return;
      var item = DEMO_WORDS[demoState.idx];
      demoState.typed = e.target.value;
      var slotsEl = document.getElementById('demoSlots');
      if (slotsEl) {
        slotsEl.innerHTML = item.w.split('').map(function (ch, i) {
          var u = demoState.typed[i] || '';
          var hinted = !u && i < demoState.letterHint;
          var cls = 'demo-slot' + (u ? (u.toLowerCase() === ch.toLowerCase() ? ' match' : ' typo') : hinted ? ' hinted' : '');
          return '<span class="' + cls + '">' + escHtml(u || (hinted ? ch : '')) + '</span>';
        }).join('');
      }
      if (demoState.typed.trim().toLowerCase() === item.w.toLowerCase()) {
        dissolveAndNext('拼写全对 · 化尘切换下一词 ✦');
      }
    });

    renderDemo(false);
  }

  if (demoModesEl) {
    var dmPill = demoModesEl.querySelector('.seg-pill');
    var dmBtns = Array.prototype.slice.call(demoModesEl.querySelectorAll('button'));
    var syncDemoPill = function (instant) {
      moveSpringPill(demoModesEl, dmPill, demoModesEl.querySelector('button.is-on'), instant);
    };
    dmBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        demoState.mode = btn.getAttribute('data-demo-mode') || 'smart';
        demoState.idx = 0; // 切换模式同步重置本轮进度！
        demoState.hint = false;
        demoState.revealed = false;
        demoState.typed = '';
        demoState.letterHint = 0;
        dmBtns.forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncDemoPill(false);
        if (demoStatusBadge) demoStatusBadge.textContent = '已切换至「' + btn.textContent + '」· 进度已重置';
        renderDemo(true);
      });
    });
    window.addEventListener('resize', function () { syncDemoPill(true); }, { passive: true });
    requestAnimationFrame(function () { syncDemoPill(true); });
  }

  if (demoSpellSwitch) {
    demoSpellSwitch.addEventListener('change', function () {
      demoState.spellOn = !!demoSpellSwitch.checked;
      if (demoSpellLabel) demoSpellLabel.textContent = demoState.spellOn ? '已开启 · 穿插拼写' : '已关闭 · 免打字';
      if (demoState.mode === 'smart') {
        demoState.idx = 0;
        renderDemo(true);
      }
    });
  }

  /* ==================== 6. 高清界面灯箱 ==================== */
  var lightbox = document.getElementById('siteLightbox');
  var lbImg = document.getElementById('lightboxImg');
  var lbCap = document.getElementById('lightboxCaption');
  if (lightbox && lbImg) {
    document.querySelectorAll('[data-lightbox-src]').forEach(function (card) {
      card.addEventListener('click', function () {
        lbImg.src = card.getAttribute('data-lightbox-src');
        lbImg.alt = card.getAttribute('data-lightbox-caption') || '';
        if (lbCap) lbCap.textContent = card.getAttribute('data-lightbox-caption') || '';
        lightbox.hidden = false;
      });
    });
    lightbox.querySelectorAll('[data-lightbox-close]').forEach(function (el) {
      el.addEventListener('click', function () { lightbox.hidden = true; });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !lightbox.hidden) lightbox.hidden = true;
    });
  }

  /* ==================== 7. 轻量 GPU 镜面光斑追踪（悬停单卡，零闲置开销） ==================== */
  if (!reducedMotion) {
    var litHost = null, litLayer = null, litOrb = null, litRect = null;
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var host = e.target.closest && e.target.closest('.glass-tilt');
      if (!host || host === litHost) return;
      if (litLayer) litLayer.classList.remove('is-lit');
      litHost = host;
      litRect = host.getBoundingClientRect();
      litLayer = host.querySelector(':scope > .glass-orb-layer');
      if (!litLayer) {
        litLayer = document.createElement('span');
        litLayer.className = 'glass-orb-layer';
        litLayer.setAttribute('aria-hidden', 'true');
        litLayer.innerHTML = '<i class="glass-orb"></i>';
        host.appendChild(litLayer);
      }
      litOrb = litLayer.firstElementChild;
      litOrb.style.transform = 'translate3d(' + (e.clientX - litRect.left).toFixed(1) + 'px,' + (e.clientY - litRect.top).toFixed(1) + 'px,0)';
      litLayer.classList.add('is-lit');
    }, { passive: true });

    document.addEventListener('pointermove', function (e) {
      if (!litHost || !litOrb || !litRect) return;
      litOrb.style.transform = 'translate3d(' + (e.clientX - litRect.left).toFixed(1) + 'px,' + (e.clientY - litRect.top).toFixed(1) + 'px,0)';
    }, { passive: true });

    document.addEventListener('pointerout', function (e) {
      if (!litHost) return;
      if (e.relatedTarget && litHost.contains(e.relatedTarget)) return;
      if (litLayer) litLayer.classList.remove('is-lit');
      litHost = null; litLayer = null; litOrb = null; litRect = null;
    }, { passive: true });
  }

  /* ==================== 8. 滚动渐显（IntersectionObserver） ==================== */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !reducedMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }
})();
