import { Link, type LinkProps } from "react-router";

/** A name that opens its record: an athlete, a guardian, a coach. */
export function EntityLink({ className = "", ...props }: Readonly<LinkProps>) {
	return <Link className={`hover:text-primary hover:underline ${className}`.trim()} {...props} />;
}
