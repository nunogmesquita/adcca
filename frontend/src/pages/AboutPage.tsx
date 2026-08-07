import { pt, t } from "@/i18n";

export function AboutPage() {
	return (
		<div>
			{/* Hero */}
			<section className="relative overflow-hidden bg-navy py-20 lg:py-28">
				{/* Decorative radial */}
				<div
					className="pointer-events-none absolute inset-0 z-0 opacity-20"
					style={{
						backgroundImage: "radial-gradient(circle at 10% 20%, #b30909 0%, transparent 40%)",
					}}
				/>
				<div className="container relative z-10">
					<div className="grid grid-cols-1 gap-8 md:grid-cols-12">
						<div className="flex flex-col gap-6 md:col-span-8">
							<span className="text-label-caps text-secondary">{t("pages.about.heroLabel")}</span>
							<h1 className="text-display-mobile lg:text-display-lg text-white">
								{t("pages.about.heroHeadline")
									.split("\n")
									.map((line, i) => (
										<span key={line}>
											{i > 0 && <br />}
											{line.includes("Superação") ? (
												<>
													{line.split("Superação")[0]}
													<span className="italic text-secondary">Superação</span>
													{line.split("Superação")[1]}
												</>
											) : (
												line
											)}
										</span>
									))}
							</h1>
							<p className="text-body-lg max-w-2xl border-l-2 border-secondary pl-6 text-white/80">
								{pt.pages.about.intro[0]}
							</p>
						</div>
						<div className="flex items-end justify-end md:col-span-4">
							<div className="border border-white/20 bg-white/5 p-6">
								<span className="text-stat-value text-[64px] leading-none text-secondary">
									{t("pages.about.statValue")}
								</span>
								<span className="text-label-caps mt-2 block text-white/60">
									{t("pages.about.statCaption")}
								</span>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* Large team image */}
			<section className="bg-surface-dim px-4 py-12 lg:px-16">
				<div className="mx-auto max-w-7xl">
					<div className="group relative w-full overflow-hidden border border-outline">
						<img
							src="/images/equipa_tecnica.jpeg"
							alt={t("pages.about.heroImageAlt")}
							className="h-auto w-full object-cover transition-all duration-700 grayscale group-hover:grayscale-0"
						/>
					</div>
				</div>
			</section>

			{/* Intro text */}
			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.about.intro.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-on-surface-variant">
								{paragraph}
							</p>
						))}
						{pt.pages.about.more.map((paragraph) => (
							<p key={paragraph} className="text-body-md text-on-surface-variant">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			{/* Mission & Values */}
			<section className="bg-surface-dim py-20">
				<div className="container">
					<div className="grid grid-cols-1 gap-8 md:grid-cols-12">
						<div className="flex flex-col gap-4 md:col-span-4">
							<h2 className="text-headline-lg inline-block border-b-2 border-primary pb-4 uppercase text-on-surface">
								{t("pages.about.missionTitle")}
							</h2>
						</div>
						<div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:col-span-8">
							<ValueCard
								icon="sports_score"
								title={t("pages.about.valueFormation")}
								description={t("pages.about.missionText")}
							/>
							<ValueCard
								icon="group"
								title={t("pages.about.valueTeamSpirit")}
								description={t("pages.about.valueTeamSpiritDesc")}
								offset
							/>
							<ValueCard
								icon="trending_up"
								title={t("pages.about.valueSuperacao")}
								description={t("pages.about.valueSuperacaoDesc")}
							/>
							<ValueCard
								icon="verified"
								title={t("pages.about.valueRigor")}
								description={t("pages.about.visionText")}
								offset
							/>
						</div>
					</div>
				</div>
			</section>

			{/* Board */}
			<section className="border-t border-outline bg-surface py-20">
				<div className="container">
					<h2 className="text-headline-xl mb-12 text-center text-on-surface">
						{t("pages.about.boardTitle")}
					</h2>
					<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
						<BoardCard
							title={t("pages.about.boardDirection")}
							members={[
								{ role: t("pages.about.rolePresident"), name: "Paulo Cardoso" },
								{ role: t("pages.about.roleSecretary"), name: "João Quintela" },
								{ role: t("pages.about.roleMember"), name: "Paulo Silva" },
							]}
						/>
						<BoardCard
							title={t("pages.about.boardAssembly")}
							members={[
								{ role: t("pages.about.rolePresident"), name: "P. António Valério, SJ" },
								{ role: t("pages.about.roleSecretary"), name: "Sílvia Lobo" },
								{ role: t("pages.about.roleSecretary"), name: "Carlos Fernandes" },
							]}
						/>
						<BoardCard
							title={t("pages.about.boardFiscal")}
							members={[
								{ role: t("pages.about.rolePresident"), name: "P. Samuel Afonso, SJ" },
								{ role: t("pages.about.roleSecretary"), name: "P. Jorge Sena, SJ" },
								{ role: t("pages.about.roleMember"), name: "Carlos Pinto" },
							]}
						/>
					</div>
				</div>
			</section>
		</div>
	);
}

function ValueCard({
	icon,
	title,
	description,
	offset = false,
}: Readonly<{ icon: string; title: string; description: string; offset?: boolean }>) {
	return (
		<div
			className={`flex flex-col gap-4 border border-outline bg-surface p-8 transition-all duration-300 hover:border-primary hover:shadow-[0_0_15px_rgba(179,9,9,0.1)] ${offset ? "md:translate-y-8" : ""}`}
		>
			<span className="material-symbols-outlined text-4xl text-primary">{icon}</span>
			<h3 className="text-body-lg font-bold uppercase text-on-surface">{title}</h3>
			<p className="text-body-md text-on-surface-variant">{description}</p>
		</div>
	);
}

function BoardCard({
	title,
	members,
}: Readonly<{
	title: string;
	members: { role: string; name: string }[];
}>) {
	return (
		<div className="border border-outline bg-surface p-6 text-center transition hover:border-primary/30">
			<h4 className="text-label-caps mb-4 border-b border-outline pb-3 text-on-surface-variant">
				{title}
			</h4>
			<ul className="space-y-2">
				{members.map((m) => (
					<li key={m.name} className="text-body-md text-on-surface-variant">
						<strong className="text-on-surface">{m.role}:</strong> {m.name}
					</li>
				))}
			</ul>
		</div>
	);
}
