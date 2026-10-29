import { type InputHTMLAttributes, useEffect, useState } from "react";

interface NumberInputProps
	extends Omit<
		InputHTMLAttributes<HTMLInputElement>,
		"type" | "value" | "onChange" | "min" | "max"
	> {
	value: number;
	/** Called with every valid number while typing, and with the clamped number on blur. */
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	/** Spinner step; whole units unless a field says otherwise. */
	step?: number;
}

/** "007" becomes "7"; a lone "0" and decimals such as "0.5" are kept. */
function withoutLeadingZeros(raw: string): string {
	return raw.replace(/^(-?)0+(?=\d)/, "$1");
}

/**
 * A number input for whole units. It keeps what is being typed as text, so typing 1 over a 0 shows
 * 1 and not 01, and an emptied field is allowed while editing. On blur an empty field goes back to
 * the last valid value, and a number outside min and max is clamped.
 */
export function NumberInput({
	value,
	onChange,
	min,
	max,
	step = 1,
	onBlur,
	...props
}: Readonly<NumberInputProps>) {
	const [draft, setDraft] = useState(String(value));

	// Follow the value when the parent changes it, for example after saving.
	useEffect(() => {
		setDraft((current) => (current !== "" && Number(current) === value ? current : String(value)));
	}, [value]);

	function clamp(n: number): number {
		const atLeastMin = min === undefined ? n : Math.max(min, n);
		return max === undefined ? atLeastMin : Math.min(max, atLeastMin);
	}

	return (
		<input
			{...props}
			type="number"
			min={min}
			max={max}
			step={step}
			value={draft}
			onChange={(e) => {
				const next = withoutLeadingZeros(e.target.value);
				setDraft(next);
				const parsed = Number(next);
				// The upper bound applies while typing, so Enter never submits more than max.
				if (next !== "" && Number.isFinite(parsed)) {
					onChange(max === undefined ? parsed : Math.min(max, parsed));
				}
			}}
			onBlur={(e) => {
				const parsed = Number(draft);
				if (draft === "" || !Number.isFinite(parsed)) {
					setDraft(String(value));
				} else {
					const clamped = clamp(parsed);
					setDraft(String(clamped));
					if (clamped !== parsed) onChange(clamped);
				}
				onBlur?.(e);
			}}
		/>
	);
}
