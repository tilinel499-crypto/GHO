import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getCurrentUser, login as loginRequest, logout as logoutRequest, type AuthUser } from "../services/authService";

interface AuthContextValue {
	user: AuthUser | null;
	loading: boolean;
	signIn: (username: string, password: string) => Promise<void>;
	signOut: () => Promise<void>;
	refreshCurrentUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
	const demoMode = import.meta.env.DEV && import.meta.env.VITE_DEMO_AUTH === "true";
	const [user, setUser] = useState<AuthUser | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (demoMode) {
			setUser({ id: 0, nombre: "Demo local", username: "demo-local", rol: "Administrador", activo: true, autenticado: true, debeCambiarPassword: false });
			setLoading(false);
			return;
		}
		getCurrentUser().then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));
	}, [demoMode]);

	async function signIn(username: string, password: string) {
		const authenticatedUser = await loginRequest(username, password);
		setUser(authenticatedUser);
	}

	async function signOut() {
		if (demoMode) {
			setUser(null);
			return;
		}
		try { await logoutRequest(); } finally { setUser(null); }
	}

	async function refreshCurrentUser() {
		setUser(await getCurrentUser());
	}

	return <AuthContext.Provider value={{ user, loading, signIn, signOut, refreshCurrentUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
	return context;
}
