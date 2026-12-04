import { useEffect, useState } from "react";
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
import { Alert, Button, Dialog, DialogFooter, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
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
	const [preview, setPreview] = useState<AthleteArchivePreview | null>(null);
	// Per enrollment: two enrollments are often billed on the same invoice, each with its own decision.
	const [choices, setChoices] = useState<Record<string, InvoiceChoices>>({});
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		(season ? fetchSeasonCancelPreview(athleteId, season) : fetchArchivePreview(athleteId))
			.then((p) => {
				setPreview(p);
				setChoices(
					Object.fromEntries(
						p.enrollments.map((e) => [e.enrollmentId, initialInvoiceChoices(e.invoices)]),
					),
				);
			})
			.catch((e) => setError(e instanceof Error ? e.message : t("admin.athletes.archive.error")));
	}, [athleteId, season]);

	async function handleConfirm() {
		if (!preview) return;
		setSaving(true);
		setError(null);
		try {
			const decisions = preview.enrollments
				.filter((e) => e.invoices.length > 0)
				.map((e) => ({
					enrollmentId: e.enrollmentId,
					adjustments: toInvoiceAdjustments(e.invoices, choices[e.enrollmentId] ?? {}),
				}));
			if (season) await cancelSeason(athleteId, season, decisions);
			else await archiveAthlete(athleteId, decisions);
			onArchived();
		} catch (e) {
			setError(e instanceof Error ? e.message : t("admin.athletes.archive.error"));
			setSaving(false);
		}
	}

	return (
		<Dialog
			open
			onClose={onClose}
			title={t(`${k}.title`, { name: athleteName, season: season ?? "" })}
			maxWidth="max-w-lg"
		>
			<div className="space-y-4 text-sm text-text-light">
				{!preview && !error && <LoadingState />}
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
													choices={choices[e.enrollmentId] ?? {}}
													onChange={(next) =>
														setChoices((prev) => ({ ...prev, [e.enrollmentId]: next }))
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
				{error && <Alert>{error}</Alert>}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button
					variant="destructive"
					onClick={handleConfirm}
					loading={saving}
					loadingText={t(season ? "common.saving" : "common.archiving")}
					disabled={
						!preview ||
						(season !== undefined && preview.enrollments.length === 0) ||
						!Object.values(choices).every(invoiceChoicesValid)
					}
				>
					{t(`${k}.confirm`)}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
