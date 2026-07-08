import { Link } from "react-router-dom";
import "./SportPage.css";

export function VolleyballPage() {
	return (
		<div className="sport">
			<section className="sport__hero sport__hero--voleibol">
				<div className="container">
					<h1 className="sport__title">Voleibol</h1>
					<p className="sport__tagline">Federadas na Associação de Voleibol de Braga</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							Dois anos depois de ter sido fundada a ADCCA, a modalidade de voleibol
							surge nos quadros desta Associação como modalidade federada na
							Associação de Voleibol de Braga, ao participar em torneios regulares no
							escalão de minis B, na época desportiva 2013/2014. Este grupo de
							atletas viria a ser pioneiro na representação da ADCCA, nos campeonatos
							de infantis, iniciadas e cadetes, deste mesmo distrito.
						</p>
						<p>
							Anos mais tarde, a modalidade viria a ter maior representatividade com
							a presença em torneios como o Torneio da Cidade do Funchal, o AMB
							Volleyball Cup, os Jogos Internacionais da Festa das Famílias do
							Colégio São João de Brito, entre outros.
						</p>
						<p>
							Além desta performance desportiva, todos atletas da ADCCA contam com
							um forte acompanhamento nas vertentes pessoal, social e humana, que é
							também transversal a todas as modalidades e atividades desportivas da
							ADCCA.
						</p>
					</div>
				</div>
			</section>

			<section className="sport__cta">
				<div className="container">
					<div className="sport__cta-box">
						<h3>Interessado no Voleibol?</h3>
						<p>Consulte os horários disponíveis e inscreva o seu filho(a).</p>
						<Link to="/horarios" className="sport__cta-link">
							Ver horários de Voleibol
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
