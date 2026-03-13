/**
 * Phone number normalization utility.
 *
 * Converts various phone number formats to E.164.
 * Handles common German/European formatting conventions:
 *   +49 151 1111111  → +491511111111
 *   0049-151-1111111 → +491511111111
 *   (0151) 1111111   → +01511111111 (local, needs country prefix from caller)
 *   +491511111111    → +491511111111 (already E.164)
 */

/**
 * Strip spaces, dashes, parentheses, and dots from a phone number string
 * and ensure it has a `+` prefix. Replaces leading `00` with `+`.
 *
 * @param input Raw phone number string
 * @returns E.164-formatted phone number string
 * @throws Error if input is empty or results in no digits
 */
export function normalizePhone(input: string): string {
	if (!input || typeof input !== 'string') {
		throw new Error('normalizePhone: input must be a non-empty string');
	}

	// Strip formatting characters: spaces, dashes, parentheses, dots
	let cleaned = input.replace(/[\s\-().]/g, '');

	// Replace leading 00 international prefix with +
	if (cleaned.startsWith('00')) {
		cleaned = '+' + cleaned.slice(2);
	}

	// Ensure + prefix
	if (!cleaned.startsWith('+')) {
		cleaned = '+' + cleaned;
	}

	// Validate: must have at least some digits after the +
	const digits = cleaned.slice(1);
	if (!/^\d+$/.test(digits) || digits.length < 4) {
		throw new Error(`normalizePhone: invalid phone number "${input}"`);
	}

	return cleaned;
}
