import { useEffect, useState } from "react";
import { fetchOpenColoniasEditions } from "@/api/colonias";
import { CTABlock, PageHero, PhotoGallery } from "@/components/ui";
import { pt, t } from "@/i18n";

const galleryImages = [
	{ src: "/images/colonias/colonias1.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias2.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias3.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias4.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias5.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias6.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias7.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias8.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias9.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias10.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias11.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias12.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias13.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias14.jpg", alt: t("pages.colonias.galleryAlt") },
	{ src: "/images/colonias/colonias15.jpg", alt: t("pages.colonias.galleryAlt") },
];

export function ColoniasPage() {
	const [enrollmentsOpen, setEnrollmentsOpen] = useState<boolean | null>(null);

	useEffect(() => {
		fetchOpenColoniasEditions()
			.then((editions) => setEnrollmentsOpen(editions.length > 0))
			.catch(() => setEnrollmentsOpen(false));
	}, []);

	return (
		<div>
			<PageHero
				image="/images/colonias/colonias1.jpg"
				title={t("pages.colonias.title")}
				subtitle={t("pages.colonias.subtitle")}
				label={t("pages.colonias.heroLabel")}
			/>

			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.colonias.description.map((paragraph) => (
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
								enrollmentsOpen ? t("pages.colonias.ctaTitle") : t("pages.colonias.ctaClosedTitle")
							}
							description={
								enrollmentsOpen
									? t("pages.colonias.ctaDescription")
									: t("pages.colonias.ctaClosedDescription")
							}
							primaryAction={{
								label: t("pages.colonias.ctaBtn"),
								to: "/inscricoes/colonias",
							}}
							variant={enrollmentsOpen ? "navy" : "light"}
							disabled={!enrollmentsOpen}
						/>
					</div>
				</section>
			)}

			{/* Photo Gallery */}
			<PhotoGallery
				title={t("pages.colonias.galleryTitle")}
				subtitle={t("pages.colonias.gallerySubtitle")}
				images={galleryImages}
				columns={3}
			/>
		</div>
	);
}
