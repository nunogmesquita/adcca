import { type KeyboardEvent, type ReactNode, useRef } from "react";

export interface TabItem<T extends string> {
	readonly id: T;
	readonly label: string;
	/** Shown small after the label, e.g. how many rows the tab holds. */
	readonly count?: number;
}

interface TabsProps<T extends string> {
	readonly tabs: readonly TabItem<T>[];
	readonly value: T;
	readonly onChange: (id: T) => void;
	/** Names the tab list for screen readers. */
	readonly label: string;
	/** Prefix for the tab and panel ids, so several tab sets can share a page. */
	readonly idPrefix: string;
	readonly children: ReactNode;
}

/** The id of the tab button and of its panel, for callers wiring extra labelling. */
export const tabId = (prefix: string, id: string) => `${prefix}-tab-${id}`;
export const panelId = (prefix: string, id: string) => `${prefix}-panel-${id}`;

/** Underlined tabs with arrow-key navigation; `children` is the selected tab's content. */
export function Tabs<T extends string>({
	tabs,
	value,
	onChange,
	label,
	idPrefix,
	children,
}: Readonly<TabsProps<T>>) {
	const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

	function move(event: KeyboardEvent, from: number) {
		const last = tabs.length - 1;
		const next =
			event.key === "ArrowRight"
				? (from + 1) % tabs.length
				: event.key === "ArrowLeft"
					? (from - 1 + tabs.length) % tabs.length
					: event.key === "Home"
						? 0
						: event.key === "End"
							? last
							: null;
		const target = next === null ? undefined : tabs[next];
		if (!target) return;
		event.preventDefault();
		onChange(target.id);
		buttons.current[target.id]?.focus();
	}

	return (
		<div>
			<div
				role="tablist"
				aria-label={label}
				className="flex gap-1 overflow-x-auto border-b border-outline-variant"
			>
				{tabs.map((tab, index) => {
					const selected = tab.id === value;
					return (
						<button
							key={tab.id}
							ref={(node) => {
								buttons.current[tab.id] = node;
							}}
							type="button"
							role="tab"
							id={tabId(idPrefix, tab.id)}
							aria-selected={selected}
							aria-controls={panelId(idPrefix, tab.id)}
							tabIndex={selected ? 0 : -1}
							onClick={() => onChange(tab.id)}
							onKeyDown={(event) => move(event, index)}
							className={`-mb-px min-h-11 shrink-0 cursor-pointer border-b-[3px] px-4 text-base transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy-ink motion-reduce:transition-none ${
								selected
									? "border-primary font-semibold text-navy-ink"
									: "border-transparent text-text-muted hover:text-navy-ink"
							}`}
						>
							{tab.label}
							{tab.count !== undefined && (
								<span className="ml-2 text-sm font-normal text-text-muted">{tab.count}</span>
							)}
						</button>
					);
				})}
			</div>
			<div
				role="tabpanel"
				id={panelId(idPrefix, value)}
				aria-labelledby={tabId(idPrefix, value)}
				tabIndex={-1}
			>
				{children}
			</div>
		</div>
	);
}
