import type React from "react";
import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { PanelTopBar } from "@/components/layout/PanelTopBar";
import { ActiveSeasonProvider, useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NotificationBell } from "@/features/admin/notifications/NotificationBell";
import { NoActiveSeasonBanner } from "@/features/admin/shared/NoActiveSeason";
import { t } from "@/i18n";

export function AdminLayout() {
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
									Admin{user?.name ? ` · ${user.name}` : ""}
								</p>
							</div>
						</div>

						<nav className="space-y-1">
							<SidebarLink to="/admin" end label={t("admin.layout.dashboard")} />
							<SidebarSection label={t("admin.layout.athletes")} to="/admin/atletas">
								<SidebarLink to="/admin/encarregados-educacao" label={t("admin.layout.parents")} />
								<SidebarLink to="/admin/equipamentos" label={t("admin.layout.equipment")} />
							</SidebarSection>
							<SidebarSection label={t("admin.layout.activities")} to="/admin/atividades">
								<SidebarLink to="/admin/equipas" label={t("admin.layout.teams")} />
								<SidebarLink to="/admin/equipa-tecnica" label={t("admin.layout.coaches")} />
								<SidebarLink to="/admin/horarios" label={t("admin.layout.schedules")} />
								<SidebarLink to="/admin/inscricoes" label={t("admin.layout.enrollments")} />
								<SidebarLink
									to="/admin/ferias-desportivas"
									label={t("admin.layout.feriasDesportivas")}
								/>
								<SidebarLink to="/admin/colonias" label={t("admin.layout.colonias")} />
							</SidebarSection>
							<SidebarSection label={t("admin.layout.financial")} to="/admin/financeiro">
								<SidebarLink
									to="/admin/financeiro/registos"
									label={t("admin.layout.financialEntries")}
								/>
								<SidebarLink
									to="/admin/financeiro/categorias"
									label={t("admin.layout.financialCategories")}
								/>
							</SidebarSection>
							<SidebarLink to="/admin/aniversarios" label={t("admin.layout.birthdays")} />
							<SidebarLink to="/admin/noticias" label={t("admin.layout.news")} />
						</nav>
					</div>

					<div className={`mt-auto border-t border-border p-4 ${collapsed ? "hidden" : ""}`}>
						<p className="text-xs text-text-light truncate">{user?.email}</p>
						<Link
							to="/admin/configuracoes"
							className="mt-2 block text-xs font-medium text-text-light hover:text-primary transition"
						>
							{t("admin.layout.settings")}
						</Link>
						<Link
							to="/admin/utilizadores"
							className="mt-2 block text-xs font-medium text-text-light hover:text-primary transition"
						>
							{t("admin.layout.users")}
						</Link>
						<Link
							to="/admin/perfil"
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
					<PanelTopBar actions={<NotificationBell />} />
					<div className="p-8">
						<ActiveSeasonProvider>
							<ActiveSeasonWarning />
							<ReadOnlyProvider readOnly={false}>
								<Outlet />
							</ReadOnlyProvider>
						</ActiveSeasonProvider>
					</div>
				</main>
			</div>
		</ThemeProvider>
	);
}

function ActiveSeasonWarning() {
	const { status } = useActiveSeasonStatus();
	return status === "none" ? <NoActiveSeasonBanner /> : null;
}

function SidebarLink({
	to,
	label,
	end,
	indent,
}: Readonly<{
	to: string;
	label: string;
	end?: boolean;
	indent?: boolean;
}>) {
	return (
		<NavLink
			to={to}
			end={end}
			className={({ isActive }) =>
				`block rounded-lg px-3 py-2 text-sm font-medium transition ${indent ? "pl-6" : ""} ${isActive ? "bg-primary/10 text-primary" : "text-text hover:bg-bg-light"}`
			}
		>
			{label}
		</NavLink>
	);
}

function SidebarSection({
	label,
	to,
	children,
}: Readonly<{
	label: string;
	to: string;
	children: React.ReactNode;
}>) {
	return (
		<div>
			<SidebarLink to={to} label={label} end />
			<div className="ml-3 border-l border-border pl-2 space-y-1">{children}</div>
		</div>
	);
}
