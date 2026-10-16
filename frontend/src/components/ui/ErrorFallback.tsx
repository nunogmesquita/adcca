import { t } from "@/i18n";
import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";
import { CourtLines } from "./CourtLines";

interface ErrorFallbackProps {
	/** Reloading is the fix for the most common crash, a stale script after a deploy. */
	onReload?: () => void;
}

/** Full-page notice shown when a page crashes; the visual sibling of the 404 page. */
export function ErrorFallback({
	onReload = () => window.location.reload(),
}: Readonly<ErrorFallbackProps>) {
	return (
		<section
			role="alert"
			className="relative isolate flex min-h-[70svh] items-center overflow-hidden bg-navy"
		>
			<CourtLines className="pointer-events-none absolute inset-0 -z-10 m-auto w-[min(1100px,140%)] text-white/10" />
			<div className="container py-20">
				<p className="text-label inline-flex items-center gap-2 text-white/80">
					<span className="h-2.5 w-2.5 bg-secondary" aria-hidden="true" />
					{t("components.errorBoundary.label")}
				</p>
				<h1 className="text-display mt-4 text-white">{t("components.errorBoundary.title")}</h1>
				<p className="text-body-lg mt-4 max-w-md text-white/80">
					{t("components.errorBoundary.message")}
				</p>
				<div className="mt-8 flex flex-col gap-3 sm:flex-row">
					<Button size="lg" onClick={onReload}>
						{t("components.errorBoundary.reload")}
					</Button>
					<ButtonLink to="/" variant="inverse" size="lg">
						{t("components.errorBoundary.backHome")}
					</ButtonLink>
				</div>
			</div>
		</section>
	);
}
