import { useEffect, useState } from "react";
import { fetchOpenFeriasDesportivasEditions } from "@/api/feriasDesportivas";
import { CTABlock, PageHero, PhotoGallery } from "@/components/ui";
import { pt, t } from "@/i18n";

const galleryImages = [
	{ src: "/images/ferias-desportivas/ferias_desportivas1.jpeg", alt: "Férias Desportivas" },
	{ src: "/images/ferias-desportivas/ferias_desportivas2.jpeg", alt: "Férias Desportivas" },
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
