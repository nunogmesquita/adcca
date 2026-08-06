import { CTABlock, PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function VolleyballPage() {
	return (
		<div>
			<PageHero
				image="/images/pavilhao/pavilhao1.jpg"
				title={t("pages.volleyball.title")}
				subtitle={t("pages.volleyball.subtitle")}
				overlay="primary"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.volleyball.description.map((paragraph) => (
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
						title={t("pages.volleyball.ctaTitle")}
						description={t("pages.volleyball.ctaDescription")}
						primaryAction={{ label: t("pages.volleyball.ctaBtn"), to: "/horarios" }}
					/>
				</div>
			</section>
		</div>
	);
}
