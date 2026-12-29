import { useState } from "react";
import {
	type AthleteArchivePreview,
	archiveAthlete,
	cancelSeason,
	fetchArchivePreview,
	fetchSeasonCancelPreview,
} from "@/api/athleteLifecycle";
import {
	type InvoiceChoices,
	InvoiceDecisionFields,
	initialInvoiceChoices,
	invoiceChoicesValid,
	toInvoiceAdjustments,
} from "@/components/form";
import { Alert, FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";

interface ArchiveAthleteDialogProps {
	athleteId: string;
	athleteName: string;
	athleteGender: string;
	/**
	 * Leave only this season: its live enrollments are cancelled and the athlete stays active (the
	 * Atletas page was showing a season other than the active one). Without it, the athlete is
	 * archived.
	 */
	season?: string;
	onClose: () => void;
	onArchived: () => void;
}

/**
 * Says what archiving the athlete (or, with [season], leaving only that season) does before doing it: which live enrollments are cancelled (with a
 * decision per issued invoice), that the athlete leaves the current teams, whether the parent is
 * archived too, and which camp/equipment purchases are left as they are.
 */
export function ArchiveAthleteDialog({
	athleteId,
	athleteName,
	athleteGender,
	season,
	onClose,
	onArchived,
}: Readonly<ArchiveAthleteDialogProps>) {
	const k = season ? "admin.athletes.cancelSeason" : "admin.athletes.archive";
	const { data: preview, ...load } = useAsync(
		() => (season ? fetchSeasonCancelPreview(athleteId, season) : fetchArchivePreview(athleteId)),
		[athleteId, season],
	);
	// Per enrollment: two enrollments are often billed on the same invoice, each with its own decision.
	const [changed, setChanged] = useState<Record<string, InvoiceChoices>>({});
	const choicesOf = (e: AthleteArchivePreview["enrollments"][number]) =>
		changed[e.enrollmentId] ?? initialInvoiceChoices(e.invoices);

	async function confirm() {
		if (!preview) return;
		const decisions = preview.enrollments
			.filter((e) => e.invoices.length > 0)
			.map((e) => ({
				enrollmentId: e.enrollmentId,
				adjustments: toInvoiceAdjustments(e.invoices, choicesOf(e)),
			}));
		if (season) await cancelSeason(athleteId, season, decisions);
		else await archiveAthlete(athleteId, decisions);
		onArchived();
	}

	return (
		<FormDialog
			title={t(`${k}.title`, { name: athleteName, season: season ?? "" })}
			submitLabel={t(`${k}.confirm`)}
			submittingLabel={t(season ? "common.saving" : "common.archiving")}
			submitDisabled={
				!preview ||
				(season !== undefined && preview.enrollments.length === 0) ||
				!preview.enrollments.every((e) => invoiceChoicesValid(choicesOf(e)))
			}
			destructive
			onSubmit={confirm}
			onClose={onClose}
		>
			<div className="space-y-4 text-sm text-text-light">
				{load.status === "loading" && <LoadingState />}
				{load.status === "error" && (
					<LoadError
						message={errorMessage(load.error, t("common.loadError"))}
						onRetry={load.reload}
					/>
				)}
				{preview && (
					<>
						<p>
							{season
								? t(`gendered.${genderKey(athleteGender)}.cancelSeasonIntro`, { season })
								: t(`gendered.${genderKey(athleteGender)}.archiveIntro`)}
						</p>
						{preview.enrollments.length === 0 ? (
							<p>{t(`${k}.noLive`, { season: season ?? "" })}</p>
						) : (
							<div className="space-y-3">
								<p>{t("admin.athletes.archive.cancels")}</p>
								{preview.enrollments.map((e) => (
									<div key={e.enrollmentId} className="space-y-2">
										<p className="font-medium text-on-surface">{e.label}</p>
										{e.invoices.length > 0 && (
											<>
												<p>{t("admin.athletes.archive.invoicesIntro")}</p>
												<InvoiceDecisionFields
													invoices={e.invoices}
													choices={choicesOf(e)}
													onChange={(next) =>
														setChanged((prev) => ({ ...prev, [e.enrollmentId]: next }))
													}
												/>
											</>
										)}
									</div>
								))}
							</div>
						)}
						{!season && <p>{t("admin.athletes.archive.leavesTeams")}</p>}
						{preview.parentArchived && (
							<Alert tone="info">{t("admin.athletes.archive.parentToo")}</Alert>
						)}
						{preview.pendingPurchases.length > 0 && (
							<Alert tone="warning">
								<p>{t("admin.athletes.archive.pending")}</p>
								<ul className="mt-1 list-disc pl-5">
									{preview.pendingPurchases.map((p) => (
										<li key={p}>{p}</li>
									))}
								</ul>
							</Alert>
						)}
						<p>
							{season
								? t("admin.athletes.cancelSeason.undo")
								: t(`gendered.${genderKey(athleteGender)}.archiveUndo`)}
						</p>
					</>
				)}
			</div>
		</FormDialog>
	);
}
