/**
 * Integration tests for the deposit data layer.
 *
 * Covers: deposit CRUD, status transitions, unique stripePaymentIntentId constraint,
 * tenant deposit settings columns (depositAmountCents, cancellationCutoffHours, depositRequired),
 * stripeCustomerId on customers.
 *
 * These tests validate the schema and basic data operations for the deposit flow.
 */
import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { eq, and } from 'drizzle-orm';
import { db, cleanDb, closeDb } from './setup';
import {
	tenants,
	staff,
	services,
	customers,
	appointments,
	deposits
} from '../schema/index';

let tenantA: { id: string };
let staffMember: { id: string };
let service1: { id: string };
let customer1: { id: string };
let appointment1: { id: string };

beforeAll(async () => {
	await cleanDb();

	const [t] = await db
		.insert(tenants)
		.values({ name: 'Deposit-Test Salon', slug: 'deposit-test' })
		.returning();
	tenantA = t;

	const [s] = await db
		.insert(staff)
		.values({ tenantId: tenantA.id, name: 'Anna Stylistin' })
		.returning();
	staffMember = s;

	const [svc] = await db
		.insert(services)
		.values({
			tenantId: tenantA.id,
			name: 'Haarschnitt',
			durationMinutes: 30,
			price: 2500
		})
		.returning();
	service1 = svc;

	const [c] = await db
		.insert(customers)
		.values({ tenantId: tenantA.id, phone: '+491512222222', name: 'Max Deposit' })
		.returning();
	customer1 = c;

	const [a] = await db
		.insert(appointments)
		.values({
			tenantId: tenantA.id,
			staffId: staffMember.id,
			serviceId: service1.id,
			customerId: customer1.id,
			customerName: 'Max Deposit',
			startTime: new Date('2026-04-01T10:00:00Z'),
			endTime: new Date('2026-04-01T10:30:00Z')
		})
		.returning();
	appointment1 = a;
});

afterAll(async () => {
	await cleanDb();
	await closeDb();
});

// ---------------------------------------------------------------------------
// Tenant deposit settings columns
// ---------------------------------------------------------------------------

describe('tenant deposit settings', () => {
	test('default values: depositAmountCents=0, cancellationCutoffHours=24, depositRequired=false', async () => {
		const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantA.id));
		expect(tenant.depositAmountCents).toBe(0);
		expect(tenant.cancellationCutoffHours).toBe(24);
		expect(tenant.depositRequired).toBe(false);
	});

	test('update deposit settings', async () => {
		await db
			.update(tenants)
			.set({
				depositAmountCents: 1500,
				cancellationCutoffHours: 48,
				depositRequired: true
			})
			.where(eq(tenants.id, tenantA.id));

		const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantA.id));
		expect(tenant.depositAmountCents).toBe(1500);
		expect(tenant.cancellationCutoffHours).toBe(48);
		expect(tenant.depositRequired).toBe(true);

		// Reset for other tests
		await db
			.update(tenants)
			.set({
				depositAmountCents: 0,
				cancellationCutoffHours: 24,
				depositRequired: false
			})
			.where(eq(tenants.id, tenantA.id));
	});
});

// ---------------------------------------------------------------------------
// Customer stripeCustomerId
// ---------------------------------------------------------------------------

describe('customer stripeCustomerId', () => {
	test('stripeCustomerId defaults to null', async () => {
		const [c] = await db.select().from(customers).where(eq(customers.id, customer1.id));
		expect(c.stripeCustomerId).toBeNull();
	});

	test('set stripeCustomerId', async () => {
		await db
			.update(customers)
			.set({ stripeCustomerId: 'cus_test_123' })
			.where(eq(customers.id, customer1.id));

		const [c] = await db.select().from(customers).where(eq(customers.id, customer1.id));
		expect(c.stripeCustomerId).toBe('cus_test_123');

		// Reset
		await db
			.update(customers)
			.set({ stripeCustomerId: null })
			.where(eq(customers.id, customer1.id));
	});
});

// ---------------------------------------------------------------------------
// Deposit CRUD
// ---------------------------------------------------------------------------

describe('deposit CRUD', () => {
	let depositId: string;

	test('insert a deposit', async () => {
		const [d] = await db
			.insert(deposits)
			.values({
				tenantId: tenantA.id,
				customerId: customer1.id,
				appointmentId: appointment1.id,
				stripePaymentIntentId: 'pi_test_crud_001',
				amount: 1500,
				currency: 'eur',
				status: 'pending'
			})
			.returning();

		depositId = d.id;

		expect(d.tenantId).toBe(tenantA.id);
		expect(d.customerId).toBe(customer1.id);
		expect(d.appointmentId).toBe(appointment1.id);
		expect(d.stripePaymentIntentId).toBe('pi_test_crud_001');
		expect(d.amount).toBe(1500);
		expect(d.currency).toBe('eur');
		expect(d.status).toBe('pending');
		expect(d.capturedAt).toBeNull();
		expect(d.refundedAt).toBeNull();
		expect(d.forfeitedAt).toBeNull();
		expect(d.createdAt).toBeInstanceOf(Date);
	});

	test('read deposit by id', async () => {
		const [d] = await db.select().from(deposits).where(eq(deposits.id, depositId));
		expect(d.stripePaymentIntentId).toBe('pi_test_crud_001');
		expect(d.amount).toBe(1500);
	});

	test('query deposits by tenantId', async () => {
		const rows = await db
			.select()
			.from(deposits)
			.where(eq(deposits.tenantId, tenantA.id));
		expect(rows.length).toBeGreaterThanOrEqual(1);
	});

	test('query deposits by appointmentId', async () => {
		const rows = await db
			.select()
			.from(deposits)
			.where(eq(deposits.appointmentId, appointment1.id));
		expect(rows.length).toBeGreaterThanOrEqual(1);
	});

	test('delete deposit', async () => {
		await db.delete(deposits).where(eq(deposits.id, depositId));
		const rows = await db.select().from(deposits).where(eq(deposits.id, depositId));
		expect(rows.length).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// Status transitions
// ---------------------------------------------------------------------------

describe('deposit status transitions', () => {
	let depositId: string;

	beforeEach(async () => {
		// Clean deposits between tests
		await db.delete(deposits);

		const [d] = await db
			.insert(deposits)
			.values({
				tenantId: tenantA.id,
				customerId: customer1.id,
				appointmentId: appointment1.id,
				stripePaymentIntentId: `pi_test_status_${Date.now()}`,
				amount: 1000,
				currency: 'eur',
				status: 'pending'
			})
			.returning();
		depositId = d.id;
	});

	test('pending → captured', async () => {
		await db
			.update(deposits)
			.set({ status: 'captured', capturedAt: new Date() })
			.where(eq(deposits.id, depositId));

		const [d] = await db.select().from(deposits).where(eq(deposits.id, depositId));
		expect(d.status).toBe('captured');
		expect(d.capturedAt).toBeInstanceOf(Date);
	});

	test('pending → refunded', async () => {
		await db
			.update(deposits)
			.set({ status: 'refunded', refundedAt: new Date() })
			.where(eq(deposits.id, depositId));

		const [d] = await db.select().from(deposits).where(eq(deposits.id, depositId));
		expect(d.status).toBe('refunded');
		expect(d.refundedAt).toBeInstanceOf(Date);
	});

	test('captured → forfeited', async () => {
		await db
			.update(deposits)
			.set({ status: 'captured', capturedAt: new Date() })
			.where(eq(deposits.id, depositId));

		await db
			.update(deposits)
			.set({ status: 'forfeited', forfeitedAt: new Date() })
			.where(eq(deposits.id, depositId));

		const [d] = await db.select().from(deposits).where(eq(deposits.id, depositId));
		expect(d.status).toBe('forfeited');
		expect(d.forfeitedAt).toBeInstanceOf(Date);
	});

	test('pending → failed', async () => {
		await db
			.update(deposits)
			.set({ status: 'failed' })
			.where(eq(deposits.id, depositId));

		const [d] = await db.select().from(deposits).where(eq(deposits.id, depositId));
		expect(d.status).toBe('failed');
	});
});

// ---------------------------------------------------------------------------
// Unique constraint on stripePaymentIntentId
// ---------------------------------------------------------------------------

describe('unique stripePaymentIntentId constraint', () => {
	test('rejects duplicate stripePaymentIntentId', async () => {
		// Clean deposits first
		await db.delete(deposits);

		const uniquePiId = `pi_test_unique_${Date.now()}`;

		await db.insert(deposits).values({
			tenantId: tenantA.id,
			customerId: customer1.id,
			appointmentId: appointment1.id,
			stripePaymentIntentId: uniquePiId,
			amount: 1000,
			currency: 'eur',
			status: 'pending'
		});

		// Create a second appointment for the duplicate test
		const [apt2] = await db
			.insert(appointments)
			.values({
				tenantId: tenantA.id,
				staffId: staffMember.id,
				serviceId: service1.id,
				customerId: customer1.id,
				customerName: 'Max Deposit',
				startTime: new Date('2026-04-02T10:00:00Z'),
				endTime: new Date('2026-04-02T10:30:00Z')
			})
			.returning();

		await expect(
			db.insert(deposits).values({
				tenantId: tenantA.id,
				customerId: customer1.id,
				appointmentId: apt2.id,
				stripePaymentIntentId: uniquePiId, // same PI id — should fail
				amount: 2000,
				currency: 'eur',
				status: 'pending'
			})
		).rejects.toThrow();
	});
});
