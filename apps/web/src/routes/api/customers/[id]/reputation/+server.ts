import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '@repo/db/client';
import { eq, and } from 'drizzle-orm';
import { customers } from '@repo/db';
import { requireTenantId, validateUuid, validateBody, notFound } from '$lib/server/api/utils';
import { resetReputationSchema } from '$lib/validation/schemas';
import { resetReputation } from '$lib/server/customers/reputation';

/**
 * PATCH /api/customers/[id]/reputation
 * Reset a customer's reputation counters.
 * Accepts `{ clearOverride: true }` to also clear depositRequiredOverride.
 */
export const PATCH: RequestHandler = async (event) => {
	const [tenantId, tenantErr] = requireTenantId(event);
	if (tenantErr) return tenantErr;

	const [customerId, idErr] = validateUuid(event.params.id);
	if (idErr) return idErr;

	const [body, bodyErr] = await validateBody(event.request, resetReputationSchema);
	if (bodyErr) return bodyErr;

	const db = getDb();

	const updated = await resetReputation(db, tenantId, customerId);

	if (!updated) {
		return notFound();
	}

	// Optionally clear depositRequiredOverride
	if (body.clearOverride) {
		const [withOverrideCleared] = await db
			.update(customers)
			.set({
				depositRequiredOverride: false,
				updatedAt: new Date()
			})
			.where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
			.returning();

		if (withOverrideCleared) {
			return json({
				data: {
					noShowCount: withOverrideCleared.noShowCount,
					lastNoShowAt: withOverrideCleared.lastNoShowAt,
					depositRequiredOverride: withOverrideCleared.depositRequiredOverride
				}
			});
		}
	}

	return json({
		data: {
			noShowCount: updated.noShowCount,
			lastNoShowAt: updated.lastNoShowAt,
			depositRequiredOverride: updated.depositRequiredOverride
		}
	});
};
