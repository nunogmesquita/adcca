import { Link } from "react-router";
import { t } from "@/i18n";

export function NotFoundPage() {
	return (
		<div className="container py-24 text-center">
			<h1 className="font-sport text-6xl font-extrabold uppercase tracking-tight text-navy md:text-8xl">
				404
			</h1>
			<p className="mt-2 font-sport text-xl font-bold uppercase text-primary">
				{t("pages.notFound.title")}
			</p>
			<p className="mt-3 text-base text-text">{t("pages.notFound.message")}</p>
			<Link
				to="/"
				className="mt-6 inline-block rounded-lg bg-secondary px-7 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark hover:shadow-lg"
			>
				{t("pages.notFound.backHome")}
			</Link>
		</div>
	);
}
