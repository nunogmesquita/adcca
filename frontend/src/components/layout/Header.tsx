import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { t } from "@/i18n";

export function Header() {
	const [menuOpen, setMenuOpen] = useState(false);
	const { pathname } = useLocation();
	const overlayRef = useRef<HTMLDivElement>(null);

	// Close on route change
	// biome-ignore lint/correctness/useExhaustiveDependencies: close menu on route change
	useEffect(() => {
		setMenuOpen(false);
	}, [pathname]);

	// Escape key close + focus trap
	useEffect(() => {
		if (!menuOpen) return;
		document.body.style.overflow = "hidden";

		function onKeyDown(e: KeyboardEvent) {
			if (e.key === "Escape") setMenuOpen(false);
			if (e.key === "Tab" && overlayRef.current) {
				const focusable = overlayRef.current.querySelectorAll<HTMLElement>(
					'a, button, [tabindex]:not([tabindex="-1"])',
				);
				if (focusable.length === 0) return;
				const first = focusable[0];
				const last = focusable[focusable.length - 1];
				if (e.shiftKey && document.activeElement === first) {
					e.preventDefault();
					last?.focus();
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault();
					first?.focus();
				}
			}
		}

		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.body.style.overflow = "";
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [menuOpen]);

	return (
		<header className="sticky top-0 z-50 border-b border-border bg-white shadow-sm">
			<div className="container flex items-center justify-between py-3">
				<Link to="/">
					<img src="/images/logo-adcca.png" alt="ADCCA" className="h-12 w-auto" />
				</Link>

				{/* Desktop nav */}
				<nav className="hidden items-center gap-5 lg:flex">
					<DesktopNavItem to="/" label={t("navigation.home")} />
					<DesktopNavItem to="/quem-somos" label={t("navigation.about")} />
					<DesktopDropdown label={t("navigation.sports")}>
						<DesktopNavItem to="/futsal" label={t("navigation.futsal")} />
						<DesktopNavItem to="/voleibol" label={t("navigation.volleyball")} />
						<DesktopNavItem to="/xadrez" label={t("navigation.chess")} />
						<DesktopNavItem to="/danca" label={t("navigation.dance")} />
					</DesktopDropdown>
					<DesktopDropdown label={t("navigation.otherActivities")}>
						<DesktopNavItem to="/ferias-desportivas" label={t("navigation.feriasDesportivas")} />
						<DesktopNavItem to="/hoopi" label={t("navigation.hoopi")} />
						<DesktopNavItem to="/prolongamento" label={t("navigation.prolongamento")} />
						<DesktopNavItem to="/festas-de-aniversario" label={t("navigation.birthdayParties")} />
					</DesktopDropdown>
					<DesktopNavItem to="/horarios" label={t("navigation.schedules")} />
					<DesktopDropdown label={t("navigation.enrollments")}>
						<DesktopNavItem to="/inscricoes" label={t("navigation.enrollmentsSeason")} />
						<DesktopNavItem
							to="/inscricoes/ferias-desportivas"
							label={t("navigation.enrollmentsFeriasDesportivas")}
						/>
						<DesktopNavItem to="/inscricoes/colonias" label={t("navigation.enrollmentsColonias")} />
					</DesktopDropdown>
					<DesktopNavItem to="/contactos" label={t("navigation.contacts")} />
				</nav>

				<div className="flex items-center gap-3">
					<Link
						to="/login"
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark"
					>
						{t("navigation.login")}
					</Link>

					{/* Mobile hamburger */}
					<button
						type="button"
						className="relative z-60 flex h-10 w-10 flex-col items-center justify-center gap-1.5 lg:hidden"
						onClick={() => setMenuOpen(!menuOpen)}
						aria-label={menuOpen ? "Fechar menu" : t("navigation.openMenu")}
						aria-expanded={menuOpen}
					>
						<span
							className={`block h-0.5 w-6 rounded bg-text transition-all duration-300 ${menuOpen ? "translate-y-2 rotate-45" : ""}`}
						/>
						<span
							className={`block h-0.5 w-6 rounded bg-text transition-all duration-300 ${menuOpen ? "opacity-0" : ""}`}
						/>
						<span
							className={`block h-0.5 w-6 rounded bg-text transition-all duration-300 ${menuOpen ? "-translate-y-2 -rotate-45" : ""}`}
						/>
					</button>
				</div>
			</div>

			{/* Mobile full-screen overlay */}
			<div
				ref={overlayRef}
				className={`fixed inset-0 z-50 flex flex-col overflow-y-auto bg-navy transition-all duration-300 lg:hidden ${
					menuOpen ? "opacity-100 translate-y-0" : "pointer-events-none opacity-0 -translate-y-4"
				}`}
				aria-hidden={!menuOpen}
			>
				{/* Top bar in overlay */}
				<div className="flex items-center justify-between p-5">
					<img
						src="/images/logo-adcca.png"
						alt="ADCCA"
						className="h-10 w-auto brightness-0 invert"
					/>
					<button
						type="button"
						onClick={() => setMenuOpen(false)}
						className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white"
						aria-label="Fechar menu"
					>
						<svg
							width="20"
							height="20"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
						>
							<line x1="18" y1="6" x2="6" y2="18" />
							<line x1="6" y1="6" x2="18" y2="18" />
						</svg>
					</button>
				</div>

				{/* Menu content */}
				<nav className="flex flex-1 flex-col gap-6 px-6 pb-8">
					<MobileNavItem to="/" label={t("navigation.home")} />
					<MobileNavItem to="/quem-somos" label={t("navigation.about")} />

					<MobileGroup title={t("navigation.sports")}>
						<MobileNavItem to="/futsal" label={t("navigation.futsal")} icon="⚽" />
						<MobileNavItem to="/voleibol" label={t("navigation.volleyball")} icon="🏐" />
						<MobileNavItem to="/xadrez" label={t("navigation.chess")} icon="♞" />
						<MobileNavItem to="/danca" label={t("navigation.dance")} icon="💃" />
					</MobileGroup>

					<MobileGroup title={t("navigation.otherActivities")}>
						<MobileNavItem
							to="/ferias-desportivas"
							label={t("navigation.feriasDesportivas")}
							icon="☀️"
						/>
						<MobileNavItem to="/hoopi" label={t("navigation.hoopi")} icon="🏅" />
						<MobileNavItem to="/prolongamento" label={t("navigation.prolongamento")} icon="📚" />
						<MobileNavItem
							to="/festas-de-aniversario"
							label={t("navigation.birthdayParties")}
							icon="🎉"
						/>
					</MobileGroup>

					<MobileNavItem to="/horarios" label={t("navigation.schedules")} />

					<MobileGroup title={t("navigation.enrollments")}>
						<MobileNavItem to="/inscricoes" label={t("navigation.enrollmentsSeason")} />
						<MobileNavItem
							to="/inscricoes/ferias-desportivas"
							label={t("navigation.enrollmentsFeriasDesportivas")}
						/>
						<MobileNavItem to="/inscricoes/colonias" label={t("navigation.enrollmentsColonias")} />
					</MobileGroup>

					<MobileNavItem to="/contactos" label={t("navigation.contacts")} />

					{/* CTA */}
					<Link
						to="/inscricoes"
						className="mt-4 block rounded-lg bg-secondary py-4 text-center text-base font-bold text-white transition hover:bg-secondary-dark"
					>
						{t("navigation.enrollmentsSeason")}
					</Link>
				</nav>
			</div>
		</header>
	);
}

/* === Desktop components === */

function DesktopNavItem({ to, label }: Readonly<{ to: string; label: string }>) {
	return (
		<NavLink
			to={to}
			className={({ isActive }) =>
				`relative text-sm font-semibold transition hover:text-navy ${
					isActive ? "text-primary" : "text-text"
				} after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-0 after:bg-navy after:transition-all hover:after:w-full`
			}
		>
			{label}
		</NavLink>
	);
}

function DesktopDropdown({
	label,
	children,
}: Readonly<{ label: string; children: React.ReactNode }>) {
	return (
		<div className="group relative">
			<span className="cursor-pointer text-sm font-semibold text-text transition hover:text-navy">
				{label}
				<svg
					className="ml-1 inline-block h-3 w-3 transition-transform group-hover:rotate-180"
					viewBox="0 0 12 12"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					aria-hidden="true"
				>
					<path d="M3 5l3 3 3-3" />
				</svg>
			</span>
			<div className="invisible absolute left-0 top-full z-50 min-w-48 translate-y-2 rounded-xl border border-border bg-white p-2 opacity-0 shadow-xl transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
				{children}
			</div>
		</div>
	);
}

/* === Mobile components === */

function MobileNavItem({
	to,
	label,
	icon,
}: Readonly<{ to: string; label: string; icon?: string }>) {
	return (
		<NavLink
			to={to}
			className={({ isActive }) =>
				`flex items-center gap-3 rounded-lg px-3 py-2.5 text-base font-semibold transition ${
					isActive
						? "bg-white/10 text-secondary"
						: "text-white/90 hover:bg-white/5 hover:text-white"
				}`
			}
		>
			{icon && <span className="text-lg">{icon}</span>}
			{label}
		</NavLink>
	);
}

function MobileGroup({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
	return (
		<div>
			<span className="mb-2 block px-3 text-xs font-bold uppercase tracking-widest text-white/50">
				{title}
			</span>
			<div className="flex flex-col gap-1">{children}</div>
		</div>
	);
}
