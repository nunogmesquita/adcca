import type { ReactNode } from "react";
import { ButtonLink } from "./ButtonLink";
import type { ButtonSize, ButtonVariant } from "./buttonStyles";

export interface NextStepAction {
	readonly label: string;
	readonly to: string;
	readonly variant?: ButtonVariant;
	readonly size?: ButtonSize;
	readonly className?: string;
}

interface NextStepProps {
	readonly title: string;
	readonly description?: ReactNode;
	/** Main action first; leave empty to show only the message (e.g. enrolments closed). */
	readonly actions: readonly NextStepAction[];
	/** Short status shown above the title, e.g. "Inscrições abertas". */
	readonly status?: { readonly label: string; readonly tone: "open" | "closed" };
	/** Only the panel, without its own page band, for use inside a narrower column. */
	readonly bare?: boolean;
}

/**
 * What to do after reading a page: a left-aligned message with the page's own next actions.
 * Replaces the same centred navy banner that used to close every page.
 */
export function NextStep({ title, description, actions, status, bare = false }: NextStepProps) {
	const panel = (
		<div
			className={`flex flex-col gap-6 border-l-4 border-primary bg-surface-dim p-6 md:p-10 ${bare ? "" : "md:flex-row md:items-center md:justify-between"}`}
		>
			<div className="max-w-2xl">
				{status && (
					<p className="text-label mb-2 inline-flex items-center gap-2 text-on-surface-variant">
						<span
							className={`h-2.5 w-2.5 ${status.tone === "open" ? "bg-status-success-text" : "bg-outline"}`}
							aria-hidden="true"
						/>
						{status.label}
					</p>
				)}
				<h2 className="text-headline-lg text-on-surface">{title}</h2>
				{description && <p className="text-body-md mt-2 text-on-surface-variant">{description}</p>}
			</div>
			{actions.length > 0 && (
				<div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:justify-between">
					{actions.map((action, i) => (
						<ButtonLink
							key={action.to}
							to={action.to}
							size={action.size ?? "lg"}
							className={action.className}
							variant={action.variant ?? (i === 0 ? "primary" : "outline")}
						>
							{action.label}
						</ButtonLink>
					))}
				</div>
			)}
		</div>
	);

	if (bare) return panel;

	return (
		<section className="bg-surface py-12 md:py-16">
			<div className="container">{panel}</div>
		</section>
	);
}
