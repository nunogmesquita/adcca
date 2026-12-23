import type { KeyboardEvent } from "react";

type ToggleSwitchSize = "sm" | "md";

interface ToggleSwitchProps {
	checked: boolean;
	onChange: (checked: boolean) => void;
	size?: ToggleSwitchSize;
	"aria-label": string;
	disabled?: boolean;
	className?: string;
}

const trackSize: Record<ToggleSwitchSize, string> = {
	sm: "h-5 w-9",
	md: "h-6 w-11",
};

const knobSize: Record<ToggleSwitchSize, string> = {
	sm: "h-3.5 w-3.5",
	md: "h-4.5 w-4.5",
};

const knobTranslate: Record<ToggleSwitchSize, string> = {
	sm: "translate-x-4",
	md: "translate-x-5",
};

export function ToggleSwitch({
	checked,
	onChange,
	size = "sm",
	"aria-label": ariaLabel,
	disabled = false,
	className = "",
}: Readonly<ToggleSwitchProps>) {
	function handleKeyDown(e: KeyboardEvent) {
		if (disabled) return;
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			onChange(!checked);
		}
	}

	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			aria-label={ariaLabel}
			disabled={disabled}
			onClick={() => !disabled && onChange(!checked)}
			onKeyDown={handleKeyDown}
			className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${trackSize[size]} ${
				checked ? "bg-navy-fill in-[.public-site]:bg-primary" : "bg-surface-container-high"
			} ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}
		>
			<span
				className={`inline-block rounded-full bg-surface shadow-sm transition-transform duration-200 ${knobSize[size]} ${
					checked ? knobTranslate[size] : "translate-x-0.5"
				}`}
			/>
		</button>
	);
}
