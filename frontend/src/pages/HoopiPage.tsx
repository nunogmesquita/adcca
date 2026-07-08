import { Link } from "react-router-dom";
import "./SportPage.css";

export function HoopiPage() {
	return (
		<div className="sport">
			<section className="sport__hero sport__hero--hoopi">
				<div className="container">
					<h1 className="sport__title">Hoopi</h1>
					<p className="sport__tagline">
						Programa de Desenvolvimento Integral — quartas-feiras à tarde
					</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							O Programa de Desenvolvimento Integral (Hoopi), constitui-se como uma
							parte fundamental da Associação Desportiva do Colégio das Caldinhas
							(ADCCA), integrado no Projeto Educativo do Colégio das Caldinhas.
							Procura potenciar aprendizagens e fomentar valores que complementem as
							vivências curriculares.
						</p>
						<p>
							Destinam-se a crianças com idades compreendidas entre os 6 e os 12
							anos, sejam elas alunos do 1.º e 2.º CEB do INA ou escolas da
							comunidade envolvente. Têm inscrição obrigatória com uma fidelização
							mínima de um período escolar e desenvolvem-se às quartas-feiras à
							tarde, entre as 15h e as 17h.
						</p>
						<p>Atualmente, fazem parte da oferta formativa as seguintes atividades:</p>
						<ul style={{ paddingLeft: "20px", marginBottom: "14px" }}>
							<li>Patinagem</li>
							<li>Ténis</li>
							<li>Xadrez</li>
						</ul>
					</div>
				</div>
			</section>

			<section className="sport__cta">
				<div className="container">
					<div className="sport__cta-box">
						<h3>Interessado no Hoopi?</h3>
						<p>Consulte os horários e atividades disponíveis.</p>
						<Link to="/horarios" className="sport__cta-link">
							Ver horários do Hoopi
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
