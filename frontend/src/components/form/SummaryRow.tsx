/** One line of a form's summary or a payment preview: the label on the left, the value on the right. */
export function SummaryRow({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="flex justify-between gap-4 text-sm">
			<span className="text-text-muted">{label}</span>
			<span className="font-medium tabular-nums text-on-surface">{value}</span>
		</div>
	);
}
