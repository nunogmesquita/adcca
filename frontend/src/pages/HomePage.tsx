import { Link } from "react-router-dom";

export function HomePage() {
	return (
		<div>
			{/* Hero */}
			<section className="bg-linear-to-br from-primary to-primary-dark bg-cover bg-center py-24 text-center">
				<div className="container">
					<h1 className="font-display text-7xl font-semibold text-white md:text-8xl">ADCCA</h1>
					<p className="mt-2 font-heading text-lg text-white/90">
						Associação Desportiva do Colégio das Caldinhas
					</p>
					<p className="mx-auto mt-4 max-w-md text-base text-white/75">
						Formamos crianças e jovens através do desporto, desenvolvendo as dimensões pessoal,
						social e humana.
					</p>
					<div className="mt-8 flex flex-wrap justify-center gap-3">
						<Link
							to="/inscricoes"
							className="rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark hover:shadow-lg"
						>
							Inscrições 2026/2027
						</Link>
						<Link
							to="/horarios"
							className="rounded-lg border-2 border-white/40 bg-white/15 px-7 py-3 text-sm font-semibold text-white transition hover:bg-white/25"
						>
							Ver horários
						</Link>
					</div>
				</div>
			</section>

			{/* Stats */}
			<section className="bg-bg-light py-12">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 text-center md:grid-cols-3">
						<div>
							<span className="text-4xl font-bold text-secondary">300+</span>
							<span className="mt-1 block font-heading text-sm text-text">Atletas</span>
						</div>
						<div>
							<span className="text-4xl font-bold text-secondary">6</span>
							<span className="mt-1 block font-heading text-sm text-text">Modalidades</span>
						</div>
						<div>
							<span className="text-4xl font-bold text-secondary">15</span>
							<span className="mt-1 block font-heading text-sm text-text">Anos de existência</span>
						</div>
					</div>
				</div>
			</section>

			{/* Activities */}
			<section className="py-16">
				<div className="container">
					<h2 className="mb-8 text-center font-display text-5xl text-primary">Modalidades</h2>
					<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
						<ActivityCard
							to="/futsal"
							icon="⚽"
							title="Futsal"
							description="Dos Petizes aos Juniores, competição na AF Braga"
						/>
						<ActivityCard
							to="/voleibol"
							icon="🏐"
							title="Voleibol"
							description="Minis a Iniciadas, federadas na AV Braga"
						/>
						<ActivityCard
							to="/xadrez"
							icon="♞"
							title="Xadrez"
							description="Iniciação e competição, do 1.º ao 12.º ano"
						/>
						<ActivityCard
							to="/danca"
							icon="💃"
							title="Dança Criativa"
							description="Expressão livre do movimento para os mais novos"
						/>
						<ActivityCard
							to="/hoopi"
							icon="🏅"
							title="Hoopi"
							description="Patinagem, Ténis, Xadrez — quartas à tarde"
						/>
						<ActivityCard
							to="/ferias-desportivas"
							icon="☀️"
							title="Férias Desportivas"
							description="Atividades nas interrupções letivas"
						/>
					</div>
				</div>
			</section>

			{/* CTA */}
			<section className="py-16">
				<div className="container">
					<div className="rounded-2xl border border-border bg-bg-light p-12 text-center">
						<h2 className="font-display text-4xl text-primary">
							Inscrições abertas para a Época 2026/2027
						</h2>
						<p className="mt-3 text-sm text-text-light">
							Encontre a atividade ideal para o seu filho(a). Consulte os horários e inscreva-se.
						</p>
						<div className="mt-6 flex flex-wrap justify-center gap-3">
							<Link
								to="/horarios"
								className="rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark hover:shadow-lg"
							>
								Consultar horários
							</Link>
							<Link
								to="/inscricoes"
								className="rounded-lg border-2 border-primary bg-transparent px-7 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white"
							>
								Inscrever agora
							</Link>
						</div>
					</div>
				</div>
			</section>

			{/* Sponsors */}
			<section className="border-t border-border py-12">
				<div className="container">
					<h2 className="mb-8 text-center font-heading text-sm font-semibold uppercase tracking-widest text-text-light">
						Parceiros e Patrocinadores
					</h2>
					<div className="flex flex-wrap items-center justify-center gap-10">
						<SponsorLogo src="/sponsors/bruma.png" alt="Bruma" href="https://www.bruma.pt/" />
						<SponsorLogo
							src="/sponsors/ferfichapa.png"
							alt="Ferfichapa"
							href="https://www.perfichapa.com/"
						/>
						<SponsorLogo
							src="/sponsors/formacao_saraiva.png"
							alt="Formação Saraiva"
							href="https://www.formacaosaraiva.pt/"
						/>
						<SponsorLogo
							src="/sponsors/kanimambo.png"
							alt="Kanimambo"
							href="https://www.facebook.com/kanimambostirso/"
						/>
						<SponsorLogo src="/sponsors/medsky.png" alt="Medsky" href="https://www.medsky.pt/" />
						<SponsorLogo
							src="/sponsors/twins_socks.png"
							alt="Twins Socks"
							href="https://www.facebook.com/twinssocks/"
						/>
					</div>
				</div>
			</section>
		</div>
	);
}

function ActivityCard({
	to,
	icon,
	title,
	description,
}: Readonly<{
	to: string;
	icon: string;
	title: string;
	description: string;
}>) {
	return (
		<Link
			to={to}
			className="group rounded-xl border border-border bg-white p-7 text-center transition hover:-translate-y-1 hover:border-secondary hover:shadow-md"
		>
			<div className="mb-3 text-4xl">{icon}</div>
			<h3 className="font-heading text-lg font-semibold text-gray-800">{title}</h3>
			<p className="mt-2 text-xs text-text-light leading-relaxed">{description}</p>
		</Link>
	);
}

function SponsorLogo({ src, alt, href }: Readonly<{ src: string; alt: string; href: string }>) {
	return (
		<a href={href} target="_blank" rel="noopener noreferrer">
			<img
				src={src}
				alt={alt}
				className="h-12 w-auto object-contain grayscale opacity-60 transition hover:grayscale-0 hover:opacity-100"
			/>
		</a>
	);
}
