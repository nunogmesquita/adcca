import "./SportPage.css";

export function HolidaysPage() {
	return (
		<div className="sport">
			<section className="sport__hero sport__hero--ferias">
				<div className="container">
					<h1 className="sport__title">Férias Desportivas</h1>
					<p className="sport__tagline">
						Atividades nas interrupções letivas para crianças dos 6 aos 13 anos
					</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							As Férias Culturais e Desportivas são atividades organizadas pela
							Associação Desportiva Colégio das Caldinhas (ADCCA), abertas a todas as
							crianças com idades compreendidas entre os 6 e os 13 anos (para alunos
							internos ou externos às escolas que integram o Centro Educativo do
							Colégio das Caldinhas).
						</p>
						<p>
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
