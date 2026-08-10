import type { ReactNode } from "react";

interface ToggleBtnProps {
	selected: boolean;
	onClick: () => void;
	children: ReactNode;
}

export function ToggleBtn({ selected, onClick, children }: Readonly<ToggleBtnProps>) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={`cursor-pointer rounded-lg border-2 px-5 py-2 text-sm font-medium transition ${selected ? "border-primary bg-primary/5 text-primary" : "border-border bg-white text-text-light hover:border-primary/50"}`}
		>
			{children}
		</button>
	);
}
