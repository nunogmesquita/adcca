import { useState } from "react";
import type {
	BodyPart,
	DiagnosedBy,
	Injury,
	InjuryAction,
	InjuryContext,
	InjuryInput,
	InjuryKind,
	InjuryMechanism,
	InjuryModification,
} from "@/api/coachPhysical";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import {
	actionLabel,
	BODY_PARTS,
	bodyPartLabel,
	CONTEXTS,
	contextLabel,
	DIAGNOSED_BY,
	diagnosedByLabel,
	INJURY_KINDS,
	injuryTerms,
	kindLabel,
	MECHANISMS,
	mechanismLabel,
	modificationLabel,
} from "../physical/rtp";

interface InjuryDialogProps {
	/** The injury being edited, or null to register a new one. */
	readonly injury: Injury | null;
	/** Without the guardian's consent only the dates are recorded. */
	readonly onSave: (input: InjuryInput) => Promise<void>;
	readonly onClose: () => void;
	/** The athlete's sports, for the terms offered; futsal's when none is known. */
	readonly sports?: readonly string[];
	/** For a new one: what is known already, such as the game and minute it happened in. */
	readonly draft?: Partial<Pick<Injury, "startedOn" | "occurredIn" | "matchMinute">>;
}

/**
 * Registers or edits an injury: what it is, where, when it started and ended, and when they should be
 * back. Its kind, how and where it happened, and the rest sit under "Mais detalhes".
 */
export function InjuryDialog({ injury, onSave, onClose, sports = [], draft }: InjuryDialogProps) {
	const terms = injuryTerms(sports, injury);
	const [bodyPart, setBodyPart] = useState(injury?.bodyPart ?? null);
	const [kind, setKind] = useState(injury?.kind ?? null);
	const [mechanism, setMechanism] = useState(injury?.mechanism ?? null);
	const [action, setAction] = useState(injury?.action ?? null);
	const [occurredIn, setOccurredIn] = useState(injury?.occurredIn ?? draft?.occurredIn ?? null);
	const [matchMinute, setMatchMinute] = useState(
		(injury?.matchMinute ?? draft?.matchMinute)?.toString() ?? "",
	);
	const [matchSet, setMatchSet] = useState(injury?.matchSet?.toString() ?? "");
	const [diagnosedBy, setDiagnosedBy] = useState(injury?.diagnosedBy ?? null);
	const [parentNotified, setParentNotified] = useState(injury?.parentNotified ?? false);
	const [modifications, setModifications] = useState(injury?.modifications ?? []);
	const [minuteCap, setMinuteCap] = useState(injury?.minuteCap?.toString() ?? "");
	const [description, setDescription] = useState(injury?.description ?? "");
	const [started, setStarted] = useState(injury?.startedOn ?? draft?.startedOn ?? "");
	const [ended, setEnded] = useState(injury?.endedOn ?? "");
	const [expected, setExpected] = useState(injury?.expectedReturn ?? "");
	const [notes, setNotes] = useState(injury?.notes ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const hasDetails =
		draft?.occurredIn != null ||
		(injury != null &&
			(injury.kind != null ||
				injury.mechanism != null ||
				injury.action != null ||
				injury.occurredIn != null ||
				injury.diagnosedBy != null ||
				injury.parentNotified ||
				injury.modifications.length > 0 ||
				!!injury.notes));
	const endsBeforeStart = ended !== "" && started !== "" && ended < started;

	const submit = async () => {
		setBusy(true);
		setError(null);
		try {
			await onSave({
				startedOn: started || null,
				endedOn: ended || null,
				description: description.trim() || null,
				expectedReturn: expected || null,
				notes: notes.trim() || null,
				bodyPart,
				kind,
				mechanism,
				action,
				occurredIn,
				matchMinute: occurredIn === "GAME" && matchMinute ? Number(matchMinute) : null,
				matchSet: occurredIn === "GAME" && matchSet ? Number(matchSet) : null,
				diagnosedBy,
				parentNotified,
				modifications,
				minuteCap: modifications.includes("MINUTE_CAP") && minuteCap ? Number(minuteCap) : null,
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.injuries.errorSave"));
			setBusy(false);
		}
	};

	return (
		<Dialog
			open
			onClose={onClose}
			maxWidth="max-w-lg"
			title={
				injury ? t("coach.physical.injuries.editTitle") : t("coach.physical.injuries.newTitle")
			}
		>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (!endsBeforeStart) void submit();
				}}
				className="space-y-4"
			>
				{error && <Alert>{error}</Alert>}

				<Field
					label={t("coach.physical.injuries.description")}
					value={description}
					maxLength={500}
					onChange={setDescription}
				/>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field
						label={t("coach.physical.injuries.started")}
						type="date"
						value={started}
						onChange={setStarted}
					/>
					{injury && (
						<Field
							label={t("coach.physical.injuries.ended")}
							type="date"
							value={ended}
							min={started || undefined}
							onChange={setEnded}
						/>
					)}
					<Field
						label={t("coach.physical.injuries.expectedReturn")}
						type="date"
						value={expected}
						onChange={setExpected}
					/>
					<Choice<BodyPart>
						label={t("coach.physical.injuries.bodyPart")}
						value={bodyPart}
						options={BODY_PARTS}
						format={bodyPartLabel}
						onChange={setBodyPart}
					/>
				</div>
				{/* The rest is optional: folded away unless the injury already has some of it. */}
				<details open={hasDetails} className="rounded-lg border border-border">
					<summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-semibold text-on-surface">
						{t("coach.physical.injuries.moreDetails")}
					</summary>
					<div className="space-y-4 border-t border-border p-3">
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<Choice<InjuryKind>
								label={t("coach.physical.injuries.kind")}
								value={kind}
								options={INJURY_KINDS}
								format={kindLabel}
								onChange={setKind}
								disabled={injury?.needsClearance}
							/>
							<Choice<InjuryMechanism>
								label={t("coach.physical.injuries.mechanism")}
								value={mechanism}
								options={MECHANISMS}
								format={mechanismLabel}
								onChange={setMechanism}
							/>
							<Choice<InjuryAction>
								label={t("coach.physical.injuries.action")}
								value={action}
								options={terms.actions}
								format={actionLabel}
								onChange={setAction}
							/>
							<Choice<InjuryContext>
								label={t("coach.physical.injuries.occurredIn")}
								value={occurredIn}
								options={CONTEXTS}
								format={contextLabel}
								onChange={setOccurredIn}
							/>
							{occurredIn === "GAME" && terms.minutes && (
								<Field
									label={t("coach.physical.injuries.matchMinute")}
									type="number"
									value={matchMinute}
									onChange={setMatchMinute}
								/>
							)}
							{occurredIn === "GAME" && terms.sets && (
								<SelectField
									label={t("coach.physical.injuries.matchSet")}
									value={matchSet}
									nullable
									nullLabel="—"
									options={["1", "2", "3", "4", "5"].map((n) => ({ value: n, label: n }))}
									onChange={setMatchSet}
								/>
							)}
							<Choice<DiagnosedBy>
								label={t("coach.physical.injuries.diagnosedBy")}
								value={diagnosedBy}
								options={DIAGNOSED_BY}
								format={diagnosedByLabel}
								onChange={setDiagnosedBy}
							/>
						</div>
						{injury?.needsClearance && (
							<p className="text-xs text-text-light">{t("coach.physical.injuries.kindLocked")}</p>
						)}
						<CheckboxField
							label={t("coach.physical.injuries.parentNotified")}
							checked={parentNotified}
							onChange={setParentNotified}
						/>
						<fieldset className="relative space-y-1">
							<legend className="text-label text-on-surface-variant">
								{t("coach.physical.injuries.modifications")}
							</legend>
							<div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
								{terms.modifications.map((option) => (
									<CheckboxField
										key={option}
										label={modificationLabel(option)}
										checked={modifications.includes(option)}
										onChange={(on) => setModifications(toggled(modifications, option, on))}
									/>
								))}
							</div>
						</fieldset>
						{modifications.includes("MINUTE_CAP") && (
							<Field
								label={t("coach.physical.injuries.minuteCap")}
								type="number"
								value={minuteCap}
								onChange={setMinuteCap}
							/>
						)}
						<TextAreaField
							label={t("coach.physical.injuries.notes")}
							value={notes}
							maxLength={2000}
							onChange={setNotes}
						/>
					</div>
				</details>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose} disabled={busy}>
						{t("confirmDialog.cancel")}
					</Button>
					<Button
						type="submit"
						loading={busy}
						loadingText={t("coach.library.saving")}
						disabled={busy || endsBeforeStart}
					>
						{t("coach.physical.injuries.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}

function toggled(
	list: readonly InjuryModification[],
	option: InjuryModification,
	on: boolean,
): InjuryModification[] {
	return on ? [...list, option] : list.filter((item) => item !== option);
}

function Choice<T extends string>({
	label,
	value,
	options,
	format,
	onChange,
	disabled,
}: Readonly<{
	label: string;
	value: T | null;
	options: readonly T[];
	format: (option: T) => string;
	onChange: (value: T | null) => void;
	disabled?: boolean;
}>) {
	return (
		<SelectField
			label={label}
			value={value ?? ""}
			nullable
			nullLabel={t("coach.physical.injuries.notSet")}
			disabled={disabled}
			options={options.map((option) => ({ value: option, label: format(option) }))}
			onChange={(next) => onChange(next ? (next as T) : null)}
		/>
	);
}
