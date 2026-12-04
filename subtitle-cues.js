'use strict';

(function expose(root) {
  const maxBytes = 4 * 1024 * 1024;
  const maxCues = 12000;
  const timing = /^\s*(\S+)\s*-->\s*(\S+)/;
  const stamp = /^(?:(\d{1,4}):)?(\d{2}):(\d{2})[.,](\d{3})$/;
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

  function decode(bytes) {
    const buffer = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (buffer[0] === 0xff && buffer[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
    if (buffer[0] === 0xfe && buffer[1] === 0xff) return new TextDecoder('utf-16be').decode(buffer);
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      return new TextDecoder('gb18030').decode(buffer);
    }
  }

  function seconds(value) {
    const result = stamp.exec(value);
    if (!result || +result[2] >= 60 || +result[3] >= 60) return NaN;
    return ((+(result[1] || 0) * 60 + +result[2]) * 60 + +result[3]) + +result[4] / 1000;
  }

  function plainText(value) {
    return value
      .replace(/<\/?(?:ruby|rt|b|i|u|c|v|lang|font)(?=[.\s>])[^>]*>/gi, '')
      .replace(/<\d{2}(?::\d{2}){1,2}\.\d{3}>|\{\\an[1-9]\}/g, '')
      .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi, (entity, name) => {
        const key = name.toLowerCase();
        if (Object.hasOwn(entities, key)) return entities[key];
        const code = key[1] === 'x' ? Number.parseInt(key.slice(2), 16) : Number(key.slice(1));
        return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : entity;
      }).trim();
  }

  function parse(source) {
    const cues = [];
    let skipped = 0;
    const text = String(source || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    for (const block of text.split(/\n[\t ]*\n+/)) {
      const lines = block.split('\n');
      if (/^(?:WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0].trim())) continue;
      const index = lines.findIndex(line => timing.test(line));
      if (index < 0) {
        if (block.trim()) skipped++;
        continue;
      }
      const [, startText, endText] = timing.exec(lines[index]);
      const start = seconds(startText);
      const end = seconds(endText);
      const content = plainText(lines.slice(index + 1).join('\n'));
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !content) {
        skipped++;
        continue;
      }
      cues.push({ start, end, text: content });
      if (cues.length > maxCues) throw new Error('这份字幕超过 12,000 条，请分段导入。');
    }
    cues.sort((a, b) => a.start - b.start || a.end - b.end);
    let maxEnd = 0;
    for (const cue of cues) {
      maxEnd = Math.max(maxEnd, cue.end);
      cue.maxEnd = maxEnd;
    }
    return { cues, skipped };
  }

  function cueAt(cues, time) {
    let left = 0;
    let right = cues.length;
    while (left < right) {
      const mid = Math.floor((right + left) / 2);
      if (cues[mid].start <= time) left = mid + 1;
      else right = mid;
    }
    for (let index = left - 1; index >= 0 && cues[index].maxEnd > time; index--) {
      if (cues[index].end > time) return index;
    }
    return -1;
  }

  const words = text => Array.from(String(text || '').matchAll(/\b[a-z0-9]+(?:['’][a-z]+)*/gi), match => ({
    word: match[0].replace(/’/g, "'").toLowerCase(),
    index: match.index,
    length: match[0].length
  }));

  function matchWords(text, phrase) {
    const tokens = words(text);
    const target = words(phrase).map(token => token.word);
    if (!target.length) return null;
    const index = tokens.findIndex((_, i) => target.every((word, count) => word === tokens[i + count]?.word));
    if (index === -1) return null;
    const last = tokens[index + target.length - 1];
    return { start: tokens[index].index, end: last.index + last.length };
  }

  const api = { decode, maxBytes, parse, cueAt, matchWords };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WordIsleSubtitles = api;
})(globalThis);
