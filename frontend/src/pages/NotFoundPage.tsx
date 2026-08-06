import { Link } from "react-router";
import { t } from "@/i18n";

export function NotFoundPage() {
	return (
		<div className="flex min-h-[60vh] items-center justify-center bg-surface-dim">
			<div className="container py-24 text-center">
				<h1 className="font-display text-[120px] leading-none text-navy md:text-[180px]">
					404
				</h1>
				<p className="text-headline-xl mt-4 text-primary">
					{t("pages.notFound.title")}
				</p>
				<p className="text-body-lg mt-3 text-text-muted">
					{t("pages.notFound.message")}
				</p>
				<Link
					to="/"
					className="mt-8 inline-flex items-center gap-2 bg-primary px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-primary-dark"
				>
					<span className="material-symbols-outlined text-[18px]">home</span>
					{t("pages.notFound.backHome")}
				</Link>
			</div>
		</div>
	);
}
