import type { ComponentProps } from "react";
import { Button } from "./Button";

interface AddButtonProps extends Omit<ComponentProps<typeof Button>, "children" | "size"> {
	/** What it adds; the button only shows a plus, so this is its accessible name. */
	label: string;
}

/** A square "+" as tall as the form field beside it. */
export function AddButton({ label, ...props }: Readonly<AddButtonProps>) {
	return (
		<Button size="icon" aria-label={label} title={label} {...props}>
			<span className="material-symbols-outlined text-[24px]" aria-hidden="true">
				add
			</span>
		</Button>
	);
}
