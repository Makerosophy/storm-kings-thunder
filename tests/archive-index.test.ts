import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { createNameIndex, sectionsAligned, splitSections, startsSentence, visibleText } from '../src/utils/archive-index.ts';

const blogDir = new URL('../src/content/blog/', import.meta.url);
// Corpo MDX senza frontmatter, come entry.body di Astro.
const readBody = (file: string) => readFileSync(new URL(file, blogDir), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
const adventureFiles = readdirSync(blogDir).filter((file) => /^\d+-avventura\.mdx?$/.test(file));
const corpusNames = createNameIndex(adventureFiles.map(readBody));

test('visibleText esclude commenti MDX, tag, espressioni e testo alternativo', () => {
	const body = [
		'Testo visibile. {/* Nota nascosta su Drom */}',
		'<img src={`${base}x.webp`} alt="Alt con Segreto" />',
		'<figcaption>Didascalia **in grassetto**</figcaption>',
		'![Alt markdown](img.webp) e [un link](https://example.com)',
	].join('\n');
	const text = visibleText(body);
	assert.match(text, /Testo visibile/);
	assert.match(text, /Didascalia in grassetto/);
	assert.match(text, /un link/);
	for (const hidden of ['Drom', 'Segreto', 'Alt markdown', 'example.com', 'base']) {
		assert.doesNotMatch(text, new RegExp(hidden));
	}
});

test('il commento nascosto dell’avventura 21 resta fuori dal testo e dai nomi', () => {
	const body = readBody('21-avventura.mdx');
	assert.match(body, /\{\/\*[^]*?oca dorata[^]*?\*\/\}/, 'il commento atteso non è più nel file');
	const text = visibleText(body);
	assert.match(text, /Serissa affida ad Aerendir la moneta ritrovata accanto a Neri/);
	assert.doesNotMatch(text, /oca dorata era già comparsa/);
	assert.doesNotMatch(text, /sessione 11/);
	assert.ok(!corpusNames(text).includes('Drom'));
});

test('startsSentence riconosce l’inizio di frase dopo punteggiatura e virgolette', () => {
	const text = 'Fine. «Dammi la spada» disse Kyle.\nDovevano partire';
	assert.ok(startsSentence(text, 0));
	assert.ok(startsSentence(text, text.indexOf('Dammi')));
	assert.ok(startsSentence(text, text.indexOf('Dovevano')));
	assert.ok(!startsSentence(text, text.indexOf('Kyle')));
});

test('createNameIndex tiene i nomi propri e scarta le parole maiuscole solo a inizio frase', () => {
	const namesIn = createNameIndex([
		'Dovevano andare. Poi arriva Velrosa. Incontrano Graz’zt e Catti-brie. Il re parla con Kyle.',
		'Dammi la mano, disse Velrosa. Ad Ab non importa.',
	]);
	const names = namesIn('Dovevano vedere Velrosa, Graz’zt, Catti-brie, Kyle e Ab nel 1486, con 12 guardie. Dammi tutto.');
	assert.deepEqual(names, ['Velrosa', 'Graz’zt', 'Catti-brie', 'Kyle', '1486']);
});

test('i nomi del diario reale escludono le parole comuni segnalate dalla revisione', () => {
	const all = new Set(adventureFiles.flatMap((file) => corpusNames(visibleText(readBody(file)))));
	for (const name of ['Velrosa', 'Nandar', 'Zalto', 'Graz’zt']) assert.ok(all.has(name), `manca ${name}`);
	for (const word of ['Dovevano', 'Dammi', 'Diteci', 'Quatto']) assert.ok(!all.has(word), `${word} non è un nome`);
});

test('splitSections separa il prologo e il testo di ogni intestazione', () => {
	const { preamble, sections } = splitSections('Prologo con Huldur.\n# Capitolo 1 – Nightstone\nIntro\n## Nandar Keep\nVelrosa\n### Dettaglio\nAltro');
	assert.match(preamble, /Huldur/);
	assert.deepEqual(sections.map(({ heading }) => heading), ['Capitolo 1 – Nightstone', 'Nandar Keep', 'Dettaglio']);
	assert.match(sections[1].text, /Velrosa/);
	assert.doesNotMatch(sections[1].text, /Altro/);
});

test('sectionsAligned confronta numero e testo delle intestazioni', () => {
	const headings = [
		{ depth: 1, text: 'Capitolo 1 – Nightstone', slug: 'capitolo-1--nightstone' },
		{ depth: 2, text: 'L’ingresso di *Shade*', slug: 'lingresso-di-shade' },
	];
	assert.ok(sectionsAligned(splitSections('# Capitolo 1 – Nightstone\n## L’ingresso di *Shade*\n').sections, headings));
	// Righe con # dentro blocchi di codice o commenti MDX non sono intestazioni e non rompono l'allineamento.
	assert.ok(sectionsAligned(splitSections('# Capitolo 1 – Nightstone\n```\n# commento\n```\n## L’ingresso di Shade\n').sections, headings));
	assert.ok(sectionsAligned(splitSections('# Capitolo 1 – Nightstone\n{/*\n## Da verificare\n*/}\n## L’ingresso di Shade\nTesto\n').sections, headings));
	const fenced = splitSections('# Capitolo 1 – Nightstone\n~~~md\n## Finta\n~~~\n## L’ingresso di Shade\nKyle\n');
	assert.deepEqual(fenced.sections.map(({ heading }) => heading), ['Capitolo 1 – Nightstone', 'L’ingresso di *Shade*'.replace(/\*/g, '')]);
	assert.match(fenced.sections[1].text, /Kyle/);
	// Stesso numero ma testo diverso: niente nomi spostati sulla scena sbagliata.
	assert.ok(!sectionsAligned(splitSections('# Capitolo 1 – Nightstone\n## Altra scena\n').sections, headings));
});
