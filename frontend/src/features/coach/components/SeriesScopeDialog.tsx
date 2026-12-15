import type { SeriesScope } from "@/api/coachCalendar";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface SeriesScopeDialogProps {
	readonly title: string;
	readonly message: string;
	/** Deleting shows the choices in red. */
	readonly danger?: boolean;
	readonly loading?: boolean;
	readonly onPick: (scope: SeriesScope) => void;
	readonly onCancel: () => void;
}

/** Asks whether a change to a weekly event reaches only it, or it and the later ones. */
export function SeriesScopeDialog({
	title,
	message,
	danger = false,
	loading = false,
	onPick,
	onCancel,
}: SeriesScopeDialogProps) {
	const variant = danger ? "destructive" : "primary";
	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			<p className="text-sm text-text-light">{message}</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel} disabled={loading} className="sm:mr-auto">
					{t("common.cancel")}
				</Button>
				<Button variant="outline" onClick={() => onPick("ONE")} disabled={loading}>
					{t("coach.calendar.seriesOne")}
				</Button>
				<Button
					variant={variant}
					onClick={() => onPick("FOLLOWING")}
					loading={loading}
					loadingText={t("common.saving")}
				>
					{t("coach.calendar.seriesFollowing")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
