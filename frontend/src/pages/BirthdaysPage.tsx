import "./SportPage.css";

export function BirthdaysPage() {
	return (
		<div className="sport">
			<section className="sport__hero sport__hero--festas">
				<div className="container">
					<h1 className="sport__title">Festas de Aniversário</h1>
					<p className="sport__tagline">Party in Company — celebrar a vida da melhor maneira</p>
				</div>
			</section>

			<section className="sport__content">
				<div className="container">
					<div className="sport__description">
						<p>
							A vida é uma festa! A vida de quem mais gostamos é uma festa que não
							tem fim!
						</p>
						<p>
							Celebrar a vida é o que fazemos de melhor! O projeto Party in Company
							foi pensado para ajudar os alunos e amigos do Colégio das Caldinhas a
							celebrar a vida da melhor maneira possível... com os seus, entre os
							seus, na sua casa-mãe e com os maiores dos amigos!
						</p>
						<p>
							Connosco a regra é SER FELIZ e AGRADECIDO! Se a tua ideia de
							aniversário é um tempo de alegria e gratidão, então podemos fazer uma
							parelha incrível! A nossa forma de celebrar é própria! Temos para nós
							que é fórmula vencedora que faz o coração encher!
						</p>
						<p>Ora vê se te anima também:</p>
						<ul style={{ paddingLeft: "20px", marginBottom: "14px" }}>
							<li>
								Somos felizes a praticar o teu desporto preferido (patinagem,
								futsal, basquetebol, ginástica, andebol, …)
							</li>
							<li>
								Somos felizes à mesa (e temos preparado um lanche à maneira —
								tratamos de saber os segredos escondidos da tua barriga!)
							</li>
							<li>
								Somos felizes porque te temos a ti (e trataremos de demonstrar-te o
								quão importante és para cada um dos teus convidados)
							</li>
							<li>Somos felizes porque há surpresa e magia</li>
							<li>
								Somos felizes porque fazemos memória e criámos memórias (prometemos
								encerrar a festa com uma fotografia inesquecível!)
							</li>
						</ul>
						<p>
							Gostamos mesmo desta ideia de festa! E de animar a vida! E de viver a
							vida de forma animada! E queremos animar o mundo também!
						</p>
						<p>A tua festa ajudará ainda a animar a vida de outro como tu!</p>
					</div>
				</div>
			</section>
		</div>
	);
}
