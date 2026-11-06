import { ButtonLink, CourtLines } from "@/components/ui";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";

export type PaymentResultVariant = "success" | "error" | "cancelled";

interface PaymentResultPageProps {
	variant: PaymentResultVariant;
}

/**
 * Where ifthenpay sends a parent after the MB WAY payment page: paid, failed or cancelled. The
 * success wording is careful: this page is only a redirect, and the payment is confirmed to us
 * separately, so the parent is told to expect the receipt by email.
 */
export function PaymentResultPage({ variant }: Readonly<PaymentResultPageProps>) {
	usePageMeta({ noindex: true });
	return (
		<section className="relative isolate flex min-h-[70svh] items-center overflow-hidden bg-navy">
			<CourtLines className="pointer-events-none absolute inset-0 -z-10 m-auto w-[min(1100px,140%)] text-white/10" />
			<div className="container py-20">
				<p className="text-label inline-flex items-center gap-2 text-white/80">
					<span className="h-2.5 w-2.5 bg-secondary" aria-hidden="true" />
					{t(`pages.paymentResult.${variant}.label`)}
				</p>
				<h1 className="text-display mt-4 text-white">
					{t(`pages.paymentResult.${variant}.title`)}
				</h1>
				<p className="text-body-lg mt-4 max-w-md text-white/80">
					{t(`pages.paymentResult.${variant}.message`)}
				</p>
				<div className="mt-8 flex flex-col gap-3 sm:flex-row">
					<ButtonLink to="/" size="lg">
						{t("pages.paymentResult.backHome")}
					</ButtonLink>
					{variant !== "success" && (
						<ButtonLink to="/contactos" variant="inverse" size="lg">
							{t("pages.paymentResult.contactUs")}
						</ButtonLink>
					)}
				</div>
			</div>
		</section>
	);
}
