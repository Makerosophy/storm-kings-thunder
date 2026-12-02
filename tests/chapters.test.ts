import assert from 'node:assert/strict';
import test from 'node:test';
import { coverRepeatsEarly, groupByChapter, groupBySession, parseChapter } from '../src/utils/chapters.ts';

test('parseChapter reads number and title', () => {
	assert.deepEqual(parseChapter('Capitolo 1 – Nightstone'), { number: 1, title: 'Nightstone' });
	assert.deepEqual(parseChapter('Capitolo 6 - La roccaforte'), { number: 6, title: 'La roccaforte' });
	assert.deepEqual(parseChapter('Capitolo 7'), { number: 7, title: '' });
	assert.equal(parseChapter('Nightstone'), null);
	assert.equal(parseChapter(undefined), null);
});

test('groupByChapter keeps order and merges consecutive entries only', () => {
	const items = [
		{ id: 'a', chapter: 'Capitolo 1 – A' },
		{ id: 'b', chapter: 'Capitolo 1 – A' },
		{ id: 'c', chapter: 'Capitolo 2 – B' },
		{ id: 'd', chapter: undefined },
	];
	const groups = groupByChapter(items, (item) => item.chapter);
	assert.deepEqual(
		groups.map(({ chapter, items }) => [chapter?.number ?? null, items.map(({ id }) => id)]),
		[[1, ['a', 'b']], [2, ['c']], [null, ['d']]]
	);
});

test('groupBySession merges the parts of a session', () => {
	const ids = ['21-avventura', '22-avventura', '22-avventura-parte-2', '22-avventura-parte-3', '23-avventura'].map((id) => ({ id }));
	assert.deepEqual(
		groupBySession(ids).map(({ session, parts }) => [session, parts.length]),
		[[21, 1], [22, 3], [23, 1]]
	);
});

test('coverRepeatsEarly detects a cover reused in the first scene only', () => {
	const source = '# Capitolo\n\n## Uno\n\n<img src="001/a.webp" />\n\n## Due\n\n<img src="001/b%20c.webp" />\n';
	assert.equal(coverRepeatsEarly(source, '001/a.webp'), true);
	assert.equal(coverRepeatsEarly(source, '001/b%20c.webp'), false);
	assert.equal(coverRepeatsEarly(source.replace('b%20c', 'b c'), '001/b%20c.webp'), false);
	assert.equal(coverRepeatsEarly('## Uno\n<img src="x/q%20r.webp">', 'x/q%20r.webp'), true);
	assert.equal(coverRepeatsEarly('## Uno\n<img src="x/q r.webp">', 'x/q%20r.webp'), true);
	assert.equal(coverRepeatsEarly(source, '001/z.webp'), false);
	assert.equal(coverRepeatsEarly(source, undefined), false);
});
