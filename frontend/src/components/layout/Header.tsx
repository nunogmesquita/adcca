import type React from "react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { t } from "@/i18n";

export function Header() {
	const [menuOpen, setMenuOpen] = useState(false);

	return (
		<header className="sticky top-0 z-50 border-b-2 border-border bg-white">
			<div className="container flex items-center justify-between py-3">
				<Link to="/">
					<img src="/images/logo-adcca.png" alt="ADCCA" className="h-12 w-auto" />
				</Link>

				{/* Nav */}
				<nav
					className={`${
						menuOpen ? "flex" : "hidden"
					} absolute left-0 right-0 top-full flex-col gap-3 border-b-2 border-border bg-white p-5 md:relative md:top-auto md:flex md:flex-row md:items-center md:gap-6 md:border-0 md:p-0`}
				>
					<NavItem to="/" label={t("navigation.home")} onClick={() => setMenuOpen(false)} />
					<NavItem
						to="/quem-somos"
						label={t("navigation.about")}
						onClick={() => setMenuOpen(false)}
					/>

					<Dropdown label={t("navigation.sports")}>
						<NavItem
							to="/futsal"
							label={t("navigation.futsal")}
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem
							to="/voleibol"
							label={t("navigation.volleyball")}
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem
							to="/xadrez"
							label={t("navigation.chess")}
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem to="/danca" label={t("navigation.dance")} onClick={() => setMenuOpen(false)} />
					</Dropdown>

					<Dropdown label={t("navigation.otherActivities")}>
						<NavItem
							to="/ferias-desportivas"
							label={t("navigation.feriasDesportivas")}
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem to="/hoopi" label={t("navigation.hoopi")} onClick={() => setMenuOpen(false)} />
						<NavItem
							to="/prolongamento"
							label={t("navigation.prolongamento")}
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem
							to="/festas-de-aniversario"
							label={t("navigation.birthdayParties")}
							onClick={() => setMenuOpen(false)}
						/>
					</Dropdown>

					<NavItem
						to="/horarios"
						label={t("navigation.schedules")}
						onClick={() => setMenuOpen(false)}
					/>
					<Dropdown label={t("navigation.enrollments")}>
						<NavItem
							to="/inscricoes"
							label={t("navigation.enrollmentsSeason")}
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem
							to="/inscricoes/ferias-desportivas"
							label={t("navigation.enrollmentsFeriasDesportivas")}
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem
							to="/inscricoes/colonias"
							label={t("navigation.enrollmentsColonias")}
							onClick={() => setMenuOpen(false)}
						/>
					</Dropdown>
					<NavItem
						to="/contactos"
						label={t("navigation.contacts")}
						onClick={() => setMenuOpen(false)}
					/>
				</nav>

				<div className="flex items-center gap-3">
					{/* Login button */}
					<Link
						to="/login"
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark"
					>
						{t("navigation.login")}
					</Link>

					{/* Mobile toggle */}
					<button
						type="button"
						className="flex flex-col gap-1 p-2 md:hidden"
						onClick={() => setMenuOpen(!menuOpen)}
						aria-label={t("navigation.openMenu")}
						aria-expanded={menuOpen}
					>
						<span className="block h-0.5 w-6 rounded bg-text transition" />
						<span className="block h-0.5 w-6 rounded bg-text transition" />
						<span className="block h-0.5 w-6 rounded bg-text transition" />
					</button>
				</div>
			</div>
		</header>
	);
}

function NavItem({
	to,
	label,
	onClick,
}: Readonly<{ to: string; label: string; onClick?: () => void }>) {
	return (
		<NavLink
			to={to}
			onClick={onClick}
			className={({ isActive }) =>
				`text-sm font-semibold transition hover:text-primary ${isActive ? "text-primary" : "text-text"}`
			}
		>
			{label}
		</NavLink>
	);
}

function Dropdown({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
	return (
		<div className="group relative">
			<span className="cursor-pointer text-sm font-semibold text-text transition hover:text-primary">
				{label}
			</span>
			<div className="left-0 z-50 hidden min-w-45 flex-col rounded-lg border border-border bg-white p-2 shadow-lg group-hover:flex md:absolute md:top-full">
				{children}
			</div>
		</div>
	);
}
