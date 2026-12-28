import { apiRequest } from "./api";

export interface AuthUser {
	id: number;
	nombre: string;
	username: string;
	rol: string;
	activo: boolean;
	autenticado: boolean;
	terminalId?: number | null;
	terminalNombre?: string | null;
	debeCambiarPassword: boolean;
}

export function getCurrentUser() {
	return apiRequest<AuthUser>("/auth/me");
}

export function login(username: string, password: string) {
	return apiRequest<AuthUser>("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
}

export async function logout() {
	await apiRequest<void>("/auth/logout", { method: "POST" });
}

export function changeOwnPassword(currentPassword: string, newPassword: string) {
	return apiRequest<AuthUser>("/auth/change-password", {
		method: "POST",
		body: JSON.stringify({ currentPassword, newPassword }),
	});
}
