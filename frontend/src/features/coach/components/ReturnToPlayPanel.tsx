import { type FormEvent, useState } from "react";
import type { ClearanceRole, GateTestInput, GateTestKind, Injury } from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Button } from "@/components/ui";
import { StageTrack } from "@/components/ui/StageTrack";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import { formatNumber, parseResult } from "../physical/physical";
import {
	actionLabel,
	bodyPartLabel,
	CONTACT_STAGE,
	contextLabel,
	daysOnStage,
	diagnosedByLabel,
	GATE_SYMMETRY,
	GATE_TESTS,
	gateLabel,
	keyed,
	kindLabel,
	LAST_STAGE,
	latestSymmetry,
	mechanismLabel,
	modificationLabel,
	roleLabel,
	severityLabel,
	stageLabels,
	stageMeaning,
	stageName,
} from "../physical/rtp";
import { ClearanceForm } from "./ClearanceForm";

interface ReturnToPlayPanelProps {
	readonly injury: Injury;
	/** Only the coaches of the athlete's current squad write; everyone else reads. */
	readonly canEdit: boolean;
	readonly onMove: (stage: number) => Promise<void>;
	readonly onGateTest: (input: GateTestInput) => Promise<void>;
	readonly onClearance: (input: {
		name: string;
		role: ClearanceRole;
		date: string;
		file: File;
	}) => Promise<void>;
}

/** Where a player is on the way back: the stage, what it allows, its checks and its record. */
export function ReturnToPlayPanel({
	injury,
	canEdit,
	onMove,
	onGateTest,
	onClearance,
}: ReturnToPlayPanelProps) {
	const [error, setError] = useState<string | null>(null);
	const stage = injury.stage ?? 0;
	const next = stage + 1;
	const nextLocked = injury.needsClearance && next >= CONTACT_STAGE;
	const onStage = daysOnStage(injury, todayIso());

	const move = async (target: number) => {
		setError(null);
		try {
			await onMove(target);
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
				current={stage}
				lockedFrom={injury.needsClearance ? CONTACT_STAGE : undefined}
				label={t("coach.physical.rtp.title")}
			/>
			<div className="max-w-2xl space-y-1 text-sm">
				<p className="font-medium text-on-surface">
					{stage === LAST_STAGE && !injury.needsClearance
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
					{stage < LAST_STAGE && (
						<Button size="sm" disabled={nextLocked} onClick={() => void move(next)}>
							{t("coach.physical.rtp.advance", { stage: String(next) })}
						</Button>
					)}
					{stage > 0 && (
						<Button size="sm" variant="outline" onClick={() => void move(stage - 1)}>
							{t("coach.physical.rtp.back", { stage: String(stage - 1) })}
						</Button>
					)}
				</div>
			)}

			{stage < LAST_STAGE && <GateChecks injury={injury} />}

			<GateTests injury={injury} canEdit={canEdit} onGateTest={onGateTest} />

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
												stage: String(change.stage),
												name: change.changedBy,
											})
										: t("coach.physical.rtp.historyRow", { stage: String(change.stage) })}
								</li>
							),
						)}
					</ul>
				</div>
			)}
		</section>
	);
}

function GateChecks({ injury }: Readonly<{ injury: Injury }>) {
	const symmetry = latestSymmetry(injury);
	return (
		<div className="text-sm">
			<h5 className="font-semibold text-on-surface">{t("coach.physical.rtp.checksTitle")}</h5>
			<ul className="mt-1 list-inside list-disc space-y-0.5 text-text-light">
				<li>{t("coach.physical.rtp.checkPain")}</li>
				<li>{t("coach.physical.rtp.checkSwelling")}</li>
				<li>
					{symmetry === null
						? t("coach.physical.rtp.checkSymmetryEmpty", { goal: String(GATE_SYMMETRY) })
						: t("coach.physical.rtp.checkSymmetry", {
								value: String(symmetry),
								goal: String(GATE_SYMMETRY),
							})}
				</li>
			</ul>
		</div>
	);
}

function GateTests({
	injury,
	canEdit,
	onGateTest,
}: Readonly<{
	injury: Injury;
	canEdit: boolean;
	onGateTest: (input: GateTestInput) => Promise<void>;
}>) {
	const [test, setTest] = useState<GateTestKind>("SINGLE_HOP");
	const [injured, setInjured] = useState("");
	const [healthy, setHealthy] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		const injuredSide = parseResult(injured);
		const healthySide = parseResult(healthy);
		if (typeof injuredSide !== "number" || typeof healthySide !== "number") {
			setError(t("coach.physical.rtp.gateInvalid"));
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await onGateTest({ test, injuredSide, healthySide });
			setInjured("");
			setHealthy("");
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.rtp.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	if (!canEdit && injury.gateTests.length === 0) return null;
	return (
		<div className="space-y-2 text-sm">
			<h5 className="font-semibold text-on-surface">{t("coach.physical.rtp.gateTitle")}</h5>
			{injury.gateTests.length > 0 && (
				<ul className="space-y-0.5 text-text-light">
					{keyed(injury.gateTests, (g) => `${g.test}-${g.testedOn}`).map(({ key, row: result }) => (
						<li key={key}>
							{formatDate(result.testedOn)}: {gateLabel(result.test)},{" "}
							{t("coach.physical.rtp.gateRow", {
								injured: formatNumber(result.injuredSide),
								healthy: formatNumber(result.healthySide),
							})}
							{result.symmetryPercent !== null &&
								` (${t("coach.physical.rtp.gateSymmetry", { value: String(result.symmetryPercent) })})`}
						</li>
					))}
				</ul>
			)}
			{canEdit && (
				<form onSubmit={submit} className="space-y-2">
					{error && <Alert>{error}</Alert>}
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<SelectField
							label={t("coach.physical.rtp.gateTest")}
							value={test}
							options={GATE_TESTS.map((g) => ({ value: g, label: gateLabel(g) }))}
							onChange={(next) => setTest(next as GateTestKind)}
						/>
						<Field
							label={t("coach.physical.rtp.gateInjured")}
							value={injured}
							onChange={setInjured}
						/>
						<Field
							label={t("coach.physical.rtp.gateHealthy")}
							value={healthy}
							onChange={setHealthy}
						/>
					</div>
					<Button
						type="submit"
						size="sm"
						variant="outline"
						loading={busy}
						loadingText={t("common.saving")}
					>
						{t("coach.physical.rtp.gateAdd")}
					</Button>
				</form>
			)}
		</div>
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
