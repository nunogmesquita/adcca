import { Link } from "react-router-dom";

export function DancePage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/danca.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Dança Criativa</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						Expressão livre do movimento criativo
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
						<p className="text-sm leading-relaxed text-text">
							Depois de estudadas as necessidades e os maiores interesses por parte
							das famílias dos nossos atletas e alunos mais novos, em Setembro de
							2019 a ADCCA, em comunicação com a Associação Pró-Infância Nuno Álvares
							(APINA) criou dois grupos de alunas com idades entre os 3 e os 6 anos,
							na modalidade de Ballet.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Pelas mãos da Alexandra Machado, a ADCCA viu assim aumentada a sua
							oferta desportiva, através de uma modalidade que trabalha o rigor e a
							disciplina das nossas crianças, desenvolvendo aspetos fundamentais como
							a sua memória, postura, socialização, autoconfiança, entre outros.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Tentamos em 21/22 enriquecer esta oferta, combinando o Ballet com a
							Dança Criativa, explorando a expressão livre do movimento criativo de
							cada criança.
						</p>
						<p className="text-sm leading-relaxed text-text">
							A atividade aborda o conhecimento do esquema corporal, da educação
							auditiva, da dinâmica corporal e das suas possibilidades motoras. Atua
							de forma descontraída, para que cada criança se sinta capaz de ajudar
							na construção de uma coreografia, de a Sentir, Criar e Dançar!
						</p>
					</div>
				</div>
			</section>

			<section className="pb-12">
				<div className="container">
					<div className="mx-auto max-w-xl rounded-xl border border-border bg-bg-light p-8 text-center">
						<h3 className="font-heading text-xl font-semibold text-gray-800">
							Interessado na Dança Criativa?
						</h3>
						<p className="mt-2 text-sm text-text-light">
							Consulte os horários disponíveis e inscreva o seu filho(a).
						</p>
						<Link
							to="/horarios"
							className="mt-5 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
						>
							Ver horários de Dança
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
