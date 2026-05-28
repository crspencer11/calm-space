/**
 * Push PERSONA_SYSTEM_PROMPT from src/config/session.ts to your Tavus persona.
 *
 * Usage: npm run sync:persona
 * Requires: TAVUS_API_KEY, TAVUS_PERSONA_ID in .env
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { PERSONA_SYSTEM_PROMPT } from '../src/config/session.ts';

function loadEnv(): void {
	const envPath = join(process.cwd(), '.env');
	if (!existsSync(envPath)) {
		console.error('Missing .env — set TAVUS_API_KEY and TAVUS_PERSONA_ID');
		process.exit(1);
	}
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

const apiKey = process.env.TAVUS_API_KEY ?? process.env.VITE_TAVUS_API_KEY;
const personaId = process.env.TAVUS_PERSONA_ID ?? process.env.VITE_PERSONA_ID;

if (!apiKey || !personaId) {
	console.error('Set TAVUS_API_KEY and TAVUS_PERSONA_ID in .env');
	process.exit(1);
}

const patch = [
	{
		op: 'replace',
		path: '/system_prompt',
		value: PERSONA_SYSTEM_PROMPT,
	},
];

const response = await fetch(`https://tavusapi.com/v2/personas/${personaId}`, {
	method: 'PATCH',
	headers: {
		'Content-Type': 'application/json',
		'x-api-key': apiKey,
	},
	body: JSON.stringify(patch),
});

const text = await response.text();
let data: { message?: string } = {};
try {
	data = JSON.parse(text) as { message?: string };
} catch {
	data = { message: text };
}

if (!response.ok) {
	console.error('Failed to update persona:', response.status, data);
	process.exit(1);
}

console.log(`Updated persona ${personaId} (${data.message ?? response.status})`);
console.log(`Prompt length: ${PERSONA_SYSTEM_PROMPT.length} characters`);
