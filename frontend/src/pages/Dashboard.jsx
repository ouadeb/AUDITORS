import { useEffect, useState } from "react";
import { api } from "../api";
import { CurrencyCircleDollar, ArrowUp, ArrowDown, Receipt, Scales as ScalesIcon } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";

const formatMoney = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n || 0));

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/dashboard").then((r) => setData(r.data));
  }, []);

  return (
    <div className="fade-in">
      <header className="glass-header sticky top-0 z-10">
        <div className="p-6 md:p-8 flex items-end justify-between">
          <div>
            <div className="micro-label" data-testid="page-eyebrow">Tableau de bord</div>
            <h1 className="font-heading text-2xl md:text-3xl font-medium mt-2 tracking-tight">Bonjour, {user?.name?.split(" ")[0]}</h1>
          </div>
          <Link to="/app/journal" className="btn-primary" data-testid="cta-new-entry">
            <Receipt size={16} weight="bold" /> Nouvelle écriture
          </Link>
        </div>
      </header>

      <div className="p-6 md:p-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="stat-cards">
          <StatCard label="Écritures" value={data?.nb_entries ?? "—"} icon={Receipt} />
          <StatCard label="Total débit" value={formatMoney(data?.total_debit)} sub="FCFA" icon={ScalesIcon} />
          <StatCard label="Produits" value={formatMoney(data?.produits_total)} sub="classe 7" icon={ArrowUp} color="#16A34A" />
          <StatCard label="Charges" value={formatMoney(data?.charges_total)} sub="classe 6" icon={ArrowDown} color="#DC2626" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flat-card p-6">
            <div className="flex justify-between items-end">
              <div>
                <div className="micro-label">Résultat net</div>
                <div className="font-heading text-4xl font-medium mt-2 tracking-tight" data-testid="stat-resultat">
                  {formatMoney(data?.resultat)} <span className="text-sm text-zinc-500 font-mono-data">FCFA</span>
                </div>
              </div>
              <div className={`micro-label px-3 py-1 border ${data?.resultat >= 0 ? "border-[#16A34A] text-[#16A34A]" : "border-[#DC2626] text-[#DC2626]"}`}>
                {data?.resultat >= 0 ? "BÉNÉFICE" : "PERTE"}
              </div>
            </div>

            <div className="mt-8 border-t border-zinc-200 pt-6">
              <div className="micro-label mb-4">Évolution — 6 derniers mois</div>
              <div className="grid grid-cols-6 gap-2 h-40 items-end">
                {(data?.monthly || []).length === 0 && (
                  <div className="col-span-6 text-sm text-zinc-500">Pas encore de données.</div>
                )}
                {(data?.monthly || []).map((m) => {
                  const max = Math.max(...(data?.monthly || []).flatMap(x => [x.produits, x.charges]), 1);
                  return (
                    <div key={m.mois} className="flex flex-col items-center gap-1">
                      <div className="w-full flex gap-1 items-end h-28">
                        <div className="flex-1 bg-[#0A2540]" style={{ height: `${(m.produits / max) * 100}%` }} title={`Produits ${m.produits}`} />
                        <div className="flex-1 bg-zinc-300" style={{ height: `${(m.charges / max) * 100}%` }} title={`Charges ${m.charges}`} />
                      </div>
                      <div className="text-[10px] text-zinc-500 font-mono-data">{m.mois.slice(5)}</div>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-5 mt-4 text-xs text-zinc-600">
                <span className="flex items-center gap-2"><span className="w-3 h-3 bg-[#0A2540] inline-block" /> Produits</span>
                <span className="flex items-center gap-2"><span className="w-3 h-3 bg-zinc-300 inline-block" /> Charges</span>
              </div>
            </div>
          </div>

          <div className="flat-card p-6">
            <div className="micro-label mb-4">Écritures récentes</div>
            <div className="space-y-4">
              {(!data?.recent_entries || data.recent_entries.length === 0) && (
                <div className="text-sm text-zinc-500">Aucune écriture pour le moment.</div>
              )}
              {(data?.recent_entries || []).map((e) => (
                <div key={e.id} className="border-b border-zinc-200 pb-3" data-testid={`recent-entry-${e.id}`}>
                  <div className="flex justify-between items-center">
                    <div className="font-mono-data text-xs text-zinc-500">{e.piece}</div>
                    <div className="font-mono-data text-xs text-zinc-500">{e.date}</div>
                  </div>
                  <div className="text-sm mt-1 truncate">{e.libelle}</div>
                  <div className="font-mono-data text-sm mt-1 text-zinc-900">{formatMoney(e.total_debit)} FCFA</div>
                </div>
              ))}
            </div>
            <Link to="/app/journal" className="micro-label text-[#0A2540] mt-4 inline-block" data-testid="link-see-all-journal">Voir toutes →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

const StatCard = ({ label, value, sub, icon: Icon, color }) => (
  <div className="stat-card" data-testid={`stat-${label.toLowerCase().replace(/ /g, "-")}`}>
    <div className="flex justify-between items-start">
      <div className="stat-label">{label}</div>
      {Icon && <Icon size={18} weight="duotone" style={{ color: color || "#0A2540" }} />}
    </div>
    <div className="stat-value font-mono-data">{value}</div>
    {sub && <div className="stat-subvalue">{sub}</div>}
  </div>
);
