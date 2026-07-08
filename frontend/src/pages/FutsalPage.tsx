import { Link } from "react-router-dom";
import "./SportPage.css";

export function FutsalPage() {
	return (
		<div className="sport">
			<section className="sport__hero sport__hero--futsal">
				<div className="container">
					<h1 className="sport__title">Futsal</h1>
					<p className="sport__tagline">Dos Petizes aos Juniores — competição na AF Braga</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							A modalidade de futsal surge na ADCCA, aquando a sua fundação. Na época
							de 2011/2012 foram constituídos os escalões de infantis e iniciados que
							iniciaram a sua competição federada, no campeonato distrital de Braga.
						</p>
						<p>
							Estes dois grupos de atletas, vinham a trabalhar juntos há já algumas
							épocas, competindo no campeonato concelhio de Santo Tirso, onde
							alcançaram vários títulos como campeonatos, taças e supertaças, nos
							escalões mais tenros da modalidade.
						</p>
						<p>
							Desde a sua filiação na AF Braga, a ADCCA já conquistou até ao momento
							três campeonatos distritais (no escalão de iniciados, nas épocas
							2014/2015 e 2017/2018 e juniores na época 2024/2025) teve uma presença
							na fase final do campeonato nacional de iniciados; uma presença na final
							da taça de juniores na época de 2014/2015 e algumas conquistas das
							provas extra, em diferentes escalões da modalidade.
						</p>
						<p>
							É ainda de destacar a constituição de uma equipa no escalão senior com
							participação no campeonato distrital de Braga, na época de 2016/2017.
						</p>
						<p>
							Além desta boa performance desportiva, todos atletas da ADCCA contam
							com um forte acompanhamento nas vertentes pessoal, social e humana, que
							é também transversal a todas as modalidades e atividades desportivas da
							ADCCA.
						</p>
					</div>
				</div>
			</section>

			<section className="sport__cta">
				<div className="container">
					<div className="sport__cta-box">
						<h3>Interessado no Futsal?</h3>
						<p>Consulte os horários disponíveis e inscreva o seu filho(a).</p>
						<Link to="/horarios" className="sport__cta-link">
							Ver horários de Futsal
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
