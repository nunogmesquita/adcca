import { Icon } from "./Icon";

interface CheckListProps {
	readonly items: readonly string[];
	readonly className?: string;
}

/** A list of short facts or inclusions, each marked with a check. */
export function CheckList({ items, className = "" }: CheckListProps) {
	return (
		<ul className={`grid grid-cols-1 gap-3 ${className}`}>
			{items.map((item) => (
				<li key={item} className="text-body-md flex items-start gap-2.5">
					<Icon name="check" className="mt-0.5 text-primary" />
					<span>{item}</span>
				</li>
			))}
		</ul>
	);
}
