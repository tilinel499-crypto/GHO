function SearchBar({ placeholder = "Buscar..." }: { placeholder?: string }) {
  return (
    <label className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-slate-400 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
      <span aria-hidden="true">⌕</span>
      <input className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" placeholder={placeholder} />
    </label>
  );
}

export default SearchBar;
