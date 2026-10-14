import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { PanelTopBar } from "@/components/layout/PanelTopBar";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { t } from "@/i18n";

export function CoachLayout() {
	const { user, logout } = useAuth();
	const [collapsed, setCollapsed] = useState(false);

	return (
		<ThemeProvider>
			<div className="flex min-h-screen">
				{/* Sidebar */}
				<aside
					className={`sticky top-0 h-screen flex flex-col border-r border-border bg-surface transition-all duration-200 ${collapsed ? "w-12" : "w-56"}`}
				>
					{/* Toggle button */}
					<button
						type="button"
						onClick={() => setCollapsed(!collapsed)}
						className="absolute -right-3 top-6 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-xs text-text-light shadow-sm hover:text-primary"
					>
						{collapsed ? "›" : "‹"}
					</button>

					<div className={`flex-1 overflow-y-auto p-5 ${collapsed ? "hidden" : ""}`}>
						<div className="mb-6 flex items-center gap-3">
							<img src="/images/logo-adcca.png" alt="ADCCA" className="h-10 w-auto shrink-0" />
							<div>
								<p className="text-[11px] font-semibold leading-tight text-on-surface">
									{t("admin.layout.orgName")}
								</p>
								<p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-text-light">
									{t("coach.layout.roleLabel")}
									{user?.name ? ` · ${user.name}` : ""}
								</p>
							</div>
						</div>

						<nav className="space-y-1">
							<SidebarLink to="/treinador" end label={t("admin.layout.dashboard")} />
							<SidebarLink to="/treinador/atletas" label={t("admin.layout.athletes")} />
							<SidebarLink to="/treinador/equipas" label={t("coach.myTeams.title")} />
							<SidebarLink to="/treinador/atividades" label={t("admin.layout.activities")} />
							<SidebarLink to="/treinador/horarios" label={t("admin.layout.schedules")} />
							<SidebarLink
								to="/treinador/encarregados-educacao"
								label={t("admin.layout.parents")}
							/>
						</nav>
					</div>

					<div className={`mt-auto border-t border-border p-4 ${collapsed ? "hidden" : ""}`}>
						<p className="text-xs text-text-light truncate">{user?.email}</p>
						<Link
							to="/treinador/perfil"
							className="mt-2 block text-xs font-medium text-text-light hover:text-primary transition"
						>
							{t("admin.layout.profile")}
						</Link>
						<button
							type="button"
							onClick={() => logout()}
							className="mt-2 text-xs font-medium text-primary hover:underline cursor-pointer"
						>
							{t("admin.layout.logout")}
						</button>
					</div>
				</aside>

				{/* Main content */}
				<main className="flex-1 overflow-y-auto bg-bg-light">
					<PanelTopBar />
					<div className="p-8">
						<ReadOnlyProvider readOnly={true}>
							<Outlet />
						</ReadOnlyProvider>
					</div>
				</main>
			</div>
		</ThemeProvider>
	);
}

function SidebarLink({
	to,
	label,
	end,
}: Readonly<{
	to: string;
	label: string;
	end?: boolean;
}>) {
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
