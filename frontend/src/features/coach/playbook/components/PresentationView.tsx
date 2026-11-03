import { useEffect, useMemo, useRef, useState } from "react";
import type { Playbook } from "@/api/coachPlaybook";
import { Crest } from "@/components/ui";
import { t } from "@/i18n";
import { advance, slidesOf } from "../presentationSlides";
import { CourtDiagram } from "./CourtDiagram";

interface PresentationViewProps {
	readonly playbook: Playbook;
	/** The chapter to open at; the cover when absent. */
	readonly startChapter?: number;
	readonly onExit: () => void;
}

const SWIPE_PX = 50;

/**
 * The caderno full screen, for the staff or the players: cover, each chapter's princípios, then its
 * moves step by step. Arrow keys, space or a swipe move on; Escape leaves.
 */
export function PresentationView({ playbook, startChapter, onExit }: PresentationViewProps) {
	const slides = useMemo(() => slidesOf(playbook), [playbook]);
	const first =
		startChapter == null
			? 0
			: Math.max(
					0,
					slides.findIndex((s) => s.kind === "chapter" && s.chapterIndex === startChapter),
				);
	const [[slide, step], setAt] = useState<[number, number]>([first, 0]);
	const [index, setIndex] = useState(false);
	const swipeFrom = useRef<number | null>(null);
	const root = useRef<HTMLDivElement>(null);

	const go = (by: 1 | -1) => setAt(([s, st]) => advance(slides, s, st, by));
	const exit = () => {
		if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
		onExit();
	};

	useEffect(() => {
		root.current?.focus();
		const onFullscreen = () => {
			if (!document.fullscreenElement) onExit();
		};
		document.addEventListener("fullscreenchange", onFullscreen);
		return () => document.removeEventListener("fullscreenchange", onFullscreen);
	}, [onExit]);

	const current = slides[slide];
	const steps = current?.kind === "move" ? current.move.frames.length : 0;

	return (
		<div
			ref={root}
			role="dialog"
			aria-modal="true"
			aria-label={playbook.title}
			tabIndex={-1}
			onKeyDown={(e) => {
				if (["ArrowRight", "PageDown", " "].includes(e.key)) {
					e.preventDefault();
					go(1);
				} else if (["ArrowLeft", "PageUp"].includes(e.key)) {
					e.preventDefault();
					go(-1);
				} else if (e.key === "Escape") {
					if (index) setIndex(false);
					else exit();
				}
			}}
			onPointerDown={(e) => {
				swipeFrom.current = e.pointerType === "mouse" ? null : e.clientX;
			}}
			onPointerUp={(e) => {
				if (swipeFrom.current == null) return;
				const dx = e.clientX - swipeFrom.current;
				swipeFrom.current = null;
				if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
			}}
			className="fixed inset-0 z-50 flex flex-col bg-[#1a2030] text-[#e8e8e8] outline-none"
		>
			<header className="flex min-h-16 items-center gap-4 border-b border-[#2d3548] px-4 sm:px-7">
				<Crest className="h-8 w-auto" size={32} alt="" />
				<span className="truncate text-sm text-[#b0b8c8] sm:text-base">
					{playbook.teamName}, {playbook.title}
				</span>
				<span className="flex-1" />
				<button
					type="button"
					aria-expanded={index}
					onClick={() => setIndex((v) => !v)}
					className="min-h-11 rounded-lg bg-[#2d3548] px-4 text-sm font-semibold"
				>
					{t("coach.playbook.index")}
				</button>
				<button
					type="button"
					aria-label={t("coach.playbook.presentation.exit")}
					onClick={exit}
					className="inline-flex size-11 items-center justify-center rounded-lg bg-[#2d3548]"
				>
					<svg
						viewBox="0 0 24 24"
						width="18"
						height="18"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						aria-hidden="true"
					>
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</header>

			<main className="relative min-h-0 flex-1 overflow-y-auto">
				{index ? (
					<nav aria-label={t("coach.playbook.index")} className="mx-auto max-w-2xl p-6">
						<ol className="flex flex-col gap-1">
							{playbook.chapters.map((chapter, i) => (
								<li key={chapter.id}>
									<button
										type="button"
										onClick={() => {
											const target = slides.findIndex(
												(s) => s.kind === "chapter" && s.chapterIndex === i,
											);
											setAt([Math.max(0, target), 0]);
											setIndex(false);
										}}
										className="flex w-full items-baseline gap-3 rounded-lg px-3 py-3 text-left hover:bg-[#2d3548]"
									>
										<span className="min-w-6 font-display text-2xl font-extrabold text-[#ffab6b]">
											{i + 1}
										</span>
										<span className="text-lg font-semibold">{chapter.title}</span>
									</button>
								</li>
							))}
						</ol>
					</nav>
				) : current?.kind === "cover" ? (
					<div className="flex h-full flex-col items-start justify-center gap-4 px-6 sm:px-16">
						<Crest className="h-24 w-auto" size={96} alt="" />
						<h1 className="font-display text-6xl font-extrabold leading-[0.9] text-white sm:text-8xl">
							{current.title}
						</h1>
						<p className="text-2xl font-semibold">{current.team}</p>
						<p className="text-lg text-[#ffab6b]">{current.season}</p>
					</div>
				) : current?.kind === "chapter" ? (
					<div className="mx-auto flex h-full max-w-4xl flex-col justify-center gap-4 px-6">
						<span className="font-display text-8xl font-extrabold leading-none text-[#ff9245]">
							{current.chapterIndex + 1}
						</span>
						<h1 className="font-display text-5xl font-extrabold leading-none text-white sm:text-6xl">
							{current.title}
						</h1>
						{current.subtitle ? <p className="text-xl text-[#b0b8c8]">{current.subtitle}</p> : null}
						{current.principles.length > 0 ? (
							<ul className="mt-4 flex list-disc flex-col gap-3 pl-7 text-2xl leading-snug">
								{current.principles.map((p) => (
									<li key={p}>{p}</li>
								))}
							</ul>
						) : null}
					</div>
				) : current?.kind === "move" ? (
					<div className="grid h-full grid-cols-1 gap-6 p-4 sm:p-7 lg:grid-cols-[minmax(0,1fr)_22rem]">
						<div className="flex min-h-0 items-center justify-center">
							{current.move.frames[step] ? (
								<CourtDiagram
									frame={current.move.frames[step]}
									label={current.move.title}
									className="max-h-full rounded-xl"
								/>
							) : current.move.imageUrl ? (
								<img
									src={current.move.imageUrl}
									alt={current.move.title}
									className="max-h-full rounded-xl"
								/>
							) : null}
						</div>
						<section className="flex flex-col gap-3.5">
							<p className="text-base font-semibold text-[#ffab6b]">
								{current.chapterIndex + 1}. {current.chapterTitle}
							</p>
							<h1 className="font-display text-5xl font-extrabold leading-none text-white">
								{current.move.title}
							</h1>
							{current.move.keyPoints.length > 0 ? (
								<ul className="flex list-disc flex-col gap-2.5 pl-6 text-xl leading-snug">
									{current.move.keyPoints.map((p) => (
										<li key={p}>{p}</li>
									))}
								</ul>
							) : null}
							{steps > 0 ? (
								<p className="mt-auto rounded-xl bg-[#22293c] p-4 text-lg leading-snug">
									<strong className="text-[#ffab6b]">
										{t("coach.playbook.presentation.step", { step: step + 1, total: steps })}
									</strong>{" "}
									{current.move.frames[step]?.note}
								</p>
							) : null}
						</section>
					</div>
				) : (
					<p className="p-8 text-lg">{t("coach.playbook.presentation.empty")}</p>
				)}
			</main>

			<footer className="flex min-h-18 flex-wrap items-center gap-3 border-t border-[#2d3548] px-4 py-3 sm:px-7">
				<button
					type="button"
					onClick={() => go(-1)}
					className="min-h-12 rounded-lg bg-[#2d3548] px-5 text-base font-semibold"
				>
					{t("coach.playbook.presentation.previous")}
				</button>
				{steps > 1 ? (
					<ol aria-label={t("coach.moves.editor.steps")} className="flex gap-2">
						{Array.from({ length: steps }, (_, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: steps are numbered positions
							<li key={i}>
								<button
									type="button"
									aria-current={i === step ? "step" : undefined}
									aria-label={t("coach.playbook.presentation.stepButton", { step: i + 1 })}
									onClick={() => setAt([slide, i])}
									className={`size-11 rounded-full border-2 text-base font-bold ${
										i === step ? "border-[#ff9245] bg-[#ff9245] text-[#22293c]" : "border-[#475068]"
									}`}
								>
									{i + 1}
								</button>
							</li>
						))}
					</ol>
				) : null}
				<button
					type="button"
					onClick={() => go(1)}
					className="min-h-12 rounded-lg bg-[#d42020] px-6 text-base font-semibold text-white"
				>
					{t("coach.playbook.presentation.next")}
				</button>
				<span className="flex-1" />
				<span className="hidden text-sm text-[#b0b8c8] md:inline">
					{current?.kind === "move"
						? `${t("coach.playbook.presentation.position", { index: current.moveIndex + 1, total: current.moveCount })} `
						: ""}
					{t("coach.playbook.presentation.keys")}
				</span>
			</footer>
		</div>
	);
}
