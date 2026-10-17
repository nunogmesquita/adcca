import type { TeamEvent } from "@/api/coachCalendar";
import { UT_PARTS } from "@/api/coachLibrary";
import { Crest } from "@/components/ui/Crest";
import { PrintSheet } from "@/components/ui/PrintSheet";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { exerciseVolume } from "../library/exerciseForm";
import { type PlanDraft, partMinutes, volumes } from "../plan/utPlan";
import { dayTitle } from "./CalendarAgenda";

interface UtPlanSheetProps {
	readonly teamName: string;
	/** The training session the plan is for. */
	readonly event: TeamEvent;
	readonly draft: PlanDraft;
	readonly sessionMinutes: number;
}

function Detail({ label, value }: { readonly label: string; readonly value: string | null }) {
	if (!value) return null;
	return (
		<p>
			<span className="font-semibold">{label}: </span>
			{value}
		</p>
	);
}

/** The training plan on paper: header, objectives and material, each part's exercises, and the notes. */
export function UtPlanSheet({ teamName, event, draft, sessionMinutes }: UtPlanSheetProps) {
	const when = lisbonParts(event.startsAt);
	const end = lisbonParts(event.endsAt);
	const rows = new Map(volumes(draft).map((row) => [row.key, row]));

	return (
		<PrintSheet>
			<article className="font-sans text-[10pt] leading-snug">
				<header className="flex items-center justify-between gap-6 bg-navy px-6 py-3 text-white">
					<div>
						<h1 className="font-display text-[22pt] uppercase leading-none tracking-wide">
							{t("coach.plan.sheet.title")}
							{event.utNumber != null &&
								` · ${t("coach.plan.sheet.ut", { number: String(event.utNumber) })}`}
						</h1>
						<p className="mt-1 text-[11pt] text-white/90">{teamName}</p>
						<p className="text-[9pt] text-white/80 first-letter:uppercase">
							{dayTitle(when.date)} · {when.time}–{end.time} ·{" "}
							{t("coach.plan.sheet.minutes", { minutes: String(sessionMinutes) })}
							{event.location && ` · ${event.location}`}
						</p>
					</div>
					<Crest className="h-14 w-auto" size={56} />
				</header>

				<div className="mt-3 grid grid-cols-2 gap-4">
					<Detail label={t("coach.plan.objectives")} value={draft.objectives.trim() || null} />
					<Detail label={t("coach.plan.material")} value={draft.material.trim() || null} />
				</div>

				{UT_PARTS.map((part) => {
					const exercises = draft.exercises.filter((e) => e.content.part === part);
					if (exercises.length === 0) return null;
					return (
						<section key={part} className="mt-4">
							<h2 className="flex items-baseline justify-between border-b-2 border-navy font-display text-[13pt] uppercase tracking-wide">
								{t(`coach.library.part.${part}`)}
								<span className="text-[9pt] normal-case">
									{t("coach.plan.partTotal", { minutes: String(partMinutes(draft, part)) })}
								</span>
							</h2>
							{exercises.map((e) => {
								const c = e.content;
								return (
									<div
										key={e.key}
										className="grid grid-cols-[34mm_1fr_44mm] gap-3 break-inside-avoid border-b border-neutral-300 py-2"
									>
										<div>
											{c.diagramUrl ? (
												<img
													src={c.diagramUrl}
													alt=""
													className="h-[28mm] w-full border border-neutral-300 object-contain"
												/>
											) : (
												<div className="flex h-[28mm] items-center justify-center border border-dashed border-neutral-300 text-[8pt] text-neutral-500">
													{t("coach.plan.sheet.scheme")}
												</div>
											)}
										</div>
										<div className="space-y-0.5">
											<p className="text-[11pt] font-semibold">{c.name}</p>
											<Detail label={t("coach.plan.sheet.form")} value={c.form} />
											<Detail label={t("coach.plan.sheet.space")} value={c.space} />
											<Detail
												label={t("coach.plan.sheet.players")}
												value={c.players == null ? null : String(c.players)}
											/>
											<Detail label={t("coach.plan.sheet.constraints")} value={c.constraints} />
											<Detail label={t("coach.plan.sheet.objectives")} value={c.objectives} />
											<Detail label={t("coach.plan.sheet.description")} value={c.description} />
										</div>
										<dl className="space-y-0.5 text-[9pt]">
											<Row
												label={t("coach.plan.sheet.durationShort")}
												value={c.durationMinutes == null ? null : `${c.durationMinutes} min`}
											/>
											<Row
												label={t("coach.plan.sheet.repetitions")}
												value={c.repetitions == null ? null : `${c.repetitions}x`}
											/>
											<Row
												label={t("coach.plan.sheet.rest")}
												value={c.restSeconds == null ? null : `${c.restSeconds} s`}
											/>
											<Row
												label={t("coach.plan.sheet.volume")}
												value={exerciseVolume(c) > 0 ? `${exerciseVolume(c)} min` : null}
											/>
											<Row
												label={t("coach.plan.sheet.cumulative")}
												value={rows.get(e.key) ? `${rows.get(e.key)?.cumulative} min` : null}
											/>
										</dl>
									</div>
								);
							})}
						</section>
					);
				})}

				{draft.observations.trim() && (
					<section className="mt-4 break-inside-avoid border border-neutral-300 p-3">
						<h2 className="font-display text-[12pt] uppercase tracking-wide">
							{t("coach.plan.observations")}
						</h2>
						<p className="mt-1 whitespace-pre-line">{draft.observations}</p>
					</section>
				)}
			</article>
		</PrintSheet>
	);
}

function Row({ label, value }: { readonly label: string; readonly value: string | null }) {
	if (!value) return null;
	return (
		<div className="flex justify-between gap-2 border-b border-neutral-200">
			<dt className="font-semibold">{label}</dt>
			<dd>{value}</dd>
		</div>
	);
}
