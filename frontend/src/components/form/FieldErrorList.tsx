import { t } from "@/i18n";

export interface FieldErrorItem {
	key: string;
	label: string;
	message: string;
	/** Takes the user to where the field is edited; no link when the field has no step. */
	onFix?: () => void;
}

interface FieldErrorListProps {
	items: FieldErrorItem[];
}

/** The fields a server-side validation rejected, each with its message and a way to fix it. */
export function FieldErrorList({ items }: Readonly<FieldErrorListProps>) {
	if (items.length === 0) return null;
	return (
		<ul className="mt-2 space-y-1">
			{items.map((item) => (
				<li key={item.key} className="flex flex-wrap items-baseline gap-x-2">
					<span>
						<strong>{item.label}</strong>: {item.message}
					</span>
					{item.onFix && (
						<button type="button" onClick={item.onFix} className="font-medium underline">
							{t("enrollment.stepSummary.fixField")}
						</button>
					)}
				</li>
			))}
		</ul>
	);
}
