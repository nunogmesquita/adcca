import { Link } from "react-router-dom";
import "./SportPage.css";

export function DancePage() {
	return (
		<div className="sport">
			<section className="sport__hero sport__hero--danca">
				<div className="container">
					<h1 className="sport__title">Dança Criativa</h1>
					<p className="sport__tagline">Expressão livre do movimento criativo</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							Depois de estudadas as necessidades e os maiores interesses por parte
							das famílias dos nossos atletas e alunos mais novos, em Setembro de
							2019 a ADCCA, em comunicação com a Associação Pró-Infância Nuno Álvares
							(APINA) criou dois grupos de alunas com idades entre os 3 e os 6 anos,
							na modalidade de Ballet.
						</p>
						<p>
							Pelas mãos da Alexandra Machado, a ADCCA viu assim aumentada a sua
							oferta desportiva, através de uma modalidade que trabalha o rigor e a
							disciplina das nossas crianças, desenvolvendo aspetos fundamentais como
							a sua memória, postura, socialização, autoconfiança, entre outros.
						</p>
						<p>
							Tentamos em 21/22 enriquecer esta oferta, combinando o Ballet com a
							Dança Criativa, explorando a expressão livre do movimento criativo de
							cada criança.
						</p>
						<p>
							A atividade aborda o conhecimento do esquema corporal, da educação
							auditiva, da dinâmica corporal e das suas possibilidades motoras. Atua
							de forma descontraída, para que cada criança se sinta capaz de ajudar
							na construção de uma coreografia, de a Sentir, Criar e Dançar!
						</p>
					</div>
				</div>
			</section>

			<section className="sport__cta">
				<div className="container">
					<div className="sport__cta-box">
						<h3>Interessado na Dança Criativa?</h3>
						<p>Consulte os horários disponíveis e inscreva o seu filho(a).</p>
						<Link to="/horarios" className="sport__cta-link">
							Ver horários de Dança
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
