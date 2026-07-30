import { pt, t } from "@/i18n";

export function BirthdaysPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/festas.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("pages.birthdays.title")}
					</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						{t("pages.birthdays.subtitle")}
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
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
