import { Link } from "react-router-dom";

export function FutsalPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/futsal.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Futsal</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						Dos Petizes aos Juniores — competição na AF Braga
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
						<p className="text-sm leading-relaxed text-text">
							A modalidade de futsal surge na ADCCA, aquando a sua fundação. Na época
							de 2011/2012 foram constituídos os escalões de infantis e iniciados que
							iniciaram a sua competição federada, no campeonato distrital de Braga.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Estes dois grupos de atletas, vinham a trabalhar juntos há já algumas
							épocas, competindo no campeonato concelhio de Santo Tirso, onde
							alcançaram vários títulos como campeonatos, taças e supertaças, nos
							escalões mais tenros da modalidade.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Desde a sua filiação na AF Braga, a ADCCA já conquistou até ao momento
							três campeonatos distritais (no escalão de iniciados, nas épocas
							2014/2015 e 2017/2018 e juniores na época 2024/2025) teve uma presença
							na fase final do campeonato nacional de iniciados; uma presença na final
							da taça de juniores na época de 2014/2015 e algumas conquistas das
							provas extra, em diferentes escalões da modalidade.
						</p>
						<p className="text-sm leading-relaxed text-text">
							É ainda de destacar a constituição de uma equipa no escalão senior com
							participação no campeonato distrital de Braga, na época de 2016/2017.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Além desta boa performance desportiva, todos atletas da ADCCA contam
							com um forte acompanhamento nas vertentes pessoal, social e humana, que
							é também transversal a todas as modalidades e atividades desportivas da
							ADCCA.
						</p>
					</div>
				</div>
			</section>

			<section className="pb-12">
				<div className="container">
					<div className="mx-auto max-w-xl rounded-xl border border-border bg-bg-light p-8 text-center">
						<h3 className="font-heading text-xl font-semibold text-gray-800">
							Interessado no Futsal?
						</h3>
						<p className="mt-2 text-sm text-text-light">
							Consulte os horários disponíveis e inscreva o seu filho(a).
						</p>
						<Link
							to="/horarios"
							className="mt-5 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
						>
							Ver horários de Futsal
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
