import { PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function BirthdaysPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca7.jpeg"
				title={t("pages.birthdays.title")}
				subtitle={t("pages.birthdays.subtitle")}
				overlay="dark"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.birthdays.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
						<ul className="ml-5 list-disc space-y-1 text-sm text-text">
							{pt.pages.birthdays.highlights.map((item) => (
								<li key={item}>{item}</li>
							))}
						</ul>
						<p className="text-sm leading-relaxed text-text">{pt.pages.birthdays.outro}</p>
					</div>
				</div>
			</section>
		</div>
	);
}
