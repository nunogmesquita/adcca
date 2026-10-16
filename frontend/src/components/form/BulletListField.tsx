import { useId } from "react";
import { t } from "@/i18n";

const TASK_MAX = 200;

interface BulletListFieldProps {
	/** What the tasks are for; read by screen readers, e.g. "Rui · Intervalo". */
	readonly label: string;
	readonly value: readonly string[];
	readonly onChange: (value: string[]) => void;
	readonly maxItems?: number;
}

/** A short list of one-line tasks: type in a row, add another, remove one. */
export function BulletListField({ label, value, onChange, maxItems = 20 }: BulletListFieldProps) {
	const groupId = useId();

	const setAt = (index: number, text: string) =>
		onChange(value.map((item, i) => (i === index ? text : item)));

	return (
		<fieldset className="m-0 min-w-0 space-y-1.5 border-0 p-0">
			<legend className="sr-only">{label}</legend>
			{value.map((item, index) => (
				// Rows have no identity of their own and only change in place or at the end.
				// biome-ignore lint/suspicious/noArrayIndexKey: see above
				<div key={`${groupId}-${index}`} className="flex items-center gap-1.5">
					<span className="text-text-muted" aria-hidden="true">
						•
					</span>
					<input
						type="text"
						value={item}
						maxLength={TASK_MAX}
						onChange={(e) => setAt(index, e.target.value)}
						aria-label={`${label}: ${t("coach.functions.taskPlaceholder")} ${index + 1}`}
						className="min-h-10 min-w-0 flex-1 rounded border border-border bg-surface px-2 text-sm text-on-surface focus:border-primary focus:outline-none"
					/>
					<button
						type="button"
						onClick={() => onChange(value.filter((_, i) => i !== index))}
						aria-label={`${t("coach.functions.removeTask")}: ${item || index + 1}`}
						className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition hover:text-status-danger-text"
					>
						<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
							close
						</span>
					</button>
				</div>
			))}
			{value.length < maxItems && (
				<button
					type="button"
					onClick={() => onChange([...value, ""])}
					className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded px-1 text-sm font-medium text-primary transition hover:underline"
				>
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						add
					</span>
					{t("coach.functions.addTask")}
				</button>
			)}
		</fieldset>
	);
}
