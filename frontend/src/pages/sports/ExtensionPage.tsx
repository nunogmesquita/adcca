import { PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function ExtensionPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca6.jpeg"
				title={t("pages.extension.title")}
				subtitle={t("pages.extension.subtitle")}
				overlay="navy"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.extension.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
						<ul className="ml-5 list-disc space-y-1 text-sm text-text">
							{pt.pages.extension.activities.map((item) => (
								<li key={item}>{item}</li>
							))}
						</ul>
						<p className="text-sm leading-relaxed text-text">{pt.pages.extension.outro}</p>
					</div>
				</div>
			</section>
		</div>
	);
}
