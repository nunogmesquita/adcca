import { useState } from "react";
import type { ClearanceRole, GateTestInput, Injury, InjuryInput } from "@/api/coachPhysical";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import { injuryInput, kindLabel } from "../physical/rtp";
import { ClearanceForm } from "./ClearanceForm";
import { InjuryDialog } from "./InjuryDialog";
import { ReturnToPlayPanel } from "./ReturnToPlayPanel";

interface InjuryLogProps {
	readonly injuries: readonly Injury[];
	/** Only the coaches of the athlete's current squad write; everyone else reads. */
	readonly canEdit: boolean;
	/** Without the guardian's consent an injury is only dates. */
	readonly onStart: (input: InjuryInput) => Promise<void>;
	readonly onUpdate: (id: string, input: InjuryInput) => Promise<void>;
	readonly onDelete: (id: string) => Promise<void>;
	readonly onMoveStage: (id: string, stage: number) => Promise<void>;
	readonly onGateTest: (id: string, input: GateTestInput) => Promise<void>;
	readonly onClearance: (
		id: string,
		input: { name: string; role: ClearanceRole; date: string; file: File },
	) => Promise<void>;
	/** The athlete's sports, for the injury terms offered. */
	readonly sports?: readonly string[];
}

/** An athlete's injuries, newest first: register one, end it, correct it or remove it. */
export function InjuryLog({
	injuries,
	canEdit,
	onStart,
	onUpdate,
	onDelete,
	onMoveStage,
	onGateTest,
	onClearance,
	sports,
}: InjuryLogProps) {
	const [dialog, setDialog] = useState<{ injury: Injury | null } | null>(null);
	const [deleting, setDeleting] = useState<Injury | null>(null);
	const [error, setError] = useState<string | null>(null);
	const open = injuries.find((i) => i.open);
	const hasOpen = open !== undefined;

	const run = async (action: () => Promise<void>, fallback: string) => {
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : fallback);
		}
	};

	const end = (injury: Injury) =>
		run(
			() =>
				onUpdate(injury.id, {
					...injuryInput(injury),
					// ISO dates compare as text; never before it started (an injury logged ahead).
					// biome-ignore lint/complexity/useMathMinMax: strings, not numbers
					endedOn: todayIso() < injury.startedOn ? injury.startedOn : todayIso(),
				}),
			t("coach.physical.injuries.errorSave"),
		);

	return (
		<section aria-label={t("coach.physical.injuries.title")} className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h3 className="text-base font-semibold text-on-surface">
					{t("coach.physical.injuries.title")}
				</h3>
				{canEdit && !hasOpen && (
					<Button size="sm" variant="outline" onClick={() => setDialog({ injury: null })}>
						{t("coach.physical.injuries.add")}
					</Button>
				)}
			</div>
			{error && <Alert>{error}</Alert>}
			{injuries.length === 0 ? (
				<EmptyState variant="section" message={t("coach.physical.injuries.empty")} />
			) : (
				<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
					{injuries.map((injury) => (
						<li
							key={injury.id}
							className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
						>
							<div className="min-w-0 text-sm">
								<p className="flex flex-wrap items-center gap-2 font-medium text-on-surface">
									{injury.description ??
										(injury.kind ? kindLabel(injury.kind) : t("coach.physical.injuries.title"))}
									{injury.open && <Badge variant="red">{t("coach.physical.injuries.open")}</Badge>}
								</p>
								<p className="text-xs text-text-light">
									{injury.endedOn
										? t("coach.physical.injuries.range", {
												from: formatDate(injury.startedOn),
												to: formatDate(injury.endedOn),
											})
										: t("coach.physical.injuries.since", { date: formatDate(injury.startedOn) })}
									{injury.open &&
										injury.expectedReturn &&
										` · ${t("coach.physical.injuries.expected", { date: formatDate(injury.expectedReturn) })}`}
								</p>
								{injury.notes && <p className="mt-1 text-xs text-text-light">{injury.notes}</p>}
							</div>
							{canEdit && (
								<div className="flex shrink-0 flex-wrap gap-1">
									{injury.open && (
										<Button
											size="sm"
											variant="outline"
											disabled={injury.needsClearance}
											title={
												injury.needsClearance ? t("coach.physical.injuries.endLocked") : undefined
											}
											onClick={() => void end(injury)}
										>
											{t("coach.physical.injuries.end")}
										</Button>
									)}
									<Button size="sm" variant="ghost" onClick={() => setDialog({ injury })}>
										{t("coach.physical.injuries.edit")}
									</Button>
									{!injury.needsClearance && (
										<Button size="sm" variant="danger" onClick={() => setDeleting(injury)}>
											{t("coach.physical.injuries.delete")}
										</Button>
									)}
								</div>
							)}
						</li>
					))}
				</ul>
			)}

			{open?.stage != null && (
				<ReturnToPlayPanel
					key={open.id}
					injury={open}
					canEdit={canEdit}
					onMove={(stage) => onMoveStage(open.id, stage)}
					onGateTest={(input) => onGateTest(open.id, input)}
					onClearance={(input) => onClearance(open.id, input)}
				/>
			)}
			{open?.stage == null && open?.needsClearance && canEdit && (
				<ClearanceForm onSave={(input) => onClearance(open.id, input)} />
			)}

			{dialog && (
				<InjuryDialog
					injury={dialog.injury}
					sports={sports}
					onClose={() => setDialog(null)}
					onSave={async (input) => {
						await (dialog.injury ? onUpdate(dialog.injury.id, input) : onStart(input));
						setDialog(null);
					}}
				/>
			)}
			<ConfirmDialog
				open={deleting !== null}
				title={t("coach.physical.injuries.deleteTitle")}
				message={t("coach.physical.injuries.deleteBody")}
				confirmLabel={t("coach.physical.injuries.delete")}
				onConfirm={async () => {
					const target = deleting;
					setDeleting(null);
					if (target)
						await run(() => onDelete(target.id), t("coach.physical.injuries.errorDelete"));
				}}
				onCancel={() => setDeleting(null)}
			/>
		</section>
	);
}
