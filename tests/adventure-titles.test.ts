import assert from 'node:assert/strict';
import test from 'node:test';
import { adventureTitles } from '../src/utils/adventure-titles.ts';

const chapter = { depth: 1, text: 'Capitolo 6 – La roccaforte dei giganti delle tempeste', slug: 'capitolo-6' };
const firstScene = { depth: 2, text: 'L’ingresso di Shade', slug: 'lingresso-di-shade' };
const secondScene = { depth: 2, text: 'Il risveglio', slug: 'il-risveglio' };
const slugs = (headings: { slug: string }[]) => headings.map(({ slug }) => slug);

test('senza subtitle il titolo è la prima scena, nascosta nel testo insieme al capitolo', () => {
	const result = adventureTitles({ title: '22° Avventura' }, [chapter, firstScene, secondScene]);
	assert.equal(result.title, 'L’ingresso di Shade');
	assert.equal(result.chapter, chapter.text);
	assert.deepEqual(slugs(result.hiddenHeadings), ['capitolo-6', 'lingresso-di-shade']);
});

test('con subtitle nessuna scena viene nascosta, solo il capitolo già in testata', () => {
	const result = adventureTitles({ title: '22° Avventura', subtitle: 'Il ritorno di Myrrasil' }, [chapter, firstScene]);
	assert.equal(result.title, 'Il ritorno di Myrrasil');
	assert.deepEqual(slugs(result.hiddenHeadings), ['capitolo-6']);
});

test('con subtitle e senza capitolo la prima scena resta visibile', () => {
	const result = adventureTitles({ title: '23° Avventura', subtitle: 'X' }, [firstScene, secondScene]);
	assert.equal(result.title, 'X');
	assert.deepEqual(result.hiddenHeadings, []);
});

test('senza scene il titolo è il capitolo; senza intestazioni il title del frontmatter', () => {
	const onlyChapter = adventureTitles({ title: '1° Avventura' }, [chapter]);
	assert.equal(onlyChapter.title, chapter.text);
	assert.deepEqual(slugs(onlyChapter.hiddenHeadings), ['capitolo-6']);
	const empty = adventureTitles({ title: '1° Avventura' }, []);
	assert.equal(empty.title, '1° Avventura');
	assert.deepEqual(empty.hiddenHeadings, []);
});
