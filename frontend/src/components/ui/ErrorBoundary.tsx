import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorFallback } from "./ErrorFallback";

interface ErrorBoundaryProps {
	children: ReactNode;
	/** Called once for each caught error, e.g. to report it. Must not throw. */
	onError?: (error: Error, info: ErrorInfo) => void;
	/** Shown instead of the children after a crash; defaults to the full-page ErrorFallback. */
	fallback?: ReactNode;
	/** When this changes the boundary tries its children again, e.g. the route, so navigating away recovers. */
	resetKey?: string;
}

interface ErrorBoundaryState {
	error: Error | null;
}

/** Keeps a rendering error from blanking the whole app: shows a notice instead. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
	state: ErrorBoundaryState = { error: null };

	static getDerivedStateFromError(error: Error): ErrorBoundaryState {
		return { error };
	}

	componentDidCatch(error: Error, info: ErrorInfo) {
		this.props.onError?.(error, info);
	}

	componentDidUpdate(previous: ErrorBoundaryProps) {
		if (this.state.error && previous.resetKey !== this.props.resetKey) {
			this.setState({ error: null });
		}
	}

	render() {
		if (this.state.error) return this.props.fallback ?? <ErrorFallback />;
		return this.props.children;
	}
}
