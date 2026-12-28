import {
	type AcceptHandoverRequest,
	type CreateHandoverRequest,
	type CustodyAction,
	type DropoffHandoverRequest,
	getCustodyErrorMessage as getSharedCustodyErrorMessage,
	type Handover,
	parseHandoverResponse,
} from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client.ts';

export const custodyKeys = {
	all: ['custody'] as const,
};

async function postHandover(
	path: string,
	body: CreateHandoverRequest | AcceptHandoverRequest | DropoffHandoverRequest,
): Promise<Handover> {
	const payload = await apiRequest(path, {
		method: 'POST',
		body: JSON.stringify(body),
	});
	const parsed = parseHandoverResponse(payload);
	if (parsed === null) {
		throw new ApiError(
			'invalid-response',
			'The server returned an unexpected handover response.',
		);
	}
	return parsed;
}

export async function createHandover(input: CreateHandoverRequest): Promise<Handover> {
	return postHandover('/custody/handovers', input);
}

export async function acceptHandover(input: AcceptHandoverRequest): Promise<Handover> {
	return postHandover('/custody/handovers/accept', input);
}

export async function dropoffHandover(input: DropoffHandoverRequest): Promise<Handover> {
	return postHandover('/custody/handovers/dropoff', input);
}

function mapCustodyError(error: unknown, action: CustodyAction): string {
	if (error instanceof ApiError) {
		return getSharedCustodyErrorMessage(error, action);
	}
	return 'Something went wrong while completing this custody step. Please try again.';
}

export function getDispatchErrorMessage(error: unknown): string {
	return mapCustodyError(error, 'dispatch');
}

export function getAcceptErrorMessage(error: unknown): string {
	return mapCustodyError(error, 'accept');
}

export function getDropoffErrorMessage(error: unknown): string {
	return mapCustodyError(error, 'dropoff');
}

/** True when the server reported a timed-out (410) handover. */
export function isCustodyExpiryError(error: unknown): boolean {
	return error instanceof ApiError && error.kind === 'http' && error.status === 410;
}

/**
 * Vehicle state may have changed after conflicts, expiries, and uncertain
 * transport failures, so callers refresh the vehicle queries in those cases.
 */
export function shouldRefreshVehiclesAfterCustodyError(error: unknown): boolean {
	if (!(error instanceof ApiError)) {
		return false;
	}
	if (error.kind === 'invalid-response' || error.kind === 'timeout' || error.kind === 'network') {
		return true;
	}
	return error.kind === 'http' && (error.status === 409 || error.status === 410);
}
