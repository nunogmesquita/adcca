import { useEffect, useState } from "react";
import {
	archiveInactiveAthletes,
	fetchInactiveAthletes,
	type InactiveAthlete,
} from "@/api/athleteLifecycle";
import { apiErrorMessage } from "@/api/http";
import { Alert, Button, Dialog, DialogFooter, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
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
	const [athletes, setAthletes] = useState<InactiveAthlete[] | null>(null);
	const [picked, setPicked] = useState<Set<string>>(new Set());
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchInactiveAthletes(season)
			.then((list) => {
				setAthletes(list);
				setPicked(new Set(list.map((a) => a.id)));
			})
			.catch(() => setError(t("admin.athletes.inactive.error")));
	}, [season]);

	function toggle(id: string) {
		setPicked((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	async function handleConfirm() {
		setSaving(true);
		setError(null);
		try {
			onArchived(await archiveInactiveAthletes([...picked], season));
		} catch (err) {
			setError(apiErrorMessage(err, t("admin.athletes.inactive.error")));
			setSaving(false);
		}
	}

	return (
		<Dialog
			open
			onClose={onClose}
			title={t("admin.athletes.inactive.title", { season })}
			maxWidth="max-w-lg"
		>
			<div className="space-y-3 text-sm text-text-light">
				<p>{t("admin.athletes.inactive.intro", { season })}</p>
				{athletes === null && !error && <LoadingState />}
				{athletes?.length === 0 && <p>{t("admin.athletes.inactive.none", { season })}</p>}
				{athletes && athletes.length > 0 && (
					<ul className="max-h-80 space-y-1 overflow-y-auto">
						{athletes.map((a) => (
							<li key={a.id}>
								<label className="flex cursor-pointer items-start gap-2 rounded px-2 py-1 hover:bg-surface-variant">
									<input
										type="checkbox"
										checked={picked.has(a.id)}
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
					loadingText={t("common.archiving")}
					disabled={picked.size === 0}
				>
					{t("admin.athletes.inactive.confirm", { count: String(picked.size) })}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
