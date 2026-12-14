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
}

export function getCurrentUser() {
	return apiRequest<AuthUser>("/auth/me");
}

export function login(username: string, password: string, role: string) {
	return apiRequest<AuthUser>("/auth/login", { method: "POST", body: JSON.stringify({ username, password, rol: role }) });
}

export async function logout() {
	await apiRequest<void>("/auth/logout", { method: "POST" });
}
