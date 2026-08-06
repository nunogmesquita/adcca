import { CTABlock, PageHero, PhotoGrid } from "@/components/ui";
import { pt, t } from "@/i18n";

const futsalPhotos = [
	{ src: "/images/futsal/futsal2.jpeg", alt: "Futsal ADCCA" },
	{ src: "/images/futsal/futsal3.jpeg", alt: "Futsal treino" },
	{ src: "/images/futsal/futsal4.jpeg", alt: "Futsal equipa" },
	{ src: "/images/futsal/futsal6.jpeg", alt: "Futsal jogo" },
	{ src: "/images/futsal/futsal7.jpeg", alt: "Futsal ação" },
	{ src: "/images/futsal/futsal8.jpeg", alt: "Futsal competição" },
];

export function FutsalPage() {
	return (
		<div>
			<PageHero
				image="/images/futsal/futsal1.jpeg"
				title={t("pages.futsal.title")}
				subtitle={t("pages.futsal.subtitle")}
				overlay="dark"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.futsal.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			<section className="pb-12">
				<div className="container">
					<h2 className="mb-6 text-center font-sport text-2xl font-bold uppercase tracking-tight text-navy">
						Galeria
					</h2>
					<PhotoGrid images={futsalPhotos} columns={3} />
				</div>
			</section>

			<section className="pb-16">
				<div className="container max-w-xl">
					<CTABlock
						title={t("pages.futsal.ctaTitle")}
						description={t("pages.futsal.ctaDescription")}
						primaryAction={{ label: t("pages.futsal.ctaBtn"), to: "/horarios" }}
					/>
				</div>
			</section>
		</div>
	);
}
