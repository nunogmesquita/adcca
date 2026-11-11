import { useState } from "react";
import type { ExerciseVersion } from "@/api/coachLibrary";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface ExerciseVersionsListProps {
	readonly versions: readonly ExerciseVersion[];
	readonly currentVersion: number;
	/** Brings an older version back as the newest one. */
	readonly onRestore: (versionNo: number) => Promise<void>;
}

/** Who changed an exercise and when; any older version can be brought back. */
export function ExerciseVersionsList({
	versions,
	currentVersion,
	onRestore,
}: ExerciseVersionsListProps) {
	const [restoring, setRestoring] = useState<number | null>(null);

	return (
		<section aria-label={t("coach.library.versions.title")} className="space-y-2">
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.library.versions.title")}</h3>
			<ul className="divide-y divide-border rounded-lg border border-border">
				{versions.map((version) => (
					<li key={version.versionNo} className="flex items-center justify-between gap-3 px-3 py-2">
						<span className="min-w-0 text-sm">
							<span className="block font-medium text-on-surface">
								{t("coach.library.versions.label", { number: String(version.versionNo) })}
								{version.versionNo === currentVersion && (
									<span className="ml-2 text-xs font-normal text-text-light">
										{t("coach.library.versions.current")}
									</span>
								)}
							</span>
							<span className="block truncate text-xs text-text-light">
								{t("coach.library.by", {
									author: version.authorName ?? t("coach.library.unknownAuthor"),
									date: formatDate(version.createdAt),
								})}
							</span>
						</span>
						{version.versionNo !== currentVersion && (
							<Button size="sm" variant="ghost" onClick={() => setRestoring(version.versionNo)}>
								{t("coach.library.versions.restore")}
							</Button>
						)}
					</li>
				))}
			</ul>
			<ConfirmDialog
				open={restoring !== null}
				title={t("coach.library.versions.restoreTitle", { number: String(restoring ?? "") })}
				message={t("coach.library.versions.restoreBody")}
				variant="primary"
				confirmLabel={t("coach.library.versions.restore")}
				onConfirm={async () => {
					if (restoring !== null) await onRestore(restoring);
					setRestoring(null);
				}}
				onCancel={() => setRestoring(null)}
			/>
		</section>
	);
}
