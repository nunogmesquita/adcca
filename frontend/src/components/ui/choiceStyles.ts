/**
 * The one look of a choice in the portals: square, 44 px, navy when it is picked. Red stays for the
 * action that saves or creates. A choice of several also shows a tick, from its component.
 */
export function choiceClasses(picked: boolean, className = ""): string {
	const tone = picked
		? "border-navy-fill bg-navy-fill text-on-navy-fill"
		: "border-outline bg-surface text-on-surface hover:bg-surface-dim";
	return `min-h-11 cursor-pointer border px-3.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${tone} ${className}`.trim();
}
