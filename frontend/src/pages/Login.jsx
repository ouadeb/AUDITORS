import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { ArrowRight } from "@phosphor-icons/react";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(form.email, form.password);
      toast.success("Connexion réussie");
      nav("/app/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erreur de connexion");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="hidden lg:block relative border-r border-zinc-200">
        <img
          src="https://images.unsplash.com/photo-1629946524864-d603024648fc?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxOTJ8MHwxfHNlYXJjaHwyfHxtaW5pbWFsaXN0JTIwZ2VvbWV0cmljJTIwYXJjaGl0ZWN0dXJlfGVufDB8fHx8MTc3NjUwMzAzMHww&ixlib=rb-4.1.0&q=85"
          className="w-full h-full object-cover grayscale"
          alt="auth"
        />
        <div className="absolute top-8 left-8 flex items-center gap-3">
          <div className="w-8 h-8 bg-white" />
          <span className="font-heading text-lg text-white tracking-tight">SYSCOHADA Automate</span>
        </div>
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <div className="micro-label text-white/70">Rigueur. Clarté. Conformité.</div>
          <div className="font-heading text-3xl font-medium mt-3 tracking-tight">Votre comptabilité OHADA, structurée.</div>
        </div>
      </div>

      <div className="flex items-center justify-center p-8 md:p-14">
        <div className="w-full max-w-md fade-in">
          <Link to="/" className="micro-label text-zinc-500 hover:text-zinc-900">← Retour</Link>
          <h1 className="font-heading text-3xl md:text-4xl font-medium mt-6 tracking-tight">Bon retour.</h1>
          <p className="text-zinc-600 mt-2 text-sm">Connectez-vous pour accéder à vos écritures et états financiers.</p>

          <form onSubmit={submit} className="mt-10 space-y-5">
            <div>
              <label className="micro-label block mb-2">Email</label>
              <input
                type="email" required className="input-flat"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                data-testid="login-email-input"
              />
            </div>
            <div>
              <label className="micro-label block mb-2">Mot de passe</label>
              <input
                type="password" required className="input-flat"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                data-testid="login-password-input"
              />
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full justify-center" data-testid="login-submit-button">
              {busy ? "Connexion…" : "Se connecter"}
              <ArrowRight size={16} weight="bold" />
            </button>
          </form>

          <div className="mt-8 text-sm text-zinc-600">
            Pas encore de compte ? <Link to="/register" className="text-[#0A2540] font-medium underline underline-offset-4" data-testid="link-register">Créer un compte</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
