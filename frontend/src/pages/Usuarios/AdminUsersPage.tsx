import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { assignUserJefe, assignUserTerminal, createUser, fetchAvailableUserRoles, fetchTerminalOptions, fetchUsers, resetUserPassword, updateUserName, type TerminalOption, type UsuarioResponse } from "../../services/api";

const TERMINAL_SCOPED_ROLES = new Set(["Supervisor", "Tecnico", "Auxiliar", "Coordinador", "Jefe", "Gerente", "Consulta"]);
const CHIEF_MANAGED_ROLES = new Set(["Tecnico", "Auxiliar", "Gerente", "Coordinador"]);

function jefeAssignedToTerminal(jefe: UsuarioResponse, terminalId: string | number | null | undefined) {
    if (terminalId == null || terminalId === "") return false;
    const selectedTerminalId = Number(terminalId);
    return jefe.terminalId === selectedTerminalId
        || jefe.terminalesACargoIds?.includes(selectedTerminalId) === true;
}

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
    const [nameDrafts, setNameDrafts] = useState<Record<number, string>>({});
    const [passwordDrafts, setPasswordDrafts] = useState<Record<number, string>>({});
    const [resetPasswordFor, setResetPasswordFor] = useState<number | null>(null);
    const [directorySearch, setDirectorySearch] = useState("");
    const [directoryRole, setDirectoryRole] = useState("Todas");
    const [savingTerminalId, setSavingTerminalId] = useState<number | null>(null);
    const [savingJefeId, setSavingJefeId] = useState<number | null>(null);
    const [savingNameId, setSavingNameId] = useState<number | null>(null);
    const [savingPasswordId, setSavingPasswordId] = useState<number | null>(null);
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
                    setNameDrafts(Object.fromEntries(result.map((item) => [item.id, item.nombre])));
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

    const userGroups = useMemo(() => {
        const search = directorySearch.trim().toLocaleLowerCase("es-MX");
        const matchingUsers = users.filter((item) => {
            if (directoryRole !== "Todas" && item.rol !== directoryRole) return false;
            const haystack = `${item.nombre} ${item.username} ${item.rol} ${item.terminalNombre ?? ""} ${item.regionNombre ?? ""} ${item.jefeNombre ?? ""}`
                .toLocaleLowerCase("es-MX");
            return !search || haystack.includes(search);
        });
        const groups = new Map<string, { region: string; place: string; users: UsuarioResponse[] }>();
        for (const item of matchingUsers) {
            const region = item.regionNombre || "Sin región";
            const place = item.terminalNombre || (TERMINAL_SCOPED_ROLES.has(item.rol) ? "Sin terminal asignada" : "Acceso corporativo");
            const key = `${region}\u0000${place}`;
            const group = groups.get(key) ?? { region, place, users: [] };
            group.users.push(item);
            groups.set(key, group);
        }
        return [...groups.values()]
            .map((group) => {
                const referencedChiefIds = new Set(group.users
                    .filter((item) => CHIEF_MANAGED_ROLES.has(item.rol) && item.jefeId != null)
                    .map((item) => item.jefeId));
                const chiefs = users.filter((item) => item.rol === "Jefe"
                    && (referencedChiefIds.has(item.id) || group.users.some((member) => member.id === item.id)))
                    .sort((first, second) => first.nombre.localeCompare(second.nombre, "es-MX"));
                const roleOrder = ["Jefe", "Gerente", "Supervisor", "Coordinador", "Tecnico", "Auxiliar"];
                return {
                    ...group,
                    chiefs,
                    users: group.users.sort((first, second) =>
                        (roleOrder.indexOf(first.rol) < 0 ? roleOrder.length : roleOrder.indexOf(first.rol))
                            - (roleOrder.indexOf(second.rol) < 0 ? roleOrder.length : roleOrder.indexOf(second.rol))
                        || first.rol.localeCompare(second.rol, "es-MX")
                        || first.nombre.localeCompare(second.nombre, "es-MX")),
                };
            })
            .sort((first, second) => first.region.localeCompare(second.region, "es-MX")
                || first.place.localeCompare(second.place, "es-MX"));
    }, [directoryRole, directorySearch, users]);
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
                jefeId: isAdministrator && CHIEF_MANAGED_ROLES.has(form.rol) ? form.jefeId : undefined,
            });

            setUsers((current) => [...current, created]);
            setTerminalDrafts((current) => ({ ...current, [created.id]: String(created.terminalId ?? "") }));
            setJefeDrafts((current) => ({ ...current, [created.id]: String(created.jefeId ?? "") }));
            setNameDrafts((current) => ({ ...current, [created.id]: created.nombre }));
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

    async function saveName(userId: number) {
        const nombre = (nameDrafts[userId] ?? "").trim();
        if (!nombre) {
            setError("El nombre no puede quedar vacío.");
            return;
        }
        setError("");
        setMessage("");
        setSavingNameId(userId);
        try {
            const updated = await updateUserName(userId, nombre);
            setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
            setNameDrafts((current) => ({ ...current, [userId]: updated.nombre }));
            setMessage(`Nombre de ${updated.username} actualizado.`);
        } catch (reason: unknown) {
            setError(reason instanceof Error ? reason.message : "No se pudo actualizar el nombre.");
        } finally {
            setSavingNameId(null);
        }
    }

    async function submitPasswordReset(event: FormEvent<HTMLFormElement>, userId: number) {
        event.preventDefault();
        const temporaryPassword = passwordDrafts[userId] ?? "";
        setError("");
        setMessage("");
        setSavingPasswordId(userId);
        try {
            const updated = await resetUserPassword(userId, temporaryPassword);
            setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
            setPasswordDrafts((current) => ({ ...current, [userId]: "" }));
            setResetPasswordFor(null);
            setMessage(`Contraseña temporal asignada a ${updated.username}. Deberá cambiarla al iniciar sesión; compártela por un canal seguro.`);
        } catch (reason: unknown) {
            setError(reason instanceof Error ? reason.message : "No se pudo restablecer la contraseña.");
        } finally {
            setSavingPasswordId(null);
        }
    }

    return (
        <main className="mx-auto max-w-7xl space-y-6">
            <header>
                <h1 className="text-2xl font-bold">Gestión de cuentas</h1>
                <p className="mt-2 text-sm text-slate-600">
                    {isAdministrator
                        ? "Crea perfiles para la operación y asígnalos a su terminal cuando corresponda."
                        : isChief
                            ? "Crea cuentas de Técnico, Auxiliar, Gerente y Coordinador únicamente para tus terminales activas y regionalmente asignadas."
                            : `Puedes crear cuentas de Técnico y Auxiliar para ${user.terminalNombre ?? "tu terminal asignada"}.`}
                </p>
            </header>

            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 shadow-sm">
                <header className="border-b border-slate-200 px-5 py-4 sm:px-6">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Alta segura</p>
                    <h2 className="mt-1 text-lg font-bold text-slate-950">Crear cuenta de operación</h2>
                    <p className="mt-1 text-sm text-slate-600">Define el rol y la ubicación para que la cuenta aparezca en el equipo correcto.</p>
                </header>
                <form onSubmit={handleSubmit} className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                <label className="block text-sm font-semibold text-slate-700">
                    Nombre
                    <input
                        className="input mt-1 w-full"
                        required
                        maxLength={100}
                        value={form.nombre}
                        onChange={(event) => setForm({ ...form, nombre: event.target.value })}
                    />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                    Usuario
                    <input
                        className="input mt-1 w-full"
                        required
                        maxLength={100}
                        value={form.username}
                        onChange={(event) => setForm({ ...form, username: event.target.value })}
                    />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                    Contraseña temporal (mínimo 12 caracteres; se solicitará cambio al iniciar sesión)
                    <input
                    className="input mt-1 w-full"
                        type="password"
                    autoComplete="new-password"
                        required
                        minLength={12}
                        maxLength={128}
                        value={form.password}
                        onChange={(event) => setForm({ ...form, password: event.target.value })}
                    />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                    Tipo de cuenta
                    <select
                        className="input mt-1 w-full"
                        required
                        value={form.rol}
                        onChange={(event) => setForm({ ...form, rol: event.target.value, terminalId: "", jefeId: "" })}
                    >
                        {availableRoles.map((role) => <option key={role} value={role}>{role}</option>)}
                    </select>
                </label>
                {canSelectTerminal && TERMINAL_SCOPED_ROLES.has(form.rol) && <label className="block text-sm font-semibold text-slate-700">
                    Terminal asignada{isAdministrator && form.rol === "Gerente" ? " (opcional para Gerencia corporativa)" : ""}
                    <select
                        className="input mt-1 w-full"
                        required={form.rol !== "Gerente" || isChief || Boolean(form.jefeId)}
                        value={form.terminalId}
                        onChange={(event) => setForm({ ...form, terminalId: event.target.value, jefeId: "" })}
                    >
                        <option value="">Selecciona una terminal</option>
                        {terminals.filter((terminal) => terminal.activo && (isAdministrator || terminal.regionId != null)).map((terminal) => (
                            <option key={terminal.id} value={terminal.id}>{terminal.nombre}</option>
                        ))}
                    </select>
                </label>}
                {isAdministrator && CHIEF_MANAGED_ROLES.has(form.rol) && <label className="block text-sm font-semibold text-slate-700">
                    Jefe responsable (opcional)
                    <select className="input mt-1 w-full" value={form.jefeId}
                        onChange={(event) => setForm({ ...form, jefeId: event.target.value })}>
                        <option value="">Sin asignar</option>
                        {users.filter((item) => item.rol === "Jefe" && item.activo && jefeAssignedToTerminal(item, form.terminalId)).map((item) => (
                            <option key={item.id} value={item.id}>{item.nombre} · {item.username}</option>
                        ))}
                    </select>
                </label>}
                {!canSelectTerminal && <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-900 sm:col-span-2">Terminal asignada: <strong>{user.terminalNombre ?? "sin terminal; solicita asignación a Administración"}</strong></p>}
                {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{error}</p>}
                {message && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 sm:col-span-2">{message}</p>}

                <button disabled={saving || availableRoles.length === 0} className="min-h-12 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 sm:justify-self-start">
                    {saving ? "Creando..." : "Crear cuenta"}
                </button>
                </form>
            </section>

            <section className="space-y-3">
                <header className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold">Directorio de usuarios</h2>
                        <p className="mt-1 text-sm text-slate-600">Cuentas agrupadas por región, terminal y rol; se identifica a la Jefatura vinculada. El estado muestra si la cuenta está habilitada, no si inició jornada.</p>
                    </div>
                    <p className="text-xs font-semibold text-slate-500">{users.length} cuentas</p>
                </header>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
                    <label className="text-sm font-semibold">Buscar por nombre, usuario o ubicación
                        <input className="input mt-1 w-full" value={directorySearch} onChange={(event) => setDirectorySearch(event.target.value)} />
                    </label>
                    <label className="text-sm font-semibold">Filtrar por rol
                        <select className="input mt-1 w-full" value={directoryRole} onChange={(event) => setDirectoryRole(event.target.value)}>
                            <option value="Todas">Todos los roles</option>
                            {[...new Set(users.map((item) => item.rol))].sort((first, second) => first.localeCompare(second, "es-MX"))
                                .map((role) => <option key={role} value={role}>{role}</option>)}
                        </select>
                    </label>
                </div>
                {userGroups.length === 0
                    ? <p className="border-y bg-white px-4 py-8 text-center text-sm text-slate-500">No hay cuentas que coincidan con la búsqueda.</p>
                    : <div className="space-y-3">
                        {userGroups.map((group) => <details key={`${group.region}-${group.place}`} open className="overflow-hidden border-y border-slate-200 bg-white">
                            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 font-semibold text-slate-900">
                                <span>{group.region} <span className="px-1 text-slate-400">/</span> {group.place}</span>
                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{group.users.length}</span>
                            </summary>
                            {group.chiefs.length > 0 && <div className="border-y border-blue-100 bg-blue-50/70 px-4 py-3">
                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-800">Jefe(s) a cargo de esta terminal</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {group.chiefs.map((chief) => <span key={chief.id} className="rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs font-semibold text-slate-800">
                                        {chief.nombre} <span className="font-normal text-slate-500">· @{chief.username}</span>
                                    </span>)}
                                </div>
                            </div>}
                            <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
                                {[...new Set(group.users.map((item) => item.rol))].map((role) => (
                                    <span key={role} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                                        {role}: {group.users.filter((item) => item.rol === role).length}
                                    </span>
                                ))}
                            </div>
                            <ul className="divide-y divide-slate-100">
                                {group.users.map((item) => <li key={item.id} className="space-y-3 px-4 py-4">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <h3 className="break-words font-bold text-slate-900">{item.nombre}</h3>
                                            <p className="mt-1 text-sm text-slate-600">{item.username} · {item.rol} · Cuenta {item.activo ? "habilitada" : "inactiva"}</p>
                                            <p className={`mt-1 text-xs font-semibold ${item.debeCambiarPassword ? "text-amber-800" : "text-emerald-800"}`}>
                                                {item.debeCambiarPassword ? "Cambio de contraseña pendiente" : "Contraseña actualizada"}
                                            </p>
                                            {item.jefeNombre && <p className="mt-1 text-xs text-slate-500">Jefe: {item.jefeNombre}</p>}
                                        </div>
                                        {isAdministrator && <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[22rem]">
                                            <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void saveName(item.id); }}>
                                                <label className="sr-only" htmlFor={`user-name-${item.id}`}>Editar nombre de {item.username}</label>
                                                <input id={`user-name-${item.id}`} className="input min-w-0 flex-1" maxLength={150} value={nameDrafts[item.id] ?? item.nombre} onChange={(event) => setNameDrafts((current) => ({ ...current, [item.id]: event.target.value }))} />
                                                <button type="submit" className="rounded border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50" disabled={!nameDrafts[item.id]?.trim() || nameDrafts[item.id]?.trim() === item.nombre || savingNameId === item.id}>
                                                    {savingNameId === item.id ? "Guardando…" : "Guardar nombre"}
                                                </button>
                                            </form>
                                            <button type="button" className="self-start text-sm font-semibold text-amber-800 underline" onClick={() => { setResetPasswordFor((current) => current === item.id ? null : item.id); setPasswordDrafts((current) => ({ ...current, [item.id]: "" })); }}>
                                                Restablecer contraseña
                                            </button>
                                        </div>}
                                    </div>
                                    {isAdministrator && resetPasswordFor === item.id && <form className="grid gap-2 rounded border border-amber-200 bg-amber-50 p-3 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={(event) => void submitPasswordReset(event, item.id)}>
                                        <label className="text-xs font-semibold text-amber-950">Nueva contraseña temporal (12–128 caracteres)
                                            <input className="input mt-1 w-full" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={passwordDrafts[item.id] ?? ""} onChange={(event) => setPasswordDrafts((current) => ({ ...current, [item.id]: event.target.value }))} />
                                        </label>
                                        <button type="submit" disabled={savingPasswordId === item.id} className="self-end rounded bg-amber-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">
                                            {savingPasswordId === item.id ? "Restableciendo…" : "Confirmar"}
                                        </button>
                                        <p className="text-xs text-amber-900 sm:col-span-2">Se guarda únicamente el hash. La persona deberá cambiar esta contraseña al iniciar sesión; entrégasela por un canal seguro.</p>
                                    </form>}
                                    <div className="flex flex-wrap items-center gap-2">
                                        {isAdministrator && TERMINAL_SCOPED_ROLES.has(item.rol) && <>
                                            <select aria-label={`Terminal de ${item.username}`} className="input min-w-48 sm:max-w-64" value={terminalDrafts[item.id] ?? ""} onChange={(event) => setTerminalDrafts((current) => ({ ...current, [item.id]: event.target.value }))}>
                                                <option value="">Sin terminal asignada</option>
                                                {item.terminalId != null && !terminals.some((terminal) => terminal.id === String(item.terminalId))
                                                    && <option value={item.terminalId}>{item.terminalNombre ?? "Terminal actual"}</option>}
                                                {terminals.filter((terminal) => terminal.activo).map((terminal) => <option key={terminal.id} value={terminal.id}>{terminal.nombre}</option>)}
                                            </select>
                                            <button type="button" className="rounded border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50" disabled={!terminalDrafts[item.id] || terminalDrafts[item.id] === String(item.terminalId ?? "") || savingTerminalId === item.id} onClick={() => void saveTerminal(item.id)}>
                                                {savingTerminalId === item.id ? "Guardando…" : "Asignar terminal"}
                                            </button>
                                        </>}
                                        {isAdministrator && CHIEF_MANAGED_ROLES.has(item.rol) && <>
                                            <select aria-label={`Jefe de ${item.username}`} className="input min-w-48 sm:max-w-64" value={jefeDrafts[item.id] ?? ""} onChange={(event) => setJefeDrafts((current) => ({ ...current, [item.id]: event.target.value }))}>
                                                <option value="">Sin Jefe asignado</option>
                                                {users.filter((candidate) => candidate.rol === "Jefe" && candidate.activo
                                                    && jefeAssignedToTerminal(candidate, item.terminalId))
                                                    .map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.nombre}</option>)}
                                            </select>
                                            <button type="button" className="rounded border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50" disabled={(jefeDrafts[item.id] ?? "") === String(item.jefeId ?? "") || savingJefeId === item.id} onClick={() => void saveJefe(item.id)}>
                                                {savingJefeId === item.id ? "Guardando…" : "Asignar Jefe"}
                                            </button>
                                        </>}
                                    </div>
                                </li>)}
                            </ul>
                        </details>)}
                    </div>}
                {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
                {message && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
            </section>
        </main>
    );
}
