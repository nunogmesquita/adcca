import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";

export function AdminLayout() {
	const { user, logout } = useAuth();
	const [collapsed, setCollapsed] = useState(false);

	return (
		<div className="flex min-h-screen">
			{/* Sidebar */}
			<aside
				className={`sticky top-0 h-screen relative flex flex-col border-r border-border bg-white transition-all duration-200 ${collapsed ? "w-12" : "w-56"}`}
			>
				{/* Toggle button */}
				<button
					type="button"
					onClick={() => setCollapsed(!collapsed)}
					className="absolute -right-3 top-6 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-white text-xs text-text-light shadow-sm hover:text-primary"
				>
					{collapsed ? "›" : "‹"}
				</button>

				<div className={`flex-1 overflow-hidden p-5 ${collapsed ? "hidden" : ""}`}>
					<div className="mb-6 flex items-center gap-3">
						<img src="/logo-adcca.png" alt="ADCCA" className="h-10 w-auto shrink-0" />
						<div>
							<p className="text-[11px] font-semibold leading-tight text-gray-800">
								Associação Desportiva do Colégio das Caldinhas
							</p>
							<p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-text-light">
								Admin{user?.name ? ` · ${user.name}` : ""}
							</p>
						</div>
					</div>

					<nav className="space-y-1">
						<SidebarLink to="/admin" end label="Dashboard" />
						<SidebarLink to="/admin/atletas" label="Atletas" />
						<SidebarLink to="/admin/equipa-tecnica" label="Equipa Técnica" />
						<SidebarLink to="/admin/inscricoes" label="Inscrições" />
						<SidebarLink to="/admin/atividades" label="Atividades" />
						<SidebarLink to="/admin/horarios" label="Horários" />
						<SidebarLink to="/admin/equipas" label="Equipas" />
						<SidebarLink to="/admin/aniversarios" label="Aniversários" />
					</nav>
				</div>

				<div className={`border-t border-border p-4 ${collapsed ? "hidden" : ""}`}>
					<p className="text-xs text-text-light truncate">{user?.email}</p>
					<Link
						to="/admin/perfil"
						className="mt-2 block text-xs font-medium text-text-light hover:text-primary transition"
					>
						O meu perfil
					</Link>
					<button
						type="button"
						onClick={logout}
						className="mt-2 text-xs font-medium text-primary hover:underline cursor-pointer"
					>
						Terminar sessão
					</button>
				</div>
			</aside>

			{/* Main content */}
			<main className="flex-1 overflow-y-auto bg-bg-light p-8">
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
