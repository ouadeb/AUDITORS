import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { ArrowRight } from "@phosphor-icons/react";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", company: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await register(form);
      toast.success("Compte créé");
      nav("/app/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erreur d'inscription");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="flex items-center justify-center p-8 md:p-14">
        <div className="w-full max-w-md fade-in">
          <Link to="/" className="micro-label text-zinc-500 hover:text-zinc-900">← Retour</Link>
          <h1 className="font-heading text-3xl md:text-4xl font-medium mt-6 tracking-tight">Créer un compte.</h1>
          <p className="text-zinc-600 mt-2 text-sm">Commencez à automatiser votre comptabilité SYSCOHADA.</p>

          <form onSubmit={submit} className="mt-10 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="micro-label block mb-2">Nom complet</label>
                <input required className="input-flat" value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  data-testid="register-name-input" />
              </div>
              <div>
                <label className="micro-label block mb-2">Entreprise</label>
                <input className="input-flat" value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  data-testid="register-company-input" />
              </div>
            </div>
            <div>
              <label className="micro-label block mb-2">Email</label>
              <input type="email" required className="input-flat" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                data-testid="register-email-input" />
            </div>
            <div>
              <label className="micro-label block mb-2">Mot de passe (6 caractères min.)</label>
              <input type="password" required minLength={6} className="input-flat" value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                data-testid="register-password-input" />
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full justify-center" data-testid="register-submit-button">
              {busy ? "Création…" : "Créer mon compte"}
              <ArrowRight size={16} weight="bold" />
            </button>
          </form>

          <div className="mt-8 text-sm text-zinc-600">
            Déjà un compte ? <Link to="/login" className="text-[#0A2540] font-medium underline underline-offset-4" data-testid="link-login">Se connecter</Link>
          </div>
        </div>
      </div>

      <div className="hidden lg:block relative border-l border-zinc-200">
        <img
          src="https://images.pexels.com/photos/3637943/pexels-photo-3637943.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
          className="w-full h-full object-cover grayscale"
          alt="auth"
        />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <div className="micro-label text-white/70">100% conforme OHADA</div>
          <div className="font-heading text-3xl font-medium mt-3 tracking-tight">Du premier compte à vos états financiers.</div>
        </div>
      </div>
    </div>
  );
}
