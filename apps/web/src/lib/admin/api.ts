/**
 * Admin API fetch wrapper.
 *
 * Wraps the native `fetch` to:
 * - prepend the API base path (relative, works with SvelteKit's client-side fetch)
 * - inject the `x-tenant-id` header so API routes authenticate the request
 * - set `Content-Type: application/json` for non-GET requests
 *
 * Usage:
 *   const services = await adminFetch('/api/services', tenantId);
 *   const created = await adminFetch('/api/services', tenantId, {
 *     method: 'POST',
 *     body: JSON.stringify({ name: 'Haarschnitt', durationMinutes: 30, price: 3000 })
 *   });
 */

/** Tenant info returned from the by-slug endpoint. */
export interface TenantInfo {
	id: string;
	name: string;
	slug: string;
}

/** The seed tenant slug used in M001 development (D010: no auth). */
export const SEED_TENANT_SLUG = 'salon-bella';

/**
 * Resolve a tenant by slug via the API.
 * Called once from the admin layout load function.
 */
export async function resolveTenant(
	fetchFn: typeof fetch,
	slug: string
): Promise<TenantInfo> {
	const res = await fetchFn(`/api/tenants/by-slug/${encodeURIComponent(slug)}`);
	if (!res.ok) {
		const body = await res.json().catch(() => ({ error: 'Unknown error' }));
		throw new Error(`Failed to resolve tenant "${slug}": ${body.error ?? res.statusText}`);
	}
	const { data } = await res.json();
	return data as TenantInfo;
}

/**
 * Perform an API request with tenant ID injection.
 *
 * @param path    - API path (e.g. `/api/services`)
 * @param tenantId - Tenant UUID to inject as `x-tenant-id` header
 * @param options  - Standard fetch RequestInit (method, body, headers, etc.)
 * @returns The fetch Response object
 */
export async function adminFetch(
	path: string,
	tenantId: string,
	options: RequestInit = {}
): Promise<Response> {
	const headers = new Headers(options.headers);
	headers.set('x-tenant-id', tenantId);

	// Default to JSON content type for mutation requests
	if (options.body && !headers.has('Content-Type')) {
		headers.set('Content-Type', 'application/json');
	}

	return fetch(path, {
		...options,
		headers
	});
}

/**
 * Convenience: adminFetch + parse JSON response.
 * Throws on non-OK responses with the error message from the API envelope.
 */
export async function adminFetchJSON<T = unknown>(
	path: string,
	tenantId: string,
	options: RequestInit = {}
): Promise<T> {
	const res = await adminFetch(path, tenantId, options);
	const body = await res.json();

	if (!res.ok) {
		throw new Error(body.error ?? `API error ${res.status}`);
	}

	return body.data as T;
}
