type AdventureData = { title: string; subtitle?: string };
type Heading = { depth: number; text: string; slug: string };

export function adventureTitles(data: AdventureData, headings: Heading[]) {
	const chapter = headings.find(({ depth }) => depth === 1);
	const firstScene = headings.find(({ depth }) => depth === 2);
	// Intestazione usata come titolo dell'avventura: nessuna se il titolo viene da `subtitle`.
	const titleHeading = data.subtitle ? undefined : firstScene ?? chapter;
	return {
		title: data.subtitle ?? titleHeading?.text ?? data.title,
		chapter: chapter?.text,
		titleHeading,
		// Intestazioni già mostrate in testata (titolo e capitolo): vanno nascoste nel testo e negli indici delle scene.
		hiddenHeadings: [...new Set([chapter, titleHeading].filter((heading) => heading !== undefined))],
		// Pagine che non sono avventure (es. background): la prima intestazione diventa il titolo.
		promotedHeading: chapter ?? firstScene,
	};
}
