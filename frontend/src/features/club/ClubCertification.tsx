import { t } from "@/i18n";

/**
 * The club's FPF certification as a training entity, with its three stars: the official seal
 * beside a short line. It does not expire, so it carries no date.
 */
export function ClubCertification({ className = "" }: { readonly className?: string }) {
	return (
		<div
			className={`flex flex-col items-start gap-6 border border-border bg-surface p-5 sm:flex-row sm:items-center ${className}`}
		>
			<img
				src="/images/certificacao-fpf.webp"
				alt={t("club.certification.sealAlt")}
				width={1200}
				height={800}
				loading="lazy"
				className="h-auto w-full max-w-80 sm:max-w-96 shrink-0"
			/>
			<div className="flex flex-col gap-2">
				<p
					className="flex gap-1 text-secondary"
					role="img"
					aria-label={t("club.certification.stars")}
				>
					{[0, 1, 2].map((i) => (
						<svg
							key={i}
							width="28"
							height="28"
							viewBox="0 0 24 24"
							fill="currentColor"
							aria-hidden="true"
						>
							<path d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z" />
						</svg>
					))}
				</p>
				<p className="text-headline-sm text-on-surface">{t("club.certification.title")}</p>
				<p className="text-body-sm text-on-surface-variant">{t("club.certification.text")}</p>
			</div>
		</div>
	);
}
