import type { EmployeeRole } from '@vcm/shared/contracts';

export interface AuthEmployee {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string | null;
}

export interface LoginInput {
	identifier: string;
	password: string;
}

export interface LoginResponse {
	accessToken: string;
	refreshToken: string;
	tokenType: 'Bearer';
	expiresIn: number;
	employee: AuthEmployee;
}

export interface LoginFieldErrors {
	identifier?: string;
	password?: string;
}
