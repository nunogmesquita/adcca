import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";

export function Header() {
	const [menuOpen, setMenuOpen] = useState(false);
	const { pathname } = useLocation();
	const { season } = useActiveSeason();
	const s = season ?? "";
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
		<>
			<header className="fixed top-0 z-50 w-full border-b border-outline bg-surface/90 backdrop-blur-md">
				<div className="mx-auto flex h-20 items-center justify-between px-4 lg:px-8">
					{/* Logo */}
					<Link to="/" className="flex items-center gap-3">
						<img src="/images/logo-adcca.png" alt="ADCCA" className="h-11 w-auto object-contain" />
					</Link>

					{/* Desktop nav */}
					<nav className="hidden items-center gap-8 lg:flex">
						<DesktopNavItem to="/" label={t("navigation.home")} />
						<DesktopNavItem to="/quem-somos" label={t("navigation.about")} />
						<DesktopNavItem to="/modalidades" label={t("navigation.modalidades")} />
						<DesktopDropdown label={t("navigation.otherActivities")}>
							<DesktopNavItem to="/ferias-desportivas" label={t("navigation.feriasDesportivas")} />
							<DesktopNavItem to="/colonias" label={t("navigation.colonias")} />
							<DesktopNavItem to="/hoopi" label={t("navigation.hoopi")} />
							<DesktopNavItem to="/prolongamento" label={t("navigation.prolongamento")} />
							<DesktopNavItem to="/festas-de-aniversario" label={t("navigation.birthdayParties")} />
							<DesktopNavItem to="/aluguer-do-pavilhao" label={t("navigation.pavilionRental")} />
						</DesktopDropdown>
						<DesktopNavItem to="/horarios" label={t("navigation.schedules")} />
						<DesktopDropdown label={t("navigation.enrollments")}>
							<DesktopNavItem
								to="/inscricoes"
								label={t("navigation.enrollmentsSeason", { season: s })}
								end
							/>
							<DesktopNavItem
								to="/inscricoes/ferias-desportivas"
								label={t("navigation.enrollmentsFeriasDesportivas")}
							/>
							<DesktopNavItem
								to="/inscricoes/colonias"
								label={t("navigation.enrollmentsColonias")}
							/>
							<DesktopNavItem
								to="/inscricoes/equipamentos"
								label={t("navigation.enrollmentsEquipamentos")}
							/>
						</DesktopDropdown>
						<DesktopNavItem to="/contactos" label={t("navigation.contacts")} />
					</nav>

					{/* Right side */}
					<div className="flex items-center gap-3">
						<Link
							to="/login"
							className="flex h-11 w-11 items-center justify-center bg-primary text-white transition hover:bg-primary-dark"
						>
							<span className="material-symbols-outlined text-[20px]">person</span>
						</Link>

						{/* Mobile hamburger */}
						<button
							type="button"
							className={`flex h-10 w-10 items-center justify-center text-on-surface lg:hidden ${menuOpen ? "hidden" : ""}`}
							onClick={() => setMenuOpen(true)}
							aria-label={t("navigation.openMenu")}
							aria-expanded={menuOpen}
						>
							<span className="material-symbols-outlined text-[24px]">menu</span>
						</button>
					</div>
				</div>
			</header>

			{/* Mobile full-screen overlay — outside header to avoid backdrop-filter stacking context */}
			<div
				ref={overlayRef}
				className={`fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-navy transition-[transform,opacity] duration-300 lg:hidden ${
					menuOpen ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-4 opacity-0"
				}`}
				aria-hidden={!menuOpen}
			>
				{/* Top bar in overlay */}
				<div className="flex items-center justify-between p-5">
					<Link to="/" className="flex items-center gap-3">
						<img src="/images/logo-adcca.png" alt="ADCCA" className="h-10 w-auto" />
						<span className="font-display text-xl uppercase text-white">ADCCA</span>
					</Link>
					<button
						type="button"
						onClick={() => setMenuOpen(false)}
						className="flex h-10 w-10 items-center justify-center text-white"
						aria-label={t("navigation.closeMenu")}
					>
						<span className="material-symbols-outlined text-[24px]">close</span>
					</button>
				</div>

				{/* Menu content */}
				<nav className="flex flex-1 flex-col gap-6 px-6 pb-8">
					<MobileNavItem to="/" label={t("navigation.home")} />
					<MobileNavItem to="/quem-somos" label={t("navigation.about")} />

					<MobileNavItem to="/modalidades" label={t("navigation.modalidades")} icon="sports" />

					<MobileGroup title={t("navigation.otherActivities")}>
						<MobileNavItem
							to="/ferias-desportivas"
							label={t("navigation.feriasDesportivas")}
							icon="sunny"
						/>
						<MobileNavItem to="/colonias" label={t("navigation.colonias")} icon="beach_access" />
						<MobileNavItem to="/hoopi" label={t("navigation.hoopi")} icon="sports" />
						<MobileNavItem
							to="/prolongamento"
							label={t("navigation.prolongamento")}
							icon="menu_book"
						/>
						<MobileNavItem
							to="/festas-de-aniversario"
							label={t("navigation.birthdayParties")}
							icon="celebration"
						/>
						<MobileNavItem
							to="/aluguer-do-pavilhao"
							label={t("navigation.pavilionRental")}
							icon="stadium"
						/>
					</MobileGroup>

					<MobileNavItem to="/horarios" label={t("navigation.schedules")} />

					<MobileGroup title={t("navigation.enrollments")}>
						<MobileNavItem
							to="/inscricoes"
							label={t("navigation.enrollmentsSeason", { season: s })}
							end
						/>
						<MobileNavItem
							to="/inscricoes/ferias-desportivas"
							label={t("navigation.enrollmentsFeriasDesportivas")}
						/>
						<MobileNavItem to="/inscricoes/colonias" label={t("navigation.enrollmentsColonias")} />
						<MobileNavItem
							to="/inscricoes/equipamentos"
							label={t("navigation.enrollmentsEquipamentos")}
						/>
					</MobileGroup>

					<MobileNavItem to="/contactos" label={t("navigation.contacts")} />

					{/* CTA */}
					<Link
						to="/inscricoes"
						className="mt-4 block bg-secondary py-4 text-center font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-secondary-dark"
					>
						{t("navigation.enrollmentsSeason", { season: s })}
					</Link>
				</nav>
			</div>
		</>
	);
}

/* === Desktop components === */

function DesktopNavItem({
	to,
	label,
	end,
}: Readonly<{ to: string; label: string; end?: boolean }>) {
	return (
		<NavLink
			to={to}
			end={end}
			className={({ isActive }) =>
				`text-label-caps relative block px-1 py-2 transition hover:text-on-surface ${
					isActive ? "border-b-2 border-primary text-primary" : "text-on-surface-variant"
				}`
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
			<span className="text-label-caps flex cursor-pointer items-center gap-1 px-1 py-2 text-on-surface-variant transition hover:text-on-surface">
				{label}
				<span className="material-symbols-outlined text-[14px] transition-transform group-hover:rotate-180">
					arrow_drop_down
				</span>
			</span>
			<div className="invisible absolute left-0 top-full z-50 flex min-w-48 translate-y-2 flex-col gap-0.5 border border-outline bg-surface p-2 opacity-0 shadow-lg transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
				{children}
			</div>
		</div>
	);
}

/* === Mobile components === */

function MobileNavItem({
	to,
	label,
	icon: _icon,
	end,
}: Readonly<{ to: string; label: string; icon?: string; end?: boolean }>) {
	return (
		<NavLink
			to={to}
			end={end}
			className={({ isActive }) =>
				`flex items-center gap-3 px-3 py-2.5 text-sm font-semibold transition ${
					isActive
						? "border-l-2 border-secondary bg-white/10 text-secondary"
						: "text-white/90 hover:bg-white/5 hover:text-white"
				}`
			}
		>
			{label}
		</NavLink>
	);
}

function MobileGroup({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
	return (
		<div>
			<span className="text-label-caps mb-2 block px-3 text-white/50">{title}</span>
			<div className="flex flex-col gap-1">{children}</div>
		</div>
	);
}
