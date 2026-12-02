// Reading progress kept in localStorage: where the reader stopped and which
// adventures they finished. No cookies, nothing leaves the browser.

export type ReadingPosition = {
	id: string;
	number: number;
	title: string;
	scene?: string;
	sceneTitle?: string;
	at: number;
};

export type ReadingState = { position: ReadingPosition | null; read: string[] };

export const STORAGE_KEY = 'skt:reading:v1';
const EMPTY: ReadingState = { position: null, read: [] };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const optionalString = (value: unknown) => (typeof value === 'string' && value.length > 0 ? value : undefined);

function parsePosition(value: unknown): ReadingPosition | null {
	if (!isRecord(value)) return null;
	const { id, number, title, scene, sceneTitle, at } = value;
	if (typeof id !== 'string' || !/^\d+-avventura(?:-parte-\d+)?$/.test(id)) return null;
	if (typeof number !== 'number' || typeof title !== 'string' || typeof at !== 'number') return null;
	return { id, number, title, scene: optionalString(scene), sceneTitle: optionalString(sceneTitle), at };
}

/** Validates data written by an older version or edited by hand. */
export function parseState(raw: string | null): ReadingState {
	if (!raw) return EMPTY;
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch {
		return EMPTY;
	}
	if (!isRecord(data)) return EMPTY;
	const read = Array.isArray(data.read) ? [...new Set(data.read.filter((id): id is string => typeof id === 'string'))] : [];
	return { position: parsePosition(data.position), read };
}

export function withPosition(state: ReadingState, position: ReadingPosition): ReadingState {
	return { ...state, position };
}

/** Marks an adventure as finished; the saved position is kept, it is the last thing read. */
export function withRead(state: ReadingState, id: string): ReadingState {
	return state.read.includes(id) ? state : { ...state, read: [...state.read, id] };
}

/** Link that brings the reader back to the saved scene. */
export function resumeHref(base: string, position: ReadingPosition): string {
	const root = base.endsWith('/') ? base : `${base}/`;
	return `${root}blog/${position.id}/${position.scene ? `#${encodeURIComponent(position.scene)}` : ''}`;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function loadState(storage: StorageLike | undefined): ReadingState {
	try {
		return parseState(storage?.getItem(STORAGE_KEY) ?? null);
	} catch {
		// Storage disabled (private mode, blocked cookies).
		return EMPTY;
	}
}

export function saveState(storage: StorageLike | undefined, state: ReadingState): void {
	try {
		storage?.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch {
		// Quota exceeded or storage disabled: progress is simply not remembered.
	}
}
