import { useState } from "react";
import { archiveInactiveAthletes, fetchInactiveAthletes } from "@/api/athleteLifecycle";
import { FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";

interface InactiveAthletesDialogProps {
	/** The season the Atletas page is showing; athletes with nothing live in it are listed. */
	season: string;
	onClose: () => void;
	/** Called with how many were archived. */
	onArchived: (count: number) => void;
}

/**
 * Lists the active athletes with nothing live in [season] (they did not renew), all picked, and
 * archives the admin's selection. Meant for after the renewal window closes.
 */
export function InactiveAthletesDialog({
	season,
	onClose,
	onArchived,
}: Readonly<InactiveAthletesDialogProps>) {
	const { data: athletes, ...load } = useAsync(() => fetchInactiveAthletes(season), [season]);
	// Everyone listed goes, except who the admin unticks.
	const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
	const picked = (athletes ?? []).filter((a) => !kept.has(a.id)).map((a) => a.id);

	function toggle(id: string) {
		const next = new Set(kept);
		if (!next.delete(id)) next.add(id);
		setKept(next);
	}

	return (
		<FormDialog
			title={t("admin.athletes.inactive.title", { season })}
			submitLabel={t("admin.athletes.inactive.confirm", { count: String(picked.length) })}
			submittingLabel={t("common.archiving")}
			submitDisabled={picked.length === 0}
			destructive
			onSubmit={async () => onArchived(await archiveInactiveAthletes(picked, season))}
			onClose={onClose}
		>
			<div className="space-y-3 text-sm text-text-light">
				<p>{t("admin.athletes.inactive.intro", { season })}</p>
				{load.status === "loading" && <LoadingState />}
				{load.status === "error" && (
					<LoadError
						message={errorMessage(load.error, t("common.loadError"))}
						onRetry={load.reload}
					/>
				)}
				{athletes?.length === 0 && <p>{t("admin.athletes.inactive.none", { season })}</p>}
				{athletes && athletes.length > 0 && (
					<ul className="max-h-80 space-y-1 overflow-y-auto">
						{athletes.map((a) => (
							<li key={a.id}>
								<label className="flex cursor-pointer items-start gap-2 rounded px-2 py-1 hover:bg-surface-variant">
									<input
										type="checkbox"
										checked={!kept.has(a.id)}
										onChange={() => toggle(a.id)}
										className="checkbox-primary mt-0.5"
									/>
									<span>
										<span className="font-medium text-on-surface">{a.name}</span>
										<span className="block text-xs">
											{a.parentName} ·{" "}
											{a.lastSeason
												? t("admin.athletes.inactive.lastSeason", { season: a.lastSeason })
												: t(`gendered.${genderKey(a.gender)}.neverEnrolled`)}
										</span>
									</span>
								</label>
							</li>
						))}
					</ul>
				)}
			</div>
		</FormDialog>
	);
}
