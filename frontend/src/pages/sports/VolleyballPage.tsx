import { Link } from "react-router";
import { CTABlock } from "@/components/ui";
import { pt, t } from "@/i18n";

export function VolleyballPage() {
	return (
		<div>
			{/* Hero */}
			<section className="relative flex min-h-[60vh] items-end overflow-hidden bg-navy pb-20">
				<div className="absolute inset-0 z-0">
					<img
						src="/images/pavilhao/pavilhao1.jpg"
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
								{t("pages.volleyball.heroCategory")}
							</span>
						</div>
						<h1 className="text-display-mobile lg:text-display-lg text-white">
							{t("pages.volleyball.title")}
						</h1>
						<p className="text-body-lg max-w-xl text-white/80">{t("pages.volleyball.subtitle")}</p>
					</div>
				</div>
			</section>

			{/* Description */}
			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl">
						<div className="mb-6 flex items-center gap-2">
							<span className="material-symbols-outlined text-primary">location_on</span>
							<span className="text-label-caps text-on-surface">
								{t("pages.volleyball.location")}
							</span>
						</div>
						<div className="space-y-4">
							{pt.pages.volleyball.description.map((paragraph) => (
								<p key={paragraph} className="text-body-lg text-on-surface-variant">
									{paragraph}
								</p>
							))}
						</div>
						<Link
							to="/horarios"
							className="mt-8 inline-flex items-center justify-between bg-navy px-6 py-4 text-white transition hover:bg-primary"
						>
							<span className="text-label-caps">{t("pages.volleyball.viewSchedules")}</span>
							<span className="material-symbols-outlined ml-4">arrow_forward</span>
						</Link>
					</div>
				</div>
			</section>

			{/* CTA */}
			<section className="bg-surface-dim py-20">
				<div className="container max-w-2xl">
					<CTABlock
						title={t("pages.volleyball.ctaTitle")}
						description={t("pages.volleyball.ctaDescription")}
						primaryAction={{ label: t("pages.volleyball.ctaBtn"), to: "/horarios" }}
					/>
				</div>
			</section>
		</div>
	);
}
