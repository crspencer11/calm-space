type AnalyticsEvent = {
	name: string;
	props?: Record<string, unknown>;
	at: number;
};

const EVENTS_KEY = 'calmspace-analytics';

declare global {
	interface Window {
		posthog?: { capture: (name: string, props?: Record<string, unknown>) => void };
	}
}

export function trackEvent(name: string, props?: Record<string, unknown>): void {
	const event: AnalyticsEvent = { name, props, at: Date.now() };

	if (import.meta.env.DEV) {
		console.debug('[analytics]', name, props);
	}

	if (window.posthog?.capture) {
		window.posthog.capture(name, props);
	}

	try {
		const existing = JSON.parse(localStorage.getItem(EVENTS_KEY) ?? '[]') as AnalyticsEvent[];
		existing.unshift(event);
		localStorage.setItem(EVENTS_KEY, JSON.stringify(existing.slice(0, 200)));
	} catch {
		// ignore storage errors
	}
}
