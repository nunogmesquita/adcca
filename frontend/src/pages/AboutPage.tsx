import { useState } from "react";
import { Icon, ImageLightbox, NextStep, PageHero, ResponsiveImage, Section } from "@/components/ui";
import { ClubCertification } from "@/features/club/ClubCertification";
import { TrustStrip } from "@/features/club/TrustStrip";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

const BOARD = [
	{
		title: "pages.about.boardDirection",
		members: [
			{ role: "pages.about.rolePresident", name: "Paulo Cardoso" },
			{ role: "pages.about.roleSecretary", name: "João Quintela" },
			{ role: "pages.about.roleMember", name: "Paulo Silva" },
		],
	},
	{
		title: "pages.about.boardAssembly",
		members: [
			{ role: "pages.about.rolePresident", name: "P. Samuel Afonso, SJ" },
			{ role: "pages.about.roleSecretary", name: "Sílvia Lobo" },
			{ role: "pages.about.roleSecretary", name: "Carlos Fernandes" },
		],
	},
	{
		title: "pages.about.boardFiscal",
		members: [
			{ role: "pages.about.rolePresident", name: "P. Samuel Afonso, SJ" },
			{ role: "pages.about.roleSecretary", name: "P. Jorge Sena, SJ" },
			{ role: "pages.about.roleMember", name: "Carlos Pinto" },
		],
	},
] as const;

export function AboutPage() {
	usePageMeta({ title: t("navigation.about"), description: t("pages.about.subtitle") });
	const [photoOpen, setPhotoOpen] = useState(false);

	return (
		<div>
			<PageHero
				image="/images/adcca/adcca8.jpeg"
				title={t("pages.about.heroHeadline")}
				subtitle={
					<span className="flex flex-col gap-1">
						<span>
							{t("pages.about.mottoQuestion1")}{" "}
							<strong className="text-white">{t("pages.about.mottoAnswer1")}</strong>
						</span>
						<span>
							{t("pages.about.mottoQuestion2")}{" "}
							<strong className="text-white">{t("pages.about.mottoAnswer2")}</strong>
						</span>
					</span>
				}
			/>

			<Section>
				<div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
					<div className="flex max-w-[68ch] flex-col gap-5 lg:col-span-7">
						{pt.pages.about.intro.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-prose text-on-surface-variant">
								{paragraph}
							</p>
						))}
					</div>
					<figure className="lg:col-span-5">
						<button
							type="button"
							onClick={() => setPhotoOpen(true)}
							aria-label={t("pages.about.enlargePhoto")}
							className="group relative block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						>
							<ResponsiveImage
								src="/images/equipa_tecnica.jpeg"
								sizes="(min-width: 1024px) 40vw, 100vw"
								alt={t("pages.about.heroImageAlt")}
								className="h-auto w-full"
							/>
							<Icon
								name="zoom_in"
								size={22}
								className="absolute bottom-3 right-3 bg-navy/80 p-1.5 text-white transition group-hover:bg-primary"
							/>
						</button>
						<figcaption className="text-body-sm mt-2 text-text-muted">
							{t("pages.about.heroImageAlt")}
						</figcaption>
					</figure>
				</div>
			</Section>

			<Section title={t("club.facts.title")} titleStyle="plain" tone="dim" spacing="md">
				<TrustStrip size="large" />
				<ClubCertification className="mt-10" />
			</Section>

			<Section>
				<div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-16">
					<div>
						<h2 className="text-headline-xl text-on-surface">{t("pages.about.missionTitle")}</h2>
						<p className="text-body-lg text-prose mt-4 text-on-surface-variant">
							{t("pages.about.missionText")}
						</p>
					</div>
					<div>
						<h2 className="text-headline-xl text-on-surface">{t("pages.about.visionTitle")}</h2>
						<p className="text-body-lg text-prose mt-4 text-on-surface-variant">
							{t("pages.about.visionText")}
						</p>
					</div>
				</div>
			</Section>

			<Section title={t("pages.about.boardTitle")} titleStyle="plain" tone="dim">
				<ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
					{BOARD.map((body) => (
						<li key={body.title} className="border-t-4 border-primary bg-surface p-6">
							<h3 className="text-headline-sm text-on-surface">{t(body.title)}</h3>
							<dl className="mt-4 flex flex-col gap-3">
								{body.members.map((member) => (
									<div key={`${member.role}-${member.name}`}>
										<dt className="text-label text-text-muted">{t(member.role)}</dt>
										<dd className="text-body-md text-on-surface">{member.name}</dd>
									</div>
								))}
							</dl>
						</li>
					))}
				</ul>
			</Section>

			<ImageLightbox
				open={photoOpen}
				src="/images/equipa_tecnica.jpeg"
				alt={t("pages.about.heroImageAlt")}
				onClose={() => setPhotoOpen(false)}
			/>

			<section className="bg-surface py-12 md:py-16">
				<div className="container flex flex-col gap-4">
					<NextStep
						bare
						title={t("pages.about.recruitmentTitle")}
						description={t("pages.about.recruitmentDescription")}
						actions={[{ label: t("pages.about.recruitmentAction"), to: "/trabalhar-connosco" }]}
					/>
					<NextStep
						bare
						title={t("pages.about.manualLabel")}
						description={t("pages.about.manualDescription")}
						actions={[
							{ label: t("pages.about.manualAction"), to: "/docs/manual_boas_praticas.pdf" },
						]}
					/>
				</div>
			</section>
		</div>
	);
}
