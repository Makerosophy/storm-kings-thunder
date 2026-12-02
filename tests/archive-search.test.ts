import assert from 'node:assert/strict';
import test from 'node:test';
import { type ArchiveEntry, createTarget, hintText, parseQuery, searchArchive } from '../src/utils/archive-search.ts';

const chapters = ['', 'Nightstone', 'Rumblings', 'The Savage Frontier', 'The Chosen Path', 'La Forgia dei Giganti del Fuoco', 'La roccaforte dei giganti delle tempeste'];
const chapterOf = (n: number) => (n <= 4 ? 1 : n <= 6 ? 2 : n <= 11 ? 3 : n <= 15 ? 4 : n <= 19 ? 5 : 6);

// Archivio di prova con la stessa forma di data-search (senza «Capitolo N»), data-names e scene della pagina.
const entry = (number: number, title: string, entryNames = '', scenes: [string, string?][] = []): ArchiveEntry => {
	const chapter = chapterOf(number);
	return {
		...createTarget(`${number} ${number}° Avventura ${title} ${chapters[chapter]}`, entryNames),
		number,
		chapter,
		scenes: scenes.map(([heading, names]) => createTarget(heading, names)),
	};
};
const archive: ArchiveEntry[] = Array.from({ length: 22 }, (_, i) => entry(i + 1, `Scena iniziale ${i + 1}`));
archive[0] = entry(1, 'Nightstone', 'Huldur Tymanther Frostwood', [
	['La pietra rubata', 'Nandar Kella'],
	['Nandar Keep', 'Nandar Keep Torem Velrosa Drezlin'],
]);
archive[2] = entry(3, 'Goldenfields', '', [['La trattativa con Hark', 'Velrosa Nandar Hark']]);
archive[5] = entry(6, 'Dietro le rupi', '', [['Dietro le rupi', 'Kyle'], ['L’attacco dei giganti', 'Kyle Krjiv']]);
archive[8] = entry(9, 'Candlekeep', '', [['L’ultimo tassello di Graz’zt'], ['Il messaggio di Brom e Zephyr', 'Graz’zt Brom Zephyr']]);
archive[15] = entry(16, 'Glimmerwood', '', [['Dal Passo Fell al Glimmerwood', 'Kyle Zalto']]);
archive[19] = entry(20, 'Tilverton', '', [['L’origine della Convergenza', 'Ches 1486 Eldrin']]);
archive[20] = entry(21, 'Il ritorno dalle Nebbie', '', [['Il ritorno dalle Nebbie', 'Kyle Aerendir Serissa'], ['Capitolo 6 – La roccaforte', '']]);

const visible = (query: string) => searchArchive(archive, query).results
	.map((result, i) => (result.hidden ? null : archive[i].number))
	.filter((n) => n !== null);

test('«capitolo N» filtra per capitolo della campagna, non per cifra contenuta', () => {
	assert.deepEqual(visible('capitolo 1'), [1, 2, 3, 4]);
	assert.deepEqual(visible('Capitolo 6'), [20, 21, 22]);
	assert.deepEqual(visible('cap. 3'), [7, 8, 9, 10, 11]);
});

test('un numero da solo indica l’avventura e suggerisce la ricerca per capitolo', () => {
	assert.deepEqual(visible('6'), [6]);
	assert.match(searchArchive(archive, '6').countText, /Per il capitolo 6 cerca «capitolo 6»/);
	assert.deepEqual(visible('avventura 12'), [12]);
	assert.deepEqual(visible('12° avventura'), [12]);
	assert.doesNotMatch(searchArchive(archive, '12').countText, /Per il capitolo/);
});

test('un numero insieme ad altre parole resta il numero dell’avventura, anche con zeri iniziali', () => {
	for (const query of ['kyle 6', '06 kyle', 'Kyle, 6?']) {
		assert.deepEqual(visible(query), [6], query);
	}
	const { results } = searchArchive(archive, 'kyle 6');
	assert.deepEqual(results[5].scenes.map(({ hintNames }) => hintNames), [['Kyle'], ['Kyle']]);
});

test('i nomi citati nel testo trovano la scena e spiegano il motivo', () => {
	const { results, countText } = searchArchive(archive, 'velrosa,');
	assert.deepEqual(visible('velrosa,'), [1, 3]);
	assert.deepEqual(results[0].scenes.map(({ match, hintNames }) => [match, hintNames]), [[false, []], [true, ['Velrosa']]]);
	assert.equal(countText, '2 avventure trovate · 2 scene corrispondenti');
});

test('un numero insieme ad altre parole è una parola da cercare, non un filtro sull’avventura', () => {
	// Numeri citati nel testo (anni): la ricerca non si restringe all'avventura 1486.
	assert.deepEqual(visible('Ches 1486'), [20]);
	assert.deepEqual(searchArchive(archive, 'Ches 1486').results[19].scenes[0].hintNames, ['Ches', '1486']);
	// Il numero corrisponde al numero dell'avventura dove compare anche il nome.
	assert.deepEqual(visible('velrosa 3'), [3]);
	assert.deepEqual(visible('velrosa 2'), []);
	// La cifra del capitolo non conta: «nightstone 1» è l'avventura 1, non tutto il capitolo 1.
	assert.deepEqual(visible('nightstone 1'), [1]);
	// L'avventura corrisponde per numero, le scene per nome: restano elencate quelle che citano Kyle.
	const kyle = searchArchive(archive, 'kyle 6').results[5];
	assert.deepEqual(kyle.scenes.map(({ match, hintNames }) => [match, hintNames]), [[true, ['Kyle']], [true, ['Kyle']]]);
	assert.equal(parseQuery('Ches 1486').adventure, null);
});

test('lo stato dell’elenco delle scene è sempre deciso dalla ricerca corrente', () => {
	const words = searchArchive(archive, 'velrosa');
	assert.equal(words.results[0].scenesOpen, true);
	assert.equal(words.results[5].scenesOpen, false);
	// Dopo una ricerca a parole, «6» sfoglia l'avventura 6: l'elenco va aperto, qualunque fosse lo stato prima.
	assert.equal(searchArchive(archive, '6').results[5].scenesOpen, true);
	const chapter = searchArchive(archive, 'capitolo 6');
	assert.equal(chapter.results[19].scenesOpen, false);
	assert.equal(chapter.results[20].scenesOpen, true);
	assert.equal(searchArchive(archive, '').results[0].scenesOpen, false);
});

test('i nomi con apostrofo si trovano con entrambe le forme di apostrofo', () => {
	for (const query of ['graz’zt', "graz'zt", 'Graz’zt']) {
		const { results } = searchArchive(archive, query);
		assert.deepEqual(results[8].scenes.map(({ match }) => match), [true, true], query);
		assert.deepEqual(results[8].scenes[1].hintNames, ['Graz’zt'], query);
	}
});

test('i nomi del prologo trovano l’avventura con il suggerimento sull’avventura', () => {
	const { results } = searchArchive(archive, 'tymanther');
	assert.deepEqual(visible('tymanther'), [1]);
	assert.deepEqual(results[0].hintNames, ['Tymanther']);
	assert.equal(results[0].sceneCount, 0);
});

test('i nomi corrispondono dall’inizio e solo con almeno 3 lettere', () => {
	assert.deepEqual(visible('elrosa'), []);
	assert.deepEqual(visible('vel'), [1, 3]);
	assert.deepEqual(visible('ky'), []);
});

test('«capitolo» o «avventura» senza numero non filtrano e chiedono un numero', () => {
	for (const query of ['capitolo', 'avventura', 'cap']) {
		const result = searchArchive(archive, query);
		assert.equal(result.filtering, false, query);
		assert.equal(result.countText, 'Aggiungi un numero: ad esempio «capitolo 2» o «avventura 6».', query);
		assert.equal(visible(query).length, 22, query);
	}
});

test('una ricerca vuota o di soli spazi mostra tutto senza messaggi', () => {
	for (const query of ['', '   ', ' , . ']) {
		const result = searchArchive(archive, query);
		assert.equal(result.filtering, false);
		assert.equal(result.countText, '');
		assert.equal(visible(query).length, 22);
	}
});

test('«capitolo N» da solo evidenzia le scene che aprono quel capitolo', () => {
	const { results, browseScenes } = searchArchive(archive, 'capitolo 6');
	assert.equal(browseScenes, true);
	assert.deepEqual(results[20].scenes.map(({ match, hidden }) => [match, hidden]), [[false, false], [true, false]]);
});

test('nessun risultato produce il conteggio a zero', () => {
	assert.deepEqual(visible('castello'), []);
	assert.equal(searchArchive(archive, 'castello').countText, '0 avventure trovate · 0 scene corrispondenti');
});

test('parseQuery riconosce avventura, capitolo e parole libere', () => {
	assert.deepEqual(parseQuery('Capitolo 2 Kyle'), { adventure: null, chapter: 2, words: ['kyle'], bareNumber: false, danglingKeyword: false, filtering: true });
	assert.deepEqual(parseQuery('avv. 06'), { adventure: 6, chapter: null, words: [], bareNumber: false, danglingKeyword: false, filtering: true });
});

test('hintText mostra al massimo tre nomi', () => {
	assert.equal(hintText([]), '');
	assert.equal(hintText(['Kyle', 'Krjiv']), 'cita Kyle, Krjiv');
	assert.equal(hintText(['A', 'B', 'C', 'D']), 'cita A, B, C…');
});
