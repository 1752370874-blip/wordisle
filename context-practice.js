'use strict';

const ContextPractice = (() => {
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  const dialogues = [
    ['to go', '面包店', 'A: Would you like to eat here?', 'B: Two rolls to go, please.'],
    ['station', '周末坐火车', 'A: Where should we meet before the trip?', 'B: Let’s meet outside the station at nine.'],
    ['iced', '夏天买饮料', 'A: It’s really hot outside. What would you like?', 'B: Could I get an iced tea, please?'],
    ['with oat milk', '请朋友吃早餐', 'A: How do you make your porridge?', 'B: I make it with oat milk.'],
    ['due', '交设计稿', 'A: How much time do we have for the design?', 'B: The first draft is due on Tuesday.'],
    ['at noon', '约午饭', 'A: What time should we meet for lunch?', 'B: I can meet you at noon.'],
    ['hand it in', '交报名表', 'A: Can I email the form?', 'B: Please hand it in at the front desk.'],
    ['client call', '同事协调时间', 'A: Are you free to help before lunch?', 'B: I can help after my client call.'],
    ['move our meeting', '准备做小组展示', 'A: I have a class at that time.', 'B: Could we move our meeting to Tuesday?'],
    ['flexible', '调整志愿活动时间', 'A: Do I have to start at eight?', 'B: We can be flexible about the start time.'],
    ['pick up', '顺路取包裹', 'A: The shop closes before I finish work.', 'B: I can pick up your parcel on my way home.'],
    ['in advance', '周末旅行', 'A: Can we buy tickets on the day?', 'B: It’s cheaper if we book them in advance.'],
    ['check in', '到酒店', 'A: Our flight lands at ten in the morning.', 'B: We can leave our bags before we check in.']
  ];
  let dialog = null;

  function findExample(entry) {
    const { matchWords } = WordIsleSubtitles;
    const normalize = value => listeningWords(value).join(' ');
    const original = normalize(entry.e);

    function candidate(line, source, setup = '') {
      const normalized = normalize(line);
      if (!normalized || (original && (` ${original} `.includes(` ${normalized} `) || ` ${normalized} `.includes(` ${original} `)))) return null;
      const match = matchWords(line, entry.w);
      return match && { line, source, setup, ...match };
    }

    for (const [word, scene, setup, line] of dialogues) {
      if (normalize(word) === normalize(entry.w)) {
        const match = candidate(line, scene, setup);
        if (match) return match;
      }
    }
    const dictionaryEntry = lookupWord(entry.w);
    const dictionaryExample = dictionaryEntry?.e && candidate(dictionaryEntry.e, '离线词典');
    if (dictionaryExample) return dictionaryExample;
    for (const article of window.READINGS || []) {
      for (const paragraph of article.paragraphs) {
        if (!matchWords(paragraph, entry.w)) continue;
        for (const { segment } of segmenter.segment(paragraph)) {
          const match = candidate(segment.trim(), article.title);
          if (match) return match;
        }
      }
    }
    return null;
  }

  function open(entry, opener) {
    if (dialog || !entry?.w) return;
    const example = findExample(entry);
    if (!example) {
      toast('暂时没有找到这个表达的另一条例句。');
      return;
    }
    const panel = document.createElement('dialog');
    panel.className = 'sentence-practice context-practice';
    panel.classList.toggle('night', document.documentElement.classList.contains('wordisle-night'));
    panel.setAttribute('aria-labelledby', 'contextPracticeTitle');
    panel.innerHTML = `
      <header class="sentence-practice-header">
        <div><h2 id="contextPracticeTitle">换个场景练</h2><p>${esc(example.source)}</p></div>
        <button type="button" class="btn ghost small" data-context-close>关闭</button>
      </header>
      <div class="context-example" lang="en">
        ${example.setup ? `<p>${esc(example.setup)}</p>` : ''}
        <p>${esc(example.line.slice(0, example.start))}<span aria-label="待填写的表达">______</span>${esc(example.line.slice(example.end))}</p>
      </div>
      ${entry.m ? `<p class="sentence-practice-muted">释义提示 · ${esc(entry.m)}</p>` : ''}
      <form class="sentence-practice-form">
        <label>填入合适的英文表达 <input required maxlength="90" spellcheck="false" autocomplete="off" lang="en" autofocus></label>
        <div class="sentence-practice-tools">
          <button type="submit" class="btn primary">检查</button>
          <button type="button" class="btn ghost" data-context-reveal>看完整例句</button>
        </div>
        <p class="sentence-practice-feedback" role="status"></p>
        <p class="sentence-practice-reference" lang="en" hidden>${esc(example.line)}</p>
      </form>`;
    const form = panel.querySelector('form');
    const reference = panel.querySelector('.sentence-practice-reference');
    const feedback = panel.querySelector('[role="status"]');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const answer = listeningWords(form.querySelector('input').value).join(' ');
      const expected = listeningWords(example.line.slice(example.start, example.end)).join(' ');
      feedback.textContent = answer === expected ? '填对了。读一遍完整例句吧。' : '和这句原文用词不同，可以再试一次。';
      reference.hidden = answer !== expected;
    });
    panel.querySelector('[data-context-reveal]').addEventListener('click', () => { reference.hidden = false; });
    panel.querySelector('[data-context-close]').addEventListener('click', () => panel.close());
    panel.addEventListener('keydown', event => event.stopPropagation());
    panel.addEventListener('close', () => {
      panel.remove();
      dialog = null;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    }, { once: true });
    document.body.append(panel);
    dialog = panel;
    panel.showModal();
  }

  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-context-word][data-context-deck]');
    if (!button) return;
    const entry = deckById(button.dataset.contextDeck)?.words.find(word => word.w === button.dataset.contextWord);
    open(entry, button);
  });

  return { open, close: () => dialog?.close() };
})();
