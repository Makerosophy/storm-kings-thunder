type AdventureEntry = { id: string };

export function orderedAdventures<T extends AdventureEntry>(entries: T[]): T[] {
	return entries
		.filter(({ id }) => /^\d+-avventura(?:-parte-\d+)?$/.test(id))
		.sort((a, b) => a.id.localeCompare(b.id, 'it', { numeric: true }));
}
