import { Link } from "react-router-dom";

export function VolleyballPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/voleibol.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Voleibol</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						Federadas na Associação de Voleibol de Braga
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
						<p className="text-sm leading-relaxed text-text">
							Dois anos depois de ter sido fundada a ADCCA, a modalidade de voleibol
							surge nos quadros desta Associação como modalidade federada na
							Associação de Voleibol de Braga, ao participar em torneios regulares no
							escalão de minis B, na época desportiva 2013/2014. Este grupo de
							atletas viria a ser pioneiro na representação da ADCCA, nos campeonatos
							de infantis, iniciadas e cadetes, deste mesmo distrito.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Anos mais tarde, a modalidade viria a ter maior representatividade com
							a presença em torneios como o Torneio da Cidade do Funchal, o AMB
							Volleyball Cup, os Jogos Internacionais da Festa das Famílias do
							Colégio São João de Brito, entre outros.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Além desta performance desportiva, todos atletas da ADCCA contam com
							um forte acompanhamento nas vertentes pessoal, social e humana, que é
							também transversal a todas as modalidades e atividades desportivas da
							ADCCA.
						</p>
					</div>
				</div>
			</section>

			<section className="pb-12">
				<div className="container">
					<div className="mx-auto max-w-xl rounded-xl border border-border bg-bg-light p-8 text-center">
						<h3 className="font-heading text-xl font-semibold text-gray-800">
							Interessado no Voleibol?
						</h3>
						<p className="mt-2 text-sm text-text-light">
							Consulte os horários disponíveis e inscreva o seu filho(a).
						</p>
						<Link
							to="/horarios"
							className="mt-5 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
						>
							Ver horários de Voleibol
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
