import { PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function FeriasDesportivasPage() {
	return (
		<div>
			<PageHero
				image="/images/ferias-desportivas/ferias_desportivas2.jpeg"
				title={t("pages.holidays.title")}
				subtitle={t("pages.holidays.subtitle")}
				label={t("pages.holidays.heroLabel")}
			/>

			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.holidays.description.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-on-surface-variant text-justify">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>
		</div>
	);
}
