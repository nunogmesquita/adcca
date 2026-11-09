import type {
	BodyPart,
	ClearanceRole,
	DiagnosedBy,
	EmdStatus,
	GateTestKind,
	Injury,
	InjuryAction,
	InjuryContext,
	InjuryInput,
	InjuryKind,
	InjuryMechanism,
	InjuryModification,
	InjurySeverity,
} from "@/api/coachPhysical";
import { t } from "@/i18n";
import { VOLEIBOL } from "@/utils/sportRules";

export const LAST_STAGE = 7;
/** From here a concussion needs the doctor. */
export const CONTACT_STAGE = 4;
export const GATE_SYMMETRY = 90;

export const BODY_PARTS: readonly BodyPart[] = [
	"TORNOZELO",
	"JOELHO",
	"VIRILHA",
	"COXA",
	"GEMEO",
	"PE",
	"ANCA",
	"COSTAS",
	"OMBRO",
	"BRACO",
	"MAO",
	"CABECA",
	"OUTRA",
];
export const INJURY_KINDS: readonly InjuryKind[] = [
	"ENTORSE",
	"MUSCULAR",
	"CONTUSAO",
	"FRATURA",
	"TENDAO",
	"CONCUSSAO",
	"OUTRA",
];
export const MECHANISMS: readonly InjuryMechanism[] = ["CONTACT", "NON_CONTACT", "OVERUSE"];
export const ACTIONS: readonly InjuryAction[] = ["LANDING", "CUTTING", "COLLISION", "BALL_IMPACT"];
const VOLLEYBALL_ACTIONS: readonly InjuryAction[] = [
	"SPIKE_LANDING",
	"BLOCK_LANDING",
	"NET_CONTACT",
	"BALL_TO_HAND",
	"DIVE",
	"COLLISION",
];
export const CONTEXTS: readonly InjuryContext[] = ["GAME", "TRAINING", "OTHER"];
export const DIAGNOSED_BY: readonly DiagnosedBy[] = ["SELF", "COACH", "PHYSIO", "DOCTOR"];
export const MODIFICATIONS: readonly InjuryModification[] = [
	"NO_CONTACT",
	"NO_JUMPS",
	"NO_SHOTS",
	"MINUTE_CAP",
	"GOALKEEPER_ONLY",
];
const VOLLEYBALL_MODIFICATIONS: readonly InjuryModification[] = [
	"NO_JUMPS",
	"NO_BLOCK_SPIKE",
	"NO_DIVING",
	"MINUTE_CAP",
];

const unique = <T>(lists: readonly (readonly T[])[]): T[] => [...new Set(lists.flat())];

/**
 * What an injury may say the player was doing, and what they may not do, in the terms of the
 * athlete's sports; both sports' terms for a player of both, futsal's when none is known. A value
 * already on the injury is always kept.
 */
export function injuryTerms(
	sports: readonly string[],
	injury?: { action: InjuryAction | null; modifications: readonly InjuryModification[] } | null,
): {
	actions: InjuryAction[];
	modifications: InjuryModification[];
	sets: boolean;
	minutes: boolean;
} {
	const volleyball = sports.includes(VOLEIBOL);
	const futsal = sports.length === 0 || sports.some((s) => s !== VOLEIBOL);
	const actions = unique([
		futsal ? ACTIONS : [],
		volleyball ? VOLLEYBALL_ACTIONS : [],
		injury?.action ? [injury.action] : [],
	]);
	const modifications = unique([
		futsal ? MODIFICATIONS : [],
		volleyball ? VOLLEYBALL_MODIFICATIONS : [],
		injury?.modifications ?? [],
	]);
	return { actions, modifications, sets: volleyball, minutes: futsal };
}
export const CLEARANCE_ROLES: readonly ClearanceRole[] = ["DOCTOR", "PHYSIO", "OTHER"];
export const GATE_TESTS: readonly GateTestKind[] = [
	"SINGLE_HOP",
	"TRIPLE_HOP",
	"CALF_RAISES",
	"SINGLE_LEG_SQUAT",
];

const LABELS = {
	bodyPart: {
		TORNOZELO: () => t("coach.physical.rtp.bodyPart.TORNOZELO"),
		JOELHO: () => t("coach.physical.rtp.bodyPart.JOELHO"),
		VIRILHA: () => t("coach.physical.rtp.bodyPart.VIRILHA"),
		COXA: () => t("coach.physical.rtp.bodyPart.COXA"),
		GEMEO: () => t("coach.physical.rtp.bodyPart.GEMEO"),
		PE: () => t("coach.physical.rtp.bodyPart.PE"),
		ANCA: () => t("coach.physical.rtp.bodyPart.ANCA"),
		COSTAS: () => t("coach.physical.rtp.bodyPart.COSTAS"),
		OMBRO: () => t("coach.physical.rtp.bodyPart.OMBRO"),
		BRACO: () => t("coach.physical.rtp.bodyPart.BRACO"),
		MAO: () => t("coach.physical.rtp.bodyPart.MAO"),
		CABECA: () => t("coach.physical.rtp.bodyPart.CABECA"),
		OUTRA: () => t("coach.physical.rtp.bodyPart.OUTRA"),
	},
	kind: {
		ENTORSE: () => t("coach.physical.rtp.kind.ENTORSE"),
		MUSCULAR: () => t("coach.physical.rtp.kind.MUSCULAR"),
		CONTUSAO: () => t("coach.physical.rtp.kind.CONTUSAO"),
		FRATURA: () => t("coach.physical.rtp.kind.FRATURA"),
		TENDAO: () => t("coach.physical.rtp.kind.TENDAO"),
		CONCUSSAO: () => t("coach.physical.rtp.kind.CONCUSSAO"),
		OUTRA: () => t("coach.physical.rtp.kind.OUTRA"),
	},
	mechanism: {
		CONTACT: () => t("coach.physical.rtp.mechanism.CONTACT"),
		NON_CONTACT: () => t("coach.physical.rtp.mechanism.NON_CONTACT"),
		OVERUSE: () => t("coach.physical.rtp.mechanism.OVERUSE"),
	},
	action: {
		LANDING: () => t("coach.physical.rtp.action.LANDING"),
		CUTTING: () => t("coach.physical.rtp.action.CUTTING"),
		COLLISION: () => t("coach.physical.rtp.action.COLLISION"),
		BALL_IMPACT: () => t("coach.physical.rtp.action.BALL_IMPACT"),
		SPIKE_LANDING: () => t("coach.physical.rtp.action.SPIKE_LANDING"),
		BLOCK_LANDING: () => t("coach.physical.rtp.action.BLOCK_LANDING"),
		NET_CONTACT: () => t("coach.physical.rtp.action.NET_CONTACT"),
		BALL_TO_HAND: () => t("coach.physical.rtp.action.BALL_TO_HAND"),
		DIVE: () => t("coach.physical.rtp.action.DIVE"),
	},
	context: {
		GAME: () => t("coach.physical.rtp.context.GAME"),
		TRAINING: () => t("coach.physical.rtp.context.TRAINING"),
		OTHER: () => t("coach.physical.rtp.context.OTHER"),
	},
	diagnosedBy: {
		SELF: () => t("coach.physical.rtp.diagnosedBy.SELF"),
		COACH: () => t("coach.physical.rtp.diagnosedBy.COACH"),
		PHYSIO: () => t("coach.physical.rtp.diagnosedBy.PHYSIO"),
		DOCTOR: () => t("coach.physical.rtp.diagnosedBy.DOCTOR"),
	},
	modification: {
		NO_CONTACT: () => t("coach.physical.rtp.modification.NO_CONTACT"),
		NO_JUMPS: () => t("coach.physical.rtp.modification.NO_JUMPS"),
		NO_SHOTS: () => t("coach.physical.rtp.modification.NO_SHOTS"),
		MINUTE_CAP: () => t("coach.physical.rtp.modification.MINUTE_CAP"),
		GOALKEEPER_ONLY: () => t("coach.physical.rtp.modification.GOALKEEPER_ONLY"),
		NO_BLOCK_SPIKE: () => t("coach.physical.rtp.modification.NO_BLOCK_SPIKE"),
		NO_DIVING: () => t("coach.physical.rtp.modification.NO_DIVING"),
	},
	role: {
		DOCTOR: () => t("coach.physical.rtp.role.DOCTOR"),
		PHYSIO: () => t("coach.physical.rtp.role.PHYSIO"),
		OTHER: () => t("coach.physical.rtp.role.OTHER"),
	},
	gate: {
		SINGLE_HOP: () => t("coach.physical.rtp.gate.SINGLE_HOP"),
		TRIPLE_HOP: () => t("coach.physical.rtp.gate.TRIPLE_HOP"),
		CALF_RAISES: () => t("coach.physical.rtp.gate.CALF_RAISES"),
		SINGLE_LEG_SQUAT: () => t("coach.physical.rtp.gate.SINGLE_LEG_SQUAT"),
	},
	severity: {
		MINIMAL: () => t("coach.physical.rtp.severity.MINIMAL"),
		MILD: () => t("coach.physical.rtp.severity.MILD"),
		MODERATE: () => t("coach.physical.rtp.severity.MODERATE"),
		SEVERE: () => t("coach.physical.rtp.severity.SEVERE"),
	},
	emd: {
		VALID: () => t("coach.physical.emd.VALID"),
		EXPIRING: () => t("coach.physical.emd.EXPIRING"),
		EXPIRED: () => t("coach.physical.emd.EXPIRED"),
		NOT_FIT: () => t("coach.physical.emd.NOT_FIT"),
		MISSING: () => t("coach.physical.emd.MISSING"),
	},
} as const;

export const bodyPartLabel = (v: BodyPart) => LABELS.bodyPart[v]();
export const kindLabel = (v: InjuryKind) => LABELS.kind[v]();
export const mechanismLabel = (v: InjuryMechanism) => LABELS.mechanism[v]();
export const actionLabel = (v: InjuryAction) => LABELS.action[v]();
export const contextLabel = (v: InjuryContext) => LABELS.context[v]();
export const diagnosedByLabel = (v: DiagnosedBy) => LABELS.diagnosedBy[v]();
export const modificationLabel = (v: InjuryModification) => LABELS.modification[v]();
export const roleLabel = (v: ClearanceRole) => LABELS.role[v]();
export const gateLabel = (v: GateTestKind) => LABELS.gate[v]();
export const severityLabel = (v: InjurySeverity) => LABELS.severity[v]();
export const emdLabel = (v: EmdStatus) => LABELS.emd[v]();

const STAGE_NAMES = [
	() => t("coach.physical.rtp.stage0"),
	() => t("coach.physical.rtp.stage1"),
	() => t("coach.physical.rtp.stage2"),
	() => t("coach.physical.rtp.stage3"),
	() => t("coach.physical.rtp.stage4"),
	() => t("coach.physical.rtp.stage5"),
	() => t("coach.physical.rtp.stage6"),
	() => t("coach.physical.rtp.stage7"),
];

const STAGE_MEANINGS = [
	() => t("coach.physical.rtp.can0"),
	() => t("coach.physical.rtp.can1"),
	() => t("coach.physical.rtp.can2"),
	() => t("coach.physical.rtp.can3"),
	() => t("coach.physical.rtp.can4"),
	() => t("coach.physical.rtp.can5"),
	() => t("coach.physical.rtp.can6"),
	() => t("coach.physical.rtp.can7"),
];

export const stageName = (stage: number) => STAGE_NAMES[stage]?.() ?? "";
export const stageMeaning = (stage: number) => STAGE_MEANINGS[stage]?.() ?? "";
export const stageLabels = () => STAGE_NAMES.map((name) => name());

/** The highest control-chaos level each stage can take, from the spec's scale. */
const MAX_CONTROL_CHAOS = [0, 0, 1, 2, 3, 4, 5, 5];

export function canDoExercise(stage: number | null, controlChaos: number): boolean {
	return stage != null && (MAX_CONTROL_CHAOS[stage] ?? 0) >= controlChaos;
}

/** Who of the squad can take an exercise of this level; an injury with no stage counts as out. */
export function ableCount(
	squad: readonly { injury: { stage: number | null } | null }[],
	controlChaos: number,
): number {
	return squad.filter((a) => a.injury === null || canDoExercise(a.injury.stage, controlChaos))
		.length;
}

/** Everything an edit must send back, since the server replaces the record with what it gets. */
export function injuryInput(injury: Injury): InjuryInput {
	return {
		startedOn: injury.startedOn,
		endedOn: injury.endedOn,
		description: injury.description,
		expectedReturn: injury.expectedReturn,
		notes: injury.notes,
		bodyPart: injury.bodyPart,
		kind: injury.kind,
		mechanism: injury.mechanism,
		action: injury.action,
		occurredIn: injury.occurredIn,
		matchMinute: injury.matchMinute,
		matchSet: injury.matchSet,
		diagnosedBy: injury.diagnosedBy,
		parentNotified: injury.parentNotified,
		modifications: injury.modifications,
		minuteCap: injury.minuteCap,
	};
}

/** The latest symmetry of the hop tests, the check the spec's gate reads. */
export function latestSymmetry(injury: Injury): number | null {
	const hops = injury.gateTests.filter((g) => g.test === "SINGLE_HOP" || g.test === "TRIPLE_HOP");
	return hops.at(-1)?.symmetryPercent ?? null;
}

/** Days since the player reached the stage they are on. */
export function daysOnStage(injury: Injury, today: string): number | null {
	const since = injury.history.at(-1)?.changedOn;
	if (!since) return null;
	return Math.round((Date.parse(today) - Date.parse(since)) / 86_400_000);
}

/** Stable keys for rows that can repeat exactly, like two moves on one day. */
export function keyed<T>(rows: readonly T[], keyOf: (row: T) => string) {
	const seen = new Map<string, number>();
	return rows.map((row) => {
		const base = keyOf(row);
		const count = (seen.get(base) ?? 0) + 1;
		seen.set(base, count);
		return { key: `${base}-${count}`, row };
	});
}
