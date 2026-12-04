'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, decode, cueAt, matchWords } = require('../subtitle-cues.js');

test('SRT preserves multiple lines, sorts cues, and skips invalid time ranges', () => {
  const text = '\uFEFF3\r\n00:00:08,200 --> 00:00:10,000\r\nOther line\r\n\r\n'
    + '1\r\n00:00:01,250 --> 00:00:03,400\r\n<b>Take it to go.</b>\r\n请外带。\r\n\r\n'
    + '2\r\n00:61:02,000 --> 00:61:01,000\r\nInvalid\r\n';
  const { cues, skipped } = parse(text);
  assert.equal(skipped, 1);
  assert.deepEqual(cues.map(({ start, end, text }) => [start, end, text]), [
    [1.25, 3.4, 'Take it to go.\n请外带。'],
    [8.2, 10, 'Other line']
  ]);
  assert.equal(cueAt(cues, 3.4), -1);
  assert.equal(cueAt(cues, 8.2), 1);
});

test('VTT accepts cue IDs, positioning settings and overlapping cue times', () => {
  const { cues, skipped } = parse('WEBVTT\n\nSTYLE\n::cue { color: green }\n\n'
    + 'NOTE caption metadata\n00:00.000 --> 00:09.000\nignore\n\n'
    + 'intro\n00:01.000 --> 00:05.000 line:40%\n<v Ann>Tea &amp; toast.</v>\n\n'
    + '00:02.000 --> 00:03.000\n<00:02.100>Second &#x41;\n');
  assert.equal(skipped, 0);
  assert.deepEqual(cues.map(cue => cue.text), ['Tea & toast.', 'Second A']);
  assert.equal(cueAt(cues, 0.99), -1);
  assert.equal(cueAt(cues, 2.1), 1);
  assert.equal(cueAt(cues, 3.25), 0);
  assert.equal(cueAt(cues, 5), -1);
});

test('Unicode and common Windows Chinese encodings decode locally', () => {
  assert.equal(decode(Buffer.from('测试', 'utf8')), '测试');
  assert.equal(decode(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('测试', 'utf16le')])), '测试');
  assert.equal(decode(Buffer.from([0xb2, 0xe2, 0xca, 0xd4])), '测试');
});

test('phrases match full words and preserve subtitle spelling', () => {
  const original = '“Let’s meet at the station,” she said.';
  const range = matchWords(original, "LET'S MEET");
  assert.equal(original.slice(range.start, range.end), 'Let’s meet');
  assert.equal(matchWords(original, 'state'), null);
  assert.equal(matchWords(original, 'meet station'), null);
});
