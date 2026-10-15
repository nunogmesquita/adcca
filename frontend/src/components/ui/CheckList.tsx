interface CheckListProps {
	readonly items: readonly string[];
	/** Two columns from small screens up; one column otherwise. */
	readonly columns?: 1 | 2;
	readonly className?: string;
}

/** A list of short facts or inclusions, each marked with a check. */
export function CheckList({ items, columns = 1, className = "" }: CheckListProps) {
	return (
		<ul
			className={`grid grid-cols-1 gap-x-6 gap-y-3 ${columns === 2 ? "sm:grid-cols-2" : ""} ${className}`}
		>
			{items.map((item) => (
				<li key={item} className="text-body-md flex items-start gap-2.5">
					<span
						className="material-symbols-outlined mt-0.5 text-[20px] text-primary"
						aria-hidden="true"
					>
						check
					</span>
					<span>{item}</span>
				</li>
			))}
		</ul>
	);
}
