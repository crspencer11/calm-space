import type { ChatMessage } from '../components/cvi/hooks/use-chat';

export type SavedSession = {
	id: string;
	startedAt: number;
	endedAt: number;
	mood: number | null;
	audioOnly: boolean;
	messages: ChatMessage[];
	summary: string | null;
	durationMs: number;
};

const SESSIONS_KEY = 'calmspace-sessions';
const CONSENT_KEY = 'calmspace-save-consent';
const REMINDERS_KEY = 'calmspace-reminders';

export function getSaveConsent(): boolean {
	return localStorage.getItem(CONSENT_KEY) === 'true';
}

export function setSaveConsent(consent: boolean): void {
	localStorage.setItem(CONSENT_KEY, String(consent));
}

export function getSessions(): SavedSession[] {
	try {
		const raw = localStorage.getItem(SESSIONS_KEY);
		return raw ? (JSON.parse(raw) as SavedSession[]) : [];
	} catch {
		return [];
	}
}

export function saveSession(session: SavedSession): void {
	if (!getSaveConsent()) return;
	const sessions = getSessions();
	sessions.unshift(session);
	localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
}

export function exportSessionJson(session: SavedSession): void {
	const blob = new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `calmspace-session-${session.id}.json`;
	a.click();
	URL.revokeObjectURL(url);
}

export type ScheduledReminder = {
	id: string;
	scheduledFor: number;
	label: string;
};

export function getReminders(): ScheduledReminder[] {
	try {
		const raw = localStorage.getItem(REMINDERS_KEY);
		return raw ? (JSON.parse(raw) as ScheduledReminder[]) : [];
	} catch {
		return [];
	}
}

export function addReminder(reminder: ScheduledReminder): void {
	const reminders = getReminders();
	reminders.push(reminder);
	localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
}

export function removeReminder(id: string): void {
	const reminders = getReminders().filter((r) => r.id !== id);
	localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
}
