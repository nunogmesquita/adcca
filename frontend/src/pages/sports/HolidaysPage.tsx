import { pt, t } from "@/i18n";

export function HolidaysPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/ferias.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("pages.holidays.title")}
					</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						{t("pages.holidays.subtitle")}
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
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
