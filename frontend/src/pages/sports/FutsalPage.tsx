import { Link } from "react-router";
import { CTABlock } from "@/components/ui";
import { pt, t } from "@/i18n";

const futsalPhotos = [
	"/images/futsal/futsal2.jpeg",
	"/images/futsal/futsal3.jpeg",
	"/images/futsal/futsal4.jpeg",
	"/images/futsal/futsal6.jpeg",
	"/images/futsal/futsal7.jpeg",
	"/images/futsal/futsal8.jpeg",
];

export function FutsalPage() {
	return (
		<div>
			{/* Hero */}
			<section className="relative flex min-h-[60vh] items-end overflow-hidden bg-navy pb-20">
				<div className="absolute inset-0 z-0">
					<img
						src="/images/futsal/futsal1.jpeg"
						alt=""
						aria-hidden="true"
						className="h-full w-full object-cover opacity-40 mix-blend-luminosity"
					/>
					<div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/80 to-transparent" />
				</div>
				<div className="container relative z-10">
					<div className="flex max-w-3xl flex-col gap-4">
						<div className="flex items-center gap-4">
							<div className="h-[1px] w-12 bg-secondary" />
							<span className="text-label-caps text-secondary">
								{t("pages.futsal.heroCategory")}
							</span>
						</div>
						<h1 className="text-display-mobile lg:text-display-lg text-white">
							{t("pages.futsal.title")}
						</h1>
						<p className="text-body-lg max-w-xl text-white/80">{t("pages.futsal.subtitle")}</p>
					</div>
				</div>
			</section>

			{/* Description */}
			<section className="bg-surface py-20">
				<div className="container">
					<div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
						<div className="flex flex-col gap-6 lg:col-span-7">
							<div className="flex items-center gap-2">
								<span className="material-symbols-outlined text-primary">location_on</span>
								<span className="text-label-caps text-on-surface">
									{t("pages.futsal.location")}
								</span>
							</div>
							<div className="space-y-4">
								{pt.pages.futsal.description.map((paragraph) => (
									<p key={paragraph} className="text-body-lg text-on-surface-variant">
										{paragraph}
									</p>
								))}
							</div>
							<Link
								to="/horarios"
								className="mt-4 inline-flex items-center justify-between bg-navy px-6 py-4 text-white transition hover:bg-primary"
							>
								<span className="text-label-caps">{t("pages.futsal.viewSchedules")}</span>
								<span className="material-symbols-outlined ml-4">arrow_forward</span>
							</Link>
						</div>

						{/* Photo grid */}
						<div className="grid grid-cols-2 gap-3 lg:col-span-5">
							{futsalPhotos.slice(0, 4).map((src) => (
								<div
									key={src}
									className="group aspect-square overflow-hidden border border-outline"
								>
									<img
										src={src}
										alt="Futsal ADCCA"
										className="h-full w-full object-cover transition-transform duration-500 grayscale group-hover:scale-105 group-hover:grayscale-0"
									/>
								</div>
							))}
						</div>
					</div>
				</div>
			</section>

			{/* CTA */}
			<section className="bg-surface-dim py-20">
				<div className="container max-w-2xl">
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
