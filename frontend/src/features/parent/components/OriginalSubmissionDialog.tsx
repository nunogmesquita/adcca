import { fetchPortalOriginal } from "@/api/parentPortal";
import { Dialog, Panel } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { usePortalData } from "../hooks/usePortalData";
import { OriginalSubmissionView } from "./OriginalSubmissionView";

/** What the parent sent with a submission, frozen on the day. */
export function OriginalSubmissionDialog({
	submissionId,
	onClose,
}: Readonly<{ submissionId: string; onClose: () => void }>) {
	const original = usePortalData(() => fetchPortalOriginal(submissionId), [submissionId]);
	const date = original.status === "ready" ? formatDate(original.data.takenAt) : "";
	return (
		<Dialog
			open
			onClose={onClose}
			title={t("parent.original.title", { date })}
			description={t("parent.original.intro")}
		>
			{original.status !== "ready" ? (
				<Panel title="" status={original.status} onRetry={original.reload} />
			) : (
				<OriginalSubmissionView original={original.data} />
			)}
		</Dialog>
	);
}
