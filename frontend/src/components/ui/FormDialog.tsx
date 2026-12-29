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
	/** On the left of the footer, e.g. a delete button or a link to the full record. */
	footerStart?: ReactNode;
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
	footerStart,
	noValidate = false,
	readOnly = false,
	children,
}: Readonly<Omit<FormDialogProps, "open">>) {
	const [sending, setSending] = useState(false);
	const [problem, setProblem] = useState<ReactNode>(null);

	async function submit(event: FormEvent) {
		event.preventDefault();
		if (readOnly) return;
		const found = check?.();
		setProblem(found);
		if (found) return;
		setSending(true);
		try {
			await onSubmit();
		} catch (err) {
			setProblem(errorMessage(err, t("common.requestError")));
		} finally {
			setSending(false);
		}
	}

	return (
		<Dialog
			open
			onClose={sending ? () => {} : onClose}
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
					{footerStart && <div className="sm:mr-auto *:w-full sm:*:w-auto">{footerStart}</div>}
					<Button variant="outline" onClick={onClose} disabled={sending}>
						{readOnly ? t("common.close") : t("common.cancel")}
					</Button>
					{!readOnly && (
						<Button
							type="submit"
							loading={sending}
							loadingText={submittingLabel}
							disabled={submitDisabled}
						>
							{submitLabel}
						</Button>
					)}
				</DialogFooter>
			</form>
		</Dialog>
	);
}
