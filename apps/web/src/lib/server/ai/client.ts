/**
 * OpenAI client singleton.
 *
 * Reads OPENAI_API_KEY from environment. The key never leaves the server.
 * Uses `$env/dynamic/private` for SvelteKit compatibility — the value is
 * read at runtime, not build time.
 */
import OpenAI from 'openai';
import { env } from '$env/dynamic/private';

// ---------------------------------------------------------------------------
// Model Configuration
// ---------------------------------------------------------------------------

/** Default model for chat completions. */
export const CHAT_MODEL = 'gpt-4o' as const;

// ---------------------------------------------------------------------------
// Client Singleton
// ---------------------------------------------------------------------------

let _client: OpenAI | null = null;

/**
 * Get or create the OpenAI client singleton.
 *
 * @throws Error if OPENAI_API_KEY is not set
 */
export function getOpenAIClient(): OpenAI {
	if (_client) return _client;

	const apiKey = env.OPENAI_API_KEY;
	if (!apiKey) {
		throw new Error(
			'OPENAI_API_KEY is not set. Add it to your .env file or environment variables.'
		);
	}

	_client = new OpenAI({ apiKey });
	return _client;
}
