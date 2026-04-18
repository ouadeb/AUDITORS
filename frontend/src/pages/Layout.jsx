import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  SquaresFour, Books, NotePencil, BookOpen, Scales, FileText, Robot, SignOut,
} from "@phosphor-icons/react";

const links = [
  { to: "/app/dashboard", label: "Tableau de bord", icon: SquaresFour, testid: "nav-dashboard" },
  { to: "/app/plan-comptable", label: "Plan comptable", icon: Books, testid: "nav-plan-comptable" },
  { to: "/app/journal", label: "Journal", icon: NotePencil, testid: "nav-journal" },
  { to: "/app/grand-livre", label: "Grand livre", icon: BookOpen, testid: "nav-grand-livre" },
  { to: "/app/balance", label: "Balance", icon: Scales, testid: "nav-balance" },
  { to: "/app/etats-financiers", label: "États financiers", icon: FileText, testid: "nav-etats-financiers" },
  { to: "/app/assistant", label: "Assistant IA", icon: Robot, testid: "nav-assistant" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const handleLogout = () => {
    logout();
    nav("/");
  };

  return (
    <div className="min-h-screen grid grid-cols-[260px_1fr] bg-white">
      <aside className="border-r border-zinc-200 bg-white sticky top-0 h-screen flex flex-col">
        <div className="p-6 border-b border-zinc-200 flex items-center gap-3">
          <div className="w-8 h-8 bg-[#0A2540]" />
          <div>
            <div className="font-heading text-sm font-medium tracking-tight" data-testid="sidebar-brand">SYSCOHADA</div>
            <div className="text-xs text-zinc-500">Automate</div>
          </div>
        </div>

        <nav className="py-4 flex-1 overflow-y-auto">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end
              className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
              data-testid={l.testid}
            >
              <l.icon size={18} weight="duotone" />
              <span>{l.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 mb-1">Connecté</div>
          <div className="text-sm font-medium truncate" data-testid="sidebar-user-name">{user?.name}</div>
          <div className="text-xs text-zinc-500 truncate">{user?.email}</div>
          <button onClick={handleLogout} className="mt-4 sidebar-link w-full !px-0" data-testid="logout-button">
            <SignOut size={18} weight="duotone" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      <main className="min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}
