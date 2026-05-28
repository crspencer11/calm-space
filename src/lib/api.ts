export type CreateConversationParams = {
	mood?: number;
	audioOnly?: boolean;
	displayName?: string;
	userId?: string;
	/** True when the user has prior saved sessions on this device */
	isReturnVisit?: boolean;
};

export type CreateConversationResult = {
	conversation_url: string;
	conversation_id?: string;
};

export type SessionSummaryResult = {
	summary: string;
	source: 'openai' | 'local';
};

export async function createConversation(
	params: CreateConversationParams
): Promise<CreateConversationResult> {
	const response = await fetch('/api/conversations', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(params),
	});

	const data = await response.json();

	if (!response.ok) {
		throw new Error(data.error ?? 'Failed to start session');
	}

	if (!data.conversation_url) {
		throw new Error('No conversation URL returned from server');
	}

	return data;
}

export async function fetchSessionSummary(payload: {
	transcript: { role: string; text: string }[];
	mood?: number | null;
	durationMs?: number;
}): Promise<SessionSummaryResult> {
	const response = await fetch('/api/sessions/summary', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload),
	});

	if (!response.ok) {
		throw new Error('Failed to generate summary');
	}

	return response.json();
}
