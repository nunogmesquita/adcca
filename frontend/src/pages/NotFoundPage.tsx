import { ButtonLink, CourtLines } from "@/components/ui";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";

export function NotFoundPage() {
	usePageMeta({ title: t("pages.notFound.title"), noindex: true });
	return (
		<section className="relative isolate flex min-h-[70svh] items-center overflow-hidden bg-navy">
			<CourtLines className="pointer-events-none absolute inset-0 -z-10 m-auto w-[min(1100px,140%)] text-white/10" />
			<div className="container py-20">
				<p className="text-label inline-flex items-center gap-2 text-white/80">
					<span className="h-2.5 w-2.5 bg-secondary" aria-hidden="true" />
					{t("pages.notFound.label")}
				</p>
				<h1 className="text-display mt-4 text-white">{t("pages.notFound.title")}</h1>
				<p className="text-body-lg mt-4 max-w-md text-white/80">{t("pages.notFound.message")}</p>
				<div className="mt-8 flex flex-col gap-3 sm:flex-row">
					<ButtonLink to="/" size="lg">
						{t("pages.notFound.backHome")}
					</ButtonLink>
					<ButtonLink to="/horarios" variant="inverse" size="lg">
						{t("navigation.schedules")}
					</ButtonLink>
					<ButtonLink to="/contactos" variant="inverse" size="lg">
						{t("navigation.contacts")}
					</ButtonLink>
				</div>
			</div>
		</section>
	);
}
