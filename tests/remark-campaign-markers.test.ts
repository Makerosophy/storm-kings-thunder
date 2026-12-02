import assert from 'node:assert/strict';
import test from 'node:test';
import remarkCampaignMarkers, { classifyMarker, parseSessionDate } from '../src/utils/remark-campaign-markers.mjs';

test('parseSessionDate reads both separators and rejects impossible dates', () => {
	assert.deepEqual(parseSessionDate('29/03/2025'), { iso: '2025-03-29', label: '29 marzo 2025' });
	assert.deepEqual(parseSessionDate('29_11_2025'), { iso: '2025-11-29', label: '29 novembre 2025' });
	assert.equal(parseSessionDate('31/02/2025'), null);
	assert.equal(parseSessionDate('2025-03-29'), null);
});

test('classifyMarker recognises the diary markers', () => {
	assert.equal(classifyMarker('30 di Ches 1486'), 'campaign-date');
	assert.equal(classifyMarker('16 Khytorn'), 'campaign-date');
	assert.equal(classifyMarker('21–26 Khytor'), 'campaign-date');
	assert.equal(classifyMarker('21 Flamerule 1486, Yartar'), 'campaign-date');
	assert.equal(classifyMarker('Long Rest'), 'rest-marker');
	assert.equal(classifyMarker('Short Rest.'), 'rest-marker');
	assert.equal(classifyMarker('Dong. Dong. Dong.'), null);
	assert.equal(classifyMarker('L’unica cosa che può essere davvero spostata sono le armi.'), null);
});

type MarkedNode = {
	type: string;
	children?: MarkedNode[];
	value?: string;
	data?: { hProperties?: { className?: string[] }; hChildren?: { value?: string; properties?: { dateTime?: string } }[] };
};

const paragraph = (value: string): MarkedNode => ({
	type: 'paragraph',
	children: [{ type: 'strong', children: [{ type: 'text', value }] }],
});

test('the plugin marks paragraphs and exposes the first session date', () => {
	const tree: MarkedNode & { children: MarkedNode[] } = {
		type: 'root',
		children: [
			paragraph('29/03/2025'),
			paragraph('30 di Ches 1486'),
			paragraph('Long Rest'),
			paragraph('Dong.'),
			{ type: 'paragraph', children: [{ type: 'text', value: '29/03/2025' }] },
		],
	};
	const file = { data: { astro: { frontmatter: {} as Record<string, unknown> } } };
	remarkCampaignMarkers()(tree, file);
	const classes = tree.children.map((node) => node.data?.hProperties?.className?.[0] ?? null);
	assert.deepEqual(classes, ['session-date', 'campaign-date', 'rest-marker', null, null]);
	assert.deepEqual(file.data.astro.frontmatter.sessionDate, { iso: '2025-03-29', label: '29 marzo 2025' });
	const [lead, time] = tree.children[0]?.data?.hChildren ?? [];
	assert.equal(lead?.value, 'Sessione del ');
	assert.equal(time?.properties?.dateTime, '2025-03-29');
});
