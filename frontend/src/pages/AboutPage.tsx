import { pt, t } from "@/i18n";

export function AboutPage() {
	return (
		<div>
			{/* Hero */}
			<section className="bg-primary py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("pages.about.title")}
					</h1>
					<p className="mt-2 font-heading text-base text-white/80">{t("pages.about.subtitle")}</p>
				</div>
			</section>

			{/* Main text */}
			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl rounded-xl bg-primary p-8 text-white/90">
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

			{/* Mission / Vision */}
			<section className="bg-bg-light py-12">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						<div className="rounded-xl border border-border bg-white p-8">
							<h3 className="mb-3 font-display text-4xl text-primary">
								{t("pages.about.missionTitle")}
							</h3>
							<p className="text-sm leading-relaxed text-text">{t("pages.about.missionText")}</p>
						</div>
						<div className="rounded-xl border border-border bg-white p-8">
							<h3 className="mb-3 font-display text-4xl text-primary">
								{t("pages.about.visionTitle")}
							</h3>
							<p className="text-sm leading-relaxed text-text">{t("pages.about.visionText")}</p>
						</div>
					</div>
				</div>
			</section>

			{/* Board */}
			<section className="py-12">
				<div className="container">
					<h2 className="mb-8 text-center font-display text-4xl text-primary">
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
		<div className="rounded-xl bg-bg-light p-6 text-center">
			<h4 className="mb-3 font-heading text-lg font-semibold text-gray-800">{title}</h4>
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
