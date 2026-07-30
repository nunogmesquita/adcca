import { t } from "@/i18n";

export function ContactsPage() {
	return (
		<div>
			<section className="bg-primary py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("pages.contacts.title")}
					</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						{t("pages.contacts.subtitle")}
					</p>
				</div>
			</section>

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
		<div className="rounded-xl border border-border bg-white p-6">
			<h3 className="mb-4 font-heading text-xl font-semibold text-primary">{title}</h3>
			<div className="mb-5 h-56 overflow-hidden rounded-lg border border-border">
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
