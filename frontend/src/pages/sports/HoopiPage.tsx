import { Link } from "react-router";
import { CTABlock, PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function HoopiPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca2.jpeg"
				title={t("pages.hoopi.title")}
				subtitle={t("pages.hoopi.subtitle")}
				label={t("pages.hoopi.heroCategory")}
			/>

			{/* Description */}
			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl">
						<div className="space-y-4">
							{pt.pages.hoopi.description.map((paragraph) => (
								<p key={paragraph} className="text-body-lg text-on-surface-variant text-justify">
									{paragraph}
								</p>
							))}
						</div>

						{/* Activities list */}
						<div className="mt-8 border border-outline bg-surface-dim p-6">
							<h3 className="text-label-caps mb-4 text-on-surface">
								{t("pages.hoopi.activitiesTitle")}
							</h3>
							<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
								{pt.pages.hoopi.activities.map((item) => (
									<li
										key={item}
										className="flex items-center gap-2 text-body-md text-on-surface-variant"
									>
										<span className="material-symbols-outlined text-[16px] text-primary">
											check
										</span>
										{item}
									</li>
								))}
							</ul>
						</div>

						<Link
							to="/horarios"
							className="mt-8 inline-flex items-center justify-between bg-navy px-6 py-4 text-white transition hover:bg-primary"
						>
							<span className="text-label-caps">{t("pages.hoopi.viewSchedules")}</span>
							<span className="material-symbols-outlined ml-4">arrow_forward</span>
						</Link>
					</div>
				</div>
			</section>

			{/* CTA */}
			<section className="bg-surface-dim py-20">
				<div className="container max-w-2xl">
					<CTABlock
						title={t("pages.hoopi.ctaTitle")}
						description={t("pages.hoopi.ctaDescription")}
						primaryAction={{ label: t("pages.hoopi.ctaBtn"), to: "/horarios" }}
					/>
				</div>
			</section>
		</div>
	);
}
