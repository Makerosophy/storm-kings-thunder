import assert from 'node:assert/strict';
import test from 'node:test';
import { loadState, parseState, resumeHref, saveState, STORAGE_KEY, withPosition, withRead } from '../src/utils/reading-state.ts';

const position = { id: '12-avventura', number: 12, title: 'Waterdeep', scene: 'il-porto', sceneTitle: 'Il porto', at: 1 };

test('parseState tolerates missing, broken and foreign data', () => {
	assert.deepEqual(parseState(null), { position: null, read: [] });
	assert.deepEqual(parseState('{not json'), { position: null, read: [] });
	assert.deepEqual(parseState('[]'), { position: null, read: [] });
	assert.deepEqual(parseState(JSON.stringify({ position: { id: '../evil', number: 1, title: 'x', at: 1 }, read: ['1-avventura', 3, '1-avventura'] })), {
		position: null,
		read: ['1-avventura'],
	});
	assert.deepEqual(parseState(JSON.stringify({ position, read: [] })).position, position);
});

test('withRead and withPosition never duplicate or lose data', () => {
	let state = withPosition({ position: null, read: [] }, position);
	state = withRead(withRead(state, '12-avventura'), '12-avventura');
	assert.deepEqual(state, { position, read: ['12-avventura'] });
});

test('resumeHref honours the base and encodes the scene', () => {
	assert.equal(resumeHref('/', position), '/blog/12-avventura/#il-porto');
	assert.equal(resumeHref('/skt', { ...position, scene: '«ciao»' }), '/skt/blog/12-avventura/#%C2%ABciao%C2%BB');
	assert.equal(resumeHref('/skt/', { ...position, scene: undefined }), '/skt/blog/12-avventura/');
});

test('loadState and saveState survive a failing storage', () => {
	const broken = {
		getItem: () => {
			throw new Error('denied');
		},
		setItem: () => {
			throw new Error('quota');
		},
	};
	assert.deepEqual(loadState(broken), { position: null, read: [] });
	assert.doesNotThrow(() => saveState(broken, { position, read: [] }));

	const values = new Map<string, string>();
	const memory = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
	saveState(memory, { position, read: ['1-avventura'] });
	assert.ok(values.has(STORAGE_KEY));
	assert.deepEqual(loadState(memory), { position, read: ['1-avventura'] });
});
