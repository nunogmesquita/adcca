import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { type ButtonSize, type ButtonVariant, buttonClasses } from "./buttonStyles";

interface ButtonLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
	/** App route ("/inscricoes"), external URL, mailto:/tel: link or a file under public/ */
	readonly to: string;
	readonly variant?: ButtonVariant;
	readonly size?: ButtonSize;
	/** For an app route: "path" resolves "../x" against the URL, as the router's Link does. */
	readonly relative?: "path" | "route";
	readonly children: ReactNode;
}

const EXTERNAL = /^(https?:|mailto:|tel:)/;
const FILE = /\.(pdf|docx?|xlsx?)$/i;

/**
 * A link that looks like a Button. App routes use the router; web URLs open in a new tab;
 * mailto:/tel: links and files under public/ are plain anchors.
 */
export function ButtonLink({
	to,
	variant = "primary",
	size = "md",
	className = "",
	relative,
	children,
	...rest
}: ButtonLinkProps) {
	const classes = buttonClasses(variant, size, className);

	if (EXTERNAL.test(to) || FILE.test(to)) {
		const newTab = /^https?:/.test(to) || FILE.test(to);
		return (
			<a
				href={to}
				className={classes}
				{...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
				{...rest}
			>
				{children}
			</a>
		);
	}

	return (
		<Link to={to} relative={relative} className={classes} {...rest}>
			{children}
		</Link>
	);
}
