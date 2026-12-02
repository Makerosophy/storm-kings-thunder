export type ChapterInfo = { number: number; title: string };

const CHAPTER = /^(?:\d+°\s*)?Capitolo\s+(\d+)\s*(?:[–—:-]\s*(.+))?$/i;

/** "Capitolo 1 – Nightstone" → { number: 1, title: "Nightstone" }. */
export function parseChapter(text: string | undefined): ChapterInfo | null {
	const match = text ? CHAPTER.exec(text.trim()) : null;
	if (!match) return null;
	return { number: Number(match[1]), title: match[2]?.trim() ?? '' };
}

/** Groups consecutive items that share the same chapter, preserving their order. */
export function groupByChapter<T>(items: T[], chapterOf: (item: T) => string | undefined) {
	const groups: { chapter: ChapterInfo | null; items: T[] }[] = [];
	for (const item of items) {
		const chapter = parseChapter(chapterOf(item));
		const last = groups.at(-1);
		if (last && last.chapter?.number === chapter?.number) last.items.push(item);
		else groups.push({ chapter, items: [item] });
	}
	return groups;
}

/** Session number of an entry id: "22-avventura-parte-2" → 22. */
export function sessionNumber(id: string): number {
	return Number.parseInt(id, 10);
}

/** Groups the parts of the same session (e.g. 22, 22 parte 2, 22 parte 3). */
export function groupBySession<T extends { id: string }>(items: T[]) {
	const groups: { session: number; parts: T[] }[] = [];
	for (const item of items) {
		const session = sessionNumber(item.id);
		const last = groups.at(-1);
		if (last?.session === session) last.parts.push(item);
		else groups.push({ session, parts: [item] });
	}
	return groups;
}

/**
 * True when the chapter cover is also used as an illustration in the first scene
 * of the text: shown twice within a few screens, so the copy in the text is hidden.
 */
export function coverRepeatsEarly(source: string, cover: string | undefined): boolean {
	if (!cover) return false;
	let decoded = cover;
	try {
		decoded = decodeURI(cover);
	} catch {
		// Keep the raw path.
	}
	const positions = [source.indexOf(cover), source.indexOf(decoded)].filter((index) => index >= 0);
	if (positions.length === 0) return false;
	const sceneStarts = [...source.matchAll(/^## /gm)].map(({ index }) => index);
	const secondScene = sceneStarts[1] ?? Number.POSITIVE_INFINITY;
	return Math.min(...positions) < secondScene;
}
