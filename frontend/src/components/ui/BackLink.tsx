import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { ICONS, Icon } from "./Icon";

type BackLinkProps =
	| (Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
			readonly children: ReactNode;
			readonly to?: never;
	  })
	| {
			readonly children: ReactNode;
			/** A page to go back to; without it, the back action is the button's onClick. */
			readonly to: string;
			readonly className?: string;
	  };

const CLASSES =
	"inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-text-muted transition hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * Back action (arrow and label) above a page title, in every signed-in portal. It goes to a page
 * ([to]) or runs an action (onClick, e.g. navigate(-1)). It has no horizontal padding, so its arrow
 * lines up with the left edge of the page content below it. Public forms use BackButton instead.
 */
export function BackLink(props: Readonly<BackLinkProps>) {
	const content = (
		<>
			<Icon name={ICONS.back} size={18} />
			{props.children}
		</>
	);
	if (props.to !== undefined) {
		return (
			<Link to={props.to} className={`${CLASSES} ${props.className ?? ""}`.trim()}>
				{content}
			</Link>
		);
	}
	const { children: _children, className = "", ...rest } = props;
	return (
		<button type="button" className={`${CLASSES} ${className}`.trim()} {...rest}>
			{content}
		</button>
	);
}
