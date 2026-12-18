import { useState } from "react";
import type { ClearanceRole, Injury } from "@/api/coachPhysical";
import { Alert, Button } from "@/components/ui";
import { StageTrack } from "@/components/ui/StageTrack";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import {
	actionLabel,
	bodyPartLabel,
	contextLabel,
	daysOnStage,
	diagnosedByLabel,
	keyed,
	kindLabel,
	mechanismLabel,
	modificationLabel,
	roleLabel,
	type SimpleStage,
	severityLabel,
	simpleStage,
	stageLabels,
	stageMeaning,
	stageName,
	storedStage,
} from "../physical/rtp";
import { ClearanceForm } from "./ClearanceForm";

interface ReturnToPlayPanelProps {
	readonly injury: Injury;
	/** Only the coaches of the athlete's current squad write; everyone else reads. */
	readonly canEdit: boolean;
	readonly onMove: (stage: number) => Promise<void>;
	readonly onClearance: (input: {
		name: string;
		role: ClearanceRole;
		date: string;
		file: File;
	}) => Promise<void>;
}

/**
 * Where a player is on the way back, in three steps (stopped, recovering, ready for games): what the
 * step allows, a button to move on or back, and the injury's record.
 */
export function ReturnToPlayPanel({
	injury,
	canEdit,
	onMove,
	onClearance,
}: ReturnToPlayPanelProps) {
	const [error, setError] = useState<string | null>(null);
	const stage = injury.stage ?? 0;
	const step = simpleStage(stage);
	const last: SimpleStage = 2;
	// A concussion still waiting for the doctor can't be ready for games.
	const nextLocked = injury.needsClearance && step + 1 === last;
	const onStage = daysOnStage(injury, todayIso());

	const move = async (target: SimpleStage) => {
		setError(null);
		try {
			await onMove(storedStage(target, injury.needsClearance));
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.rtp.errorSave"));
		}
	};

	return (
		<section
			aria-label={t("coach.physical.rtp.title")}
			className="space-y-4 rounded-xl border border-border bg-surface p-4"
		>
			<div>
				<h4 className="font-semibold text-on-surface">
					{t("coach.physical.rtp.current", { stage: stageName(stage) })}
				</h4>
				{onStage !== null && (
					<p className="text-xs text-text-light">
						{onStage === 0
							? t("coach.physical.rtp.today")
							: t("coach.physical.rtp.daysOnStage", { days: String(onStage) })}
					</p>
				)}
			</div>
			<StageTrack
				stages={stageLabels()}
				current={step}
				lockedFrom={injury.needsClearance ? last : undefined}
				label={t("coach.physical.rtp.title")}
			/>
			<div className="max-w-2xl space-y-1 text-sm">
				<p className="font-medium text-on-surface">
					{step === last && !injury.needsClearance
						? t("coach.physical.rtp.available")
						: t("coach.physical.rtp.blocked")}
				</p>
				<p className="text-text-light">
					{stageMeaning(stage)}
					{injury.minuteCap != null &&
						` ${t("coach.physical.rtp.cap", { minutes: String(injury.minuteCap) })}`}
				</p>
			</div>

			{injury.needsClearance && (
				<Alert tone="warning">
					<p className="font-medium">{t("coach.physical.rtp.concussionTitle")}</p>
					<p className="mt-1 text-xs">{t("coach.physical.rtp.concussionBody")}</p>
				</Alert>
			)}
			{error && <Alert>{error}</Alert>}

			{canEdit && (
				<div className="flex flex-wrap gap-2">
					{step < last && (
						<Button
							size="sm"
							disabled={nextLocked}
							onClick={() => void move((step + 1) as SimpleStage)}
						>
							{t("coach.physical.rtp.advance", { stage: stageLabels()[step + 1] ?? "" })}
						</Button>
					)}
					{step > 0 && (
						<Button
							size="sm"
							variant="outline"
							onClick={() => void move((step - 1) as SimpleStage)}
						>
							{t("coach.physical.rtp.back", { stage: stageLabels()[step - 1] ?? "" })}
						</Button>
					)}
				</div>
			)}

			<Clearance injury={injury} canEdit={canEdit} onClearance={onClearance} />

			<InjuryRecord injury={injury} />

			{injury.history.length > 0 && (
				<div className="text-sm">
					<h5 className="font-semibold text-on-surface">{t("coach.physical.rtp.history")}</h5>
					<ul className="mt-1 space-y-0.5 text-text-light">
						{keyed([...injury.history].reverse(), (c) => `${c.changedOn}-${c.stage}`).map(
							({ key, row: change }) => (
								<li key={key}>
									{formatDate(change.changedOn)}:{" "}
									{change.changedBy
										? t("coach.physical.rtp.historyBy", {
												stage: stageName(change.stage),
												name: change.changedBy,
											})
										: stageName(change.stage)}
								</li>
							),
						)}
					</ul>
				</div>
			)}
		</section>
	);
}

function Clearance({
	injury,
	canEdit,
	onClearance,
}: Readonly<{
	injury: Injury;
	canEdit: boolean;
	onClearance: ReturnToPlayPanelProps["onClearance"];
}>) {
	const { clearance } = injury;
	if (!clearance && !canEdit) return null;
	// Optional unless a concussion owes one, so it stays out of the way.
	if (!clearance && !injury.needsClearance) {
		return (
			<details className="text-sm">
				<summary className="flex min-h-11 cursor-pointer items-center font-semibold text-on-surface">
					{t("coach.physical.rtp.clearanceTitle")}
				</summary>
				<ClearanceForm onSave={onClearance} />
			</details>
		);
	}
	return (
		<div className="space-y-2 text-sm">
			<h5 className="font-semibold text-on-surface">{t("coach.physical.rtp.clearanceTitle")}</h5>
			{clearance && (
				<p className="text-text-light">
					{t("coach.physical.rtp.clearanceDone", {
						name: clearance.name ?? "",
						role: clearance.role ? roleLabel(clearance.role) : "",
						date: clearance.date ? formatDate(clearance.date) : "",
					})}
					{clearance.fileUrl && (
						<>
							{" "}
							<a
								href={clearance.fileUrl}
								target="_blank"
								rel="noreferrer"
								className="font-medium text-primary underline"
							>
								{t("coach.physical.rtp.clearanceOpen")}
							</a>
						</>
					)}
				</p>
			)}
			{canEdit && <ClearanceForm onSave={onClearance} />}
		</div>
	);
}

function InjuryRecord({ injury }: Readonly<{ injury: Injury }>) {
	const when =
		injury.occurredIn &&
		(injury.matchMinute != null
			? t("coach.physical.rtp.inGame", {
					context: contextLabel(injury.occurredIn),
					minute: String(injury.matchMinute),
				})
			: injury.matchSet != null
				? t("coach.physical.rtp.inGameSet", {
						context: contextLabel(injury.occurredIn),
						set: String(injury.matchSet),
					})
				: contextLabel(injury.occurredIn));
	const what = [
		injury.kind && kindLabel(injury.kind),
		injury.bodyPart && bodyPartLabel(injury.bodyPart),
	]
		.filter(Boolean)
		.join(", ");
	const how = [
		injury.mechanism && mechanismLabel(injury.mechanism),
		injury.action && actionLabel(injury.action),
	]
		.filter(Boolean)
		.join(", ");
	const days = injury.severity
		? t("coach.physical.rtp.daysValue", {
				days: String(injury.daysLost),
				severity: severityLabel(injury.severity),
			})
		: t("coach.physical.rtp.daysPlain", { days: String(injury.daysLost) });
	const rows: [string, string | null | undefined][] = [
		[t("coach.physical.injuries.kind"), what],
		[t("coach.physical.injuries.occurredIn"), when],
		[t("coach.physical.injuries.mechanism"), how],
		[
			t("coach.physical.injuries.diagnosedBy"),
			injury.diagnosedBy && diagnosedByLabel(injury.diagnosedBy),
		],
		[
			t("coach.physical.injuries.parentNotified"),
			injury.parentNotified ? t("coach.physical.rtp.parentYes") : t("coach.physical.rtp.parentNo"),
		],
		[t("coach.physical.rtp.days"), days],
		[
			t("coach.physical.injuries.modifications"),
			injury.modifications.map(modificationLabel).join(", "),
		],
	];
	return (
		<div className="text-sm">
			<h5 className="font-semibold text-on-surface">{t("coach.physical.rtp.record")}</h5>
			<dl className="mt-1 space-y-0.5">
				{rows
					.filter(([, value]) => value)
					.map(([label, value]) => (
						<div key={label} className="flex justify-between gap-3">
							<dt className="text-text-light">{label}</dt>
							<dd className="text-right text-on-surface">{value}</dd>
						</div>
					))}
			</dl>
		</div>
	);
}
