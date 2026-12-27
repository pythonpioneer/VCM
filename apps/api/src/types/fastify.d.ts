import type { Permission } from "#/config/rbac/permissions.ts";
import type { EmployeeRole } from "@vcm/database/client";
import "fastify";
import type { FastifyRequest, FastifyReply, preHandlerHookHandler } from "fastify";

export interface AuthContext {
    employeeId: string;
    role?: EmployeeRole;
    locationId: string | null;
}

declare module "fastify" {
    interface FastifyRequest {
        auth: AuthContext | null;
    }

    interface FastifyInstance {
        authenticate(
            request: FastifyRequest,
            reply: FastifyReply
        ): Promise<void>;

        authorize(permissions: Permission[]): preHandlerHookHandler;
        authorizeAny(permissions: Permission[]): preHandlerHookHandler;
    }
}
