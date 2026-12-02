// Indicizzazione in build dei nomi citati nelle avventure, per la ricerca dell'archivio.

type Heading = { depth: number; text: string; slug: string };

// Testo visibile di un post MDX: niente commenti nascosti, import, tag o espressioni.
export const visibleText = (body = '') => body
	.replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
	.replace(/<!--[\s\S]*?-->/g, ' ')
	.replace(/^\s*(?:import|export)\s.*$/gm, ' ')
	.replace(/<[^>]*>/g, ' ')
	.replace(/\{[^{}]*\}/g, ' ')
	.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
	.replace(/\]\([^)]*\)/g, '] ')
	.replace(/[*_]+/g, '');

const headingLine = /^(#{1,3})\s+(.+)$/gm;
// Commenti e blocchi di codice: le righe con # al loro interno non sono intestazioni per Astro.
const withoutNonHeadings = (body: string) => body
	.replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
	.replace(/<!--[\s\S]*?-->/g, ' ')
	.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, ' ');

// Intestazioni (livelli 1-3) con il testo che le segue, nello stesso ordine in cui Astro le restituisce.
export const splitSections = (source: string) => {
	const body = withoutNonHeadings(source);
	const matches = [...body.matchAll(headingLine)];
	return {
		preamble: visibleText(body.slice(0, matches[0]?.index ?? body.length)),
		sections: matches.map((m, i) => ({
			heading: m[2],
			text: visibleText(body.slice(m.index + m[0].length, matches[i + 1]?.index ?? body.length)),
		})),
	};
};

const comparable = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

// Le intestazioni trovate nel testo devono coincidere, per numero e testo, con quelle generate da Astro.
export const sectionsAligned = (bodySections: { heading: string }[], headings: Heading[]) =>
	bodySections.length === headings.length
	&& bodySections.every(({ heading }, i) => comparable(heading) === comparable(headings[i].text));

// Mantiene uniti i nomi con apostrofo o trattino, come Graz’zt e Catti-brie.
const wordPattern = /\p{L}+(?:[’'\-‑]\p{L}+)*/gu;
const isCapitalized = (word: string) => word[0] !== word[0].toLowerCase();

// Una parola è a inizio frase se la precedono solo punteggiatura forte, virgolette o l'inizio della riga.
export const startsSentence = (text: string, index: number) => {
	let previous = index - 1;
	while (previous >= 0 && /[\t «»“”"‘’'—–(\[>#|]/.test(text[previous])) previous--;
	return previous < 0 || /[\n.!?…:;]/.test(text[previous]);
};

// Nomi propri: mai scritti in minuscolo e almeno una volta maiuscoli in mezzo alla frase, in tutto il diario.
export const createNameIndex = (bodies: string[]) => {
	const lowercaseWords = new Set<string>();
	const midSentenceCapitalized = new Set<string>();
	for (const body of bodies) {
		const text = visibleText(body);
		for (const m of text.matchAll(wordPattern)) {
			const key = m[0].toLowerCase();
			if (!isCapitalized(m[0])) lowercaseWords.add(key);
			else if (!startsSentence(text, m.index)) midSentenceCapitalized.add(key);
		}
	}
	// Oltre ai nomi, i numeri di almeno tre cifre citati nel testo (anni, quantità), per ricerche come «Ches 1486».
	return (text: string) => [...new Set([
		...(text.match(wordPattern) ?? []).filter((w) => {
			const key = w.toLowerCase();
			return w.length >= 3 && isCapitalized(w) && !lowercaseWords.has(key) && midSentenceCapitalized.has(key);
		}),
		...(text.match(/(?<![\p{L}\p{N}])\d{3,}(?![\p{L}\p{N}])/gu) ?? []),
	])];
};
