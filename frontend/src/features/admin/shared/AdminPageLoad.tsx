import { LoadError, LoadingState } from "@/components/ui";

interface AdminPageLoadProps {
	/** What useAsync says of the page's record. */
	readonly load: { readonly status: "loading" | "error" | "ready"; readonly reload: () => void };
}

/** Stands in for a page while its record loads, and offers to try again when it can't be loaded. */
export function AdminPageLoad({ load }: AdminPageLoadProps) {
	return (
		<div className="max-w-4xl">
			{load.status === "error" ? <LoadError onRetry={load.reload} /> : <LoadingState />}
		</div>
	);
}
