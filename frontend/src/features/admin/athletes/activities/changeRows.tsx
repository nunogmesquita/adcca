import type {
	ActivityChangeCost,
	ActivityChangePreview,
	ActivityRemovalPreview,
	AthleteActivity,
	AthleteActivityTeam,
	TeamChoice,
} from "@/api/athleteActivities";
import type { AthleteDetail } from "@/api/athletes";
import { t } from "@/i18n";
import { formatMonth, todayIso } from "@/utils/dateUtils";
import { genderKey } from "@/utils/genderKey";
import { money } from "@/utils/money";
import type { HeldTeam } from "./activityDraft";
import { Lines, type SummaryRow } from "./ChangeSummary";
import { MonthlyFeeChange } from "./MonthlyFeeChange";
import { activityName, guardianKey } from "./words";

const capitalised = (text: string) => text.charAt(0).toLocaleUpperCase("pt-PT") + text.slice(1);
const thisMonth = () => todayIso().slice(0, 7);

function fixedFeeText(cost: ActivityChangeCost, gender: string): string | null {
	if (cost.fixedFee === "ATHLETE") return t(`gendered.${genderKey(gender)}.fixedFee`);
	return cost.fixedFee && t("admin.athletes.activities.changes.fixedActivity");
}

/** The monthly fee, and from which invoice on when it does not change this month. */
function monthlyRow(cost: ActivityChangeCost, gender: string, waitlisted: boolean): SummaryRow {
	if (waitlisted && cost.monthlyAfter === 0) {
		return {
			label: t("admin.athletes.activities.changes.monthly"),
			value: t("admin.athletes.activities.changes.nothingYet"),
		};
	}
	const changes = cost.monthlyAfter !== cost.monthlyBefore;
	const fixed = fixedFeeText(cost, gender);
	const startsNow = cost.firstMonth?.month === thisMonth();
	const notes = [
		fixed,
		waitlisted && t("admin.athletes.activities.changes.sameForNow"),
		!waitlisted && !changes && !fixed && t("admin.athletes.activities.changes.same"),
		changes &&
			cost.billedFrom &&
			!startsNow &&
			t("admin.athletes.activities.changes.from", { month: formatMonth(cost.billedFrom, "long") }),
	].filter((note): note is string => Boolean(note));
	return {
		label: t("admin.athletes.activities.changes.monthly"),
		value: <MonthlyFeeChange before={cost.monthlyBefore} after={cost.monthlyAfter} notes={notes} />,
	};
}

/** What a new place costs in its first month, when that is this one. */
function firstMonthRow({ firstMonth, invoicedToday }: ActivityChangeCost): SummaryRow | null {
	if (!firstMonth || firstMonth.amount === 0 || firstMonth.month !== thisMonth()) return null;
	const { percentage, month } = firstMonth;
	const share =
		percentage === 100
			? t("admin.athletes.activities.changes.fullMonth")
			: percentage === 50
				? t("admin.athletes.activities.changes.halfMonth")
				: t("admin.athletes.activities.changes.share", { percentage });
	const invoice = invoicedToday
		? t("admin.athletes.activities.changes.invoiceToday")
		: t("admin.athletes.activities.changes.invoiceOf", { month: formatMonth(month, "long") });
	return {
		label: t("admin.athletes.activities.changes.thisMonth"),
		value: `${money(firstMonth.amount)} (${share}), ${invoice}`,
	};
}

function initialFeesRow(cost: ActivityChangeCost, withFirstMonth: boolean): SummaryRow {
	const invoice = withFirstMonth
		? t("admin.athletes.activities.changes.sameInvoice")
		: cost.invoicedToday
			? t("admin.athletes.activities.changes.invoiceToday")
			: t("admin.athletes.activities.changes.nextInvoice");
	return {
		label: t("admin.athletes.activities.changes.initialFees"),
		value:
			cost.initialFees > 0
				? `${money(cost.initialFees)}, ${invoice}`
				: t("admin.athletes.activities.changes.noInitialFees"),
	};
}

interface CostContext {
	gender: string;
	waitlisted: boolean;
	/** A place the athlete did not have: it has a first month, and may bring the season's one-off fees. */
	newPlace: boolean;
}

function costRows(
	cost: ActivityChangeCost,
	{ gender, waitlisted, newPlace }: CostContext,
): SummaryRow[] {
	const monthly = monthlyRow(cost, gender, waitlisted);
	if (waitlisted) return [monthly];
	if (cost.suspended) {
		return [
			monthly,
			{
				label: t("admin.athletes.activities.changes.suspension"),
				value: t("admin.athletes.activities.changes.suspended"),
			},
		];
	}
	const changes = cost.monthlyAfter !== cost.monthlyBefore;
	const firstMonth = firstMonthRow(cost);
	const rows: (SummaryRow | null | false)[] = [
		monthly,
		changes &&
			!cost.billedFrom && {
				label: t("admin.athletes.activities.changes.invoices"),
				value: t("admin.athletes.activities.changes.seasonOver"),
			},
		changes &&
			cost.alreadyBilledMonth !== null && {
				label: capitalised(formatMonth(cost.alreadyBilledMonth, "long")),
				value: t("admin.athletes.activities.changes.issued"),
			},
		firstMonth,
		(newPlace || cost.initialFees > 0) && initialFeesRow(cost, firstMonth !== null),
	];
	return rows.filter((row): row is SummaryRow => Boolean(row));
}

/** What a change does beyond the fee, the teams and the email: who gets the place, and what else ends. */
function placeRows(effects: ActivityChangePreview): SummaryRow[] {
	const { promotes, stopsWaitingFor, ends } = effects;
	return [
		...(ends.length > 0
			? [
					{
						label: t("admin.athletes.activities.changes.ends"),
						value: <Lines items={ends.map(activityName)} />,
					},
				]
			: []),
		...(promotes ? [promotesRow()] : []),
		...(stopsWaitingFor.length > 0
			? [
					{
						label: t("admin.athletes.activities.changes.waitlist"),
						value: stopsWaitingFor
							.map((a) =>
								t("admin.athletes.activities.changes.stopsWaiting", { activity: activityName(a) }),
							)
							.join(". "),
					},
				]
			: []),
	];
}

function promotesRow(): SummaryRow {
	return {
		label: t("admin.athletes.activities.changes.place"),
		value: t("admin.athletes.activities.changes.promotes"),
	};
}

function emailRow(value: string): SummaryRow {
	return { label: t("admin.athletes.activities.changes.email"), value };
}

/** The teams the athlete leaves, with the shirt number each one frees, and those joined. */
function teamRows(
	left: readonly AthleteActivityTeam[],
	joined: readonly TeamChoice[] = [],
): SummaryRow[] {
	const lines = [
		...joined.map((team) => t("admin.athletes.activities.changes.joins", { team: team.name })),
		...left.map((team) =>
			team.jerseyNumber == null
				? t("admin.athletes.activities.changes.leaves", { team: team.name })
				: t("admin.athletes.activities.changes.leavesNumber", {
						team: team.name,
						number: team.jerseyNumber,
					}),
		),
	];
	if (lines.length === 0) return [];
	return [{ label: t("admin.athletes.activities.changes.teams"), value: <Lines items={lines} /> }];
}

/** The teams stay as they are while the athlete waits for a place elsewhere. */
function keptTeamsRow(teams: readonly AthleteActivityTeam[]): SummaryRow[] {
	if (teams.length === 0) return [];
	return [
		{
			label: t("admin.athletes.activities.changes.teams"),
			value: t("admin.athletes.activities.changes.keepsTeams", {
				teams: teams.map((team) => team.name).join(", "),
			}),
		},
	];
}

interface ActivityChange {
	athlete: Pick<AthleteDetail, "gender" | "parent">;
	/** The activity changed; null for one added. */
	editing: AthleteActivity | null;
	effects: ActivityChangePreview;
	/** The teams the athlete has through what is changed, and those of them that are left. */
	held: readonly HeldTeam[];
	left: readonly AthleteActivityTeam[];
}

/** What adding an activity, or changing one to another, does. */
export function activityChangeRows({
	athlete,
	editing,
	effects,
	held,
	left,
}: ActivityChange): SummaryRow[] {
	const { cost, waitlisted } = effects;
	const newPlace = !editing || (editing.status === "WAITLISTED" && editing.replaces.length === 0);
	return [
		...costRows(cost, { gender: athlete.gender, waitlisted, newPlace }),
		...(waitlisted ? keptTeamsRow(held.map(({ team }) => team)) : teamRows(left)),
		...placeRows(effects),
		emailRow(changeEmail(athlete.parent.relation, editing !== null, effects)),
	];
}

/** Adding tells the guardian; changing does not, though an invoice sent today still reaches them. */
function changeEmail(relation: string, changes: boolean, effects: ActivityChangePreview): string {
	if (!changes) return t(`admin.athletes.activities.guardian.${guardianKey(relation)}.told`);
	if (effects.waitlisted) return t("admin.athletes.activities.changes.noEmailNow");
	return effects.cost.invoicedToday
		? t("admin.athletes.activities.changes.onlyInvoiceEmail")
		: t("admin.athletes.activities.changes.noEmail");
}

/** What changing only the teams of an activity does. */
export function teamsOnlyRows(
	left: readonly AthleteActivityTeam[],
	joined: readonly TeamChoice[],
): SummaryRow[] {
	return [
		{
			label: t("admin.athletes.activities.changes.monthly"),
			value: t("admin.athletes.activities.changes.feeSame"),
		},
		...teamRows(left, joined),
		emailRow(t("admin.athletes.activities.changes.noEmail")),
	];
}

/** What removing an activity does, besides the invoices to decide on. [told] says who gets the email. */
export function removalRows(
	activity: AthleteActivity,
	{ monthlyBefore, monthlyAfter, promotes }: ActivityRemovalPreview,
	told: string,
): SummaryRow[] {
	const waits = activity.status === "WAITLISTED";
	const same = monthlyBefore === monthlyAfter;
	return [
		{
			label: t("admin.athletes.activities.changes.monthly"),
			value: (
				<MonthlyFeeChange
					before={monthlyBefore}
					after={monthlyAfter}
					notes={same ? [t("admin.athletes.activities.changes.same")] : []}
				/>
			),
		},
		...teamRows(activity.teams),
		...(promotes ? [promotesRow()] : []),
		...waitRows(activity, waits),
		emailRow(told),
	];
}

function waitRows({ waitingFor, replaces }: AthleteActivity, waits: boolean): SummaryRow[] {
	const lines = [
		...(waits ? [t("admin.athletes.activities.changes.losesPlace")] : []),
		...replaces.map((kept) =>
			t("admin.athletes.activities.changes.keeps", { activity: activityName(kept) }),
		),
		...(waitingFor
			? [
					t("admin.athletes.activities.changes.keepsWaiting", {
						activity: activityName(waitingFor),
					}),
				]
			: []),
	];
	if (lines.length === 0) return [];
	return [
		{ label: t("admin.athletes.activities.changes.waitlist"), value: <Lines items={lines} /> },
	];
}
