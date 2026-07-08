import "./ContactsPage.css";

export function ContactsPage() {
	return (
		<div className="contacts">
			<section className="contacts__hero">
				<div className="container">
					<h1 className="contacts__title">Contactos</h1>
					<p className="contacts__tagline">Entre em contacto connosco</p>
				</div>
			</section>

			<section className="contacts__content">
				<div className="container">
					<div className="contacts__grid">
						<div className="contacts__card">
							<h3>Local de atividade</h3>
							<div className="contacts__map">
								<iframe
									src="https://maps.google.com/maps?q=Col%C3%A9gio%20das%20Caldinhas&t=m&z=15&output=embed&iwloc=near"
									title="Colégio das Caldinhas"
									aria-label="Colégio das Caldinhas"
									loading="lazy"
								/>
							</div>
							<div className="contacts__info">
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#128205;</span>
									<span>Rua do Instituto Nun'Alvres, 54, 4780-035 Areias</span>
								</div>
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#9993;&#65039;</span>
									<a href="mailto:info@adcca.pt">info@adcca.pt</a>
								</div>
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#128222;</span>
									<span>+351 915 448 873</span>
								</div>
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#128222;</span>
									<span>+351 252 830 900</span>
								</div>
							</div>
						</div>

						<div className="contacts__card">
							<h3>Sede</h3>
							<div className="contacts__map">
								<iframe
									src="https://maps.google.com/maps?q=Rua%20Adriano%20Pinto%20Basto%20Famalicao&t=m&z=15&output=embed&iwloc=near"
									title="Sede ADCCA"
									aria-label="Sede ADCCA"
									loading="lazy"
								/>
							</div>
							<div className="contacts__info">
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#128205;</span>
									<span>
										Rua Adriano Pinto Basto, 161 2.º Trás
										<br />
										4760-901 V.N. Famalicão
									</span>
								</div>
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#9993;&#65039;</span>
									<a href="mailto:info@adcca.pt">info@adcca.pt</a>
								</div>
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#128222;</span>
									<span>+351 915 448 873</span>
								</div>
								<div className="contacts__info-row">
									<span className="contacts__info-icon">&#128222;</span>
									<span>+351 252 830 900</span>
								</div>
							</div>
						</div>
					</div>
				</div>
			</section>
		</div>
	);
}
