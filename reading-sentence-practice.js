'use strict';

const ReadingSentencePractice = (() => {
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  let activeDialog = null;

  function sentences(paragraph) {
    return Array.from(segmenter.segment(paragraph), part => part.segment.trim())
      .flatMap(sentence => splitForTts(sentence, 360))
      .filter(sentence => /[a-z]/i.test(sentence));
  }

  function close() {
    activeDialog?.close();
  }

  function open(article, paragraphIndex, trigger) {
    if (activeDialog || !article?.paragraphs[paragraphIndex]) return;
    const items = sentences(article.paragraphs[paragraphIndex]).map(text => ({ text, answer: '', revealed: false, result: null }));
    if (!items.length) {
      toast('这一段没有可练习的英文句子。');
      return;
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'sentence-practice';
    dialog.classList.toggle('night', !!document.querySelector('.wordisle-night, .club-reader.theme-night'));
    dialog.setAttribute('aria-labelledby', 'sentencePracticeTitle');
    dialog.innerHTML = `
      <header class="sentence-practice-header">
        <div><h2 id="sentencePracticeTitle">逐句精练</h2><p data-part="source"></p></div>
        <button type="button" class="btn ghost small" data-action="close">关闭</button>
      </header>
      <div class="sentence-practice-navigation" aria-label="选择练习句子">
        <button type="button" class="btn small" data-action="previous">上一句</button>
        <span data-part="position" aria-live="polite"></span>
        <button type="button" class="btn small" data-action="next">下一句</button>
      </div>
      <div class="sentence-practice-tools">
        <button type="button" class="btn primary" data-action="play" autofocus>听这句</button>
        <button type="button" class="btn ghost" data-action="stop">停止</button>
        <label>语速 <select data-part="rate"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option></select></label>
        <span class="sentence-practice-muted">本地合成语音</span>
      </div>
      <p class="sentence-practice-feedback" data-part="audio-status" role="status"></p>
      <form class="sentence-practice-form">
        <label>写下你听到的英语 <textarea data-part="answer" rows="3" maxlength="1000" lang="en" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="可以多听几遍，再检查。"></textarea></label>
        <div class="sentence-practice-tools">
          <button type="submit" class="btn primary" data-part="check">检查听写</button>
          <button type="button" class="btn ghost" data-action="reveal" aria-controls="sentencePracticeReference" aria-expanded="false">查看原句</button>
        </div>
        <p id="sentencePracticeReference" class="sentence-practice-reference" data-part="reference" lang="en" hidden></p>
        <p class="sentence-practice-feedback" data-part="feedback" role="status"></p>
        <div class="sentence-practice-words" data-part="words" aria-label="收藏漏听或听错的词" hidden></div>
      </form>`;

    const part = name => dialog.querySelector(`[data-part="${name}"]`);
    const action = name => dialog.querySelector(`[data-action="${name}"]`);
    const answer = part('answer');
    const rate = part('rate');
    const saved = new Set(store.reading?.articles?.[article.id]?.savedWords || []);
    const lexicon = new Map((article.vocab || []).map(entry => [entry.w.toLowerCase(), entry]));
    let position = 0;
    let playbackToken;
    let addedWord = false;

    function stopPlayback() {
      const stillPlaying = playbackToken === speakToken;
      playbackToken = undefined;
      if (stillPlaying) stopSpeak();
      part('audio-status').textContent = '';
    }

    function paintResult(item) {
      const feedback = part('feedback');
      const words = part('words');
      words.replaceChildren();
      words.hidden = true;
      if (!item.result) {
        feedback.textContent = '';
        return;
      }

      const { score, missed, extra, changed } = item.result;
      const details = [];
      if (missed.length) details.push(`漏写 ${missed.join('、')}`);
      if (changed.length) details.push(`写成 ${changed.map(({ actual, expected }) => `${actual} → ${expected}`).join('、')}`);
      if (extra.length) details.push(`多写 ${extra.join('、')}`);
      feedback.textContent = details.length ? `文字匹配度 ${score}% · ${details.join('；')}` : '这句听写正确。标点和大小写不计分。';

      const entries = new Map();
      for (const word of new Set([...missed, ...changed.map(change => change.expected)])) {
        const entry = lexicon.get(word) || lookupWord(word);
        if (entry) entries.set(entry.w.toLowerCase(), entry);
      }
      for (const [key, entry] of entries) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn small';
        button.textContent = `${saved.has(key) ? '已收藏' : '收藏'} ${entry.w}`;
        button.disabled = saved.has(key);
        button.addEventListener('click', () => {
          addToReadingDeck({ ...entry, e: item.text, t: '' });
          ReadingClub.rememberWord(entry);
          saved.add(key);
          addedWord = true;
          paintResult(item);
          (words.querySelector('button:not(:disabled)') || part('check')).focus();
        });
        words.append(button);
      }
      words.hidden = entries.size === 0;
    }

    function paint() {
      const item = items[position];
      part('position').textContent = `第 ${position + 1} / ${items.length} 句`;
      action('previous').disabled = position === 0;
      action('next').disabled = position === items.length - 1;
      answer.value = item.answer;
      part('check').disabled = !listeningWords(item.answer).length;
      part('reference').textContent = item.revealed ? item.text : '';
      part('reference').hidden = !item.revealed;
      action('reveal').textContent = item.revealed ? '隐藏原句' : '查看原句';
      action('reveal').setAttribute('aria-expanded', String(item.revealed));
      paintResult(item);
    }

    dialog.addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const command = button.dataset.action;
      if (command === 'close') return close();
      if (command === 'stop') return stopPlayback();
      const item = items[position];
      if (command === 'play') {
        stopPlayback();
        const spokenText = item.text.replace(/["“”]/g, '');
        speak(spokenText, Number(rate.value), {
          localOnly: true,
          onUnavailable: message => {
            if (dialog.open && playbackToken === speakToken) part('audio-status').textContent = message;
          }
        });
        playbackToken = speakToken;
        return;
      }
      if (command === 'reveal') item.revealed = !item.revealed;
      else {
        stopPlayback();
        position += command === 'previous' ? -1 : 1;
      }
      paint();
      if (button.disabled) action('play').focus();
    });

    answer.addEventListener('input', () => {
      const item = items[position];
      item.answer = answer.value;
      item.result = null;
      part('check').disabled = !listeningWords(item.answer).length;
      paintResult(item);
    });

    dialog.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const item = items[position];
      if (!listeningWords(item.answer).length) return;
      item.result = listeningCompare(item.text, item.answer);
      item.revealed = true;
      paint();
    });

    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
      stopPlayback();
      activeDialog = null;
      dialog.remove();
      if (state.view !== 'readings' || state.readingId !== article.id) return;
      if (addedWord) render();
      const opener = trigger.isConnected ? trigger : document.querySelector(`[data-sentence-practice="${paragraphIndex}"]`);
      opener?.focus({ preventScroll: true });
    }, { once: true });

    if (reader.playing || reader.paused) readerStop(false);
    stopSpeak();
    hideDictPop();
    part('source').textContent = `${article.title} · 第 ${paragraphIndex + 1} 段`;
    rate.value = String(ReadingClub.rate);
    paint();
    document.body.append(dialog);
    activeDialog = dialog;
    dialog.showModal();
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('[data-sentence-practice]');
    if (trigger && state.view === 'readings') open(currentReading(), Number(trigger.dataset.sentencePractice), trigger);
  });

  return { close };
})();
