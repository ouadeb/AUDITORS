import { useEffect, useState } from "react";
import { api } from "../api";

const formatMoney = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n || 0));

export default function EtatsFinanciers() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("bilan");

  useEffect(() => {
    api.get("/etats-financiers").then((r) => setData(r.data));
  }, []);

  return (
    <div className="fade-in">
      <header className="glass-header sticky top-0 z-10">
        <div className="p-6 md:p-8">
          <div className="micro-label">Synthèse</div>
          <h1 className="font-heading text-2xl md:text-3xl font-medium mt-2 tracking-tight">États financiers</h1>
        </div>
      </header>

      <div className="p-6 md:p-8 space-y-6">
        <div className="flex border-b border-zinc-200">
          <TabBtn active={tab === "bilan"} onClick={() => setTab("bilan")} testid="tab-bilan">Bilan</TabBtn>
          <TabBtn active={tab === "resultat"} onClick={() => setTab("resultat")} testid="tab-resultat">Compte de résultat</TabBtn>
        </div>

        {!data && <div className="text-sm text-zinc-500">Chargement…</div>}

        {data && tab === "bilan" && <Bilan bilan={data.bilan} />}
        {data && tab === "resultat" && <Resultat cr={data.compte_resultat} />}
      </div>
    </div>
  );
}

const TabBtn = ({ active, onClick, children, testid }) => (
  <button
    onClick={onClick}
    className={`px-6 py-3 text-sm transition-colors border-b-2 ${active ? "border-[#0A2540] text-[#0A2540] font-medium" : "border-transparent text-zinc-600 hover:text-zinc-900"}`}
    data-testid={testid}
  >
    {children}
  </button>
);

function Bilan({ bilan }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Side title="ACTIF" rows={bilan.actif} total={bilan.total_actif} testid="bilan-actif" />
      <Side title="PASSIF" rows={bilan.passif} total={bilan.total_passif} testid="bilan-passif" />
    </div>
  );
}

function Side({ title, rows, total, testid }) {
  return (
    <div className="flat-card" data-testid={testid}>
      <div className="px-5 py-4 border-b border-zinc-200 bg-zinc-50 flex justify-between items-center">
        <div className="micro-label">{title}</div>
        <div className="font-mono-data text-sm font-medium">{formatMoney(total)} FCFA</div>
      </div>
      <table className="swiss-table">
        <thead>
          <tr><th style={{ width: 120 }}>Compte</th><th>Libellé</th><th className="num">Montant</th></tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={3} className="text-center text-zinc-500">—</td></tr>}
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="font-mono-data">{r.compte}</td>
              <td>{r.libelle}</td>
              <td className="num">{formatMoney(r.montant)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Resultat({ cr }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Side title="CHARGES" rows={cr.charges} total={cr.total_charges} testid="cr-charges" />
        <Side title="PRODUITS" rows={cr.produits} total={cr.total_produits} testid="cr-produits" />
      </div>

      <div className="flat-card p-6 flex justify-between items-center" data-testid="cr-resultat">
        <div>
          <div className="micro-label">Résultat net</div>
          <div className="text-xs text-zinc-500 mt-1">Produits − Charges</div>
        </div>
        <div className="text-right">
          <div className={`font-heading text-3xl font-medium ${cr.resultat_net >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
            {formatMoney(cr.resultat_net)} <span className="font-mono-data text-sm text-zinc-500">FCFA</span>
          </div>
          <div className="micro-label mt-1" style={{ color: cr.resultat_net >= 0 ? "#16A34A" : "#DC2626" }}>
            {cr.resultat_net >= 0 ? "Bénéfice" : "Perte"}
          </div>
        </div>
      </div>
    </div>
  );
}
