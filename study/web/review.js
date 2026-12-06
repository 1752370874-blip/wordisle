'use strict';

const WordIsleWebReview = (() => {
  const min = 80;
  const max = 97;
  const days = 21;
  const exampleStability = 7;

  function target() {
    const value = Number(store.settings.reviewRetention);
    return Number.isFinite(value) && value >= min && value <= max ? Math.round(value) : 90;
  }

  function settingsHtml() {
    return '<section class="panel web-review"><h3>复习频率与遗忘曲线</h3>' +
      '<label for="web-retention">目标记忆率 <output id="web-retention-value" for="web-retention">' + target() + '%</output></label>' +
      '<input id="web-retention" type="range" min="' + min + '" max="' + max + '" step="1" value="' + target() + '">' +
      '<p class="muted">目标记忆率越高，复习越频繁。设置用于之后生成的复习安排，已排好的复习日期照常执行。</p>' +
      '<figure><canvas id="web-retention-chart" width="600" height="186" aria-hidden="true"></canvas>' +
      '<figcaption id="web-retention-caption"></figcaption></figure></section>';
  }

  function draw(value = target()) {
    const canvas = document.querySelector('#web-retention-chart');
    if (!canvas) return;
    const context = canvas.getContext('2d');
    const interval = WordIsleCurve.intervalDays(exampleStability, value / 100);
    document.querySelector('#web-retention-value').value = value + '%';
    document.querySelector('#web-retention-caption').textContent =
      '以记忆稳定性为 7 天的词为例，建议约 ' + interval + ' 天后复习。每个词会根据答题表现独立安排。';
    if (!context) return;

    const left = 50, top = 16, width = 522, height = 135;
    const x = day => left + day / days * width;
    const y = probability => top + (1 - probability) / 0.25 * height;
    const color = getComputedStyle(canvas).color;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = '14px system-ui';
    context.fillStyle = color;
    context.strokeStyle = color;

    for (const p of [1, 0.9, 0.8]) {
      context.globalAlpha = 0.7;
      context.fillText(Math.round(p * 100) + '%', 0, y(p) + 5);
      context.globalAlpha = 0.16;
      context.beginPath();
      context.moveTo(left, y(p));
      context.lineTo(left + width, y(p));
      context.stroke();
    }
    context.globalAlpha = 0.7;
    for (const day of [0, 7, 14, 21]) context.fillText(day + ' 天', x(day) - 8, 175);
    context.globalAlpha = 1;
    context.lineWidth = 3;
    context.strokeStyle = document.documentElement.classList.contains('wordisle-night') ? '#83dfc2' : '#197b68';
    context.beginPath();
    context.moveTo(x(0), y(1));
    for (let day = 0.25; day <= days; day += 0.25) {
      context.lineTo(x(day), y(WordIsleCurve.retrievability(day, exampleStability)));
    }
    context.stroke();
    const due = Math.min(days, interval);
    context.fillStyle = context.strokeStyle;
    context.beginPath();
    context.arc(x(due), y(WordIsleCurve.retrievability(due, exampleStability)), 5, 0, 2 * Math.PI);
    context.fill();
  }

  document.addEventListener('input', event => {
    if (event.target.id === 'web-retention') draw(Number(event.target.value));
  });
  document.addEventListener('change', event => {
    if (event.target.id !== 'web-retention') return;
    store.settings.reviewRetention = Number(event.target.value);
    flushSave();
  });

  return { settingsHtml, draw };
})();
