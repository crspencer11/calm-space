const STORAGE_KEY = 'calmspace-user-id';

export function getUserId(): string {
	const existing = localStorage.getItem(STORAGE_KEY);
	if (existing) return existing;

	const cryptoObj = globalThis.crypto;
	const id = cryptoObj?.randomUUID?.() ?? `user-${Date.now()}-${Math.random().toString(36).slice(2)}`;
	localStorage.setItem(STORAGE_KEY, id);
	return id;
}

export function getDisplayName(): string | null {
	return localStorage.getItem('calmspace-display-name');
}

export function setDisplayName(name: string): void {
	localStorage.setItem('calmspace-display-name', name.trim());
}
