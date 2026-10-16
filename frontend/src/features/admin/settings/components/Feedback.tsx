export function Feedback({ ok, text }: Readonly<{ ok: boolean; text: string }>) {
	return (
		<div
			className={`rounded-lg border p-3 text-xs ${ok ? "border-status-success-text/30 bg-status-success-bg text-status-success-text" : "border-status-danger-text/30 bg-status-danger-bg text-status-danger-text"}`}
		>
			{text}
		</div>
	);
}
