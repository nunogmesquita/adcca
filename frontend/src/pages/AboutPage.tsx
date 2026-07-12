import "./AboutPage.css";

export function AboutPage() {
	return (
		<div className="about">
			<section className="about__hero">
				<div className="container">
					<h1 className="about__title">Quem Somos</h1>
					<p className="about__tagline">Quem Somos? Colégio. O que queremos? Mais, Mais, Mais!</p>
				</div>
			</section>

			<section className="about__content">
				<div className="container">
					<div className="about__block about__block--highlight">
						<p>
							Somos uma associação onde é possível jogar futsal, voleibol, xadrez, … mas não somos
							só isso.
						</p>
						<p>
							Somos um grupo de alunos interessados no desporto e em crescer no desporto, e essa até
							parece uma boa definição, mas é deveras pequena.
						</p>
						<p>Também somos um grupo de amigos, mas isso também não chega para nos definir.</p>
						<p>Quem somos nós afinal?</p>
						<p>
							Somos alguém com vontade, que acredita na bondade, que teima em manter na moda o
							respeito e a boa educação, que tem gosto pelo trabalho de equipa, para quem faz
							sentido o espírito de sacrifício e o respeito pelo outro, colega ou adversário. Somos
							crianças e jovens, rapazes e raparigas, que gostam de passar tempo juntos e que se
							divertem a aprender. Tentamos ser atentos aos outros, abertos a todos, exercitamos a
							aceitação e a integração de quem é diferente. Vestimos de azul e de azul somos todos
							iguais. Somos postos à prova todos os dias, ora nos nossos talentos, ora nos nossos
							limites. E crescemos por isso. Sentimo-nos uma família, não mais uma para além da que
							temos, mas uma continuação de cada uma das nossas… por isso, os irmãos de uns são
							conhecidos de todos, os pais de uns ajudam todos, os avós de uns apoiam a todos!
						</p>
						<p>Somos de um Colégio da Companhia de Jesus e é isso!</p>
					</div>

					<div className="about__block">
						<p>Mais, mais, mais? Mas mais o quê?</p>
						<p>
							Se queremos mais vitórias? Queremos, mas não somos só jogos, competições, taças e
							torneios. Não é isso!
						</p>
						<p>
							Se queremos ser melhores jogadores? Queremos, mas sem um ego maior que nós ou com
							falta de respeito pelo valor dos outros, quer sejam colegas ou adversários.
						</p>
						<p>
							Se queremos ser aplaudidos e ter sucesso? Queremos, mas o nosso esforço diário não tem
							isso como pano de fundo ou como ambição maior.
						</p>
						<p>
							Se queremos mais golos ou mais pontos? Queremos, e trabalhamos a cada treino para os
							conseguirmos de forma mais eficaz. Mas é mais importante que eles surjam do resultado
							do nosso esforço e trabalho diários. E não gostamos deles de qualquer maneira! Só dos
							que resultam de situações justas, sérias e bem construídas.
						</p>
						<p>
							E, se fosse só isto, já seria um grande desafio! Mas é ainda mais o que nós queremos!
						</p>
						<p>
							Este "Mais, mais, mais!" não é nosso. É de S. Francisco Xavier. Nós queremos é ser um
							bocadinho à medida dele. E a medida dele não era a medida normal do homem comum. A
							medida dele é de entrega de vida. De sacrifício. De reconhecimento de um Amor maior
							que transforma e que, por isso se tem de mostrar a todos.
						</p>
					</div>
				</div>
			</section>

			<section className="about__mission">
				<div className="container">
					<div className="about__mission-grid">
						<div className="about__mission-card">
							<h3>Missão</h3>
							<p>
								A missão da Associação Desportiva do Colégio das Caldinhas é contribuir, através da
								prática desportiva, para o desenvolvimento dos seus atletas nas dimensões pessoal,
								social e religiosa.
							</p>
						</div>
						<div className="about__mission-card">
							<h3>Visão</h3>
							<p>
								A visão da Associação Desportiva do Colégio das Caldinhas é ser reconhecida como uma
								referência na promoção do desporto como ferramenta de desenvolvimento integral dos
								seus participantes. Acreditamos que, através da prática desportiva, podemos formar
								cidadãos mais completos, capazes de lidar com as exigências do mundo atual.
							</p>
						</div>
					</div>
				</div>
			</section>

			<section className="about__board">
				<div className="container">
					<h2 className="about__section-title">Órgãos Sociais</h2>
					<div className="about__board-grid">
						<div className="about__board-card">
							<h4>Direção</h4>
							<ul>
								<li>
									<strong>Presidente:</strong> Paulo Cardoso
								</li>
								<li>
									<strong>Secretário:</strong> João Quintela
								</li>
								<li>
									<strong>Vogal:</strong> Paulo Silva
								</li>
							</ul>
						</div>
						<div className="about__board-card">
							<h4>Assembleia Geral</h4>
							<ul>
								<li>
									<strong>Presidente:</strong> P. António Valério, SJ
								</li>
								<li>
									<strong>Secretário:</strong> Sílvia Lobo
								</li>
								<li>
									<strong>Secretário:</strong> Carlos Fernandes
								</li>
							</ul>
						</div>
						<div className="about__board-card">
							<h4>Conselho Fiscal</h4>
							<ul>
								<li>
									<strong>Presidente:</strong> P. Samuel Afonso, SJ
								</li>
								<li>
									<strong>Secretário:</strong> P. Jorge Sena, SJ
								</li>
								<li>
									<strong>Vogal:</strong> Carlos Pinto
								</li>
							</ul>
						</div>
					</div>
				</div>
			</section>
		</div>
	);
}
