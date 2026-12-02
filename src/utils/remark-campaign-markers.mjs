// Remark plugin: recognises the stand-alone bold paragraphs that the diary uses
// as markers (session date, in-game date, rests) and gives them semantic markup.
// The Markdown sources stay untouched: authors keep writing `**29/03/2025**`.

const HARPTOS_MONTHS = [
	'Hammer',
	'Alturiak',
	'Ches',
	'Tarsakh',
	'Mirtul',
	'Kythorn',
	'Khytorn',
	'Khytor',
	'Flamerule',
	'Eleasis',
	'Eleint',
	'Marpenoth',
	'Uktar',
	'Nightal',
].join('|');

const SESSION_DATE = /^(\d{2})[/_](\d{2})[/_](\d{4})$/;
const CAMPAIGN_DATE = new RegExp(
	`^\\d{1,2}(?:\\s*[–-]\\s*\\d{1,2})?\\s+(?:di\\s+)?(?:${HARPTOS_MONTHS})\\b(?:\\s+\\d{3,4})?(?:,\\s*[^,]+)?$`,
	'i'
);
const REST = /^(?:long|short)\s+rest\.?$/i;

const longDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** @returns {{ iso: string, label: string } | null} */
export function parseSessionDate(text) {
	const match = SESSION_DATE.exec(text.trim());
	if (!match) return null;
	const [, day, month, year] = match;
	const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
	if (date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null;
	return { iso: `${year}-${month}-${day}`, label: longDate.format(date) };
}

/** @returns {'session-date' | 'campaign-date' | 'rest-marker' | null} */
export function classifyMarker(text) {
	const value = text.trim();
	if (parseSessionDate(value)) return 'session-date';
	if (CAMPAIGN_DATE.test(value)) return 'campaign-date';
	if (REST.test(value)) return 'rest-marker';
	return null;
}

/** Text of a paragraph made of a single `**strong**` run, otherwise null. */
function soleStrongText(node) {
	if (node.type !== 'paragraph' || node.children?.length !== 1) return null;
	const [strong] = node.children;
	if (strong.type !== 'strong' || strong.children?.length !== 1) return null;
	const [text] = strong.children;
	return text.type === 'text' ? text.value : null;
}

function walk(node, visit) {
	visit(node);
	node.children?.forEach((child) => walk(child, visit));
}

export default function remarkCampaignMarkers() {
	return (tree, file) => {
		let sessionDate = null;
		walk(tree, (node) => {
			const text = soleStrongText(node);
			if (text === null) return;
			const kind = classifyMarker(text);
			if (!kind) return;

			const value = text.trim();
			let hChildren = [{ type: 'text', value }];
			if (kind === 'session-date') {
				const date = parseSessionDate(value);
				sessionDate ??= date;
				hChildren = [
					{ type: 'text', value: 'Sessione del ' },
					{ type: 'element', tagName: 'time', properties: { dateTime: date.iso }, children: [{ type: 'text', value: date.label }] },
				];
			}
			node.data = { ...node.data, hProperties: { className: [kind] }, hChildren };
		});

		// Exposed to pages through `remarkPluginFrontmatter`.
		const astro = file.data.astro;
		if (sessionDate && astro?.frontmatter) astro.frontmatter.sessionDate = sessionDate;
	};
}
