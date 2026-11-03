import { useEffect, useState } from "react";
import { fetchGamePlan, type GamePlan } from "@/api/coachGamePlan";
import { withinConnectionTime } from "@/api/http";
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
		<>
			<div aria-hidden="true" className="fixed inset-0 z-40 bg-black/50" onClick={onClose} />
			<aside
				role="dialog"
				aria-modal="true"
				aria-labelledby="playbook-drawer-title"
				onKeyDown={(e) => e.key === "Escape" && onClose()}
				className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-surface shadow-2xl"
			>
				<div className="flex items-center gap-3 border-b border-outline-variant px-5 py-3">
					<h2
						id="playbook-drawer-title"
						className="flex-1 text-xl font-bold text-navy dark:text-on-surface"
					>
						{t("coach.gamePlan.drawerTitle")}
					</h2>
					<button
						type="button"
						aria-label={t("coach.gamePlan.drawerClose")}
						onClick={onClose}
						// biome-ignore lint/a11y/noAutofocus: the drawer is a dialog; focus starts on its close button
						autoFocus
						className="inline-flex size-12 items-center justify-center rounded-lg bg-surface-container"
					>
						<svg
							viewBox="0 0 24 24"
							width="20"
							height="20"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							aria-hidden="true"
						>
							<path d="M6 6l12 12M18 6L6 18" />
						</svg>
					</button>
				</div>
				<div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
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
										<ol aria-label={t("coach.moves.editor.steps")} className="mt-2 flex gap-2">
											{current.move.frames.map((_, i) => (
												// biome-ignore lint/suspicious/noArrayIndexKey: steps are numbered positions
												<li key={i}>
													<button
														type="button"
														aria-current={i === step ? "step" : undefined}
														aria-label={t("coach.gamePlan.step", { step: i + 1 })}
														onClick={() => setStep(i)}
														className={`size-11 rounded-full text-base font-bold ${
															i === step ? "bg-navy text-white" : "border border-outline"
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
				</div>
				<p className="border-t border-outline-variant px-5 py-3 text-sm text-on-surface-variant">
					{saved ? t("coach.gamePlan.drawerOffline") : t("coach.gamePlan.drawerReadOnly")}
				</p>
			</aside>
		</>
	);
}
