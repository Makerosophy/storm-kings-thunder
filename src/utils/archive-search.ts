// Ricerca dell'archivio: logica pura, senza DOM, usata dalla pagina e dai test.

export type NameRef = { name: string; text: string };
export type SearchTarget = { text: string; words: string[]; names: NameRef[] };
export type ArchiveEntry = SearchTarget & { number: number; chapter: number | null; scenes: SearchTarget[] };

// Minuscole senza accenti; apostrofi interni rimossi («Graz’zt» → «grazzt»), altra punteggiatura → spazio.
export const normalize = (value: string) => value
	.toLocaleLowerCase('it-IT')
	.normalize('NFD')
	.replace(/[̀-ͯ]/g, '')
	.replace(/[’']/g, '')
	.replace(/[^\p{L}\p{N}\s]/gu, ' ');
const isNumber = (word: string) => /^\d+$/.test(word);
// I numeri si confrontano come parole intere e senza zeri iniziali: «1» non trova 12, «06» vale 6.
const canonical = (word: string) => (isNumber(word) ? String(Number(word)) : word);
const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean).map(canonical);
const matches = (target: SearchTarget, word: string) => (isNumber(word) ? target.words.includes(word) : target.text.includes(word));
// Nomi citati: corrispondono dall'inizio del nome e solo con almeno 3 lettere; i numeri citati (es. anni) per intero.
const namesFor = (target: SearchTarget, word: string) => {
	if (isNumber(word)) return target.names.filter(({ text }) => text === word);
	return word.length < 3 ? [] : target.names.filter(({ text }) => text.startsWith(word));
};
const readNames = (names = '') => names.split(' ').filter(Boolean)
	.flatMap((name) => wordsOf(normalize(name)).map((text) => ({ name, text })));

export const hintText = (names: string[]) => (names.length ? `cita ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}` : '');

// Bersaglio di ricerca da un testo visibile e dall'elenco di nomi separati da spazi (attributo data-names).
export const createTarget = (text: string, names = ''): SearchTarget => {
	const normalized = normalize(text);
	return { text: normalized, words: wordsOf(normalized), names: readNames(names) };
};

const chapterWords = /^(capitolo|capitoli|cap)$/;
const adventureWords = /^(avventura|avventure|avv|sessione)$/;

export const parseQuery = (value: string) => {
	const tokens = wordsOf(normalize(value));
	let adventure: number | null = null;
	let chapter: number | null = null;
	let danglingKeyword = false;
	const words: string[] = [];
	for (let i = 0; i < tokens.length; i++) {
		const token = tokens[i];
		const next = tokens[i + 1] ?? '';
		if (chapterWords.test(token) && isNumber(next)) {
			chapter = Number(next);
			i++;
		} else if (adventureWords.test(token) && isNumber(next)) {
			adventure = Number(next);
			i++;
		} else if (isNumber(token) && /^(avventura|avv)$/.test(next)) {
			adventure = Number(token);
			i++;
		} else if (chapterWords.test(token) || adventureWords.test(token)) {
			danglingKeyword = true;
		} else {
			words.push(token);
		}
	}
	// Un numero che è l'intera ricerca indica l'avventura. Insieme ad altre parole resta una parola da cercare:
	// corrisponde al numero dell'avventura, ai numeri nei titoli delle scene e a quelli citati nel testo.
	let bareNumber = false;
	if (adventure === null && chapter === null && words.length === 1 && isNumber(words[0])) {
		adventure = Number(words.pop());
		bareNumber = true;
	}
	const filtering = adventure !== null || chapter !== null || words.length > 0;
	return { adventure, chapter, words, bareNumber, danglingKeyword, filtering };
};

// Nomi citati che spiegano perché un bersaglio corrisponde, esclusi i termini già presenti nel suo titolo.
const citedNames = (target: SearchTarget, words: string[]) =>
	[...new Set(words.filter((word) => !matches(target, word)).flatMap((word) => namesFor(target, word).map(({ name }) => name)))];

export const searchArchive = (entries: ArchiveEntry[], value: string) => {
	const query = parseQuery(value);
	const { adventure, chapter, words, bareNumber, danglingKeyword, filtering } = query;
	const chapterOnly = chapter !== null && words.length === 0;
	const browseScenes = filtering && words.length === 0;
	let adventures = 0;
	let scenes = 0;
	const results = entries.map((entry) => {
		const inScope = (adventure === null || entry.number === adventure) && (chapter === null || entry.chapter === chapter);
		const entryWord = (word: string) => matches(entry, word) || namesFor(entry, word).length > 0;
		const matchesEntry = filtering && inScope && words.every(entryWord);
		// Se l'avventura emerge per un nome citato nel prologo, mostra quale.
		const hintNames = matchesEntry ? citedNames(entry, words) : [];
		const sceneResults = entry.scenes.map((scene) => {
			const sceneWord = (word: string) => matches(scene, word) || namesFor(scene, word).length > 0;
			const match = filtering && inScope && (chapterOnly
				? matches(scene, 'capitolo') && matches(scene, String(chapter))
				// Ogni parola si trova nella scena o nella sua avventura, e almeno una nella scena stessa:
				// «kyle 6» elenca le scene dell'avventura 6 che citano Kyle.
				: words.length > 0
					&& words.every((word) => entryWord(word) || sceneWord(word))
					&& words.some(sceneWord));
			return {
				match,
				hidden: filtering && !browseScenes && !match,
				// Se la scena emerge per un nome citato nel testo, mostra quale.
				hintNames: match ? citedNames(scene, words) : [],
			};
		});
		const sceneCount = sceneResults.filter(({ match }) => match).length;
		const hidden = filtering && !matchesEntry && sceneCount === 0;
		if (!hidden) adventures++;
		scenes += sceneCount;
		// Stato dell'elenco delle scene durante la ricerca: aperto se ci sono scene trovate
		// o se si sta sfogliando una singola avventura; sempre deciso, mai ereditato dalla ricerca precedente.
		const scenesOpen = filtering && (sceneCount > 0 || (browseScenes && adventure !== null));
		return { hidden, matchesEntry, hintNames, sceneCount, scenesOpen, scenes: sceneResults };
	});
	const chapterHint = bareNumber && entries.some((entry) => entry.chapter === adventure)
		? ` · Per il capitolo ${adventure} cerca «capitolo ${adventure}»`
		: '';
	const countText = filtering
		? `${adventures} ${adventures === 1 ? 'avventura trovata' : 'avventure trovate'} · ${scenes} ${scenes === 1 ? 'scena corrispondente' : 'scene corrispondenti'}${chapterHint}`
		: danglingKeyword ? 'Aggiungi un numero: ad esempio «capitolo 2» o «avventura 6».' : '';
	return { ...query, browseScenes, adventures, scenes, countText, results };
};
