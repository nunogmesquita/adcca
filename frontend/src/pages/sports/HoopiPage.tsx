import { Link } from "react-router-dom";
import { pt, t } from "@/i18n";

export function HoopiPage() {
	return (
		<div>
			<section className="bg-primary bg-[url('/images/hoopi.svg')] bg-cover bg-center py-12 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("pages.hoopi.title")}
					</h1>
					<p className="mt-2 font-heading text-base text-white/80">{t("pages.hoopi.subtitle")}</p>
				</div>
			</section>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-3">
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

			<section className="pb-12">
				<div className="container">
					<div className="mx-auto max-w-xl rounded-xl border border-border bg-bg-light p-8 text-center">
						<h3 className="font-heading text-xl font-semibold text-gray-800">
							{t("pages.hoopi.ctaTitle")}
						</h3>
						<p className="mt-2 text-sm text-text-light">{t("pages.hoopi.ctaDescription")}</p>
						<Link
							to="/horarios"
							className="mt-5 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
						>
							{t("pages.hoopi.ctaBtn")}
						</Link>
					</div>
				</div>
			</section>
		</div>
	);
}
