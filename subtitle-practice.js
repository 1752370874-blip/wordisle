'use strict';

const SubtitlePractice = (() => {
  const session = {
    url: '', mediaName: '', subtitleName: '', notice: '', cues: [], selected: -1,
    time: 0, rate: 1, loop: false, hidden: false, reading: 0
  };
  let mounted = null;

  function view() {
    return `<section class="panel subtitle-study" id="subtitleStudy">
      <div class="subtitle-import">
        <label class="subtitle-file-picker">
          <input class="sr-only" type="file" accept=".mp4,.m4v,.webm,video/mp4,video/webm" data-subtitle-part="mediaInput" aria-label="选择视频">
          <span aria-hidden="true">选择视频</span><span data-subtitle-part="mediaName"></span>
        </label>
        <label class="subtitle-file-picker">
          <input class="sr-only" type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" data-subtitle-part="captionInput" aria-label="选择字幕">
          <span aria-hidden="true">选择字幕</span><span data-subtitle-part="subtitleName"></span>
        </label>
      </div>
      <p class="subtitle-file-status" data-subtitle-part="notice" role="status"></p>
      <div class="subtitle-workspace">
        <div class="subtitle-screen">
          <div class="subtitle-placeholder" data-subtitle-part="placeholder">选择本地 MP4 或 WebM 视频，以及对应的 SRT 或 VTT 字幕。</div>
          <video controls playsinline preload="metadata" disableRemotePlayback data-subtitle-part="player" aria-label="本地视频" hidden></video>
          <div class="subtitle-controls">
            <button type="button" class="btn small" data-subtitle-action="replay">重播这句</button>
            <label><input type="checkbox" data-subtitle-part="loop"> 循环本句</label>
            <label>语速 <select data-subtitle-part="rate">
              <option value="0.75">0.75×</option><option value="1">1×</option>
              <option value="1.25">1.25×</option><option value="1.5">1.5×</option>
            </select></label>
            <label><input type="checkbox" data-subtitle-part="hide"> 隐藏台词</label>
          </div>
          <p class="subtitle-file-status" data-subtitle-part="mediaStatus" role="status"></p>
        </div>
        <div class="subtitle-transcript">
          <div class="subtitle-navigation">
            <button type="button" class="btn small" data-subtitle-action="previous">上一条</button>
            <span data-subtitle-part="position"></span>
            <button type="button" class="btn small" data-subtitle-action="next">下一条</button>
          </div>
          <p class="subtitle-current" data-subtitle-part="line"></p>
          <form class="subtitle-save" data-subtitle-part="form" hidden>
            <label>收藏单词或短语 <input data-subtitle-part="expression" maxlength="90" lang="en" placeholder="点字幕里的词，或输入原句里的短语" required spellcheck="false"></label>
            <label>释义或笔记 <input data-subtitle-part="meaning" maxlength="160" placeholder="有词典释义时会自动填入"></label>
            <div class="subtitle-controls">
              <button type="submit" class="btn primary small">加入阅读生词</button>
              <button type="button" class="btn small" data-subtitle-action="change-context" hidden>换个场景练</button>
            </div>
            <p class="subtitle-file-status" data-subtitle-part="saveStatus" role="status"></p>
          </form>
          <ol class="subtitle-cue-list" data-subtitle-part="list" aria-label="附近的字幕"></ol>
        </div>
      </div>
    </section>`;
  }

  function timestamp(seconds) {
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const chunks = [Math.floor(total / 60) % 60, total % 60].map(n => String(n).padStart(2, '0'));
    return (hours ? hours + ':' : '') + chunks.join(':');
  }

  function localEntry(expression) {
    const key = expression.toLowerCase().replace(/’/g, "'");
    if (!key) return null;
    for (const lesson of window.READINGS || []) {
      const entry = lesson.vocab?.find(item => item.w.toLowerCase() === key);
      if (entry) return entry;
    }
    return lookupWord(expression);
  }

  function mount(panel) {
    const aborter = new AbortController();
    const on = (element, event, handler) => element.addEventListener(event, handler, { signal: aborter.signal });
    const part = name => panel.querySelector(`[data-subtitle-part="${name}"]`);
    const action = name => panel.querySelector(`[data-subtitle-action="${name}"]`);
    const player = part('player');
    const expression = part('expression');
    const meaning = part('meaning');
    let lastSaved = null;
    let painted = -2;
    let hiddenBefore;
    let paintedCues = null;
    let paintedStart = -1;
    let paintedMedia = '';
    let automaticMeaning = '';
    let replayCue = null;

    function adjacent(direction) {
      if (session.selected >= 0) return session.selected + direction;
      return direction < 0
        ? session.cues.findLastIndex(cue => cue.end <= session.time)
        : session.cues.findIndex(cue => cue.start > session.time);
    }

    function fillExpression(text) {
      expression.value = text;
      automaticMeaning = localEntry(text)?.m || '';
      meaning.value = automaticMeaning;
      lastSaved = null;
      part('saveStatus').textContent = '';
      action('change-context').hidden = true;
    }

    function paintCaption() {
      const index = session.selected;
      const cue = session.cues[index];
      const count = session.cues.length;
      const anchor = index >= 0 ? index : Math.max(0, adjacent(-1));
      const first = Math.min(Math.max(0, anchor - 3), Math.max(0, count - 7));
      if (painted === index && hiddenBefore === session.hidden && paintedCues === session.cues && paintedStart === first && paintedMedia === session.url) return;
      part('position').textContent = cue ? `${index + 1} / ${count} 条` : count ? `${count} 条字幕` : '暂无字幕';
      action('previous').disabled = !session.cues[adjacent(-1)];
      action('next').disabled = !session.cues[adjacent(1)];
      action('replay').disabled = !cue || !session.url;
      part('loop').disabled = !cue || !session.url;
      part('form').hidden = !cue || session.hidden || !/[a-z]/i.test(cue.text);
      if (painted !== index || paintedCues !== session.cues) fillExpression('');
      painted = index;
      hiddenBefore = session.hidden;
      paintedCues = session.cues;
      paintedStart = first;
      paintedMedia = session.url;
      const line = part('line');
      const list = part('list');
      const focusedCue = list.contains(document.activeElement);
      line.replaceChildren();
      list.replaceChildren();
      if (!cue || session.hidden) {
        line.textContent = cue ? '台词已隐藏' : '当前时间没有字幕。';
      } else {
        let offset = 0;
        for (const token of cue.text.matchAll(/[a-z]+(?:[’'-][a-z]+)*/gi)) {
          line.append(cue.text.slice(offset, token.index));
          const word = document.createElement('button');
          word.type = 'button';
          word.className = 'subtitle-word';
          word.dataset.subtitleWord = token[0];
          word.lang = 'en';
          word.textContent = token[0];
          line.append(word);
          offset = token.index + token[0].length;
        }
        line.append(cue.text.slice(offset));
      }
      for (let i = first; i < Math.min(first + 7, count); i++) {
        const item = document.createElement('li');
        const row = document.createElement('button');
        row.type = 'button';
        row.dataset.subtitleIndex = String(i);
        row.setAttribute('aria-current', String(i === index));
        const mark = document.createElement('span');
        mark.textContent = timestamp(session.cues[i].start);
        const text = document.createElement('span');
        text.textContent = session.hidden ? `第 ${i + 1} 条` : session.cues[i].text;
        row.append(mark, text);
        item.append(row);
        list.append(item);
      }
      if (focusedCue) (list.querySelector('[aria-current="true"]') || action('next')).focus({ preventScroll: true });
    }

    function paintFiles() {
      part('mediaName').textContent = session.mediaName || 'MP4 / WebM';
      part('subtitleName').textContent = session.subtitleName || 'SRT / VTT';
      part('notice').textContent = session.notice;
      part('placeholder').hidden = !!session.url;
      player.hidden = !session.url;
      paintCaption();
    }

    function loadPlayer() {
      if (!session.url) return;
      player.src = session.url;
      player.playbackRate = session.rate;
      part('mediaStatus').textContent = '';
    }

    function seek(index, play = false) {
      const cue = session.cues[index];
      if (!cue) return;
      if (session.url && Number.isFinite(player.duration) && cue.start >= player.duration) {
        part('mediaStatus').textContent = '这条字幕的起点超出视频时长，请核对文件。';
        return;
      }
      session.selected = index;
      session.time = cue.start;
      replayCue = play ? cue : null;
      paintCaption();
      if (!session.url) return;
      if (player.readyState) player.currentTime = cue.start;
      if (play) player.play().catch(() => { part('mediaStatus').textContent = '无法播放这段视频。请检查视频格式或重新选择文件。'; });
      else player.pause();
    }

    function follow() {
      if (player.seeking) return;
      session.time = player.currentTime;
      const cue = replayCue || (session.loop ? session.cues[session.selected] : null);
      if (!player.paused && cue) {
        if (session.time >= cue.end) {
          if (session.loop) player.currentTime = cue.start;
          else {
            replayCue = null;
            player.pause();
            player.currentTime = Math.max(cue.start, cue.end - 0.01);
          }
        }
        return;
      }
      const active = WordIsleSubtitles.cueAt(session.cues, session.time);
      if (active !== session.selected || active < 0) {
        session.selected = active;
        paintCaption();
      }
    }

    on(player, 'loadedmetadata', () => {
      if (session.time) player.currentTime = Math.min(session.time, player.duration || session.time);
      player.playbackRate = session.rate;
    });
    on(player, 'timeupdate', follow);
    on(player, 'seeked', () => {
      if (replayCue && (player.currentTime < replayCue.start - 0.01 || player.currentTime > replayCue.end + 0.01)) replayCue = null;
      follow();
    });
    on(player, 'ended', () => { if (session.loop) seek(session.selected, true); });
    on(player, 'error', () => { part('mediaStatus').textContent = '无法解码该视频。在词屿中可尝试 MP4（H.264）或 WebM。'; });

    on(part('mediaInput'), 'change', event => {
      const file = event.target.files[0];
      if (!file) return;
      replayCue = null;
      player.pause();
      if (session.url) URL.revokeObjectURL(session.url);
      session.url = URL.createObjectURL(file);
      session.mediaName = file.name;
      session.time = 0;
      session.selected = WordIsleSubtitles.cueAt(session.cues, 0);
      if (session.selected < 0 && session.cues.length) session.selected = 0;
      event.target.value = '';
      loadPlayer();
      paintFiles();
    });

    on(part('captionInput'), 'change', async event => {
      const file = event.target.files[0];
      if (!file) return;
      replayCue = null;
      event.target.value = '';
      const request = ++session.reading;
      session.notice = '正在读取字幕…';
      paintFiles();
      try {
        if (file.size > WordIsleSubtitles.maxBytes) throw new Error('字幕超过 4 MB，请分段导入。');
        const buffer = await file.arrayBuffer();
        if (request !== session.reading) return;
        const { cues, skipped } = WordIsleSubtitles.parse(WordIsleSubtitles.decode(buffer));
        if (!cues.length) throw new Error('未找到有效字幕。请检查 SRT/VTT 的时间戳。');
        session.cues = cues;
        session.subtitleName = file.name;
        const index = WordIsleSubtitles.cueAt(cues, session.time);
        session.selected = Math.max(0, index);
        session.notice = skipped ? `已载入 ${cues.length} 条字幕，跳过 ${skipped} 个无法读取的字幕段。` : `已载入 ${cues.length} 条字幕。`;
      } catch (error) {
        if (request !== session.reading) return;
        session.notice = error.message || '无法读取该字幕文件。';
      }
      mounted?.paintFiles();
    });

    on(part('rate'), 'change', event => {
      session.rate = Number(event.target.value);
      player.playbackRate = session.rate;
    });
    on(part('loop'), 'change', event => {
      session.loop = event.target.checked;
      const cue = session.cues[session.selected];
      if (session.loop && cue && (player.currentTime < cue.start || player.currentTime >= cue.end)) seek(session.selected, !player.paused);
    });
    on(part('hide'), 'change', event => {
      session.hidden = event.target.checked;
      paintCaption();
    });

    on(panel, 'click', event => {
      const row = event.target.closest('[data-subtitle-index]');
      if (row) return seek(Number(row.dataset.subtitleIndex));
      const word = event.target.closest('[data-subtitle-word]');
      if (word) {
        player.pause();
        fillExpression(word.dataset.subtitleWord);
        expression.focus({ preventScroll: true });
        return;
      }
      const command = event.target.closest('[data-subtitle-action]')?.dataset.subtitleAction;
      if (command === 'previous') seek(adjacent(-1));
      if (command === 'next') seek(adjacent(1));
      if (command === 'replay') seek(session.selected, true);
      if (command === 'change-context' && lastSaved) {
        player.pause();
        ContextPractice.open(lastSaved, action(command));
      }
    });

    on(part('form'), 'focusin', () => player.pause());
    on(expression, 'input', () => {
      if (meaning.value === automaticMeaning) meaning.value = '';
      automaticMeaning = '';
      lastSaved = null;
      action('change-context').hidden = true;
    });
    on(expression, 'change', () => {
      if (!meaning.value.trim()) {
        automaticMeaning = localEntry(expression.value.trim())?.m || '';
        meaning.value = automaticMeaning;
      }
    });
    on(part('form'), 'submit', event => {
      event.preventDefault();
      const cue = session.cues[session.selected];
      if (!cue || session.hidden) return;
      const typed = expression.value.trim();
      const range = WordIsleSubtitles.matchWords(cue.text, typed);
      const status = part('saveStatus');
      if (!range || !/[a-z]/i.test(typed)) {
        status.textContent = '请输入当前字幕里的英文单词或连续短语。';
        return;
      }
      const found = localEntry(typed);
      const note = meaning.value.trim() || found?.m;
      if (!note) {
        status.textContent = '这个表达没有现成释义，可以先写一句自己的笔记。';
        meaning.focus();
        return;
      }
      const exact = cue.text.slice(range.start, range.end);
      lastSaved = { w: exact.toLowerCase().replace(/’/g, "'"), p: found?.p || '', pos: found?.pos || '', m: note, e: cue.text.slice(0, 800), t: '' };
      addToReadingDeck(lastSaved);
      status.textContent = `「${lastSaved.w}」可在词书广场的「阅读生词」里练习。`;
      action('change-context').hidden = false;
    });

    part('rate').value = String(session.rate);
    part('loop').checked = session.loop;
    part('hide').checked = session.hidden;
    loadPlayer();
    paintFiles();
    return {
      panel,
      paintFiles,
      leave() {
        aborter.abort();
        player.pause();
        if (player.readyState) session.time = player.currentTime;
        player.removeAttribute('src');
        player.load();
      }
    };
  }

  function sync() {
    const panel = document.getElementById('subtitleStudy');
    if (!panel || mounted?.panel === panel) return;
    leave();
    mounted = mount(panel);
  }

  function leave() {
    mounted?.leave();
    mounted = null;
  }

  window.addEventListener('pagehide', () => {
    leave();
    if (session.url) URL.revokeObjectURL(session.url);
  });

  return { view, sync, leave };
})();
