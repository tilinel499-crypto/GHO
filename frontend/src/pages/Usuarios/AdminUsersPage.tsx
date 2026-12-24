import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { assignUserJefe, assignUserTerminal, createUser, fetchAvailableUserRoles, fetchTerminalOptions, fetchUsers, type TerminalOption, type UsuarioResponse } from "../../services/api";

const TERMINAL_SCOPED_ROLES = new Set(["Supervisor", "Tecnico", "Auxiliar", "Coordinador", "Jefe", "Consulta"]);
const STAFF_ROLES = new Set(["Tecnico", "Auxiliar"]);

const emptyForm = {
    nombre: "",
    username: "",
    password: "",
    rol: "Tecnico",
    terminalId: "",
    jefeId: "",
};

export default function AdminUsersPage() {
    const { user } = useAuth();
    const [users, setUsers] = useState<UsuarioResponse[]>([]);
    const [terminals, setTerminals] = useState<TerminalOption[]>([]);
    const [availableRoles, setAvailableRoles] = useState<string[]>([]);
    const [terminalDrafts, setTerminalDrafts] = useState<Record<number, string>>({});
    const [jefeDrafts, setJefeDrafts] = useState<Record<number, string>>({});
    const [savingTerminalId, setSavingTerminalId] = useState<number | null>(null);
    const [savingJefeId, setSavingJefeId] = useState<number | null>(null);
    const [form, setForm] = useState(emptyForm);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let active = true;
        const canSelectTerminal = user?.rol === "Administrador" || user?.rol === "Jefe";

        Promise.all([
            fetchUsers(),
            fetchAvailableUserRoles(),
            canSelectTerminal ? fetchTerminalOptions() : Promise.resolve([]),
        ])
            .then(([result, roles, terminalOptions]) => {
                if (active) {
                    setUsers(result);
                    setAvailableRoles(roles);
                    setTerminals(terminalOptions);
                    setTerminalDrafts(Object.fromEntries(result.map((item) => [
                        item.id,
                        item.terminalId == null ? "" : String(item.terminalId),
                    ])));
                    setJefeDrafts(Object.fromEntries(result.map((item) => [
                        item.id,
                        item.jefeId == null ? "" : String(item.jefeId),
                    ])));
                }
            })
            .catch((reason: unknown) => {
                if (active) {
                    setError(reason instanceof Error ? reason.message : "No se pudieron cargar los usuarios.");
                }
            });

        return () => {
            active = false;
        };
    }, [user?.rol]);

    if (user?.rol !== "Administrador" && user?.rol !== "Coordinador" && user?.rol !== "Jefe") {
        return <p role="alert">Solo Administración, Jefatura o Coordinación puede gestionar cuentas.</p>;
    }
    const isAdministrator = user.rol === "Administrador";
    const isChief = user.rol === "Jefe";
    const canSelectTerminal = isAdministrator || isChief;

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setMessage("");
        setSaving(true);

        try {
            const username = form.username.trim();
            const created = await createUser({
                ...form,
                nombre: form.nombre.trim(),
                username,
                terminalId: canSelectTerminal ? form.terminalId : undefined,
                jefeId: isAdministrator && STAFF_ROLES.has(form.rol) ? form.jefeId : undefined,
            });

            setUsers((current) => [...current, created]);
            setTerminalDrafts((current) => ({ ...current, [created.id]: String(created.terminalId ?? "") }));
            setJefeDrafts((current) => ({ ...current, [created.id]: String(created.jefeId ?? "") }));
            setForm(emptyForm);
            setMessage(`Cuenta ${username} creada con rol ${created.rol}.`);
        } catch (reason: unknown) {
            setError(reason instanceof Error ? reason.message : "No se pudo crear la cuenta.");
        } finally {
            setSaving(false);
        }
    }

    async function saveTerminal(userId: number) {
        const terminalId = terminalDrafts[userId];
        if (!terminalId) return;
        setError("");
        setMessage("");
        setSavingTerminalId(userId);
        try {
            const updated = await assignUserTerminal(userId, terminalId);
            setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
            setMessage(`Terminal de ${updated.username} actualizada a ${updated.terminalNombre}.`);
        } catch (reason: unknown) {
            setError(reason instanceof Error ? reason.message : "No se pudo asignar la terminal.");
        } finally {
            setSavingTerminalId(null);
        }
    }

    async function saveJefe(userId: number) {
        setError("");
        setMessage("");
        setSavingJefeId(userId);
        try {
            const updated = await assignUserJefe(
                userId,
                jefeDrafts[userId] ? Number(jefeDrafts[userId]) : null,
            );
            setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
            setJefeDrafts((current) => ({ ...current, [userId]: String(updated.jefeId ?? "") }));
            setMessage(updated.jefeNombre
                ? `${updated.username} quedó asignado a ${updated.jefeNombre}.`
                : `${updated.username} quedó sin Jefe asignado.`);
        } catch (reason: unknown) {
            setError(reason instanceof Error ? reason.message : "No se pudo asignar el Jefe responsable.");
        } finally {
            setSavingJefeId(null);
        }
    }

    return (
        <main className="mx-auto max-w-3xl space-y-6">
            <header>
                <h1 className="text-2xl font-bold">Gestión de cuentas</h1>
                <p className="mt-2 text-sm text-slate-600">
                    {isAdministrator
                        ? "Crea perfiles para la operación y asígnalos a su terminal cuando corresponda."
                        : isChief
                            ? "Crea cuentas de Técnico y Auxiliar únicamente para tus terminales activas y regionalmente asignadas."
                            : `Puedes crear cuentas de Técnico y Auxiliar para ${user.terminalNombre ?? "tu terminal asignada"}.`}
                </p>
            </header>

            <form onSubmit={handleSubmit} className="grid gap-4 border-y bg-white p-5">
                <label>
                    Nombre
                    <input
                        className="input mt-1"
                        required
                        maxLength={100}
                        value={form.nombre}
                        onChange={(event) => setForm({ ...form, nombre: event.target.value })}
                    />
                </label>
                <label>
                    Usuario
                    <input
                        className="input mt-1"
                        required
                        maxLength={100}
                        value={form.username}
                        onChange={(event) => setForm({ ...form, username: event.target.value })}
                    />
                </label>
                <label>
                    Contraseña temporal (mínimo 12 caracteres)
                    <input
                        className="input mt-1"
                        type="password"
                        required
                        minLength={12}
                        maxLength={128}
                        value={form.password}
                        onChange={(event) => setForm({ ...form, password: event.target.value })}
                    />
                </label>
                <label>
                    Tipo de cuenta
                    <select
                        className="input mt-1"
                        required
                        value={form.rol}
                        onChange={(event) => setForm({ ...form, rol: event.target.value, terminalId: "", jefeId: "" })}
                    >
                        {availableRoles.map((role) => <option key={role} value={role}>{role}</option>)}
                    </select>
                </label>
                {canSelectTerminal && TERMINAL_SCOPED_ROLES.has(form.rol) && <label>
                    Terminal asignada
                    <select
                        className="input mt-1"
                        required
                        value={form.terminalId}
                        onChange={(event) => setForm({ ...form, terminalId: event.target.value })}
                    >
                        <option value="">Selecciona una terminal</option>
                        {terminals.filter((terminal) => terminal.activo && (isAdministrator || terminal.regionId != null)).map((terminal) => (
                            <option key={terminal.id} value={terminal.id}>{terminal.nombre}</option>
                        ))}
                    </select>
                </label>}
                {isAdministrator && STAFF_ROLES.has(form.rol) && <label>
                    Jefe responsable (opcional)
                    <select className="input mt-1" value={form.jefeId}
                        onChange={(event) => setForm({ ...form, jefeId: event.target.value })}>
                        <option value="">Sin asignar</option>
                        {users.filter((item) => item.rol === "Jefe" && item.activo).map((item) => (
                            <option key={item.id} value={item.id}>{item.nombre} · {item.username}</option>
                        ))}
                    </select>
                </label>}
                {!canSelectTerminal && <p className="text-sm">Terminal asignada: <strong>{user.terminalNombre ?? "sin terminal; solicita asignación a Administración"}</strong></p>}
                {error && <p role="alert" className="text-red-700">{error}</p>}
                {message && <p role="status" className="text-emerald-700">{message}</p>}

                <button disabled={saving || availableRoles.length === 0} className="bg-blue-700 px-4 py-3 font-bold text-white disabled:opacity-50">
                    {saving ? "Creando..." : "Crear cuenta"}
                </button>
            </form>

            <section>
                <h2 className="font-bold">Cuentas registradas</h2>
                <ul className="mt-2 divide-y border-y bg-white">
                    {users.map((item) => (
                        <li key={item.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                            <span className="min-w-0 flex-1">
                                {item.nombre} · {item.username} · {item.rol} · {item.activo ? "Activo" : "Inactivo"}
                                {item.terminalNombre ? ` · ${item.terminalNombre}` : ""}
                                {item.regionNombre ? ` · Región ${item.regionNombre}` : ""}
                                {item.jefeNombre ? ` · Jefe ${item.jefeNombre}` : ""}
                            </span>
                            {isAdministrator && TERMINAL_SCOPED_ROLES.has(item.rol) && <>
                                <select
                                    aria-label={`Terminal de ${item.username}`}
                                    className="input sm:max-w-64"
                                    value={terminalDrafts[item.id] ?? ""}
                                    onChange={(event) => setTerminalDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                                >
                                    <option value="">Sin terminal asignada</option>
                                    {item.terminalId != null && !terminals.some((terminal) => terminal.id === String(item.terminalId))
                                        && <option value={item.terminalId}>{item.terminalNombre ?? "Terminal actual"}</option>}
                                    {terminals.filter((terminal) => terminal.activo).map((terminal) => (
                                        <option key={terminal.id} value={terminal.id}>{terminal.nombre}</option>
                                    ))}
                                </select>
                                <button
                                    type="button"
                                    className="border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50"
                                    disabled={!terminalDrafts[item.id]
                                        || terminalDrafts[item.id] === String(item.terminalId ?? "")
                                        || savingTerminalId === item.id}
                                    onClick={() => void saveTerminal(item.id)}
                                >
                                    {savingTerminalId === item.id ? "Guardando..." : "Asignar"}
                                </button>
                            </>}
                            {isAdministrator && STAFF_ROLES.has(item.rol) && <div className="flex items-center gap-2">
                                <select
                                    aria-label={`Jefe de ${item.username}`}
                                    className="input sm:max-w-64"
                                    value={jefeDrafts[item.id] ?? ""}
                                    onChange={(event) => setJefeDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                                >
                                    <option value="">Sin Jefe asignado</option>
                                    {users.filter((candidate) => candidate.rol === "Jefe" && candidate.activo).map((candidate) => (
                                        <option key={candidate.id} value={candidate.id}>{candidate.nombre}</option>
                                    ))}
                                </select>
                                <button
                                    type="button"
                                    className="border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50"
                                    disabled={(jefeDrafts[item.id] ?? "") === String(item.jefeId ?? "") || savingJefeId === item.id}
                                    onClick={() => void saveJefe(item.id)}
                                >
                                    {savingJefeId === item.id ? "Guardando..." : "Asignar Jefe"}
                                </button>
                            </div>}
                        </li>
                    ))}
                </ul>
            </section>
        </main>
    );
}
