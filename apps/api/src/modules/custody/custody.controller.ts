import { HandoverMedium } from '@vcm/database/client';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import { invalidateVehicleListCache } from '#/modules/vehicle/vehicle.cache.ts';
import type {
	HandoverEmployeeSummary,
	HandoverLocationSummary,
	HandoverRecord,
	PendingHandoverRecord,
} from './custody.repo.ts';
import type {
	AcceptHandoverBody,
	CreateHandoverBody,
	DropoffHandoverBody,
	PendingHandoverListResponse,
} from './custody.schema.ts';
import {
	acceptHandoverService,
	createHandoverService,
	dropoffHandoverService,
	listPendingHandoversService,
} from './custody.service.ts';

function requireEmployeeId(request: FastifyRequest): NonNullable<FastifyRequest['auth']> {
	const auth = request.auth;
	if (!auth) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}
	return auth;
}

function toHandoverResponse(handover: HandoverRecord) {
	return {
		id: handover.id,
		vehicleId: handover.vehicleId,
		medium: handover.medium,
		logisticServiceVehicleNumber: handover.logisticServiceVehicleNumber,
		status: handover.status,
		fromType: handover.fromType,
		fromLocationId: handover.fromLocationId,
		fromEmployeeId: handover.fromEmployeeId,
		toType: handover.toType,
		toLocationId: handover.toLocationId,
		toEmployeeId: handover.toEmployeeId,
		targetLocationId: handover.targetLocationId,
		initiatedById: handover.initiatedById,
		respondedById: handover.respondedById,
		remarks: handover.remarks,
		expiresAt: handover.expiresAt?.toISOString() ?? null,
		createdAt: handover.createdAt.toISOString(),
		respondedAt: handover.respondedAt?.toISOString() ?? null,
	};
}

function toLocationSummary(location: HandoverLocationSummary | null) {
	return location === null
		? null
		: {
				id: location.id,
				code: location.code,
				name: location.name,
				type: location.type,
			};
}

function toEmployeeSummary(employee: HandoverEmployeeSummary) {
	return {
		id: employee.id,
		employeeCode: employee.employeeCode,
		name: employee.name,
	};
}

function toPendingHandoverResponse(handover: PendingHandoverRecord) {
	return {
		...toHandoverResponse(handover),
		vehicle: {
			id: handover.vehicle.id,
			vehicleCode: handover.vehicle.vehicleCode,
			brand: handover.vehicle.brand,
			model: handover.vehicle.model,
			variant: handover.vehicle.variant,
			color: handover.vehicle.color,
			registrationNumber: handover.vehicle.registrationNumber,
			status: handover.vehicle.status,
		},
		fromLocation: toLocationSummary(handover.fromLocation),
		toLocation: toLocationSummary(handover.toLocation),
		targetLocation: toLocationSummary(handover.targetLocation),
		toEmployee: handover.toEmployee === null ? null : toEmployeeSummary(handover.toEmployee),
		initiatedBy: toEmployeeSummary(handover.initiatedBy),
	};
}

export async function listPendingHandoversController(
	request: FastifyRequest,
): Promise<PendingHandoverListResponse> {
	const auth = requireEmployeeId(request);
	const result = await listPendingHandoversService(request.server.database, auth);
	return {
		handovers: result.handovers.map(toPendingHandoverResponse),
		total: result.total,
	};
}

export async function createHandoverController(
	request: FastifyRequest<{ Body: CreateHandoverBody }>,
	reply: FastifyReply,
) {
	const auth = requireEmployeeId(request);
	const handover = await createHandoverService(request.server.database, auth, request.body);
	if (handover.medium === HandoverMedium.LOGISTIC_SERVICE) {
		await invalidateVehicleListCache(request.server.redis, request.log);
	}
	return reply.code(StatusCode.CREATED).send({
		success: true,
		data: toHandoverResponse(handover),
	});
}

export async function dropoffHandoverController(
	request: FastifyRequest<{ Body: DropoffHandoverBody }>,
	reply: FastifyReply,
) {
	const auth = requireEmployeeId(request);
	const handover = await dropoffHandoverService(request.server.database, auth, request.body);
	return reply.code(StatusCode.CREATED).send({
		success: true,
		data: toHandoverResponse(handover),
	});
}

export async function acceptHandoverController(
	request: FastifyRequest<{ Body: AcceptHandoverBody }>,
	reply: FastifyReply,
) {
	const auth = requireEmployeeId(request);
	const handover = await acceptHandoverService(request.server.database, auth, request.body);
	await invalidateVehicleListCache(request.server.redis, request.log);
	return reply.code(StatusCode.OK).send({
		success: true,
		data: toHandoverResponse(handover),
	});
}
