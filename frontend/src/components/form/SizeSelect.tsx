import { t } from "@/i18n";

interface SizeSelectProps {
	/** What it is the size of, as a screen reader says it. */
	readonly label: string;
	readonly sizes: readonly string[];
	/** Empty until a size is picked. */
	readonly value: string;
	readonly onChange: (size: string) => void;
	readonly className?: string;
}

/** Picks the size of an article in a row or a card, where there is no room for a label of its own. */
export function SizeSelect({
	label,
	sizes,
	value,
	onChange,
	className = "form-input",
}: SizeSelectProps) {
	return (
		<select
			value={value}
			onChange={(e) => onChange(e.target.value)}
			className={className}
			aria-label={label}
		>
			<option value="">{t("equipment.stepItems.sizePlaceholder")}</option>
			{sizes.map((size) => (
				<option key={size} value={size}>
					{size}
				</option>
			))}
		</select>
	);
}
