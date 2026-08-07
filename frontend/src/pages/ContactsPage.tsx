import React from "react";
import { PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

const pavilhaoPhotos = [
	{ src: "/images/pavilhao/pavilhao1.jpg", altKey: "facilitiesAltPavilhao" as const },
	{ src: "/images/pavilhao/pavilhao2.jpg", altKey: "facilitiesAltInterior" as const },
	{ src: "/images/pavilhao/pavilhao3.jpg", altKey: "facilitiesAltVista" as const },
];

export function ContactsPage() {
	const [lightbox, setLightbox] = React.useState<string | null>(null);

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
							mapQuery="Colégio das Caldinhas"
							address={pt.pages.contacts.activityAddress}
							email={pt.pages.contacts.email}
							phones={[pt.pages.contacts.phone1, pt.pages.contacts.phone2]}
							whatsapp={pt.pages.contacts.phone1}
						/>
						<ContactCard
							title={t("pages.contacts.headquarters")}
							mapSrc={pt.pages.contacts.headquartersMapUrl}
							mapQuery="Rua Adriano Pinto Basto Famalicao"
							address={pt.pages.contacts.headquartersAddress}
							email={pt.pages.contacts.email}
							phones={[pt.pages.contacts.phone1, pt.pages.contacts.phone2]}
							whatsapp={pt.pages.contacts.phone1}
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
							<button
								key={photo.src}
								type="button"
								className="group cursor-zoom-in overflow-hidden border border-outline"
								onClick={() => setLightbox(photo.src)}
							>
								<img
									src={photo.src}
									alt={pt.pages.contacts[photo.altKey]}
									loading="lazy"
									className="aspect-[4/3] h-auto w-full object-cover transition-transform duration-500 grayscale group-hover:scale-105 group-hover:grayscale-0"
								/>
							</button>
						))}
					</div>
				</div>
			</section>

			{lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
		</div>
	);
}

function Lightbox({ src, onClose }: Readonly<{ src: string; onClose: () => void }>) {
	React.useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [onClose]);

	return (
		<button
			type="button"
			aria-label="Close"
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
			onClick={onClose}
		>
			<button
				type="button"
				aria-label="Image"
				className="cursor-default"
				onClick={(e) => e.stopPropagation()}
			>
				<img src={src} alt="" className="max-h-[90vh] max-w-[90vw] object-contain shadow-2xl" />
			</button>
		</button>
	);
}

function ContactCard({
	title,
	mapSrc,
	mapQuery,
	address,
	email,
	phones,
	whatsapp,
}: Readonly<{
	title: string;
	mapSrc: string;
	mapQuery: string;
	address: string;
	email: string;
	phones: string[];
	whatsapp?: string;
}>) {
	const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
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
				<ContactRow icon="location_on" text={address} href={mapsUrl} />
				<ContactRow icon="mail" text={email} href={`mailto:${email}`} />
				{phones.map((phone) => {
					const digits = phone.replace(/\D/g, "");
					return (
						<ContactRow
							key={phone}
							icon="call"
							text={phone}
							href={`tel:${digits}`}
							whatsapp={whatsapp === phone ? `https://wa.me/${digits}` : undefined}
						/>
					);
				})}
			</div>
		</div>
	);
}

function ContactRow({
	icon,
	text,
	href,
	whatsapp,
}: Readonly<{ icon: string; text: string; href?: string; whatsapp?: string }>) {
	const content = (
		<div className="flex items-center gap-3">
			<span className="material-symbols-outlined mt-0.5 text-[18px] text-primary">{icon}</span>
			<span className="text-body-md text-on-surface-variant">{text}</span>
			{whatsapp && (
				<a
					href={whatsapp}
					target="_blank"
					rel="noopener noreferrer"
					className="ml-auto text-[#25D366] transition hover:opacity-75"
					onClick={(e) => e.stopPropagation()}
				>
					<svg
						viewBox="0 0 24 24"
						fill="currentColor"
						className="h-[18px] w-[18px]"
						aria-label="WhatsApp"
						role="img"
					>
						<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
					</svg>
				</a>
			)}
		</div>
	);

	if (href) {
		return (
			<a
				href={href}
				target="_blank"
				rel="noopener noreferrer"
				className="block transition hover:text-primary"
			>
				{content}
			</a>
		);
	}
	return content;
}
