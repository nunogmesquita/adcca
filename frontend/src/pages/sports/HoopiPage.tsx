import { CTABlock, PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function HoopiPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca2.jpeg"
				title={t("pages.hoopi.title")}
				subtitle={t("pages.hoopi.subtitle")}
				overlay="dark"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.hoopi.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
						<ul className="ml-5 list-disc space-y-1 text-sm text-text">
							{pt.pages.hoopi.activities.map((item) => (
								<li key={item}>{item}</li>
							))}
						</ul>
					</div>
				</div>
			</section>

			<section className="pb-16">
				<div className="container max-w-xl">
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
