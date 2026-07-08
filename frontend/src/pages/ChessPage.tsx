import { Link } from "react-router-dom";
import "./SportPage.css";

export function ChessPage() {
	return (
		<div className="sport">
			<section className="sport__hero sport__hero--xadrez">
				<div className="container">
					<h1 className="sport__title">Xadrez</h1>
					<p className="sport__tagline">Iniciação e competição — do 1.º ao 12.º ano</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							O Xadrez foi a terceira modalidade a fazer parte da ADCCA. Na época de
							2014/2015, a Direção da ADCCA, sempre em estreita ligação com o
							Colégio das Caldinhas, decidiu dar um passo importante na criação de um
							grupo de atletas com participação regular em torneios de desporto
							escolar, torneios organizados pelas cidades limítrofes do Colégio e
							competições organizadas pelos colégios da Companhia de Jesus.
						</p>
						<p>
							Com atletas dos 6 aos 18 anos e com um grande envolvimento das
							respetivas famílias, o Xadrez teve já envolvidos mais de 50 atletas nos
							últimos 5 anos.
						</p>
						<p>
							Como acontece com todas as modalidades e atividades desportivas da
							ADCCA, além desta performance desportiva, todos atletas desta
							modalidade contam com um forte acompanhamento nas vertentes pessoal,
							social e humana.
						</p>
					</div>
				</div>
			</section>

			<section className="sport__cta">
				<div className="container">
					<div className="sport__cta-box">
						<h3>Interessado no Xadrez?</h3>
						<p>Consulte os horários disponíveis e inscreva o seu filho(a).</p>
						<Link to="/horarios" className="sport__cta-link">
							Ver horários de Xadrez
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
