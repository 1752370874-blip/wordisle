'use strict';
/* ==========================================================================
   词屿 WordIsle · 科学记忆方式引擎 (StudyMethods)
   融合：
   - 不背单词：语境优先 + 渐进脚手架提示（先看例句猜义，再揭晓全解）+ 本轮间隔 3 词精准回炉
   - 无痛单词：自然拼读音节切分 + 1 键直过熟词 + 可选拼写开关（零强迫打字压力）
   - 百词斩：高反馈四选一 + 一击斩词 + 场景联想助记 + 答对化尘飘散
   ========================================================================== */
const StudyMethods = (() => {
  const MODE_CARDS = [
    {
      id: 'smart',
      badge: '推荐',
      name: '智能记忆',
      en: 'ADAPTIVE FLOW',
      desc: '按掌握度自动编排：新词先语境唤醒，熟词四选一提速，可选穿插拼写校验。'
    },
    {
      id: 'painless',
      badge: '无痛',
      name: '无痛速刷',
      en: 'PAINLESS RECALL',
      desc: '音节拆解 + 渐进例句提示 + 一键直过，全程免打字零压力，适合高效拓词。'
    },
    {
      id: 'choice',
      badge: '提速',
      name: '选义强化',
      en: 'RAPID CHOICE',
      desc: '看词或听音四选一，答对即化尘切题，快速建立条件反射般的词义辨识。'
    },
    {
      id: 'spell',
      badge: '精写',
      name: '语境拼写',
      en: 'LETTER SPELLING',
      desc: '字母槽实时反馈 + 音节提示 + 逐字解锁，把认识的词真正练成会写的积极词汇。'
    }
  ];

  function spellingEnabled() {
    return typeof store !== 'undefined' && store?.settings?.enableSpelling === true;
  }

  /* 轻量化英文自然拼读视觉音节拆解（严格保证拼接后 100% 还原原词，绝不丢字母） */
  function syllabifyWord(word) {
    const clean = String(word || '').trim();
    if (!clean || clean.length <= 4 || /[^a-zA-Z]/.test(clean)) return [];
    const lower = clean.toLowerCase();
    const parts = lower.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?=[^aeiouy]))?/gi) || [];
    const consumed = parts.join('');
    if (consumed.length < lower.length && parts.length) {
      parts[parts.length - 1] += lower.slice(consumed.length);
    }
    if (parts.length <= 1) return [];
    const merged = [];
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      if (merged.length && (!/[aeiouy]/i.test(seg) || (i === parts.length - 1 && seg.length === 1 && seg !== 'a' && seg !== 'i' && seg !== 'y'))) {
        merged[merged.length - 1] += seg;
      } else {
        merged.push(seg);
      }
    }
    if (merged.join('') !== lower || merged.length <= 1) return [];
    return merged;
  }

  function syllableHtml(word) {
    const parts = syllabifyWord(word);
    if (!parts.length) return '';
    return '<div class="syllable-strip" aria-label="自然拼读音节切分">' +
      parts.map(p => '<span>' + esc(p) + '</span>').join('<i>·</i>') +
    '</div>';
  }

  /* 智能记忆模式：依据单个词的真实掌握阶段 + 用户的「拼写巩固」开关动态选最有效题型 */
  function resolveSmartType(w, idx, total) {
    const st = typeof stOf === 'function' ? stOf(w.key) : null;
    const okCount = st?.ok || 0;
    const badCount = st?.bad || 0;
    const isFresh = !st || st.s === 'new' || okCount === 0;
    const canSpell = spellingEnabled();

    // 1. 新词初遇：不背单词/无痛单词式语境唤醒卡（先建立音形义与例句联结）
    if (isFresh) return 'card';

    // 2. 近期常错词：四选一或听音选义低摩擦反复强化
    if (badCount > okCount) return idx % 3 === 0 ? 'listenChoice' : 'choice';

    // 3. 已学过 1–2 次：四选一 / 中选英 提速提取
    if (okCount <= 2) {
      if (canSpell && idx % 3 === 2) return (typeof clozeOf === 'function' && clozeOf(w)) ? 'cloze' : 'spell';
      return idx % 3 === 1 ? 'reverse' : 'choice';
    }

    // 4. 较熟词（3 次及以上）：开启拼写则用语境填空/拼写内化；关闭拼写则听音选义/中选英巩固
    if (canSpell) {
      if (idx % 2 === 0 && typeof clozeOf === 'function' && clozeOf(w)) return 'cloze';
      return 'spell';
    }
    return idx % 2 === 0 ? 'listenChoice' : 'reverse';
  }

  /* 为整轮学习生成智能题型序列 */
  function buildSmartTypes(words) {
    return words.map((w, i) => resolveSmartType(w, i, words.length));
  }

  /* 拼写字母槽实时可视化 HTML（支持空格/连字符、逐字提示与实时正误高亮） */
  function letterSlotsHtml(word, typed, revealedCount, answered) {
    const target = String(word || '');
    const input = String(typed || '');
    const chars = target.split('');
    const slots = chars.map((ch, i) => {
      if (ch === ' ' || ch === '-') {
        return '<span class="letter-slot sep">' + esc(ch === ' ' ? '␣' : '-') + '</span>';
      }
      const u = input[i] || '';
      const hasTyped = u.length > 0;
      const isHint = !hasTyped && i < revealedCount;
      const shown = hasTyped ? u : isHint ? ch : (answered ? ch : '');
      let cls = 'letter-slot';
      if (answered) {
        cls += (u.toLowerCase() === ch.toLowerCase()) ? ' ok' : ' miss';
      } else if (hasTyped) {
        cls += (u.toLowerCase() === ch.toLowerCase()) ? ' match' : ' typo';
      } else if (isHint) {
        cls += ' hinted';
      } else if (i === input.length) {
        cls += ' caret';
      }
      return '<span class="' + cls + '">' + esc(shown) + '</span>';
    }).join('');
    return '<div class="letter-slots" aria-hidden="true">' + slots + '</div>';
  }

  /* 首页「科学记忆方式与拼写设置」控制台卡片 */
  function homePickerHtml(currentPractice) {
    const activeId = MODE_CARDS.some(m => m.id === currentPractice)
      ? currentPractice
      : (['cloze', 'dictation'].includes(currentPractice) ? 'spell' : currentPractice === 'listenChoice' ? 'choice' : currentPractice === 'sprint' ? 'painless' : 'smart');
    const spellOn = spellingEnabled();

    return '<section class="panel method-studio" aria-label="背词方式与拼写设置">' +
      '<div class="method-studio-head">' +
        '<div>' +
          '<span class="product-kicker">科学记忆引擎</span>' +
          '<h3>选择最顺手的背词模式</h3>' +
        '</div>' +
        '<label class="method-spell-pill" title="关闭时全程免打字，开启后在智能记忆与小测中穿插拼写训练">' +
          '<span class="method-spell-text"><b>拼写巩固</b><small>' + (spellOn ? '已开启 · 穿插拼写校验' : '已关闭 · 轻松无痛免打字') + '</small></span>' +
          '<span class="switch"><input type="checkbox" data-study-method="spelling"' + (spellOn ? ' checked' : '') + '><span class="track"></span></span>' +
        '</label>' +
      '</div>' +
      '<div class="method-grid">' +
        MODE_CARDS.map(m =>
          '<button type="button" class="method-card' + (activeId === m.id ? ' on' : '') + '" data-act="practice" data-mode="' + m.id + '" aria-pressed="' + (activeId === m.id) + '">' +
            '<div class="method-card-top"><span class="method-en">' + m.en + '</span><span class="method-badge">' + m.badge + '</span></div>' +
            '<b>' + m.name + '</b>' +
            '<p>' + m.desc + '</p>' +
          '</button>'
        ).join('') +
      '</div>' +
    '</section>';
  }

  /* 学习页顶部轻量状态条：显示当前模式 + 快捷切换拼写开关 */
  function studyToolbarBadge(w, type) {
    const names = {
      card: session?.mode === 'painless' ? '无痛速刷' : '语境唤醒',
      choice: '英文选义',
      reverse: '中文选词',
      listenChoice: '听音选义',
      spell: '字母槽拼写',
      cloze: '例句填空拼写',
      dictation: '听音拼写'
    };
    const isRequeued = !!(session?.requeued && w && session.requeued[w.key]);
    return '<span class="badge soft">' + esc(names[type] || '词汇研修') + '</span>' +
      (isRequeued ? '<span class="badge requeue-badge">本轮巩固</span>' : '');
  }

  document.addEventListener('change', e => {
    if (e.target?.dataset?.studyMethod !== 'spelling') return;
    if (typeof store === 'undefined') return;
    const nextVal = !!e.target.checked;
    const changed = store.settings.enableSpelling !== nextVal;
    store.settings.enableSpelling = nextVal;
    let resetPending = false;
    if (changed && typeof ProductFlow !== 'undefined' && ProductFlow.pending() && typeof session !== 'undefined' && session && (session.mode === 'smart' || session.mode === 'mixed')) {
      resetPending = ProductFlow.resetRound();
    } else if (typeof save === 'function') {
      save();
    }
    if (typeof render === 'function') render();
    if (typeof toast === 'function') {
      if (resetPending) {
        toast(store.settings.enableSpelling
          ? '已开启拼写巩固，本轮进度已重置，将按新设置从头开始'
          : '已关闭拼写巩固，本轮进度已重置，将按新设置从头开始');
      } else {
        toast(store.settings.enableSpelling
          ? '已开启拼写巩固：熟词与小测将自动穿插拼写训练'
          : '已关闭拼写巩固：保持轻松无痛免打字节奏');
      }
    }
  });

  return {
    MODE_CARDS,
    spellingEnabled,
    syllabifyWord,
    syllableHtml,
    resolveSmartType,
    buildSmartTypes,
    letterSlotsHtml,
    homePickerHtml,
    studyToolbarBadge
  };
})();
window.StudyMethods = StudyMethods;
