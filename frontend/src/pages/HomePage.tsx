import { Link } from "react-router-dom";
import { ENROLLMENT_URL } from "../data/activities";
import "./HomePage.css";

export function HomePage() {
	return (
		<div className="home">
			{/* Hero */}
			<section className="home__hero">
				<div className="container">
					<div className="home__hero-content">
						<h1 className="home__hero-title">ADCCA</h1>
						<p className="home__hero-tagline">
							Associação Desportiva do Colégio das Caldinhas
						</p>
						<p className="home__hero-description">
							Formamos crianças e jovens através do desporto, desenvolvendo as
							dimensões pessoal, social e humana.
						</p>
						<div className="home__hero-actions">
							<a
								href={ENROLLMENT_URL}
								target="_blank"
								rel="noopener noreferrer"
								className="btn btn--primary"
							>
								Inscrições 2026/2027
							</a>
							<Link to="/horarios" className="btn btn--secondary">
								Ver horários
							</Link>
						</div>
					</div>
				</div>
			</section>

			{/* Stats */}
			<section className="home__stats">
				<div className="container">
					<div className="home__stats-grid">
						<div className="home__stat">
							<span className="home__stat-number">300+</span>
							<span className="home__stat-label">Atletas</span>
						</div>
						<div className="home__stat">
							<span className="home__stat-number">6</span>
							<span className="home__stat-label">Modalidades</span>
						</div>
						<div className="home__stat">
							<span className="home__stat-number">15</span>
							<span className="home__stat-label">Anos de existência</span>
						</div>
					</div>
				</div>
			</section>

			{/* Activities */}
			<section className="home__activities">
				<div className="container">
					<h2 className="home__section-title">Modalidades</h2>
					<div className="home__activities-grid">
						<Link to="/futsal" className="home__activity-card">
							<div className="home__activity-icon">&#9917;</div>
							<h3>Futsal</h3>
							<p>Dos Petizes aos Juniores, competição na AF Braga</p>
						</Link>
						<Link to="/voleibol" className="home__activity-card">
							<div className="home__activity-icon">&#127952;</div>
							<h3>Voleibol</h3>
							<p>Minis a Iniciadas, federadas na AV Braga</p>
						</Link>
						<Link to="/xadrez" className="home__activity-card">
							<div className="home__activity-icon">&#9822;</div>
							<h3>Xadrez</h3>
							<p>Iniciação e competição, do 1.º ao 12.º ano</p>
						</Link>
						<Link to="/danca" className="home__activity-card">
							<div className="home__activity-icon">&#128131;</div>
							<h3>Dança Criativa</h3>
							<p>Expressão livre do movimento para os mais novos</p>
						</Link>
						<Link to="/hoopi" className="home__activity-card">
							<div className="home__activity-icon">&#127941;</div>
							<h3>Hoopi</h3>
							<p>Patinagem, Ténis, Xadrez — quartas à tarde</p>
						</Link>
						<Link to="/ferias-desportivas" className="home__activity-card">
							<div className="home__activity-icon">&#9728;&#65039;</div>
							<h3>Férias Desportivas</h3>
							<p>Atividades nas interrupções letivas</p>
						</Link>
					</div>
				</div>
			</section>

			{/* CTA */}
			<section className="home__cta">
				<div className="container">
					<div className="home__cta-box">
						<h2>Inscrições abertas para a Época 2026/2027</h2>
						<p>
							Encontre a atividade ideal para o seu filho(a). Consulte os horários
							e inscreva-se.
						</p>
						<div className="home__cta-actions">
							<Link to="/horarios" className="btn btn--primary">
								Consultar horários
							</Link>
							<a
								href={ENROLLMENT_URL}
								target="_blank"
								rel="noopener noreferrer"
								className="btn btn--outline"
							>
								Inscrever agora
							</a>
						</div>
					</div>
				</div>
			</section>
		</div>
	);
}
