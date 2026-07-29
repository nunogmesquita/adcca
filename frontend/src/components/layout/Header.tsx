import type React from "react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";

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
					<NavItem to="/" label="Home" onClick={() => setMenuOpen(false)} />
					<NavItem to="/quem-somos" label="Quem somos" onClick={() => setMenuOpen(false)} />

					<Dropdown label="Modalidades">
						<NavItem to="/futsal" label="Futsal" onClick={() => setMenuOpen(false)} />
						<NavItem to="/voleibol" label="Voleibol" onClick={() => setMenuOpen(false)} />
						<NavItem to="/xadrez" label="Xadrez" onClick={() => setMenuOpen(false)} />
						<NavItem to="/danca" label="Dança" onClick={() => setMenuOpen(false)} />
					</Dropdown>

					<Dropdown label="Outras atividades">
						<NavItem
							to="/ferias-desportivas"
							label="Férias desportivas"
							onClick={() => setMenuOpen(false)}
						/>
						<NavItem to="/hoopi" label="Hoopi" onClick={() => setMenuOpen(false)} />
						<NavItem to="/prolongamento" label="Prolongamento" onClick={() => setMenuOpen(false)} />
						<NavItem
							to="/festas-de-aniversario"
							label="Festas de aniversário"
							onClick={() => setMenuOpen(false)}
						/>
					</Dropdown>

					<NavItem to="/horarios" label="Horários" onClick={() => setMenuOpen(false)} />
					<NavItem to="/inscricoes" label="Inscrições" onClick={() => setMenuOpen(false)} />
					<NavItem to="/contactos" label="Contactos" onClick={() => setMenuOpen(false)} />
				</nav>

				<div className="flex items-center gap-3">
					{/* Login button */}
					<Link
						to="/login"
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark"
					>
						Área Reservada
					</Link>

					{/* Mobile toggle */}
					<button
						type="button"
						className="flex flex-col gap-1 p-2 md:hidden"
						onClick={() => setMenuOpen(!menuOpen)}
						aria-label="Abrir menu"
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
