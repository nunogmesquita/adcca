import { ContactForm } from "@/components/ContactForm";
import { PageHero, PhotoGallery } from "@/components/ui";
import { pt, t } from "@/i18n";

const galleryImages = [
	{ src: "/images/pavilhao/pavilhao1.jpg", alt: t("pages.rental.galleryAlt") },
	{ src: "/images/pavilhao/pavilhao2.jpg", alt: t("pages.rental.galleryAlt") },
	{ src: "/images/pavilhao/pavilhao3.jpg", alt: t("pages.rental.galleryAlt") },
];

export function RentalPage() {
	return (
		<div>
			<PageHero
				image="/images/pavilhao/pavilhao1.jpg"
				title={t("pages.rental.title")}
				subtitle={t("pages.rental.subtitle")}
				label={t("pages.rental.heroLabel")}
			/>

			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.rental.description.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-on-surface-variant text-justify">
								{paragraph}
							</p>
						))}

						{/* Highlights */}
						<div className="mt-8 border border-outline bg-surface-dim p-6">
							<h3 className="text-label-caps mb-4 text-on-surface">
								{t("pages.rental.highlightsTitle")}
							</h3>
							<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
								{pt.pages.rental.highlights.map((item) => (
									<li
										key={item}
										className="text-body-md flex items-center gap-2 text-on-surface-variant"
									>
										<span className="material-symbols-outlined text-[16px] text-primary">
											check
										</span>
										{item}
									</li>
								))}
							</ul>
						</div>

						<p className="text-body-md text-on-surface-variant">{pt.pages.rental.outro}</p>
					</div>
				</div>
			</section>

			<PhotoGallery
				title={pt.pages.rental.galleryTitle}
				subtitle={pt.pages.rental.gallerySubtitle}
				images={galleryImages}
				columns={3}
			/>

			<ContactForm
				subject={t("pages.rental.contactSubject")}
				translationPrefix="pages.rental"
				whatsAppMessage={t("pages.rental.whatsAppMessage")}
			/>
		</div>
	);
}
