import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface IdleWarningDialogProps {
	secondsLeft: number | null;
	onStay: () => void;
	onSignOut: () => void;
}

/** Shown during the last minute before the idle sign-out. Dismissing it in any way keeps the session. */
export function IdleWarningDialog({
	secondsLeft,
	onStay,
	onSignOut,
}: Readonly<IdleWarningDialogProps>) {
	return (
		<Dialog
			open={secondsLeft !== null}
			onClose={onStay}
			title={t("auth.idle.title")}
			maxWidth="max-w-md"
		>
			<p className="text-sm text-text-light" aria-live="polite">
				{t("auth.idle.message", { seconds: String(secondsLeft ?? 0) })}
			</p>
			<DialogFooter>
				<Button variant="outline" onClick={onSignOut}>
					{t("auth.idle.signOut")}
				</Button>
				<Button onClick={onStay}>{t("auth.idle.stay")}</Button>
			</DialogFooter>
		</Dialog>
	);
}
