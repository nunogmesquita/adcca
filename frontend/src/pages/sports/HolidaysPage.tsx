import { PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function HolidaysPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca4.jpeg"
				title={t("pages.holidays.title")}
				subtitle={t("pages.holidays.subtitle")}
				overlay="primary"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.holidays.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>
		</div>
	);
}
