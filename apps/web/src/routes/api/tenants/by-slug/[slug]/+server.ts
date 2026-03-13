import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { getTenantBySlug } from '$lib/server/tenants';

/**
 * GET /api/tenants/by-slug/[slug]
 * Resolve a tenant by its unique slug.
 * Returns `{ data: { id, name, slug } }` on success, 404 if not found.
 */
export const GET: RequestHandler = async ({ params }) => {
	const { slug } = params;
	const db = getDb();

	const tenant = await getTenantBySlug(db, slug);
	if (!tenant) {
		return json({ error: `Tenant not found: ${slug}` }, { status: 404 });
	}

	return json({ data: tenant });
};
