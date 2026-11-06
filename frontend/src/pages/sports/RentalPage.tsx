import { ContactForm } from "@/components/ContactForm";
import { PageHero, PhotoGallery } from "@/components/ui";
import { ProgramOverview } from "@/features/programs/ProgramOverview";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

const galleryImages = [
	{ src: "/images/pavilhao/pavilhao1.jpg", alt: t("pages.rental.galleryAlt") },
	{ src: "/images/pavilhao/pavilhao2.jpg", alt: t("pages.rental.galleryAlt") },
	{ src: "/images/pavilhao/pavilhao3.jpg", alt: t("pages.rental.galleryAlt") },
];

export function RentalPage() {
	usePageMeta({ title: t("pages.rental.title"), description: t("pages.rental.subtitle") });
	return (
		<div>
			<PageHero
				image="/images/pavilhao/pavilhao1.jpg"
				title={t("pages.rental.title")}
				subtitle={t("pages.rental.subtitle")}
			/>
			<ProgramOverview
				paragraphs={pt.pages.rental.description}
				highlights={{ title: t("pages.rental.highlightsTitle"), items: pt.pages.rental.highlights }}
				outro={pt.pages.rental.outro}
			/>
			<PhotoGallery
				title={pt.pages.rental.galleryTitle}
				subtitle={pt.pages.rental.gallerySubtitle}
				images={galleryImages}
				columns={3}
			/>
			<ContactForm
				subject={t("pages.rental.contactSubject")}
				translationPrefix="pages.rental"
				messageRequired
			/>
		</div>
	);
}
