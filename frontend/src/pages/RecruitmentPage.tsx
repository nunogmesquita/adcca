import { PageHero, Section } from "@/components/ui";
import { RecruitmentForm } from "@/features/recruitment/RecruitmentForm";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

export function RecruitmentPage() {
	usePageMeta({
		title: t("pages.recruitment.title"),
		description: t("pages.recruitment.subtitle"),
	});
	return (
		<div>
			<PageHero
				image="/images/equipa_tecnica.jpeg"
				title={t("pages.recruitment.title")}
				subtitle={t("pages.recruitment.subtitle")}
				height="short"
			/>

			<Section tone="dim">
				<div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-16">
					<div className="lg:col-span-5">
						<h2 className="text-headline-xl text-on-surface">
							{t("pages.recruitment.introTitle")}
						</h2>
						<p className="text-body-lg text-prose mt-3 max-w-[60ch] text-on-surface-variant">
							{t("pages.recruitment.intro")}
						</p>
					</div>

					<div className="lg:col-span-7 lg:row-span-2">
						<RecruitmentForm />
					</div>

					{/* After the form on phones, under the intro on wide screens. */}
					<div className="lg:col-span-5">
						<h2 className="text-headline-sm text-on-surface">
							{t("pages.recruitment.stepsTitle")}
						</h2>
						<ol className="mt-4 flex flex-col gap-4">
							{pt.pages.recruitment.steps.map((step, i) => (
								<li key={step} className="flex items-start gap-4">
									<span
										className="flex h-10 w-10 shrink-0 items-center justify-center bg-navy-fill font-display text-xl font-bold text-on-navy-fill"
										aria-hidden="true"
									>
										{i + 1}
									</span>
									<p className="text-body-md pt-2 text-on-surface">{step}</p>
								</li>
							))}
						</ol>
					</div>
				</div>
			</Section>
		</div>
	);
}
