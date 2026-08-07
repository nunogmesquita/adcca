import { PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

const pavilhaoPhotos = [
	{ src: "/images/pavilhao/pavilhao1.jpg", altKey: "facilitiesAltPavilhao" as const },
	{ src: "/images/pavilhao/pavilhao2.jpg", altKey: "facilitiesAltInterior" as const },
	{ src: "/images/pavilhao/pavilhao3.jpg", altKey: "facilitiesAltVista" as const },
];

export function ContactsPage() {
	return (
		<div>
			<PageHero
				image="/images/pavilhao/pavilhao2.jpg"
				title={t("pages.contacts.title")}
				subtitle={t("pages.contacts.subtitle")}
				label={t("pages.contacts.infoLabel")}
				overlay="navy"
			/>

			{/* Contact cards */}
			<section className="bg-surface py-20">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						<ContactCard
							title={t("pages.contacts.activityLocation")}
							mapSrc={pt.pages.contacts.activityMapUrl}
							address={pt.pages.contacts.activityAddress}
							email={pt.pages.contacts.email}
							phones={[pt.pages.contacts.phone1, pt.pages.contacts.phone2]}
						/>
						<ContactCard
							title={t("pages.contacts.headquarters")}
							mapSrc={pt.pages.contacts.headquartersMapUrl}
							address={pt.pages.contacts.headquartersAddress}
							email={pt.pages.contacts.email}
							phones={[pt.pages.contacts.phone1, pt.pages.contacts.phone2]}
						/>
					</div>
				</div>
			</section>

			{/* Facilities */}
			<section className="border-t border-outline bg-surface-dim py-20">
				<div className="container">
					<div className="mb-10 flex flex-col gap-2">
						<span className="text-label-caps text-primary">
							{t("pages.contacts.facilitiesLabel")}
						</span>
						<h2 className="text-headline-xl text-on-surface">
							{t("pages.contacts.facilitiesTitle")}
						</h2>
					</div>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
						{pavilhaoPhotos.map((photo) => (
							<div key={photo.src} className="group overflow-hidden border border-outline">
								<img
									src={photo.src}
									alt={pt.pages.contacts[photo.altKey]}
									loading="lazy"
									className="aspect-[4/3] h-auto w-full object-cover transition-transform duration-500 grayscale group-hover:scale-105 group-hover:grayscale-0"
								/>
							</div>
						))}
					</div>
				</div>
			</section>
		</div>
	);
}

function ContactCard({
	title,
	mapSrc,
	address,
	email,
	phones,
}: Readonly<{
	title: string;
	mapSrc: string;
	address: string;
	email: string;
	phones: string[];
}>) {
	return (
		<div className="border border-outline border-l-4 border-l-navy bg-surface p-6 transition hover:border-l-primary">
			<h3 className="text-label-caps mb-4 text-on-surface">{title}</h3>

			<div className="mb-5 h-56 overflow-hidden border border-outline">
				<iframe
					src={mapSrc}
					title={title}
					aria-label={title}
					loading="lazy"
					className="h-full w-full border-0"
				/>
			</div>

			<div className="space-y-3">
				<ContactRow icon="location_on" text={address} />
				<ContactRow icon="mail" text={email} href={`mailto:${email}`} />
				{phones.map((phone) => (
					<ContactRow key={phone} icon="call" text={phone} />
				))}
			</div>
		</div>
	);
}

function ContactRow({ icon, text, href }: Readonly<{ icon: string; text: string; href?: string }>) {
	const content = (
		<div className="flex items-start gap-3">
			<span className="material-symbols-outlined mt-0.5 text-[18px] text-primary">{icon}</span>
			<span className="text-body-md text-on-surface-variant">{text}</span>
		</div>
	);

	if (href) {
		return (
			<a href={href} className="block transition hover:text-primary">
				{content}
			</a>
		);
	}
	return content;
}
