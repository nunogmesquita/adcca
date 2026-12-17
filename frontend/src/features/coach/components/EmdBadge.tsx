import type { EmdStatus } from "@/api/coachPhysical";
import { StatusBadge } from "@/components/ui/StatusBadge";

/** A warning about the EMD; nothing shows while it is in order, or for sports without one. */
export function EmdBadge({ status }: Readonly<{ status: EmdStatus | null | undefined }>) {
	if (!status || status === "DONE") return null;
	return <StatusBadge kind="emd" status={status} />;
}
