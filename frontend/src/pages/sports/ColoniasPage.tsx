import { fetchOpenColoniasEditions } from "@/api/colonias";
import { PageHero, PhotoGallery } from "@/components/ui";
import { ProgramEnrollment } from "@/features/programs/ProgramEnrollment";
import { ProgramOverview } from "@/features/programs/ProgramOverview";
import { useEditionsOpen } from "@/features/programs/useEditionsOpen";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

const galleryImages = Array.from({ length: 15 }, (_, i) => ({
	src: `/images/colonias/colonias${i + 1}.jpg`,
	alt: t("pages.colonias.galleryAlt"),
}));

export function ColoniasPage() {
	usePageMeta({ title: t("pages.colonias.title"), description: t("pages.colonias.subtitle") });
	const open = useEditionsOpen(fetchOpenColoniasEditions);

	return (
		<div>
			<PageHero
				image="/images/colonias/colonias1.jpg"
				title={t("pages.colonias.title")}
				subtitle={t("pages.colonias.subtitle")}
			/>
			<ProgramOverview
				paragraphs={pt.pages.colonias.description}
				highlights={{
					title: t("pages.colonias.highlightsTitle"),
					items: pt.pages.colonias.highlights,
				}}
				outro={pt.pages.colonias.outro}
			/>
			<ProgramEnrollment
				open={open}
				enrollTo="/inscricoes/colonias"
				openTitle={t("pages.colonias.ctaTitle")}
				openDescription={t("pages.colonias.ctaDescription")}
				closedTitle={t("pages.colonias.ctaClosedTitle")}
				closedDescription={t("pages.colonias.ctaClosedDescription")}
				whatsAppMessage={t("pages.colonias.whatsAppMessage")}
			/>
			<PhotoGallery
				title={t("pages.colonias.galleryTitle")}
				subtitle={t("pages.colonias.gallerySubtitle")}
				images={galleryImages}
				columns={3}
			/>
		</div>
	);
}
