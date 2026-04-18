import { Link } from "react-router-dom";
import { ArrowRight, ChartLineUp, Books, Robot, Scales, FileText, Shield } from "@phosphor-icons/react";

const features = [
  { icon: Books, title: "Plan comptable SYSCOHADA", desc: "Plus de 90 comptes pré-chargés, classés et consultables en temps réel." },
  { icon: Scales, title: "Journal équilibré", desc: "Saisie assistée des écritures avec vérification automatique Débit = Crédit." },
  { icon: ChartLineUp, title: "Balance & Grand livre", desc: "Génération instantanée de la balance et du grand livre par compte." },
  { icon: FileText, title: "États financiers", desc: "Bilan et compte de résultat calculés automatiquement selon SYSCOHADA révisé." },
  { icon: Robot, title: "Assistant IA expert", desc: "Un expert-comptable virtuel (Claude Sonnet 4.5) à votre disposition 24/7." },
  { icon: Shield, title: "Données sécurisées", desc: "Authentification JWT, cloisonnement strict par utilisateur." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#0A2540]" />
            <span className="font-heading text-lg font-medium tracking-tight" data-testid="brand-name">SYSCOHADA Automate</span>
          </div>
          <nav className="flex items-center gap-6">
            <a href="#features" className="text-sm text-zinc-600 hover:text-zinc-900 hidden md:block">Fonctionnalités</a>
            <Link to="/login" className="text-sm text-zinc-600 hover:text-zinc-900" data-testid="nav-login">Connexion</Link>
            <Link to="/register" className="btn-primary text-sm" data-testid="nav-register">
              Démarrer
              <ArrowRight size={16} weight="bold" />
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-zinc-200">
        <div className="absolute inset-0 divider-grid opacity-30 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-20 md:py-32 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <div className="micro-label mb-6" data-testid="hero-eyebrow">Système comptable OHADA — édition révisée</div>
              <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-medium tracking-tighter text-zinc-900 leading-[1.05]">
                La comptabilité SYSCOHADA,<br />
                <span className="text-[#0A2540]">automatisée et assistée par IA.</span>
              </h1>
              <p className="mt-8 text-base md:text-lg text-zinc-600 max-w-xl leading-relaxed">
                Plan comptable, journal, grand livre, balance et états financiers — conformes au Guide d'application SYSCOHADA. Avec un expert-comptable IA à portée de clic.
              </p>
              <div className="mt-10 flex flex-wrap gap-4">
                <Link to="/register" className="btn-primary" data-testid="hero-cta-register">
                  Créer un compte gratuit
                  <ArrowRight size={16} weight="bold" />
                </Link>
                <Link to="/login" className="btn-secondary" data-testid="hero-cta-login">Se connecter</Link>
              </div>
              <div className="mt-10 flex gap-8 pt-8 border-t border-zinc-200">
                <div>
                  <div className="font-mono-data text-2xl font-medium text-zinc-900">17</div>
                  <div className="micro-label mt-1">Pays OHADA</div>
                </div>
                <div>
                  <div className="font-mono-data text-2xl font-medium text-zinc-900">9</div>
                  <div className="micro-label mt-1">Classes comptables</div>
                </div>
                <div>
                  <div className="font-mono-data text-2xl font-medium text-zinc-900">100%</div>
                  <div className="micro-label mt-1">Conforme</div>
                </div>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="relative flat-card p-0 overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1550759588-c4bae81860f5?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxNzV8MHwxfHNlYXJjaHwxfHxhZnJpY2FuJTIwYnVzaW5lc3MlMjBvZmZpY2UlMjBhY2NvdW50aW5nfGVufDB8fHx8MTc3NjUwMzAxMXww&ixlib=rb-4.1.0&q=85"
                  alt="Professional accounting"
                  className="w-full h-[420px] object-cover grayscale"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-zinc-200 p-5">
                  <div className="micro-label mb-1">Bilan simplifié — extrait</div>
                  <div className="flex justify-between items-center font-mono-data text-sm">
                    <span className="text-zinc-600">Total actif</span>
                    <span className="font-medium" data-testid="hero-demo-actif">12 450 000</span>
                  </div>
                  <div className="flex justify-between items-center font-mono-data text-sm mt-1">
                    <span className="text-zinc-600">Total passif</span>
                    <span className="font-medium" data-testid="hero-demo-passif">12 450 000</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-20">
          <div className="max-w-2xl">
            <div className="micro-label mb-4">Fonctionnalités</div>
            <h2 className="font-heading text-3xl md:text-4xl font-medium tracking-tight text-zinc-900">
              Une chaîne comptable complète, dans un seul outil.
            </h2>
          </div>
          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-0 border-l border-t border-zinc-200">
            {features.map((f, i) => (
              <div key={i} className="p-8 border-r border-b border-zinc-200 hover:bg-zinc-50 transition-colors" data-testid={`feature-card-${i}`}>
                <f.icon size={28} weight="duotone" className="text-[#0A2540]" />
                <h3 className="mt-5 font-heading text-xl font-medium text-zinc-900">{f.title}</h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-20 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div>
            <div className="micro-label mb-4">Commencez aujourd'hui</div>
            <h2 className="font-heading text-3xl md:text-4xl font-medium tracking-tight text-zinc-900">
              Prêt à simplifier votre comptabilité SYSCOHADA ?
            </h2>
            <p className="mt-5 text-zinc-600 max-w-lg">Créez un compte gratuitement et commencez à saisir vos premières écritures en quelques minutes.</p>
            <Link to="/register" className="btn-primary mt-8" data-testid="footer-cta-register">
              Créer mon compte
              <ArrowRight size={16} weight="bold" />
            </Link>
          </div>
          <div className="flat-card p-8">
            <div className="micro-label">Aperçu — journal</div>
            <table className="swiss-table mt-5">
              <thead>
                <tr><th>Compte</th><th>Libellé</th><th className="num">Débit</th><th className="num">Crédit</th></tr>
              </thead>
              <tbody>
                <tr><td className="font-mono-data">601</td><td>Achat marchandises</td><td className="num">850 000</td><td className="num">—</td></tr>
                <tr><td className="font-mono-data">4452</td><td>TVA récupérable</td><td className="num">153 000</td><td className="num">—</td></tr>
                <tr><td className="font-mono-data">401</td><td>Fournisseurs</td><td className="num">—</td><td className="num">1 003 000</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <footer className="py-8">
        <div className="max-w-7xl mx-auto px-6 md:px-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="text-sm text-zinc-500">© 2026 SYSCOHADA Automate. Référentiel OHADA.</div>
          <div className="flex gap-6 text-sm text-zinc-500">
            <span>Made in Africa</span>
            <span>•</span>
            <span>Conforme au Guide d'application SYSCOHADA</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
