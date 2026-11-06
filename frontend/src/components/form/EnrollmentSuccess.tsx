import type { ReactNode } from "react";
import { t } from "@/i18n";

interface EnrollmentSuccessProps {
	title: string;
	subtitle?: string;
	onConclude: () => void;
	children?: ReactNode;
}

/**
 * Shared success/conclusion component for all enrollment flows.
 * Shows confirmation icon, title, email-sent message, optional children,
 * and a conclude button that navigates away.
 */
export function EnrollmentSuccess({
	title,
	subtitle,
	onConclude,
	children,
}: Readonly<EnrollmentSuccessProps>) {
	return (
		<div className="space-y-6">
			<div className="text-center space-y-3">
				<span
					className="material-symbols-outlined mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-status-success-bg text-[32px] text-status-success-text"
					aria-hidden="true"
				>
					check
				</span>
				<h2 className="text-headline-lg text-on-surface">{title}</h2>
				{subtitle && <p className="text-body-md text-on-surface-variant">{subtitle}</p>}
			</div>

			<div className="border border-status-success-text/30 bg-status-success-bg px-5 py-4 text-center">
				<p className="whitespace-pre-line text-sm text-status-success-text">
					{t("common.enrollmentSuccess.emailSent")}
				</p>
			</div>

			{children}

			<div className="text-center pt-2">
				<button
					type="button"
					onClick={onConclude}
					className="bg-primary px-8 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dark cursor-pointer"
				>
					{t("common.enrollmentSuccess.conclude")}
				</button>
			</div>
		</div>
	);
}
