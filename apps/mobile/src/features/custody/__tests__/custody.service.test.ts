import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config/env', () => ({ env: { apiBaseUrl: 'http://api.test' } }));

import { ApiError } from '@/lib/api-client';
import {
	acceptHandover,
	createHandover,
	getAcceptErrorMessage,
	isCustodyExpiryError,
} from '../services/custody.service';

const VEHICLE_ID = '11111111-1111-4111-8111-111111111111';
const RUNNER_ID = '22222222-2222-4222-8222-222222222222';
const DESTINATION_ID = '44444444-4444-4444-8444-444444444444';
const SOURCE_ID = '33333333-3333-4333-8333-333333333333';

const validHandover = {
	id: '66666666-6666-4666-8666-666666666666',
	vehicleId: VEHICLE_ID,
	status: 'PENDING',
	medium: 'RUNNER',
	logisticServiceVehicleNumber: null,
	fromType: 'LOCATION',
	fromLocationId: SOURCE_ID,
	fromEmployeeId: null,
	toType: 'EMPLOYEE',
	toLocationId: null,
	toEmployeeId: RUNNER_ID,
	targetLocationId: DESTINATION_ID,
	initiatedById: '55555555-5555-4555-8555-555555555555',
	respondedById: null,
	remarks: null,
	expiresAt: '2026-01-01T00:10:00.000Z',
	createdAt: '2026-01-01T00:00:00.000Z',
	respondedAt: null,
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('custody service', () => {
	it('posts a dispatch request and parses the handover envelope', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ success: true, data: validHandover }), {
				status: 201,
				headers: { 'Content-Type': 'application/json' },
			}),
		);
		vi.stubGlobal('fetch', fetchMock);

		const handover = await createHandover({
			vehicleId: VEHICLE_ID,
			destinationLocationId: DESTINATION_ID,
			runnerId: RUNNER_ID,
		});

		expect(handover).toEqual(validHandover);
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toContain('/custody/handovers');
		expect(init.method).toBe('POST');
		expect(JSON.parse(String(init.body))).toEqual({
			vehicleId: VEHICLE_ID,
			destinationLocationId: DESTINATION_ID,
			runnerId: RUNNER_ID,
		});
	});

	it('rejects malformed success envelopes instead of claiming success', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ success: true, data: { id: 'x' } }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' },
			}),
		);
		vi.stubGlobal('fetch', fetchMock);

		await expect(acceptHandover({ vehicleId: VEHICLE_ID })).rejects.toMatchObject({
			kind: 'invalid-response',
		});
	});

	it('maps expiry errors and prefers server messages', () => {
		const expired = new ApiError(
			'http',
			'Handover request has expired. Ask the initiator to start again',
			410,
		);
		expect(isCustodyExpiryError(expired)).toBe(true);
		expect(getAcceptErrorMessage(expired)).toContain('expired');

		const conflict = new ApiError('http', 'Runner already has a vehicle in custody', 409);
		expect(isCustodyExpiryError(conflict)).toBe(false);
		expect(getAcceptErrorMessage(conflict)).toBe('Runner already has a vehicle in custody');

		const timeout = new ApiError('timeout', 'The request timed out.');
		expect(getAcceptErrorMessage(timeout)).toContain('may have succeeded');
	});
});
