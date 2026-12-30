import { authFetch } from "./authFetch";

/** What a bulk action did, and why each of the others was left. */
export interface BulkResult {
	succeeded: string[];
	failed: { id: string; message: string }[];
}

/** Deletes several records in one request to [url]. */
export async function bulkDelete(url: string, ids: string[]): Promise<BulkResult> {
	const response = await authFetch(url, { method: "POST", body: JSON.stringify({ ids }) });
	const data: { deleted: string[]; failed: BulkResult["failed"] } = await response.json();
	return { succeeded: data.deleted, failed: data.failed };
}
