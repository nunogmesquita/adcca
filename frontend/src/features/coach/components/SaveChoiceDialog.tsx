import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { t } from "@/i18n";

export type SaveChoice = "THIS_ONLY" | "UPDATE_LIBRARY" | "SAVE_AS_NEW";

interface SaveChoiceDialogProps {
	readonly busy: boolean;
	readonly error: string | null;
	readonly onChoose: (choice: SaveChoice) => void;
	readonly onCancel: () => void;
}

const CHOICES: readonly { choice: SaveChoice; label: string; hint: string }[] = [
	{
		choice: "THIS_ONLY",
		label: "coach.plan.choice.thisOnly",
		hint: "coach.plan.choice.thisOnlyHint",
	},
	{
		choice: "UPDATE_LIBRARY",
		label: "coach.plan.choice.update",
		hint: "coach.plan.choice.updateHint",
	},
	{
		choice: "SAVE_AS_NEW",
		label: "coach.plan.choice.asNew",
		hint: "coach.plan.choice.asNewHint",
	},
];

/** After changing an exercise that came from the library: where do the changes go? */
export function SaveChoiceDialog({ busy, error, onChoose, onCancel }: SaveChoiceDialogProps) {
	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("coach.plan.choice.title")}
			description={t("coach.plan.choice.body")}
			maxWidth="max-w-md"
		>
			<p className="mb-3 text-sm text-text-light">{t("coach.plan.choice.body")}</p>
			{error && <Alert>{error}</Alert>}
			<ul className="space-y-2">
				{CHOICES.map(({ choice, label, hint }) => (
					<li key={choice}>
						<button
							type="button"
							disabled={busy}
							onClick={() => onChoose(choice)}
							className="w-full cursor-pointer rounded-xl border border-border px-4 py-3 text-justify transition hover:border-primary/50 hover:bg-surface-dim disabled:cursor-default disabled:opacity-60"
						>
							<span className="block font-medium text-on-surface">
								{t(label as "coach.plan.choice.thisOnly")}
							</span>
							<span className="block text-sm text-text-light">
								{t(hint as "coach.plan.choice.thisOnlyHint")}
							</span>
						</button>
					</li>
				))}
			</ul>
			<div className="mt-4 flex justify-end">
				<Button variant="outline" onClick={onCancel} disabled={busy}>
					{t("confirmDialog.cancel")}
				</Button>
			</div>
		</Dialog>
	);
}
