import { useId, useRef, useState } from "react";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { Badge } from "./Badge";
import { buttonClasses } from "./buttonStyles";
import { ICONS, Icon } from "./Icon";
import { MenuPopover } from "./MenuPopover";
import { type StatusTone, TONE_BADGE } from "./status";

export interface StatusOption<S extends string> {
	readonly value: S;
	readonly label: string;
	readonly tone: StatusTone;
}

interface StatusMenuButtonProps<S extends string> {
	/** What the status is of, in short: "EMD". */
	readonly label: string;
	/** The menu's title, in full: "Exame médico-desportivo". */
	readonly title: string;
	readonly options: readonly StatusOption<S>[];
	readonly value: S;
	/** Called with another state than the current one. */
	readonly onPick: (value: S) => void;
	/** Two lines, the state under the label, sharing a phone's row in equal parts. */
	readonly stacked?: boolean;
}

const TONE_TEXT: Record<StatusTone, string> = {
	success: "text-status-success-text",
	warning: "text-status-warning-text",
	danger: "text-status-danger-text",
	neutral: "text-text-light",
};

/** A button that shows where something stands, and opens the list of its states to change it. */
export function StatusMenuButton<S extends string>({
	label,
	title,
	options,
	value,
	onPick,
	stacked = false,
}: StatusMenuButtonProps<S>) {
	const [open, setOpen] = useState(false);
	const isPhone = useIsPhone();
	const menuId = useId();
	const triggerRef = useRef<HTMLButtonElement>(null);
	const current = options.find((option) => option.value === value);

	function pick(picked: S) {
		setOpen(false);
		triggerRef.current?.focus();
		if (picked !== value) onPick(picked);
	}

	return (
		<div className={stacked ? "relative min-w-0 flex-1" : "relative"}>
			<button
				ref={triggerRef}
				type="button"
				onClick={() => setOpen((o) => !o)}
				aria-expanded={open}
				aria-controls={open ? menuId : undefined}
				className={buttonClasses("outline", "sm", stacked ? "w-full py-2.5" : "whitespace-nowrap")}
			>
				{stacked ? (
					<span className="flex min-w-0 flex-1 flex-col text-left">
						<span className="text-xs font-normal text-text-light">{label}</span>{" "}
						<span className={current && TONE_TEXT[current.tone]}>{current?.label}</span>
					</span>
				) : (
					<>
						{/* The space is for the button's name, read out as "EMD Por fazer". */}
						{label} {current && <Badge variant={TONE_BADGE[current.tone]}>{current.label}</Badge>}
					</>
				)}
				<Icon name={ICONS.expand} />
			</button>
			<MenuPopover open={open} onClose={() => setOpen(false)} title={title} align="left">
				<div id={menuId} className={isPhone ? "-mx-2" : "w-64"}>
					{!isPhone && (
						<p className="px-3 pt-2 pb-1.5 text-xs font-semibold text-text-light">{title}</p>
					)}
					<ul>
						{options.map((option) => {
							const chosen = option.value === value;
							return (
								<li key={option.value}>
									<button
										type="button"
										aria-pressed={chosen}
										onClick={() => pick(option.value)}
										className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3 text-left transition ${chosen ? "bg-bg-light" : "hover:bg-bg-light"}`}
									>
										<Badge variant={TONE_BADGE[option.tone]}>{option.label}</Badge>
										{chosen && <Icon name={ICONS.check} className="text-on-surface" />}
									</button>
								</li>
							);
						})}
					</ul>
				</div>
			</MenuPopover>
		</div>
	);
}
