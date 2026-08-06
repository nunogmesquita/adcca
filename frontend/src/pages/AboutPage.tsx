import { PageHero, SectionDivider } from "@/components/ui";
import { pt, t } from "@/i18n";

export function AboutPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca8.jpeg"
				title={t("pages.about.title")}
				subtitle={t("pages.about.subtitle")}
				overlay="dark"
			/>

			{/* Intro */}
			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl rounded-2xl bg-navy p-8 text-white/90">
						{pt.pages.about.intro.map((paragraph, i) => (
							<p
								key={paragraph}
								className={`text-sm leading-relaxed ${i < pt.pages.about.intro.length - 1 ? "mb-3" : ""}`}
							>
								{paragraph}
							</p>
						))}
					</div>

					<div className="mx-auto mt-8 max-w-3xl space-y-3">
						{pt.pages.about.more.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			<SectionDivider topColor="white" bottomColor="light" direction="left" />

			{/* Mission / Vision */}
			<section className="bg-bg-light py-12">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						<div className="rounded-2xl border-l-4 border-l-navy border border-border bg-white p-8 transition hover:shadow-md">
							<h3 className="mb-3 font-sport text-xl font-bold uppercase tracking-tight text-navy">
								{t("pages.about.missionTitle")}
							</h3>
							<p className="text-sm leading-relaxed text-text">{t("pages.about.missionText")}</p>
						</div>
						<div className="rounded-2xl border-l-4 border-l-secondary border border-border bg-white p-8 transition hover:shadow-md">
							<h3 className="mb-3 font-sport text-xl font-bold uppercase tracking-tight text-navy">
								{t("pages.about.visionTitle")}
							</h3>
							<p className="text-sm leading-relaxed text-text">{t("pages.about.visionText")}</p>
						</div>
					</div>
				</div>
			</section>

			<SectionDivider topColor="light" bottomColor="white" direction="right" />

			{/* Technical Team */}
			<section className="py-12">
				<div className="container">
					<h2 className="mb-8 text-center font-sport text-2xl font-bold uppercase tracking-tight text-navy md:text-3xl">
						Equipa Técnica
					</h2>
					<div className="mx-auto max-w-4xl overflow-hidden rounded-2xl shadow-lg">
						<img
							src="/images/equipa_tecnica.jpeg"
							alt="Equipa técnica ADCCA"
							className="h-auto w-full object-cover"
						/>
					</div>
				</div>
			</section>

			{/* Board */}
			<section className="bg-bg-light py-12">
				<div className="container">
					<h2 className="mb-8 text-center font-sport text-2xl font-bold uppercase tracking-tight text-navy md:text-3xl">
						{t("pages.about.boardTitle")}
					</h2>
					<div className="grid grid-cols-1 gap-5 md:grid-cols-3">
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

function BoardCard({
	title,
	members,
}: Readonly<{
	title: string;
	members: { role: string; name: string }[];
}>) {
	return (
		<div className="rounded-2xl border border-border bg-white p-6 text-center transition hover:-translate-y-0.5 hover:shadow-md">
			<h4 className="mb-3 font-heading text-lg font-semibold text-navy">{title}</h4>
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
