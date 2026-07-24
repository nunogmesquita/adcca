export function Feedback({ ok, text }: Readonly<{ ok: boolean; text: string }>) {
	return (
		<div
			className={`rounded-lg border p-3 text-xs ${ok ? "border-green-300 bg-green-50 text-green-700" : "border-red-300 bg-red-50 text-red-700"}`}
		>
			{text}
		</div>
	);
}
