import { useEffect, useState } from "react";
import { api } from "../api";

const formatMoney = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n || 0));

export default function GrandLivre() {
  const [accounts, setAccounts] = useState([]);
  const [selected, setSelected] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/accounts").then((r) => setAccounts(r.data));
  }, []);

  useEffect(() => {
    if (!selected) { setData(null); return; }
    api.get(`/grand-livre/${selected}`).then((r) => setData(r.data));
  }, [selected]);

  return (
    <div className="fade-in">
      <header className="glass-header sticky top-0 z-10">
        <div className="p-6 md:p-8">
          <div className="micro-label">Analyse</div>
          <h1 className="font-heading text-2xl md:text-3xl font-medium mt-2 tracking-tight">Grand livre</h1>
        </div>
      </header>

      <div className="p-6 md:p-8 space-y-6">
        <div className="max-w-md">
          <label className="micro-label block mb-2">Sélectionner un compte</label>
          <select className="input-flat" value={selected} onChange={(e) => setSelected(e.target.value)} data-testid="grand-livre-account-select">
            <option value="">— Choisir un compte —</option>
            {accounts.map((a) => (
              <option key={a.numero} value={a.numero}>{a.numero} — {a.libelle}</option>
            ))}
          </select>
        </div>

        {data && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatBox label="Total débit" value={formatMoney(data.total_debit)} />
              <StatBox label="Total crédit" value={formatMoney(data.total_credit)} />
              <StatBox label="Solde" value={`${data.solde >= 0 ? "" : "-"}${formatMoney(Math.abs(data.solde))}`}
                       hint={data.solde >= 0 ? "Débiteur" : "Créditeur"} />
            </div>

            <div className="flat-card">
              <div className="p-4 border-b border-zinc-200 flex justify-between items-center bg-zinc-50">
                <div className="font-mono-data text-sm"><span className="font-medium">{data.compte}</span> — {data.libelle}</div>
                <div className="micro-label">{data.lines.length} ligne(s)</div>
              </div>
              <table className="swiss-table">
                <thead>
                  <tr><th>Date</th><th>Pièce</th><th>Libellé</th><th className="num">Débit</th><th className="num">Crédit</th></tr>
                </thead>
                <tbody data-testid="grand-livre-table-body">
                  {data.lines.length === 0 && (
                    <tr><td colSpan={5} className="text-center text-zinc-500">Aucun mouvement.</td></tr>
                  )}
                  {data.lines.map((r, i) => (
                    <tr key={i}>
                      <td className="font-mono-data text-xs">{r.date}</td>
                      <td className="font-mono-data text-xs">{r.piece}</td>
                      <td>{r.libelle}</td>
                      <td className="num debit-color">{r.debit ? formatMoney(r.debit) : "—"}</td>
                      <td className="num credit-color">{r.credit ? formatMoney(r.credit) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const StatBox = ({ label, value, hint }) => (
  <div className="flat-card p-5">
    <div className="micro-label">{label}</div>
    <div className="font-mono-data text-2xl font-medium mt-2">{value}</div>
    {hint && <div className="text-xs text-zinc-500 mt-1">{hint}</div>}
  </div>
);
