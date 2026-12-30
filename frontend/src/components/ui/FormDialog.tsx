import { type FormEvent, type ReactNode, useState } from "react";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Dialog, DialogFooter } from "./Dialog";

export interface FormDialogProps {
	/** Left out for a dialog that is on the page only while it is open. */
	open?: boolean;
	title: string;
	description?: string;
	maxWidth?: string;
	/** What stops the form from being sent, e.g. an invalid field; null when nothing does. */
	check?: () => ReactNode;
	/** Sends the form, and closes the dialog when that is due. If it fails, the dialog says why. */
	onSubmit: () => unknown;
	/** Cancelar, Esc or a tap outside. */
	onClose: () => void;
	/** Guardar when left out. */
	submitLabel?: string;
	/** What the button says while the form is sent; "A guardar..." when left out. */
	submittingLabel?: string;
	submitDisabled?: boolean;
	/** The button in red, for a form that archives or takes something away. */
	destructive?: boolean;
	/**
	 * On the left of the footer, e.g. a link to the full record. A button that does something of its
	 * own, such as deleting, does it through `run`: the dialog then waits, and says why it failed.
	 */
	footerStart?: ReactNode | ((run: (work: () => unknown) => void) => ReactNode);
	/** Leaves the checks to `check` instead of the browser's own. */
	noValidate?: boolean;
	/** Only shows the form: its fields are off, and Fechar replaces both buttons. */
	readOnly?: boolean;
	children: ReactNode;
}

/**
 * A form in a dialog, the same in every portal: a bottom sheet on phones, a dialog from sm. What is
 * wrong shows above the buttons, and nothing closes it while it is being sent.
 */
export function FormDialog({ open = true, ...dialog }: Readonly<FormDialogProps>) {
	// On the page only while open, so an error is gone the next time it opens.
	return open ? <OpenFormDialog {...dialog} /> : null;
}

function OpenFormDialog({
	title,
	description,
	maxWidth,
	check,
	onSubmit,
	onClose,
	submitLabel = t("common.save"),
	submittingLabel = t("common.saving"),
	submitDisabled = false,
	destructive = false,
	footerStart,
	noValidate = false,
	readOnly = false,
	children,
}: Readonly<Omit<FormDialogProps, "open">>) {
	const [busy, setBusy] = useState<"submit" | "other" | null>(null);
	const [problem, setProblem] = useState<ReactNode>(null);

	async function run(work: () => unknown, what: "submit" | "other" = "other") {
		setBusy(what);
		setProblem(null);
		try {
			await work();
		} catch (err) {
			setProblem(errorMessage(err, t("common.requestError")));
		} finally {
			setBusy(null);
		}
	}

	async function submit(event: FormEvent) {
		event.preventDefault();
		// A dialog opened from inside a form is not part of it, though React passes the event up.
		event.stopPropagation();
		if (readOnly || busy) return;
		const found = check?.();
		setProblem(found);
		if (!found) await run(onSubmit, "submit");
	}

	return (
		<Dialog
			open
			onClose={busy ? () => {} : onClose}
			title={title}
			description={description}
			maxWidth={maxWidth}
		>
			<form onSubmit={submit} noValidate={noValidate}>
				<fieldset disabled={readOnly} className="min-w-0 space-y-4">
					{children}
				</fieldset>
				{problem && <Alert className="mt-4">{problem}</Alert>}
				<DialogFooter>
					{footerStart && (
						<fieldset disabled={busy !== null} className="min-w-0 sm:mr-auto *:w-full sm:*:w-auto">
							{typeof footerStart === "function"
								? footerStart((work) => void run(work))
								: footerStart}
						</fieldset>
					)}
					<Button variant="outline" onClick={onClose} disabled={busy !== null}>
						{readOnly ? t("common.close") : t("common.cancel")}
					</Button>
					{!readOnly && (
						<Button
							type="submit"
							variant={destructive ? "destructive" : "primary"}
							loading={busy === "submit"}
							loadingText={submittingLabel}
							disabled={submitDisabled || busy !== null}
						>
							{submitLabel}
						</Button>
					)}
				</DialogFooter>
			</form>
		</Dialog>
	);
}
