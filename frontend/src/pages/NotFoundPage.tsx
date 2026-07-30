import { Link } from "react-router-dom";
import { t } from "@/i18n";

export function NotFoundPage() {
	return (
		<div className="container py-20 text-center">
			<h1 className="font-display text-7xl text-primary">{t("pages.notFound.title")}</h1>
			<p className="mt-3 text-lg text-text">{t("pages.notFound.message")}</p>
			<Link to="/" className="mt-6 inline-block font-semibold text-primary hover:opacity-70">
				{t("pages.notFound.backHome")}
			</Link>
		</div>
	);
}
