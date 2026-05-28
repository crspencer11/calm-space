import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { readFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
	buildConversationalContext,
	pickGreeting,
	SESSION,
} from '../src/config/session.ts';

function loadEnv(): void {
	const envPath = join(process.cwd(), '.env');
	if (!existsSync(envPath)) return;
	const content = readFileSync(envPath, 'utf8');
	for (const line of content.split('\n')) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;
		const eq = trimmed.indexOf('=');
		if (eq === -1) continue;
		const key = trimmed.slice(0, eq).trim();
		const value = trimmed.slice(eq + 1).trim();
		if (!process.env[key]) process.env[key] = value;
	}
}

loadEnv();

const app = new Hono();
const logsDir = join(process.cwd(), 'server', 'logs');

app.use('/api/*', cors());

type CreateConversationBody = {
	mood?: number;
	audioOnly?: boolean;
	displayName?: string;
	userId?: string;
	isReturnVisit?: boolean;
};

app.post('/api/conversations', async (c) => {
	const apiKey = process.env.TAVUS_API_KEY ?? process.env.VITE_TAVUS_API_KEY;
	const personaId = process.env.TAVUS_PERSONA_ID ?? process.env.VITE_PERSONA_ID;
	const replicaId = process.env.TAVUS_REPLICA_ID ?? process.env.VITE_REPLICA_ID;

	if (!apiKey || !personaId || !replicaId) {
		return c.json(
			{
				error:
					'Server missing Tavus configuration. Set TAVUS_API_KEY, TAVUS_PERSONA_ID, and TAVUS_REPLICA_ID in .env',
			},
			500
		);
	}

	let body: CreateConversationBody = {};
	try {
		body = await c.req.json();
	} catch {
		// empty body is fine
	}

	const conversationalContext = buildConversationalContext({
		mood: typeof body.mood === 'number' ? body.mood : undefined,
		displayName: body.displayName,
		audioOnly: body.audioOnly ?? false,
		isReturnVisit: body.isReturnVisit ?? false,
	});

	const memoryStore = body.userId ? `therapist-user-${body.userId}` : undefined;

	const tavusBody: Record<string, unknown> = {
		persona_id: personaId,
		replica_id: replicaId,
		conversation_name: SESSION.conversationName,
		custom_greeting: pickGreeting(),
		conversational_context: conversationalContext,
		audio_only: body.audioOnly ?? false,
	};

	if (memoryStore) {
		tavusBody.memory_stores = [memoryStore];
	}

	const response = await fetch('https://tavusapi.com/v2/conversations', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'x-api-key': apiKey,
		},
		body: JSON.stringify(tavusBody),
	});

	const data = await response.json();

	if (!response.ok) {
		return c.json(
			{
				error: data.message ?? data.error ?? 'Failed to create Tavus conversation',
				details: data,
			},
			response.status as 400 | 401 | 403 | 404 | 500
		);
	}

	return c.json({
		conversation_url: data.conversation_url,
		conversation_id: data.conversation_id,
	});
});

app.post('/api/webhooks/guardrails', async (c) => {
	const payload = await c.req.json().catch(() => ({}));

	if (!existsSync(logsDir)) {
		mkdirSync(logsDir, { recursive: true });
	}

	const entry = {
		receivedAt: new Date().toISOString(),
		payload,
	};

	appendFileSync(join(logsDir, 'guardrails.jsonl'), `${JSON.stringify(entry)}\n`);

	console.warn('[guardrail webhook]', JSON.stringify(entry, null, 2));

	return c.json({ ok: true });
});

type SummaryBody = {
	transcript: { role: string; text: string }[];
	mood?: number | null;
	durationMs?: number;
};

app.post('/api/sessions/summary', async (c) => {
	const body: SummaryBody = await c.req.json();
	const openaiKey = process.env.OPENAI_API_KEY;

	if (openaiKey && body.transcript?.length) {
		const transcriptText = body.transcript
			.map((m) => `${m.role === 'user' ? 'User' : 'Companion'}: ${m.text}`)
			.join('\n');

		try {
			const response = await fetch('https://api.openai.com/v1/chat/completions', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${openaiKey}`,
				},
				body: JSON.stringify({
					model: 'gpt-4o-mini',
					messages: [
						{
							role: 'system',
							content:
								'Write a brief, warm private session recap for the user (3-5 sentences). Reflect themes and feelings discussed. Do not diagnose. Note one gentle suggestion if appropriate. Not clinical advice. Sound human, not clinical.',
						},
						{
							role: 'user',
							content: `Mood before session: ${body.mood ?? 'not recorded'}/5. Duration: ${Math.round((body.durationMs ?? 0) / 60000)} minutes.\n\nTranscript:\n${transcriptText}`,
						},
					],
					max_tokens: 250,
				}),
			});

			const data = await response.json();
			if (response.ok && data.choices?.[0]?.message?.content) {
				return c.json({ summary: data.choices[0].message.content.trim(), source: 'openai' });
			}
		} catch (err) {
			console.error('OpenAI summary failed:', err);
		}
	}

	const userLines = body.transcript?.filter((m) => m.role === 'user').map((m) => m.text) ?? [];
	const companionLines =
		body.transcript?.filter((m) => m.role === 'replica').map((m) => m.text) ?? [];

	const summaryParts = [
		body.mood != null ? `You started this session at mood ${body.mood}/5.` : null,
		body.durationMs
			? `Session length: about ${Math.max(1, Math.round(body.durationMs / 60000))} minute(s).`
			: null,
		userLines.length ? `You shared ${userLines.length} message(s) during the conversation.` : null,
		companionLines.length ? `Your companion responded ${companionLines.length} time(s).` : null,
		userLines.length
			? `A theme from your side: "${userLines[userLines.length - 1].slice(0, 120)}${userLines[userLines.length - 1].length > 120 ? '…' : ''}"`
			: null,
	].filter(Boolean);

	return c.json({
		summary: summaryParts.join(' '),
		source: 'local',
	});
});

app.get('/api/health', (c) => c.json({ ok: true }));

const port = Number(process.env.PORT ?? 3001);

const server = serve({
	fetch: app.fetch,
	port,
});

server.on('listening', () => {
	console.log(`API server listening on http://localhost:${port}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
	if (err.code === 'EADDRINUSE') {
		console.error(
			`Port ${port} is already in use. Stop the other process (e.g. lsof -i :${port}) or set PORT to another value in .env`
		);
	} else {
		console.error(err);
	}
	process.exit(1);
});
