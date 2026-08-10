import { ContactForm } from "@/components/ContactForm";
import { PageHero, PhotoGallery } from "@/components/ui";
import { pt, t } from "@/i18n";

const galleryImages = [
	{ src: "/images/birthdays/birthdays1.jpg", alt: "Festa de aniversário 1" },
	{ src: "/images/birthdays/birthdays2.jpg", alt: "Festa de aniversário 2" },
	{ src: "/images/birthdays/birthdays3.jpg", alt: "Festa de aniversário 3" },
	{ src: "/images/birthdays/birthdays4.jpg", alt: "Festa de aniversário 4" },
	{ src: "/images/birthdays/birthdays5.jpg", alt: "Festa de aniversário 5" },
	{ src: "/images/birthdays/birthdays6.jpg", alt: "Festa de aniversário 6" },
];

export function BirthdaysPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca7.jpeg"
				title={t("pages.birthdays.title")}
				subtitle={t("pages.birthdays.subtitle")}
				label={t("pages.birthdays.heroLabel")}
			/>

			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.birthdays.description.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-on-surface-variant text-justify">
								{paragraph}
							</p>
						))}

						{/* Highlights */}
						<div className="mt-8 border border-outline bg-surface-dim p-6">
							<h3 className="text-label-caps mb-4 text-on-surface">
								{t("pages.birthdays.highlightsTitle")}
							</h3>
							<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
								{pt.pages.birthdays.highlights.map((item) => (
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

						<p className="text-body-md text-on-surface-variant">{pt.pages.birthdays.outro}</p>
					</div>
				</div>
			</section>

			<PhotoGallery
				title={pt.pages.birthdays.galleryTitle}
				subtitle={pt.pages.birthdays.gallerySubtitle}
				images={galleryImages}
				columns={3}
			/>

			<ContactForm subject="Festas de Aniversário" translationPrefix="pages.birthdays" />
		</div>
	);
}
