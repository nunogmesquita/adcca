export function AboutPage() {
	return (
		<div>
			{/* Hero */}
			<section className="bg-primary py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Quem Somos</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						Quem Somos? Colégio. O que queremos? Mais, Mais, Mais!
					</p>
				</div>
			</section>

			{/* Main text */}
			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl rounded-xl bg-primary p-8 text-white/90">
						<p className="mb-3 text-sm leading-relaxed">
							Somos uma associação onde é possível jogar futsal, voleibol, xadrez, …
							mas não somos só isso.
						</p>
						<p className="mb-3 text-sm leading-relaxed">
							Somos um grupo de alunos interessados no desporto e em crescer no
							desporto, e essa até parece uma boa definição, mas é deveras pequena.
						</p>
						<p className="mb-3 text-sm leading-relaxed">
							Também somos um grupo de amigos, mas isso também não chega para nos
							definir.
						</p>
						<p className="mb-3 text-sm leading-relaxed">Quem somos nós afinal?</p>
						<p className="mb-3 text-sm leading-relaxed">
							Somos alguém com vontade, que acredita na bondade, que teima em manter
							na moda o respeito e a boa educação, que tem gosto pelo trabalho de
							equipa, para quem faz sentido o espírito de sacrifício e o respeito
							pelo outro, colega ou adversário. Somos crianças e jovens, rapazes e
							raparigas, que gostam de passar tempo juntos e que se divertem a
							aprender. Tentamos ser atentos aos outros, abertos a todos, exercitamos
							a aceitação e a integração de quem é diferente. Vestimos de azul e de
							azul somos todos iguais.
						</p>
						<p className="text-sm leading-relaxed">
							Somos de um Colégio da Companhia de Jesus e é isso!
						</p>
					</div>

					<div className="mx-auto mt-8 max-w-3xl space-y-3">
						<p className="text-sm leading-relaxed text-text">Mais, mais, mais? Mas mais o quê?</p>
						<p className="text-sm leading-relaxed text-text">
							Se queremos mais vitórias? Queremos, mas não somos só jogos,
							competições, taças e torneios. Não é isso!
						</p>
						<p className="text-sm leading-relaxed text-text">
							Se queremos ser melhores jogadores? Queremos, mas sem um ego maior que
							nós ou com falta de respeito pelo valor dos outros, quer sejam colegas
							ou adversários.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Se queremos mais golos ou mais pontos? Queremos, e trabalhamos a cada
							treino para os conseguirmos de forma mais eficaz. Mas é mais importante
							que eles surjam do resultado do nosso esforço e trabalho diários.
						</p>
						<p className="text-sm leading-relaxed text-text">
							Este "Mais, mais, mais!" não é nosso. É de S. Francisco Xavier. Nós
							queremos é ser um bocadinho à medida dele. A medida dele é de entrega
							de vida. De sacrifício. De reconhecimento de um Amor maior que
							transforma e que, por isso se tem de mostrar a todos.
						</p>
					</div>
				</div>
			</section>

			{/* Mission / Vision */}
			<section className="bg-bg-light py-12">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						<div className="rounded-xl border border-border bg-white p-8">
							<h3 className="mb-3 font-display text-4xl text-primary">Missão</h3>
							<p className="text-sm leading-relaxed text-text">
								A missão da Associação Desportiva do Colégio das Caldinhas é
								contribuir, através da prática desportiva, para o desenvolvimento
								dos seus atletas nas dimensões pessoal, social e religiosa.
							</p>
						</div>
						<div className="rounded-xl border border-border bg-white p-8">
							<h3 className="mb-3 font-display text-4xl text-primary">Visão</h3>
							<p className="text-sm leading-relaxed text-text">
								A visão da Associação Desportiva do Colégio das Caldinhas é ser
								reconhecida como uma referência na promoção do desporto como
								ferramenta de desenvolvimento integral dos seus participantes.
								Acreditamos que, através da prática desportiva, podemos formar
								cidadãos mais completos, capazes de lidar com as exigências do
								mundo atual.
							</p>
						</div>
					</div>
				</div>
			</section>

			{/* Board */}
			<section className="py-12">
				<div className="container">
					<h2 className="mb-8 text-center font-display text-4xl text-primary">
						Órgãos Sociais
					</h2>
					<div className="grid grid-cols-1 gap-5 md:grid-cols-3">
						<BoardCard
							title="Direção"
							members={[
								{ role: "Presidente", name: "Paulo Cardoso" },
								{ role: "Secretário", name: "João Quintela" },
								{ role: "Vogal", name: "Paulo Silva" },
							]}
						/>
						<BoardCard
							title="Assembleia Geral"
							members={[
								{ role: "Presidente", name: "P. António Valério, SJ" },
								{ role: "Secretário", name: "Sílvia Lobo" },
								{ role: "Secretário", name: "Carlos Fernandes" },
							]}
						/>
						<BoardCard
							title="Conselho Fiscal"
							members={[
								{ role: "Presidente", name: "P. Samuel Afonso, SJ" },
								{ role: "Secretário", name: "P. Jorge Sena, SJ" },
								{ role: "Vogal", name: "Carlos Pinto" },
							]}
						/>
					</div>
				</div>
			</section>
		</div>
	);
}

function BoardCard({
	title,
	members,
}: { title: string; members: { role: string; name: string }[] }) {
	return (
		<div className="rounded-xl bg-bg-light p-6 text-center">
			<h4 className="mb-3 font-heading text-lg font-semibold text-gray-800">
				{title}
			</h4>
			<ul className="space-y-1">
				{members.map((m) => (
					<li key={m.name} className="text-sm text-text">
						<strong className="text-gray-800">{m.role}:</strong> {m.name}
					</li>
				))}
			</ul>
		</div>
	);
}
