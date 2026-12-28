/** The round "i" of an InfoTip, for anything else that leads to an explanation. */
export function InfoMark({
	className = "border-navy text-navy dark:border-on-surface dark:text-on-surface",
}: {
	readonly className?: string;
}) {
	return (
		<span
			aria-hidden="true"
			className={`flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] font-display text-[13px] font-bold leading-none transition-colors ${className}`}
		>
			i
		</span>
	);
}
