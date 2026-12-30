import { useState, type FormEvent} from "react";


export interface DiscoFormData {
    clave: string;
    marca: string;
    modelo: string;
    capacidad: string;
    numeroSerie: string;
    unidadAsignada: string;
    terminalActual: string;
    fechaInstalacion: string;
    estado: string;
    observaciones: string;
}

  interface NuevoDiscoFormProps {
    onClose : () => void;
    onSave: (data: DiscoFormData) => void;
  }

  const marcas = ["Seagate", "Western Digital", "Toshiba", "Kingston", "Samsung"];
  const capacidades = ["500", "1000", "2000", "4000", "8000"];
  const terminales = ["Atlacomulco", "San Felipe del Progreso", "El Oro"];
  const unidades = ["1120", "1102", "1087", "1075", "1014"];

  const estados = [ 
    { value: "optimo", label: "Óptimo" },
    { value: "por revisar", label: "Por revisar" },
    { value: "vencido", label: "Vencido"},
    { value: "con incidencia", label: "Con incidencia"},
  ];

  const  initialForm: DiscoFormData = {
    clave: "",
    marca: "",
    modelo: "",
    capacidad: "",
    numeroSerie: "",
    unidadAsignada: "",
    terminalActual: "",
    fechaInstalacion: "",
    estado: "optimo",
    observaciones: "",

  };

  function NuevoDiscoForm({ onClose, onSave }: NuevoDiscoFormProps) {
    const [formData, setFormData] = useState<DiscoFormData>(initialForm);

    const handleChange = (
            event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
    ) => {
        const { name, value } = event.target;
        setFormData((current) => ({
            ...current,
            [name]: value,
        }));
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        onSave(formData);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" 
        role="dialog"
        aria-modal="true"
        aria-labelledby="nuevo-disco-titulo">
        <div className= "max-h-[90vh] w-full max-w-3x1 overflow-y-auto rounded-xl bg-white shadow-2x1">
            <div className= "sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                <div>
                    <h2 id="nuevo-disco-titulo" className="text-xl font-bold text-slate-950">Nuevo Disco</h2>
                    <p className="mt-1 text-sm text-slate-500">Completa la clave, marca, serie y terminal del disco.</p>
                </div>
                <button 
                    type="button"
                    onClick={onClose}
                    className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cerrar formulario">
                        x
                    </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 px-6">
                <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Clave del disco" required>
                        <input 
                        name="clave"
                        value={formData.clave}
                        onChange={handleChange}
                        placeholder="Ej. DVR-2026-001"
                        required
                        className="input"
                        />
                    </Field>

                    <Field label="Marca" required>
                        <select
                        name="marca"
                        value={formData.marca}
                        onChange={handleChange}
                        required
                        className="input">
                            <option value="">Seleccionar marca</option>
                            {marcas.map((marca) => (
                                <option key={marca} value={marca}>
                                    {marca}
                                </option>
                            ))}
                        </select>
                    </Field>
                
                <Field label="Modelo">
                    <input
                    name="modelo"
                    value={formData.modelo}
                    onChange={handleChange}
                    placeholder="Ej. SkyHawk"
                    className="input" />
                </Field>

                <Field label = "Capacidad (GB)" required>
                    <select 
                    name="capacidad"
                    value={formData.capacidad}
                    onChange={handleChange}
                    required
                    className="input">
                        <option value="">Seleccionar capacidad</option>
                        {capacidades.map((capacidad) => (
                            <option key={capacidad} value={capacidad}>
                                {capacidad} GB </option>
                        ))}

                    </select>
                </Field>

            <Field label="Numero de serie">
            <input
            name="numeroSerie"
            value={formData.numeroSerie}
            onChange={handleChange}
            placeholder="SN-2024-00123"
            className="input"/>
            </Field>

            <Field label="Terminal actual" required>
                <select
                name="terminalActual"
                value={formData.terminalActual}
                onChange={handleChange}
                required
                className="input">
                    <option value="">Seleccionar terminal</option>
                    {terminales.map((terminal) => (
                        <option key={terminal} value={terminal}>
                            {terminal}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Unidad asignada">
                <select
                name="unidadAsignada"
                value={formData.unidadAsignada}
                onChange={handleChange}
                className="input">
                    <option value="">Sin asignar</option>
                    {unidades.map((unidad) => (
                        <option key={unidad} value={unidad}>
                            Unidad {unidad}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label="Fecha de instalacion">
                <input
                type="date"
                name="fechaInstalacion"
                value={formData.fechaInstalacion}
                onChange={handleChange}
                className="input"/>
            </Field>
                </div>

                <Field label="Estado" required>
                    <div className="flex flex-wrap gap-4">
                        {estados.map((estado) => (
                    <label key={estado.value} className= "flex items-center gap-2 text-sm text-slate-700">

                        <input
                        type="radio"
                        name="estado"
                        value={estado.value}
                        checked={formData.estado === estado.value}
                        onChange={handleChange}
                        required />  {estado.label}
                    </label>        
                        ))}
                    </div>
                </Field>

                <Field label="Observaciones">
                    <textarea
                    name="observaciones"
                    value={formData.observaciones}
                    onChange={handleChange}
                    rows={4}
                    placeholder="Comentarios adicionales sobre el disco..." className="Input resize-none"/>

                </Field>

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
                <button 
                type= "button"
                onClick= {onClose}
                className="rounded-lg bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">Cancelar</button>
                <button type="submit" className="rounted-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Guardar Disco</button>


            </div>
            </form>
        </div>
        </div>
    );

  }

  function Field({
    label,
    required,
    children,

  }: {
    label: string;
    required?: boolean;
    children: React.ReactNode;
  }) {
    return (
        <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                {label} {required && <span className= "text-red-500">*</span>}
            </span>
            {children}
        </label>
    );
  }

export default NuevoDiscoForm;
