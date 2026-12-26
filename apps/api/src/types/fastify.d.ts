import type { EmployeeRole } from "@vcm/database/client";
import "fastify";
import type { FastifyRequest, FastifyReply } from "fastify";

export interface AuthContext {
    employeeId: string;
    role?: EmployeeRole;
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
    }
}
