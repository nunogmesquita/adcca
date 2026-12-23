import { type Ref, useId } from "react";
import { Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";

interface SearchFieldProps {
	readonly value: string;
	readonly onChange: (value: string) => void;
	/** What it searches, for screen readers ("Pesquisar jogadas"). */
	readonly label: string;
	/** "Pesquisar por nome": what can be typed. */
	readonly placeholder?: string;
	/** Shows the label above the box, beside other labelled fields. */
	readonly showLabel?: boolean;
	readonly id?: string;
	readonly autoFocus?: boolean;
	readonly disabled?: boolean;
	readonly className?: string;
	/** Marks the label with an asterisk; the form itself checks that something was picked. */
	readonly required?: boolean;
	/** The id of the text that says what is wrong. */
	readonly describedBy?: string;
	readonly inputRef?: Ref<HTMLInputElement>;
}

/** The one search box of the portals: a magnifier, square, as tall as a button. */
export function SearchField({
	value,
	onChange,
	label,
	placeholder = t("common.searchPlaceholder"),
	showLabel = false,
	required = false,
	describedBy,
	inputRef,
	id,
	autoFocus,
	disabled,
	className = "",
}: SearchFieldProps) {
	const ownId = useId();
	const inputId = id ?? ownId;
	return (
		<div className={`min-w-0 ${className}`.trim()}>
			<label
				htmlFor={inputId}
				className={showLabel ? "text-label mb-1 block text-on-surface-variant" : "sr-only"}
			>
				{label}
				{required && <span className="text-status-danger-text"> *</span>}
			</label>
			<div className="relative">
				<Icon
					name="search"
					size={20}
					className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
				/>
				<input
					id={inputId}
					type="search"
					value={value}
					onChange={(e) => onChange(e.target.value)}
					placeholder={placeholder}
					// biome-ignore lint/a11y/noAutofocus: only where the box is what the person just opened
					autoFocus={autoFocus}
					disabled={disabled}
					autoComplete="off"
					aria-describedby={describedBy}
					ref={inputRef}
					className="form-input form-input-search"
				/>
			</div>
		</div>
	);
}
