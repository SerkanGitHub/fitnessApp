/**
 * Mobile API fetch wrapper.
 *
 * Analogous to the admin's `adminFetch()` (D057/D058) but constructs
 * absolute URLs (the mobile SPA runs on a different origin than the API).
 * Includes streaming support for the chat endpoint.
 */

/**
 * API base URL — points to the web app's API server.
 * Read from Vite's env at build time; falls back to localhost for dev.
 */
const API_BASE_URL: string =
	import.meta.env.PUBLIC_API_BASE_URL ?? 'http://localhost:5174';

/** Tenant info returned from the by-slug endpoint. */
export interface TenantInfo {
	id: string;
	name: string;
	slug: string;
}

/** The seed tenant slug used during development (D058: no auth). */
export const SEED_TENANT_SLUG = 'salon-bella';

/**
 * Resolve a tenant by slug via the API.
 * Called once from the mobile layout load function.
 */
export async function resolveTenant(slug: string): Promise<TenantInfo> {
	const res = await fetch(
		`${API_BASE_URL}/api/tenants/by-slug/${encodeURIComponent(slug)}`
	);
	if (!res.ok) {
		const body = await res.json().catch(() => ({ error: 'Unknown error' }));
		throw new Error(
			`Failed to resolve tenant "${slug}": ${body.error ?? res.statusText}`
		);
	}
	const { data } = await res.json();
	return data as TenantInfo;
}

/**
<<<<<<< HEAD
<<<<<<< HEAD
 * Perform an API request with tenant ID injection and optional auth.
 *
 * @param path        - API path (e.g. `/api/services`)
 * @param tenantId    - Tenant UUID to inject as `x-tenant-id` header
 * @param options     - Standard fetch RequestInit (method, body, headers, etc.)
 * @param deviceToken - Optional device token for `x-device-token` auth header
=======
 * Perform an API request with tenant ID injection.
 *
 * @param path     - API path (e.g. `/api/services`)
 * @param tenantId - Tenant UUID to inject as `x-tenant-id` header
 * @param options  - Standard fetch RequestInit (method, body, headers, etc.)
>>>>>>> gsd/M002/S01
=======
 * Perform an API request with tenant ID injection and optional auth.
 *
 * @param path        - API path (e.g. `/api/services`)
 * @param tenantId    - Tenant UUID to inject as `x-tenant-id` header
 * @param options     - Standard fetch RequestInit (method, body, headers, etc.)
 * @param deviceToken - Optional device token for `x-device-token` auth header
>>>>>>> gsd/M002/S02
 * @returns The fetch Response object
 */
export async function mobileFetch(
	path: string,
	tenantId: string,
<<<<<<< HEAD
<<<<<<< HEAD
	options: RequestInit = {},
	deviceToken?: string | null
=======
	options: RequestInit = {}
>>>>>>> gsd/M002/S01
=======
	options: RequestInit = {},
	deviceToken?: string | null
>>>>>>> gsd/M002/S02
): Promise<Response> {
	const headers = new Headers(options.headers);
	headers.set('x-tenant-id', tenantId);

<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02
	// Inject device token for authenticated requests
	if (deviceToken) {
		headers.set('x-device-token', deviceToken);
	}

<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S02
	// Default to JSON content type for mutation requests
	if (options.body && !headers.has('Content-Type')) {
		headers.set('Content-Type', 'application/json');
	}

	return fetch(`${API_BASE_URL}${path}`, {
		...options,
		headers
	});
}

/**
 * Convenience: mobileFetch + parse JSON response.
 * Throws on non-OK responses with the error message from the API envelope.
 */
export async function mobileFetchJSON<T = unknown>(
	path: string,
	tenantId: string,
<<<<<<< HEAD
<<<<<<< HEAD
	options: RequestInit = {},
	deviceToken?: string | null
): Promise<T> {
	const res = await mobileFetch(path, tenantId, options, deviceToken);
=======
	options: RequestInit = {}
): Promise<T> {
	const res = await mobileFetch(path, tenantId, options);
>>>>>>> gsd/M002/S01
=======
	options: RequestInit = {},
	deviceToken?: string | null
): Promise<T> {
	const res = await mobileFetch(path, tenantId, options, deviceToken);
>>>>>>> gsd/M002/S02
	const body = await res.json();

	if (!res.ok) {
		throw new Error(body.error ?? `API error ${res.status}`);
	}

	return body.data as T;
}

/**
 * Stream a newline-delimited JSON response as an async generator.
 *
 * Reads the response body as a stream, splits on newlines, and yields
 * parsed JSON objects. Handles incomplete lines by buffering partial chunks.
 *
 * This is the key function for the chat UI — it consumes the `/api/chat`
 * streaming endpoint.
 *
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02
 * @param path        - API path (e.g. `/api/chat`)
 * @param tenantId    - Tenant UUID
 * @param options     - Standard fetch RequestInit
 * @param deviceToken - Optional device token for `x-device-token` auth header
<<<<<<< HEAD
=======
 * @param path     - API path (e.g. `/api/chat`)
 * @param tenantId - Tenant UUID
 * @param options  - Standard fetch RequestInit
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S02
 * @yields Parsed JSON objects from each line of the stream
 */
export async function* mobileFetchStream<T = unknown>(
	path: string,
	tenantId: string,
<<<<<<< HEAD
<<<<<<< HEAD
	options: RequestInit = {},
	deviceToken?: string | null
): AsyncGenerator<T, void, undefined> {
	const res = await mobileFetch(path, tenantId, options, deviceToken);
=======
	options: RequestInit = {}
): AsyncGenerator<T, void, undefined> {
	const res = await mobileFetch(path, tenantId, options);
>>>>>>> gsd/M002/S01
=======
	options: RequestInit = {},
	deviceToken?: string | null
): AsyncGenerator<T, void, undefined> {
	const res = await mobileFetch(path, tenantId, options, deviceToken);
>>>>>>> gsd/M002/S02

	if (!res.ok) {
		const body = await res.json().catch(() => ({ error: 'Unknown error' }));
		throw new Error(body.error ?? `API error ${res.status}`);
	}

	if (!res.body) {
		throw new Error('Response body is null — streaming not supported');
	}

	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';

	try {
		while (true) {
			const { done, value } = await reader.read();

			if (done) {
				// Flush any remaining buffered content
				if (buffer.trim()) {
					yield JSON.parse(buffer) as T;
				}
				break;
			}

			buffer += decoder.decode(value, { stream: true });

			// Split on newlines, keeping the last (possibly incomplete) chunk
			const lines = buffer.split('\n');
			buffer = lines.pop() ?? '';

			for (const line of lines) {
				const trimmed = line.trim();
				if (trimmed) {
					yield JSON.parse(trimmed) as T;
				}
			}
		}
	} finally {
		reader.releaseLock();
	}
}
<<<<<<< HEAD
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S02

/** Bound fetch functions returned by createAuthenticatedFetch. */
export interface AuthenticatedFetch {
	fetch: (path: string, options?: RequestInit) => Promise<Response>;
	fetchJSON: <T = unknown>(path: string, options?: RequestInit) => Promise<T>;
	fetchStream: <T = unknown>(
		path: string,
		options?: RequestInit
	) => AsyncGenerator<T, void, undefined>;
}

/**
 * Create bound fetch functions with tenant ID and device token pre-injected.
 *
 * Returns convenience wrappers so callers don't have to pass tenantId and
 * deviceToken on every request.
 *
 * @param tenantId    - Tenant UUID
 * @param deviceToken - Optional device token for auth
 */
export function createAuthenticatedFetch(
	tenantId: string,
	deviceToken?: string | null
): AuthenticatedFetch {
	return {
		fetch: (path: string, options?: RequestInit) =>
			mobileFetch(path, tenantId, options, deviceToken),
		fetchJSON: <T = unknown>(path: string, options?: RequestInit) =>
			mobileFetchJSON<T>(path, tenantId, options, deviceToken),
		fetchStream: <T = unknown>(path: string, options?: RequestInit) =>
			mobileFetchStream<T>(path, tenantId, options, deviceToken)
	};
}
<<<<<<< HEAD
=======
>>>>>>> gsd/M002/S01
=======
>>>>>>> gsd/M002/S02
