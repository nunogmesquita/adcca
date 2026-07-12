import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import "./Header.css";

export function Header() {
	const [menuOpen, setMenuOpen] = useState(false);

	return (
		<header className="header">
			<div className="header__inner">
				<Link to="/" className="header__logo">
					<img src="/logo-adcca.png" alt="ADCCA" />
				</Link>

				<button
					type="button"
					className="header__toggle"
					onClick={() => setMenuOpen(!menuOpen)}
					aria-label="Abrir menu"
					aria-expanded={menuOpen}
				>
					<span />
					<span />
					<span />
				</button>

				<nav className={`header__nav ${menuOpen ? "header__nav--open" : ""}`}>
					<NavLink to="/" onClick={() => setMenuOpen(false)}>
						Home
					</NavLink>
					<NavLink to="/quem-somos" onClick={() => setMenuOpen(false)}>
						Quem somos
					</NavLink>

					<div className="header__dropdown">
						<span className="header__dropdown-trigger">Modalidades</span>
						<div className="header__dropdown-menu">
							<NavLink to="/futsal" onClick={() => setMenuOpen(false)}>
								Futsal
							</NavLink>
							<NavLink to="/voleibol" onClick={() => setMenuOpen(false)}>
								Voleibol
							</NavLink>
							<NavLink to="/xadrez" onClick={() => setMenuOpen(false)}>
								Xadrez
							</NavLink>
							<NavLink to="/danca" onClick={() => setMenuOpen(false)}>
								Dança
							</NavLink>
						</div>
					</div>

					<div className="header__dropdown">
						<span className="header__dropdown-trigger">Outras atividades</span>
						<div className="header__dropdown-menu">
							<NavLink to="/ferias-desportivas" onClick={() => setMenuOpen(false)}>
								Férias desportivas
							</NavLink>
							<NavLink to="/hoopi" onClick={() => setMenuOpen(false)}>
								Hoopi
							</NavLink>
							<NavLink to="/prolongamento" onClick={() => setMenuOpen(false)}>
								Prolongamento
							</NavLink>
							<NavLink to="/festas-de-aniversario" onClick={() => setMenuOpen(false)}>
								Festas de aniversário
							</NavLink>
						</div>
					</div>

					<NavLink to="/horarios" onClick={() => setMenuOpen(false)}>
						Horários
					</NavLink>
					<NavLink to="/contactos" onClick={() => setMenuOpen(false)}>
						Contactos
					</NavLink>
				</nav>
			</div>
		</header>
	);
}
