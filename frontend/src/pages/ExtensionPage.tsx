import "./SportPage.css";

export function ExtensionPage() {
	return (
		<div className="sport">
			<section className="sport__hero">
				<div className="container">
					<h1 className="sport__title">Prolongamento</h1>
					<p className="sport__tagline">
						Acompanhamento após as aulas para alunos do 1.º e 2.º Ciclo
					</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							Através da estreita ligação que a ADCCA mantém com o Centro Educativo
							do Colégio das Caldinhas e as suas respetivas escolas que o constituem,
							o serviço de prolongamento dos alunos do Instituto Nun'Álvres (INA),
							está sob a alçada da ADCCA.
						</p>
						<p>
							Trata-se do acompanhamento e dinamização das atividades, após o término
							das aulas para os alunos do 1.º e 2.º Ciclo de ensino, do INA.
							Diariamente, entre as 17h e as 19h, os alunos do INA são acompanhados
							em dois momentos diferentes:
						</p>
						<p>
							O primeiro é constituído por um tempo onde lancham e um tempo onde
							realizam os seus trabalhos casa e as suas tarefas escolares, diárias.
						</p>
						<p>
							Num segundo momento, são dinamizadas atividades, tendo por base as
							seguintes categorias:
						</p>
						<ul style={{ paddingLeft: "20px", marginBottom: "14px" }}>
							<li>Jogos de tabuleiro</li>
							<li>Legos</li>
							<li>Histórias</li>
							<li>Curtas-metragens</li>
							<li>Afazeres — Artes do dia-a-dia</li>
						</ul>
						<p>
							As nossas crianças são assim, estimuladas a crescer e a aprender de
							forma lúdica, dinâmica e divertida, porque só assim é possível ser mais
							e melhor, todos os dias!
						</p>
					</div>
				</div>
			</section>
		</div>
	);
}
