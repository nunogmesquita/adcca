import { useEffect, useState } from "react";
import { fetchGamePlan, type GamePlan } from "@/api/coachGamePlan";
import { withinConnectionTime } from "@/api/http";
import { Drawer } from "@/components/ui";
import { t } from "@/i18n";
import { liveStore } from "../../live/liveQueue";
import { CourtDiagram } from "./CourtDiagram";
import { MoveThumb } from "./MoveThumb";

interface PlaybookDrawerProps {
	readonly teamId: string;
	readonly gameId: string;
	readonly onClose: () => void;
}

/**
 * The game's plan during the live game, read-only: the opponent note, then each move with its steps
 * and this game's note. With no network it reads the copy the device saved when the game was prepared.
 */
export function PlaybookDrawer({ teamId, gameId, onClose }: PlaybookDrawerProps) {
	const [plan, setPlan] = useState<GamePlan | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [saved, setSaved] = useState(false);
	const [open, setOpen] = useState(0);
	const [step, setStep] = useState(0);

	useEffect(() => {
		let cancelled = false;
		withinConnectionTime(fetchGamePlan(teamId, gameId))
			.catch(async () => {
				if (!cancelled) setSaved(true);
				return (await liveStore().loadSnapshot(gameId))?.plan ?? null;
			})
			.then((found) => !cancelled && setPlan(found?.exists ? found : null))
			.finally(() => !cancelled && setLoaded(true));
		return () => {
			cancelled = true;
		};
	}, [teamId, gameId]);

	const current = plan?.moves[open];
	const frame = current?.move.frames[step];

	return (
		<Drawer
			open
			onClose={onClose}
			title={t("coach.gamePlan.drawerTitle")}
			closeLabel={t("coach.gamePlan.drawerClose")}
			footer={saved ? t("coach.gamePlan.drawerOffline") : t("coach.gamePlan.drawerReadOnly")}
		>
			{!loaded ? null : !plan || plan.moves.length === 0 ? (
				<p className="text-base text-on-surface-variant">{t("coach.gamePlan.drawerEmpty")}</p>
			) : (
				<>
					{plan.opponentNote ? (
						<p className="rounded-lg bg-plan-training-bg p-3 text-base text-plan-training-text">
							{plan.opponentNote}
						</p>
					) : null}
					{current ? (
						<section className="rounded-xl border-2 border-navy p-3 dark:border-secondary">
							{current.chapter ? (
								<p className="text-sm text-on-surface-variant">{current.chapter}</p>
							) : null}
							<h3 className="mb-2 text-lg font-bold">{current.move.title}</h3>
							{frame ? (
								<CourtDiagram frame={frame} label={current.move.title} className="rounded-lg" />
							) : (
								<MoveThumb move={current.move} />
							)}
							{current.move.frames.length > 1 ? (
								<ol
									aria-label={t("coach.moves.editor.steps")}
									className="mt-2 flex flex-wrap gap-2"
								>
									{current.move.frames.map((_, i) => (
										// biome-ignore lint/suspicious/noArrayIndexKey: steps are numbered positions
										<li key={i}>
											<button
												type="button"
												aria-current={i === step ? "step" : undefined}
												aria-label={t("coach.gamePlan.step", { step: i + 1 })}
												onClick={() => setStep(i)}
												className={`size-11 rounded-full text-base font-bold ${
													i === step ? "bg-navy-fill text-on-navy-fill" : "border border-outline"
												}`}
											>
												{i + 1}
											</button>
										</li>
									))}
								</ol>
							) : null}
							{frame?.note ? <p className="mt-2 text-base">{frame.note}</p> : null}
							{current.move.keyPoints.length > 0 ? (
								<ul className="mt-2 list-disc pl-5 text-base leading-snug">
									{current.move.keyPoints.map((p) => (
										<li key={p}>{p}</li>
									))}
								</ul>
							) : null}
							{current.note ? (
								<p className="mt-2 text-base font-bold text-primary">{current.note}</p>
							) : null}
						</section>
					) : null}
					<ol className="flex flex-col gap-2">
						{plan.moves.map((entry, index) =>
							index === open ? null : (
								<li key={entry.move.id}>
									<button
										type="button"
										onClick={() => {
											setOpen(index);
											setStep(0);
										}}
										className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-outline-variant p-2 text-left"
									>
										<span className="w-28 shrink-0">
											<MoveThumb move={entry.move} />
										</span>
										<span className="min-w-0 flex-1">
											{entry.chapter ? (
												<span className="block text-sm text-on-surface-variant">
													{entry.chapter}
												</span>
											) : null}
											<span className="block text-base font-bold">{entry.move.title}</span>
											{entry.note ? (
												<span className="block text-sm text-primary">{entry.note}</span>
											) : null}
										</span>
									</button>
								</li>
							),
						)}
					</ol>
				</>
			)}
		</Drawer>
	);
}
