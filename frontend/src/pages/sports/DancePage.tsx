import { CTABlock, PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function DancePage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca5.jpeg"
				title={t("pages.dance.title")}
				subtitle={t("pages.dance.subtitle")}
				overlay="primary"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.dance.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			<section className="pb-16">
				<div className="container max-w-xl">
					<CTABlock
						title={t("pages.dance.ctaTitle")}
						description={t("pages.dance.ctaDescription")}
						primaryAction={{ label: t("pages.dance.ctaBtn"), to: "/horarios" }}
					/>
				</div>
			</section>
		</div>
	);
}
