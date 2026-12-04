'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { plan, retune, frequency, normalizeCurve, preview, retrievability } = require('../review-curve.js');

const minute = 60_000;
const day = 24 * 60 * minute;
const now = Date.UTC(2026, 0, 5, 9);

test('a new word is tested again in ten minutes, then the next day before graduating to FSRS', () => {
  const first = plan({ s: 'new' }, 'good', now);
  assert.equal(first.shortTerm, 1);
  assert.equal(first.due, now + 10 * minute);
  const nextDay = plan(first, 'good', first.due);
  assert.equal(nextDay.shortTerm, 2);
  assert.equal(nextDay.due, first.due + day);
  const graduated = plan(nextDay, 'good', nextDay.due);
  assert.equal(graduated.shortTerm, null);
  assert.ok(graduated.due >= nextDay.due + day);
  assert.ok(graduated.fsrs.s > 0);
});

test('an early correct answer leaves the upcoming short-term review time in place', () => {
  const fresh = plan({ s: 'new' }, 'good', now);
  const early = plan(fresh, 'good', now + minute);
  assert.equal(early.due, fresh.due);
  assert.equal(early.shortTerm, fresh.shortTerm);
  assert.deepEqual(early.fsrs, fresh.fsrs);
});

test('forgotten and hazy words restart at five and ten minutes even after graduation', () => {
  const learned = { s: 'review', iv: 7, due: now, last: now - 7 * day, reps: 4 };
  for (const [grade, cooldown] of [['again', 5], ['hard', 10]]) {
    const lapsed = plan(learned, grade, now);
    assert.equal(lapsed.due, now + cooldown * minute);
    assert.equal(lapsed.shortTerm, 0);
    const recovered = plan(lapsed, 'good', lapsed.due);
    assert.equal(recovered.due, lapsed.due + 10 * minute);
    assert.equal(recovered.shortTerm, 1);
  }
});

test('an older reviewed word holds its original schedule when practiced early', () => {
  const prior = { s: 'review', due: now + 2 * day, iv: 7, last: now - 5 * day, reps: 8 };
  const early = plan(prior, 'good', now);
  assert.equal(early.due, prior.due);
  assert.equal(early.shortTerm, null);
});

test('preferences scale short reviews and FSRS intervals and are applied only once', () => {
  const original = { s: 'new' };
  const frequent = plan(original, 'good', now, 75);
  const relaxed = plan(original, 'good', now, 150);
  assert.equal(frequent.due - now, 7.5 * minute);
  assert.equal(relaxed.due - now, 15 * minute);
  const tomorrow = plan(frequent, 'good', frequent.due, 75);
  assert.equal(tomorrow.due - frequent.due, 0.75 * day);
  const reviewAt = tomorrow.due;
  const standardLong = plan(tomorrow, 'good', reviewAt);
  const frequentLong = plan(tomorrow, 'good', reviewAt, 75);
  assert.equal(frequentLong.due - reviewAt, 0.75 * (standardLong.due - reviewAt));
  assert.deepEqual(frequentLong.fsrs, standardLong.fsrs);
  assert.equal(plan(frequent, 'good', now + minute, 75).due, frequent.due);
});

test('unexpired schedules retune from their original anchor with no cumulative scaling', () => {
  const start = plan({ s: 'new' }, 'good', now);
  const relaxed = { ...start, ...retune(start, 150, now + minute) };
  const frequent = { ...relaxed, ...retune(relaxed, 50, now + minute) };
  const normal = retune(frequent, 100, now + minute);
  assert.equal(relaxed.due, now + 15 * minute);
  assert.equal(frequent.due, now + 5 * minute);
  assert.equal(normal.due, start.due);
  assert.equal(retune(start, 200, start.due), null);
  assert.equal(retune({ ...start, chopped: true }, 75, now + minute), null);
});

test('legacy and capped schedules retain their baseline while changes are reversed', () => {
  const old = { s: 'review', due: now + 140 * day, iv: 140 };
  const capped = { ...old, ...retune(old, 200, now) };
  assert.equal(capped.due, now + 180 * day);
  assert.equal(retune(capped, 100, now).due, old.due);
  assert.equal(frequency(undefined), 100);
  assert.equal(frequency(''), 100);
  assert.equal(frequency(10), 50);
  assert.equal(frequency(500), 200);
});

test('custom intervals follow each passed round, then FSRS uses the overall frequency', () => {
  const curve = { steps:[20,240,2*1440], again:3, hard:25 };
  let state = { s:'new' };
  let time = now;
  for (const [index, minutes] of curve.steps.entries()) {
    state = plan(state, 'good', time, 150, curve);
    assert.equal(state.shortTerm, index+1);
    assert.equal(state.due-time, minutes*minute);
    assert.equal(plan(state, 'good', time+minute, 150, curve).due, state.due);
    time = state.due;
  }
  const graduated = plan(state, 'good', time, 150, curve);
  const auto = plan(state, 'good', time, 100);
  assert.equal(graduated.shortTerm, null);
  assert.equal(graduated.due-time, 1.5*(auto.due-time));
  for (const grade of ['again','hard']) {
    const retry = plan(graduated, grade, graduated.due, 150, curve);
    assert.equal(retry.shortTerm, 0);
    assert.equal(retry.due-graduated.due, curve[grade]*minute);
    assert.equal(plan(retry, 'good', retry.due, 150, curve).due-retry.due, 20*minute);
  }
});

test('editing and restoring a curve retunes the matching upcoming stage from the last scheduled review', () => {
  const original = { s:'new' };
  const curve = { steps:[15,120,5*1440], again:7, hard:30 };
  const first = plan(original, 'good', now, 75);
  const adjusted = { ...first, ...retune(first, 75, now+minute, curve) };
  assert.equal(adjusted.due, now+15*minute);
  assert.equal(retune(adjusted, 150, now+minute, curve), null);
  assert.equal(retune(adjusted, 75, now+minute).due, first.due);
  assert.equal(retune(first, 75, first.due, curve), null);
  const second = plan(adjusted, 'good', adjusted.due, 75, curve);
  const third = plan(second, 'good', second.due, 75, curve);
  assert.equal(retune(third, 75, third.due-day), null);
  assert.equal(plan(third, 'good', third.due, 75).shortTerm, null);
  const oldHard = plan(original, 'hard', now, 75);
  delete oldHard.reviewRetry;
  const tunedHard = { ...oldHard, ...retune(oldHard, 75, now+minute, curve) };
  assert.equal(tunedHard.due, now+30*minute);
  assert.equal(retune(tunedHard, 75, now+minute).due, oldHard.due);
});

test('imports preserve valid curves and fall back from invalid settings', () => {
  const curve = { steps:[15,720,2880], again:5, hard:10 };
  assert.deepEqual(normalizeCurve(curve), curve);
  assert.notEqual(normalizeCurve(curve).steps, curve.steps);
  for (const steps of [[], [0], [43201], [4.5], [1,2,3,4,5,6,7]]) {
    assert.equal(normalizeCurve({ ...curve, steps }), null);
  }
  assert.equal(normalizeCurve({ ...curve, again:NaN }), null);
  assert.equal(normalizeCurve(undefined), null);
});

test('the curve preview follows real scheduling intervals and accumulates each round', () => {
  const standard = preview(75);
  assert.deepEqual(standard.map(point=>point.totalMinutes), [7.5,1087.5]);
  const curve = { steps:[20,360,2880], again:3, hard:25 };
  const custom = preview(150, curve);
  assert.deepEqual(custom.map(point=>point.intervalMinutes), curve.steps);
  assert.deepEqual(custom.map(point=>point.totalMinutes), [20,380,3260]);
  let word = {s:'new'};
  let time = now;
  for (const point of custom) {
    word = plan(word, 'good', time, 150, curve);
    assert.equal(word.due, now+point.totalMinutes*minute);
    assert.equal(point.stability, word.fsrs.s);
    assert.ok(retrievability(point.intervalMinutes/1440,point.stability)<1);
    time = word.due;
  }
});
