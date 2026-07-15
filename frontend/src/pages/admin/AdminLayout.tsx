import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";

export function AdminLayout() {
	const { user, logout } = useAuth();

	return (
		<div className="flex min-h-screen">
			{/* Sidebar */}
			<aside className="w-56 border-r border-border bg-white p-5">
				<div className="mb-6">
					<img src="/logo-adcca.png" alt="ADCCA" className="h-10 w-auto" />
					<p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-text-light">
						Painel Admin
					</p>
				</div>

				<nav className="space-y-1">
					<SidebarLink to="/admin" end label="Dashboard" />
					<SidebarLink to="/admin/inscricoes" label="Inscrições" />
					<SidebarLink to="/admin/atividades" label="Atividades" />
					<SidebarLink to="/admin/aniversarios" label="Aniversários" />
				</nav>

				<div className="mt-auto pt-8 border-t border-border mt-8">
					<p className="text-xs text-text-light truncate">{user?.email}</p>
					<button
						type="button"
						onClick={logout}
						className="mt-2 text-xs font-medium text-primary hover:underline"
					>
						Terminar sessão
					</button>
				</div>
			</aside>

			{/* Main content */}
			<main className="flex-1 bg-bg-light p-8">
				<Outlet />
			</main>
		</div>
	);
}

function SidebarLink({ to, label, end }: { to: string; label: string; end?: boolean }) {
	return (
		<NavLink
			to={to}
			end={end}
			className={({ isActive }) =>
				`block rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "bg-primary/10 text-primary" : "text-text hover:bg-bg-light"}`
			}
		>
			{label}
		</NavLink>
	);
}
