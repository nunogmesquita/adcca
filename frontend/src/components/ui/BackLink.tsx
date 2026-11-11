import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ICONS, Icon } from "./Icon";

interface BackLinkProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
	children: ReactNode;
}

/**
 * Back action (arrow and label) above a page title. It has no horizontal padding, so its arrow lines up with the
 * left edge of the page content below it.
 */
export function BackLink({ children, className = "", ...props }: Readonly<BackLinkProps>) {
	return (
		<button
			type="button"
			className={`inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-text-muted transition hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${className}`.trim()}
			{...props}
		>
			<Icon name={ICONS.back} size={18} />
			{children}
		</button>
	);
}
