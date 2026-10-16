import type { ReactNode } from "react";
import { useLocation } from "react-router";
import { type ClientErrorReporter, clientErrorReporter } from "@/utils/clientErrors";
import { ErrorBoundary } from "./ui";

interface RouteErrorBoundaryProps {
	children: ReactNode;
	reporter?: ClientErrorReporter;
}

/**
 * The app's crash net: a rendering error shows the notice and is reported to the backend, and
 * navigating to another route tries again, so one broken page does not strand the visitor.
 */
export function RouteErrorBoundary({
	children,
	reporter = clientErrorReporter,
}: Readonly<RouteErrorBoundaryProps>) {
	const { pathname } = useLocation();
	return (
		<ErrorBoundary resetKey={pathname} onError={(error) => reporter.report(error, "boundary")}>
			{children}
		</ErrorBoundary>
	);
}
