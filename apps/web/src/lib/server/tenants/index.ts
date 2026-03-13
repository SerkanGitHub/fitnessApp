import { eq } from 'drizzle-orm';
import { tenants } from '@repo/db/schema';
import type { Database } from '@repo/db/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TenantInfo {
	id: string;
	name: string;
	slug: string;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Look up a tenant by its unique slug.
 * Returns the tenant or `undefined` if not found.
 */
export async function getTenantBySlug(
	db: Database,
	slug: string
): Promise<TenantInfo | undefined> {
	const [tenant] = await db
		.select({
			id: tenants.id,
			name: tenants.name,
			slug: tenants.slug
		})
		.from(tenants)
		.where(eq(tenants.slug, slug))
		.limit(1);

	return tenant ?? undefined;
}
