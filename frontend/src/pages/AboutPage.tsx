import { PageHero, ResponsiveImage } from "@/components/ui";
import { pt, t } from "@/i18n";
import { yearsActive } from "@/utils/yearsActive";

export function AboutPage() {
	return (
		<div>
			{/* Hero */}
			<PageHero
				image="/images/adcca/adcca8.jpeg"
				label={t("pages.about.heroLabel")}
				title={t("pages.about.heroHeadline")
					.split("\n")
					.map((line, i) => (
						<span key={line}>
							{i > 0 && <br />}
							{line.includes("o que") ? (
								<>
									{line.split("o que")[0]}
									<span className="italic text-secondary">o que</span>
									{line.split("o que")[1]}
								</>
							) : (
								line
							)}
						</span>
					))}
				subtitle={
					<span className="text-body-lg block max-w-2xl border-l-2 border-secondary pl-6 text-white/80">
						<span className="font-bold text-white">{t("pages.about.mottoQuestion1")}</span>{" "}
						{t("pages.about.mottoAnswer1")}
						<br />
						<span className="font-bold text-white">{t("pages.about.mottoQuestion2")}</span>{" "}
						{t("pages.about.mottoAnswer2")}
					</span>
				}
				aside={
					<div className="border border-white/20 bg-white/5 p-6">
						<span className="text-stat-value text-[64px] leading-none text-secondary">
							{t("pages.about.statValue", { years: yearsActive() })}
						</span>
						<span className="text-label-caps mt-2 block text-white/60">
							{t("pages.about.statCaption")}
						</span>
					</div>
				}
			/>

			{/* Large team image */}
			<section className="bg-surface-dim px-4 py-12 lg:px-16">
				<div className="mx-auto max-w-7xl">
					<div className="group relative w-full overflow-hidden border border-outline">
						<ResponsiveImage
							src="/images/equipa_tecnica.jpeg"
							sizes="(min-width: 1280px) 1216px, 100vw"
							alt={t("pages.about.heroImageAlt")}
							className="h-auto w-full object-cover transition-all duration-700 grayscale group-hover:grayscale-0"
						/>
					</div>
				</div>
			</section>

			{/* Quem Somos — All intro text consolidated */}
			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-6">
						{pt.pages.about.intro.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-on-surface-variant text-justify">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			{/* Mission & Values */}
			<section className="bg-surface-dim py-20">
				<div className="container">
					{/* Mission */}
					<div className="grid grid-cols-1 gap-8 md:grid-cols-12">
						<div className="flex flex-col gap-4 md:col-span-4">
							<h2 className="text-headline-lg inline-block border-b-2 border-primary pb-4 uppercase text-on-surface">
								{t("pages.about.missionTitle")}
							</h2>
						</div>
						<div className="flex flex-col gap-6 md:col-span-8">
							<div className="border border-outline bg-surface p-8 transition-all duration-300 hover:border-primary hover:shadow-[0_0_15px_rgba(179,9,9,0.1)]">
								<span className="material-symbols-outlined mb-4 text-4xl text-primary">
									sports_score
								</span>
								<p className="text-body-lg text-on-surface-variant text-justify">
									{t("pages.about.missionText")}
								</p>
							</div>
						</div>
					</div>

					{/* Vision */}
					<div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-12">
						<div className="flex flex-col gap-4 md:col-span-4">
							<h2 className="text-headline-lg inline-block border-b-2 border-primary pb-4 uppercase text-on-surface">
								{t("pages.about.visionTitle")}
							</h2>
						</div>
						<div className="flex flex-col gap-6 md:col-span-8">
							<div className="border border-outline bg-surface p-8 transition-all duration-300 hover:border-primary hover:shadow-[0_0_15px_rgba(179,9,9,0.1)]">
								<span className="material-symbols-outlined mb-4 text-4xl text-primary">
									visibility
								</span>
								<p className="text-body-lg text-on-surface-variant text-justify">
									{t("pages.about.visionText")}
								</p>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* Manual de Boas Práticas CTA */}
			<section className="bg-navy py-16">
				<div className="container">
					<div className="flex flex-col items-center gap-6 text-center md:flex-row md:justify-between md:text-left">
						<div className="flex flex-col gap-3">
							<span className="text-label-caps text-secondary">{t("pages.about.manualLabel")}</span>
							<p className="text-body-lg max-w-xl text-white/80">
								{t("pages.about.manualDescription")}
							</p>
						</div>
						<a
							href="/docs/manual_boas_praticas.pdf"
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex items-center gap-2 border border-secondary bg-secondary/10 px-6 py-3 text-body-md font-semibold text-secondary transition-all duration-300 hover:bg-secondary hover:text-white"
						>
							<span className="material-symbols-outlined text-xl">description</span>
							{t("pages.about.manualLabel")}
						</a>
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
								{ role: t("pages.about.rolePresident"), name: "P. Samuel Afonso, SJ" },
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
