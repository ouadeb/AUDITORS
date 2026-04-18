import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { MagnifyingGlass } from "@phosphor-icons/react";

const CLASSES = [
  { id: "all", label: "Toutes" },
  { id: 1, label: "Classe 1 — Capitaux" },
  { id: 2, label: "Classe 2 — Immobilisations" },
  { id: 3, label: "Classe 3 — Stocks" },
  { id: 4, label: "Classe 4 — Tiers" },
  { id: 5, label: "Classe 5 — Trésorerie" },
  { id: 6, label: "Classe 6 — Charges" },
  { id: 7, label: "Classe 7 — Produits" },
  { id: 8, label: "Classe 8 — HAO" },
  { id: 9, label: "Classe 9 — Analytique" },
];

export default function PlanComptable() {
  const [accounts, setAccounts] = useState([]);
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("all");

  useEffect(() => {
    api.get("/accounts").then((r) => setAccounts(r.data));
  }, []);

  const filtered = useMemo(() => {
    let list = accounts;
    if (cls !== "all") list = list.filter((a) => a.classe === cls);
    if (q.trim()) {
      const ql = q.toLowerCase();
      list = list.filter((a) => a.numero.toLowerCase().includes(ql) || a.libelle.toLowerCase().includes(ql));
    }
    return list;
  }, [accounts, q, cls]);

  return (
    <div className="fade-in">
      <header className="glass-header sticky top-0 z-10">
        <div className="p-6 md:p-8">
          <div className="micro-label">Référentiel</div>
          <h1 className="font-heading text-2xl md:text-3xl font-medium mt-2 tracking-tight">Plan comptable SYSCOHADA</h1>
        </div>
      </header>

      <div className="p-6 md:p-8 space-y-6">
        <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              placeholder="Rechercher un numéro ou un libellé…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-flat pl-10"
              data-testid="plan-comptable-search"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {CLASSES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCls(c.id)}
                className={`whitespace-nowrap text-xs border px-3 py-2 transition-colors ${cls === c.id ? "border-[#0A2540] bg-[#0A2540] text-white" : "border-zinc-200 text-zinc-600 hover:border-zinc-400"}`}
                data-testid={`filter-class-${c.id}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flat-card overflow-hidden">
          <table className="swiss-table">
            <thead>
              <tr>
                <th style={{ width: 140 }}>Numéro</th>
                <th>Libellé</th>
                <th style={{ width: 100 }}>Classe</th>
                <th style={{ width: 120 }}>Type</th>
              </tr>
            </thead>
            <tbody data-testid="plan-comptable-table-body">
              {filtered.length === 0 && (
                <tr><td colSpan={4} className="text-center text-zinc-500">Aucun résultat.</td></tr>
              )}
              {filtered.map((a) => (
                <tr key={a.numero} data-testid={`account-row-${a.numero}`}>
                  <td className="font-mono-data font-medium">{a.numero}</td>
                  <td>{a.libelle}</td>
                  <td><span className="micro-label">{a.classe}</span></td>
                  <td><span className="text-xs text-zinc-500 uppercase">{a.type}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="text-xs text-zinc-500 font-mono-data">{filtered.length} compte(s) affiché(s) sur {accounts.length}</div>
      </div>
    </div>
  );
}
