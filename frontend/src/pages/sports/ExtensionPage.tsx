import { PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function ExtensionPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca6.jpeg"
				title={t("pages.extension.title")}
				subtitle={t("pages.extension.subtitle")}
				label={t("pages.extension.heroLabel")}
			/>

			<section className="bg-surface py-20">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.extension.description.map((paragraph) => (
							<p key={paragraph} className="text-body-lg text-on-surface-variant text-justify">
								{paragraph}
							</p>
						))}

						{/* Activities */}
						<div className="mt-8 border border-outline bg-surface-dim p-6">
							<h3 className="text-label-caps mb-4 text-on-surface">
								{t("pages.extension.activitiesTitle")}
							</h3>
							<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
								{pt.pages.extension.activities.map((item) => (
									<li
										key={item}
										className="text-body-md flex items-center gap-2 text-on-surface-variant"
									>
										<span className="material-symbols-outlined text-[16px] text-primary">
											check
										</span>
										{item}
									</li>
								))}
							</ul>
						</div>

						<p className="text-body-lg text-on-surface-variant text-justify">
							{pt.pages.extension.outro}
						</p>
					</div>
				</div>
			</section>
		</div>
	);
}
