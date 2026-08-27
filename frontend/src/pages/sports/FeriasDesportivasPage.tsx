import { useEffect, useState } from "react";
import type { FeriasDesportivasType } from "@/api/feriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	fetchOpenFeriasDesportivasEditions,
} from "@/api/feriasDesportivas";
import { CTABlock, PageHero, PhotoGallery } from "@/components/ui";
import { pt, t } from "@/i18n";

const TYPE_EMOJIS: Record<FeriasDesportivasType, string> = {
	SEPTEMBER: "🍂",
	CHRISTMAS: "🎄",
	EASTER: "🐣",
	SUMMER: "☀️",
};

const TYPE_DESCRIPTIONS: Record<FeriasDesportivasType, string> = {
	get SEPTEMBER() {
		return t("pages.feriasDesportivas.typeDescriptions.SEPTEMBER");
	},
	get CHRISTMAS() {
		return t("pages.feriasDesportivas.typeDescriptions.CHRISTMAS");
	},
	get EASTER() {
		return t("pages.feriasDesportivas.typeDescriptions.EASTER");
	},
	get SUMMER() {
		return t("pages.feriasDesportivas.typeDescriptions.SUMMER");
	},
};

const galleryImages = [
	{
		src: "/images/ferias-desportivas/ferias_desportivas1.jpeg",
		alt: t("pages.feriasDesportivas.galleryAlt"),
	},
	{
		src: "/images/ferias-desportivas/ferias_desportivas2.jpeg",
		alt: t("pages.feriasDesportivas.galleryAlt"),
	},
];

export function FeriasDesportivasPage() {
	const [enrollmentsOpen, setEnrollmentsOpen] = useState<boolean | null>(null);

	useEffect(() => {
		fetchOpenFeriasDesportivasEditions()
			.then((editions) => setEnrollmentsOpen(editions.length > 0))
			.catch(() => setEnrollmentsOpen(false));
	}, []);

	return (
		<div>
			<PageHero
				image="/images/ferias-desportivas/ferias_desportivas2.jpeg"
				title={t("pages.feriasDesportivas.title")}
				subtitle={t("pages.feriasDesportivas.subtitle")}
				label={t("pages.feriasDesportivas.heroLabel")}
			/>

			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.feriasDesportivas.description.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-on-surface-variant text-justify">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			{/* Edition Types */}
			<section className="py-16">
				<div className="container">
					<div className="mx-auto max-w-3xl">
						<h2 className="font-heading text-2xl font-semibold text-on-surface text-center mb-8">
							{t("pages.feriasDesportivas.typesTitle")}
						</h2>
						<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
							{FERIAS_TYPES.map((type) => (
								<div
									key={type}
									className="flex flex-col items-center rounded-xl border border-border bg-white p-6 text-center"
								>
									<span className="text-3xl">{TYPE_EMOJIS[type]}</span>
									<span className="mt-2 font-heading text-sm font-semibold text-on-surface">
										{FERIAS_TYPE_LABELS[type]}
									</span>
									<span className="mt-1 text-xs text-on-surface-variant">
										{TYPE_DESCRIPTIONS[type]}
									</span>
								</div>
							))}
						</div>
					</div>
				</div>
			</section>

			{/* Enrollment CTA */}
			{enrollmentsOpen !== null && (
				<section className="py-16">
					<div className="container">
						<CTABlock
							title={
								enrollmentsOpen
									? t("pages.feriasDesportivas.ctaTitle")
									: t("pages.feriasDesportivas.ctaClosedTitle")
							}
							description={
								enrollmentsOpen
									? t("pages.feriasDesportivas.ctaDescription")
									: t("pages.feriasDesportivas.ctaClosedDescription")
							}
							primaryAction={{
								label: t("pages.feriasDesportivas.ctaBtn"),
								to: "/inscricoes/ferias-desportivas",
							}}
							variant={enrollmentsOpen ? "navy" : "light"}
							disabled={!enrollmentsOpen}
						/>
					</div>
				</section>
			)}

			{/* Photo Gallery */}
			<PhotoGallery
				title={t("pages.feriasDesportivas.galleryTitle")}
				subtitle={t("pages.feriasDesportivas.gallerySubtitle")}
				images={galleryImages}
				columns={2}
			/>
		</div>
	);
}
