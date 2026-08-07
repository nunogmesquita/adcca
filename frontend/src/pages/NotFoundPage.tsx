import { Link } from "react-router";
import { t } from "@/i18n";

export function NotFoundPage() {
	return (
		<div className="relative flex min-h-[70vh] items-center justify-center overflow-hidden bg-navy">
			{/* Background decorative 404 */}
			<span
				aria-hidden="true"
				className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 select-none font-display text-[280px] leading-none text-white/[0.04] md:text-[420px]"
			>
				404
			</span>

			<div className="container relative z-10 py-24 text-center">
				<h1 className="font-display text-[72px] leading-none text-white md:text-[120px]">
					{t("pages.notFound.title")}
				</h1>
				<p className="text-body-lg mx-auto mt-6 max-w-md text-white/60">
					{t("pages.notFound.message")}
				</p>
				<Link
					to="/"
					className="mt-10 inline-flex items-center gap-2 bg-primary px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-primary-dark"
				>
					<span className="material-symbols-outlined text-[18px]">home</span>
					{t("pages.notFound.backHome")}
				</Link>
			</div>
		</div>
	);
}
