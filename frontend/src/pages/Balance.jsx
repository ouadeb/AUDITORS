import { useEffect, useState } from "react";
import { api } from "../api";

const formatMoney = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n || 0));

export default function Balance() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/balance").then((r) => setData(r.data));
  }, []);

  const balanced = data && data.total_debit === data.total_credit;

  return (
    <div className="fade-in">
      <header className="glass-header sticky top-0 z-10">
        <div className="p-6 md:p-8">
          <div className="micro-label">Contrôle</div>
          <h1 className="font-heading text-2xl md:text-3xl font-medium mt-2 tracking-tight">Balance générale</h1>
        </div>
      </header>

      <div className="p-6 md:p-8 space-y-6">
        {data && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Box label="Total débit" value={formatMoney(data.total_debit)} />
            <Box label="Total crédit" value={formatMoney(data.total_credit)} />
            <Box label="Statut" value={balanced ? "Équilibrée" : "Non équilibrée"} color={balanced ? "#16A34A" : "#DC2626"} />
          </div>
        )}

        <div className="flat-card">
          <table className="swiss-table">
            <thead>
              <tr>
                <th style={{ width: 140 }}>Compte</th>
                <th>Libellé</th>
                <th className="num">Débit</th>
                <th className="num">Crédit</th>
                <th className="num">Solde D</th>
                <th className="num">Solde C</th>
              </tr>
            </thead>
            <tbody data-testid="balance-table-body">
              {(!data || data.rows.length === 0) && (
                <tr><td colSpan={6} className="text-center text-zinc-500">Aucune donnée. Saisissez des écritures.</td></tr>
              )}
              {data?.rows.map((r) => (
                <tr key={r.compte} data-testid={`balance-row-${r.compte}`}>
                  <td className="font-mono-data font-medium">{r.compte}</td>
                  <td>{r.libelle}</td>
                  <td className="num">{formatMoney(r.debit)}</td>
                  <td className="num">{formatMoney(r.credit)}</td>
                  <td className="num debit-color">{r.solde_debiteur ? formatMoney(r.solde_debiteur) : "—"}</td>
                  <td className="num credit-color">{r.solde_crediteur ? formatMoney(r.solde_crediteur) : "—"}</td>
                </tr>
              ))}
            </tbody>
            {data && data.rows.length > 0 && (
              <tfoot className="bg-zinc-50">
                <tr>
                  <td colSpan={2} className="font-medium">Totaux</td>
                  <td className="num font-mono-data font-medium">{formatMoney(data.total_debit)}</td>
                  <td className="num font-mono-data font-medium">{formatMoney(data.total_credit)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

const Box = ({ label, value, color }) => (
  <div className="flat-card p-5">
    <div className="micro-label">{label}</div>
    <div className="font-heading text-2xl font-medium mt-2" style={{ color: color || "#09090B" }}>{value}</div>
  </div>
);
