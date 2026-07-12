export function HolidaysPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/ferias.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						Férias Desportivas
					</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						Atividades nas interrupções letivas para crianças dos 6 aos 13 anos
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
						<p className="text-sm leading-relaxed text-text">
							As Férias Culturais e Desportivas são atividades organizadas pela
							Associação Desportiva Colégio das Caldinhas (ADCCA), abertas a todas as
							crianças com idades compreendidas entre os 6 e os 13 anos (para alunos
							internos ou externos às escolas que integram o Centro Educativo do
							Colégio das Caldinhas).
						</p>
						<p className="text-sm leading-relaxed text-text">
							Nas interrupções letivas de Natal, da Páscoa, no Verão e antes do
							regresso às aulas, a ADCCA inspira-se em imaginários lúdicos e
							divertidos para preparar atividades que ajudem as nossas crianças,
							atendendo às suas características, a viver mais e melhor centradas, cada
							uma destas épocas festivas, sempre com atenção aos outros e ao mundo
							que os rodeia.
						</p>
					</div>
				</div>
			</section>
		</div>
	);
}
