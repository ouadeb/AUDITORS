import { useEffect, useState } from "react";
import { api } from "../api";
import { Plus, Trash, Receipt, X } from "@phosphor-icons/react";
import { toast } from "sonner";

const formatMoney = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n || 0));
const today = () => new Date().toISOString().slice(0, 10);

export default function Journal() {
  const [entries, setEntries] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [showModal, setShowModal] = useState(false);

  const load = () => api.get("/journal").then((r) => setEntries(r.data));

  useEffect(() => {
    load();
    api.get("/accounts").then((r) => setAccounts(r.data));
  }, []);

  const del = async (id) => {
    if (!window.confirm("Supprimer cette écriture ?")) return;
    await api.delete(`/journal/${id}`);
    toast.success("Écriture supprimée");
    load();
  };

  return (
    <div className="fade-in">
      <header className="glass-header sticky top-0 z-10">
        <div className="p-6 md:p-8 flex items-center justify-between">
          <div>
            <div className="micro-label">Journal</div>
            <h1 className="font-heading text-2xl md:text-3xl font-medium mt-2 tracking-tight">Écritures comptables</h1>
          </div>
          <button onClick={() => setShowModal(true)} className="btn-primary" data-testid="btn-new-entry">
            <Plus size={16} weight="bold" /> Nouvelle écriture
          </button>
        </div>
      </header>

      <div className="p-6 md:p-8">
        <div className="space-y-4" data-testid="journal-entries-list">
          {entries.length === 0 && (
            <div className="flat-card p-12 text-center">
              <Receipt size={40} weight="duotone" className="mx-auto text-zinc-300" />
              <div className="mt-4 text-sm text-zinc-600">Aucune écriture pour le moment.</div>
              <button onClick={() => setShowModal(true)} className="btn-primary mt-6" data-testid="btn-first-entry">
                <Plus size={16} weight="bold" /> Créer la première écriture
              </button>
            </div>
          )}
          {entries.map((e) => (
            <div key={e.id} className="flat-card" data-testid={`entry-${e.id}`}>
              <div className="flex justify-between items-center p-4 border-b border-zinc-200 bg-zinc-50">
                <div className="flex gap-6 items-center">
                  <div className="font-mono-data text-xs text-zinc-500">{e.date}</div>
                  <div className="micro-label">Pièce {e.piece}</div>
                  <div className="text-sm font-medium">{e.libelle}</div>
                </div>
                <div className="flex gap-4 items-center">
                  <div className="font-mono-data text-sm">{formatMoney(e.total_debit)} FCFA</div>
                  <button onClick={() => del(e.id)} className="text-zinc-400 hover:text-[#DC2626] transition-colors" data-testid={`delete-entry-${e.id}`}>
                    <Trash size={16} />
                  </button>
                </div>
              </div>
              <table className="swiss-table">
                <thead>
                  <tr><th>Compte</th><th>Libellé</th><th className="num">Débit</th><th className="num">Crédit</th></tr>
                </thead>
                <tbody>
                  {e.lines.map((l, i) => (
                    <tr key={i}>
                      <td className="font-mono-data">{l.compte}</td>
                      <td>{l.libelle_compte}</td>
                      <td className="num debit-color">{l.debit ? formatMoney(l.debit) : "—"}</td>
                      <td className="num credit-color">{l.credit ? formatMoney(l.credit) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>

      {showModal && (
        <EntryModal accounts={accounts} onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />
      )}
    </div>
  );
}

function EntryModal({ accounts, onClose, onSaved }) {
  const [date, setDate] = useState(today());
  const [piece, setPiece] = useState("");
  const [libelle, setLibelle] = useState("");
  const [lines, setLines] = useState([
    { compte: "", debit: 0, credit: 0 },
    { compte: "", debit: 0, credit: 0 },
  ]);
  const [busy, setBusy] = useState(false);

  const totD = lines.reduce((s, l) => s + (parseFloat(l.debit) || 0), 0);
  const totC = lines.reduce((s, l) => s + (parseFloat(l.credit) || 0), 0);
  const balanced = totD === totC && totD > 0;

  const update = (i, key, val) => {
    const c = [...lines];
    c[i] = { ...c[i], [key]: val };
    setLines(c);
  };

  const add = () => setLines([...lines, { compte: "", debit: 0, credit: 0 }]);
  const remove = (i) => setLines(lines.filter((_, idx) => idx !== i));

  const submit = async (e) => {
    e.preventDefault();
    if (!balanced) { toast.error("Écriture non équilibrée"); return; }
    setBusy(true);
    try {
      await api.post("/journal", {
        date, piece, libelle,
        lines: lines.map((l) => ({
          compte: l.compte,
          debit: parseFloat(l.debit) || 0,
          credit: parseFloat(l.credit) || 0,
        })),
      });
      toast.success("Écriture enregistrée");
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erreur");
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-zinc-200 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-zinc-200 flex justify-between items-center">
          <div>
            <div className="micro-label">Journal</div>
            <h2 className="font-heading text-xl font-medium mt-1">Nouvelle écriture</h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-900" data-testid="close-modal-button"><X size={20} /></button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="micro-label block mb-2">Date</label>
              <input type="date" required className="input-flat" value={date} onChange={(e) => setDate(e.target.value)} data-testid="entry-date" />
            </div>
            <div>
              <label className="micro-label block mb-2">Numéro de pièce</label>
              <input required className="input-flat" value={piece} onChange={(e) => setPiece(e.target.value)} placeholder="P-001" data-testid="entry-piece" />
            </div>
            <div>
              <label className="micro-label block mb-2">Libellé</label>
              <input required className="input-flat" value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Achat marchandises" data-testid="entry-libelle" />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-3">
              <div className="micro-label">Lignes d'écriture</div>
              <button type="button" onClick={add} className="text-xs text-[#0A2540] border border-zinc-200 px-3 py-1.5 hover:border-zinc-400" data-testid="btn-add-line">
                + Ajouter une ligne
              </button>
            </div>
            <div className="border border-zinc-200">
              <table className="swiss-table">
                <thead>
                  <tr><th style={{ width: 260 }}>Compte</th><th className="num">Débit</th><th className="num">Crédit</th><th style={{ width: 50 }}></th></tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <select className="input-flat" value={l.compte} onChange={(e) => update(i, "compte", e.target.value)} required data-testid={`line-compte-${i}`}>
                          <option value="">— Sélectionner —</option>
                          {accounts.map((a) => (
                            <option key={a.numero} value={a.numero}>{a.numero} — {a.libelle}</option>
                          ))}
                        </select>
                      </td>
                      <td className="num">
                        <input type="number" step="0.01" min="0" className="input-flat text-right font-mono-data" value={l.debit}
                          onChange={(e) => update(i, "debit", e.target.value)} data-testid={`line-debit-${i}`} />
                      </td>
                      <td className="num">
                        <input type="number" step="0.01" min="0" className="input-flat text-right font-mono-data" value={l.credit}
                          onChange={(e) => update(i, "credit", e.target.value)} data-testid={`line-credit-${i}`} />
                      </td>
                      <td>
                        {lines.length > 2 && (
                          <button type="button" onClick={() => remove(i)} className="text-zinc-400 hover:text-[#DC2626]" data-testid={`line-remove-${i}`}>
                            <Trash size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-zinc-50">
                  <tr>
                    <td className="font-medium">Totaux</td>
                    <td className={`num font-mono-data font-medium ${balanced ? "" : "unbalanced"}`} data-testid="totals-debit">{formatMoney(totD)}</td>
                    <td className={`num font-mono-data font-medium ${balanced ? "" : "unbalanced"}`} data-testid="totals-credit">{formatMoney(totC)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {!balanced && totD + totC > 0 && (
              <div className="text-xs text-[#DC2626] mt-2" data-testid="unbalanced-warning">Écriture non équilibrée — Débit et Crédit doivent être égaux et strictement positifs.</div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-zinc-200">
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
            <button type="submit" disabled={!balanced || busy} className="btn-primary" data-testid="submit-entry-button">
              {busy ? "Enregistrement…" : "Enregistrer l'écriture"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
