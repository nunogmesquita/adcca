interface ChoiceButtonProps {
	readonly title: string;
	readonly description: string;
	readonly onClick: () => void;
	readonly disabled?: boolean;
}

/** One answer to a question that needs a decision here and now, as a large row to tap. */
export function ChoiceButton({ title, description, onClick, disabled = false }: ChoiceButtonProps) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			className="block min-h-16 w-full cursor-pointer border border-outline bg-surface px-3 py-2.5 text-left text-sm text-text-light transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
		>
			<span className="block font-semibold text-on-surface">{title}</span>
			{description}
		</button>
	);
}
