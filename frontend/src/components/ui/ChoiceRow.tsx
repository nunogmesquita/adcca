import type { ReactNode } from "react";
import { Link } from "react-router";

interface ChoiceRowProps {
	readonly to: string;
	readonly title: string;
	readonly description: ReactNode;
	/** What happens on click, e.g. "Renovar inscrição". On phones it is read out, not shown. */
	readonly action: string;
	/** "primary" singles out the option most people want. */
	readonly tone?: "default" | "primary";
}

const ACTION_TONES = {
	default: "bg-navy group-hover:bg-navy-light",
	primary: "bg-primary group-hover:bg-primary-dark",
} as const;

/**
 * One answer to a question: a whole row that is one link, with the answer on the left and a solid
 * button on the right. Phones shrink the button to a square so the rows stay short.
 */
export function ChoiceRow({ to, title, description, action, tone = "default" }: ChoiceRowProps) {
	return (
		<Link
			to={to}
			className="group flex items-center gap-3 border border-outline bg-surface py-3.5 pr-3 pl-4 text-left hyphens-none transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:gap-8 md:py-5 md:pr-5 md:pl-6"
		>
			<span className="flex min-w-0 flex-1 flex-col gap-0.5">
				<span className="font-display text-[26px] font-extrabold leading-tight text-on-surface md:text-3xl">
					{title}
				</span>
				<span className="text-body-sm text-on-surface-variant md:text-[15px]">{description}</span>
			</span>
			<span
				className={`flex h-11 w-11 shrink-0 items-center justify-center font-semibold text-white transition md:h-13 md:w-48 ${ACTION_TONES[tone]}`}
			>
				<span className="sr-only md:not-sr-only">{action}</span>
				<span className="material-symbols-outlined text-2xl md:hidden" aria-hidden="true">
					chevron_right
				</span>
			</span>
		</Link>
	);
}
