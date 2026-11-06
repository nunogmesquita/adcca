import { ContactForm } from "@/components/ContactForm";
import { PageHero, PhotoGallery, Section } from "@/components/ui";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";
import { telUrl } from "@/utils/contactLinks";

const FACILITY_PHOTOS = [
	{ src: "/images/pavilhao/pavilhao1.jpg", alt: pt.pages.contacts.facilitiesAltPavilhao },
	{ src: "/images/pavilhao/pavilhao2.jpg", alt: pt.pages.contacts.facilitiesAltInterior },
	{ src: "/images/pavilhao/pavilhao3.jpg", alt: pt.pages.contacts.facilitiesAltVista },
];

export function ContactsPage() {
	usePageMeta({ title: t("pages.contacts.title"), description: t("pages.contacts.subtitle") });
	const { contacts } = pt.pages;
	return (
		<div>
			<PageHero
				image="/images/pavilhao/pavilhao2.jpg"
				title={t("pages.contacts.title")}
				subtitle={t("pages.contacts.subtitle")}
			/>

			<ContactForm />

			<Section title={t("pages.contacts.locationsTitle")} titleStyle="plain">
				<ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
					<li>
						<LocationCard
							title={t("pages.contacts.activityLocation")}
							description={t("pages.contacts.activityLocationDesc")}
							mapSrc={contacts.activityMapUrl}
							mapQuery="Colégio das Caldinhas"
							address={contacts.activityAddress}
						/>
					</li>
					<li>
						<LocationCard
							title={t("pages.contacts.headquarters")}
							description={t("pages.contacts.headquartersDesc")}
							mapSrc={contacts.headquartersMapUrl}
							mapQuery="Rua Adriano Pinto Basto 161, 4760-901 Vila Nova de Famalicão"
							address={contacts.headquartersAddress}
						/>
					</li>
				</ul>
				<p className="text-body-md mt-6 flex flex-wrap gap-x-6 gap-y-2 text-on-surface-variant">
					<a
						href={telUrl(contacts.phone1)}
						className="inline-flex min-h-11 items-center gap-2 hover:text-primary"
					>
						<span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
							smartphone
						</span>
						{contacts.phone1}
					</a>
					<a
						href={telUrl(contacts.phone2)}
						className="inline-flex min-h-11 items-center gap-2 hover:text-primary"
					>
						<span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
							call
						</span>
						{contacts.phone2}
					</a>
					<a
						href={`mailto:${contacts.email}`}
						className="inline-flex min-h-11 items-center gap-2 hover:text-primary"
					>
						<span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
							mail
						</span>
						{contacts.email}
					</a>
				</p>
			</Section>

			<PhotoGallery
				title={t("pages.contacts.facilitiesTitle")}
				images={FACILITY_PHOTOS}
				columns={3}
			/>
		</div>
	);
}

function LocationCard({
	title,
	description,
	mapSrc,
	mapQuery,
	address,
}: Readonly<{
	title: string;
	description: string;
	mapSrc: string;
	mapQuery: string;
	address: string;
}>) {
	const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
	return (
		<article className="flex h-full flex-col border border-outline bg-surface">
			<iframe
				src={mapSrc}
				title={t("pages.contacts.mapTitle", { place: title })}
				loading="lazy"
				className="aspect-[16/9] w-full border-0"
			/>
			<div className="flex flex-1 flex-col gap-2 p-6">
				<h3 className="text-headline-sm text-on-surface">{title}</h3>
				<p className="text-body-sm text-text-muted">{description}</p>
				<p className="text-body-md text-on-surface">{address}</p>
				<a
					href={mapsUrl}
					target="_blank"
					rel="noopener noreferrer"
					className="text-label mt-auto inline-flex min-h-11 items-center gap-1 self-start text-primary hover:underline"
				>
					{t("pages.contacts.directions")}
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						open_in_new
					</span>
				</a>
			</div>
		</article>
	);
}
