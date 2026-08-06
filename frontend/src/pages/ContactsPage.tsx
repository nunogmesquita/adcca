import { PageHero, PhotoGrid, SectionDivider } from "@/components/ui";
import { t } from "@/i18n";

const pavilhaoPhotos = [
	{ src: "/images/pavilhao/pavilhao1.jpg", alt: "Pavilhão ADCCA" },
	{ src: "/images/pavilhao/pavilhao2.jpg", alt: "Pavilhão interior" },
	{ src: "/images/pavilhao/pavilhao3.jpg", alt: "Pavilhão vista" },
];

export function ContactsPage() {
	return (
		<div>
			<PageHero
				image="/images/pavilhao/pavilhao2.jpg"
				title={t("pages.contacts.title")}
				subtitle={t("pages.contacts.subtitle")}
				overlay="navy"
			/>

			<section className="py-12">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						<ContactCard
							title={t("pages.contacts.activityLocation")}
							mapSrc="https://maps.google.com/maps?q=Col%C3%A9gio%20das%20Caldinhas&t=m&z=15&output=embed&iwloc=near"
							address="Rua do Instituto Nun'Alvres, 54, 4780-035 Areias"
							email="info@adcca.pt"
							phones={["+351 915 448 873", "+351 252 830 900"]}
						/>
						<ContactCard
							title={t("pages.contacts.headquarters")}
							mapSrc="https://maps.google.com/maps?q=Rua%20Adriano%20Pinto%20Basto%20Famalicao&t=m&z=15&output=embed&iwloc=near"
							address="Rua Adriano Pinto Basto, 161 2.º Trás, 4760-901 V.N. Famalicão"
							email="info@adcca.pt"
							phones={["+351 915 448 873", "+351 252 830 900"]}
						/>
					</div>
				</div>
			</section>

			<SectionDivider topColor="white" bottomColor="light" direction="right" />

			{/* Facilities */}
			<section className="bg-bg-light py-12">
				<div className="container">
					<h2 className="mb-6 text-center font-sport text-2xl font-bold uppercase tracking-tight text-navy md:text-3xl">
						Nossas Instalações
					</h2>
					<PhotoGrid images={pavilhaoPhotos} columns={3} />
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
		<div className="rounded-2xl border border-border border-l-4 border-l-navy bg-white p-6 transition hover:shadow-md">
			<h3 className="mb-4 font-sport text-lg font-bold uppercase tracking-tight text-navy">
				{title}
			</h3>
			<div className="mb-5 h-56 overflow-hidden rounded-xl border border-border">
				<iframe
					src={mapSrc}
					title={title}
					aria-label={title}
					loading="lazy"
					className="h-full w-full border-0"
				/>
			</div>
			<div className="space-y-2 text-sm text-text">
				<div className="flex items-start gap-2">
					<span>📍</span>
					<span>{address}</span>
				</div>
				<div className="flex items-start gap-2">
					<span>✉️</span>
					<a href={`mailto:${email}`} className="font-medium text-primary hover:opacity-70">
						{email}
					</a>
				</div>
				{phones.map((phone) => (
					<div key={phone} className="flex items-start gap-2">
						<span>📞</span>
						<span>{phone}</span>
					</div>
				))}
			</div>
		</div>
	);
}
