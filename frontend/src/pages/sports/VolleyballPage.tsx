import { Link } from "react-router-dom";
import { pt, t } from "@/i18n";

export function VolleyballPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/voleibol.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("pages.volleyball.title")}
					</h1>
					<p className="mt-2 font-heading text-base text-white/80">
						{t("pages.volleyball.subtitle")}
					</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
						{pt.pages.volleyball.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			<section className="pb-12">
				<div className="container">
					<div className="mx-auto max-w-xl rounded-xl border border-border bg-bg-light p-8 text-center">
						<h3 className="font-heading text-xl font-semibold text-gray-800">
							{t("pages.volleyball.ctaTitle")}
						</h3>
						<p className="mt-2 text-sm text-text-light">{t("pages.volleyball.ctaDescription")}</p>
						<Link
							to="/horarios"
							className="mt-5 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
						>
							{t("pages.volleyball.ctaBtn")}
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
