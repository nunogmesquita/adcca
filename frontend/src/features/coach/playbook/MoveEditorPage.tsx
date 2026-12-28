import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
	copyMove,
	createMove,
	deleteMove,
	fetchMove,
	type Move,
	type MoveInput,
	restoreMove,
	updateMove,
} from "@/api/coachMoves";
import { chapterInputs, fetchPlaybook, savePlaybook } from "@/api/coachPlaybook";
import { Alert, BackLink, Button, ConfirmDialog, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { useReferencial } from "../referencial/useReferencial";
import { CourtBoardEditor } from "./components/CourtBoardEditor";
import { CourtDiagram } from "./components/CourtDiagram";
import { MoveDetailsForm } from "./components/MoveDetailsForm";
import { MoveMedia } from "./components/MoveMedia";
import { MovePlayer } from "./components/MovePlayer";
import { emptyFrame } from "./diagramEdits";
import { useDiagramEditor } from "./useDiagramEditor";

const blank = (): MoveInput => ({
	title: "",
	moment: "",
	tactic: null,
	keyPoints: [],
	frames: [emptyFrame()],
	principles: [],
	exerciseIds: [],
	imageDocumentId: null,
	speed: 1,
});

const inputOf = (move: Move): MoveInput => ({
	title: move.title,
	moment: move.moment,
	tactic: move.tactic,
	keyPoints: move.keyPoints,
	frames: move.frames.length > 0 ? move.frames : [],
	principles: move.principles,
	exerciseIds: move.exerciseIds,
	imageDocumentId: move.imageDocumentId,
	speed: move.speed,
});

/**
 * Draws and describes one move of the library. Opened from a team's caderno (`?equipa=&capitulo=`),
 * a new move goes into that chapter when saved, and the page leads back there.
 */
export function MoveEditorPage() {
	const { moveId } = useParams<{ moveId: string }>();
	const [params] = useSearchParams();
	const navigate = useNavigate();
	const referencial = useReferencial();
	const teamId = params.get("equipa");
	const chapterId = params.get("capitulo");
	const isNew = !moveId || moveId === "nova";

	const [move, setMove] = useState<Move | null>(null);
	const [value, setValue] = useState<MoveInput>(blank);
	const [loading, setLoading] = useState(!isNew);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [playing, setPlaying] = useState(false);

	/** The move already in hand: one just created or copied is not read again when its address opens. */
	const inHand = useRef<string | null>(null);

	const editor = useDiagramEditor(value.frames, (frames) => setValue((v) => ({ ...v, frames })));

	useEffect(() => {
		if (isNew || !moveId || inHand.current === moveId) return;
		let cancelled = false;
		fetchMove(moveId)
			.then((found) => {
				if (cancelled) return;
				setMove(found);
				setValue(inputOf(found));
			})
			.catch(
				(err) =>
					!cancelled && setError(err instanceof Error ? err.message : t("coach.moves.errorLoad")),
			)
			.finally(() => !cancelled && setLoading(false));
		return () => {
			cancelled = true;
		};
	}, [isNew, moveId]);

	const back = teamId
		? { to: `/treinador/equipas/${teamId}/caderno`, label: t("coach.playbook.title") }
		: { to: "/treinador/biblioteca/jogadas", label: t("coach.moves.back") };

	const run = async (action: () => Promise<void>, failure: string) => {
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : failure);
		} finally {
			setBusy(false);
		}
	};

	/** Goes on editing a move that the server has just made. */
	const open = (made: Move) => {
		inHand.current = made.id;
		setMove(made);
		setValue(inputOf(made));
	};

	const save = () =>
		run(async () => {
			if (move) {
				const saved = await updateMove(move.id, value);
				setMove(saved);
				setNotice(t("coach.moves.saved"));
				return;
			}
			const created = await createMove(value);
			if (teamId && chapterId) {
				const playbook = await fetchPlaybook(teamId);
				const chapters = chapterInputs(playbook.chapters).map((c) =>
					c.id === chapterId ? { ...c, moveIds: [...c.moveIds, created.id] } : c,
				);
				await savePlaybook(teamId, playbook.version, playbook.title, chapters);
				navigate(`/treinador/equipas/${teamId}/caderno?capitulo=${chapterId}`);
				return;
			}
			open(created);
			setNotice(t("coach.moves.saved"));
			navigate(`/treinador/biblioteca/jogadas/${created.id}`, { replace: true });
		}, t("coach.moves.errorSave"));

	const copy = () =>
		run(async () => {
			if (!move) return;
			const mine = await copyMove(move.id);
			open(mine);
			navigate(`/treinador/biblioteca/jogadas/${mine.id}${teamId ? `?equipa=${teamId}` : ""}`);
		}, t("coach.moves.errorCopy"));

	if (loading) return <LoadingState />;
	if (!isNew && !move) return <Alert>{error ?? t("coach.moves.errorLoad")}</Alert>;

	const canEdit = isNew || Boolean(move?.canEdit);
	const ready = value.title.trim() !== "" && value.moment !== "";

	return (
		<div className="space-y-5">
			<BackLink onClick={() => navigate(back.to)}>{back.label}</BackLink>
			<div className="flex flex-wrap items-end justify-between gap-3">
				<h1 className="font-display text-4xl font-extrabold leading-none text-navy-ink">
					{value.title || t("coach.moves.newTitle")}
				</h1>
				<div className="flex flex-wrap gap-2">
					{move && !move.canEdit ? (
						<Button variant="outline" onClick={copy} disabled={busy}>
							{t("coach.moves.copy")}
						</Button>
					) : null}
					{canEdit ? (
						<Button onClick={save} disabled={busy || !ready}>
							{t("coach.moves.save")}
						</Button>
					) : null}
				</div>
			</div>

			{error && <Alert>{error}</Alert>}
			{notice && <Alert tone="success">{notice}</Alert>}
			{move && !move.canEdit ? (
				<Alert tone="info">{t("coach.moves.copyHint", { author: move.authorName ?? "" })}</Alert>
			) : null}

			{move?.imageUrl && value.frames.length === 0 ? (
				<img
					src={move.imageUrl}
					alt={move.title}
					className="max-h-96 rounded-lg border border-outline-variant bg-surface object-contain"
				/>
			) : null}

			{canEdit ? (
				<div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
					<CourtBoardEditor
						editor={editor}
						title={value.title}
						onError={setError}
						speed={value.speed}
						onSpeed={(speed) => setValue((v) => ({ ...v, speed }))}
					/>
					<MoveDetailsForm value={value} onChange={setValue} referencial={referencial} />
				</div>
			) : (
				<div className="space-y-4">
					{value.frames[0] ? (
						<MoveMedia
							title={value.title}
							frames={value.frames}
							frame={value.frames[0]}
							playing={playing}
							onPlay={setPlaying}
							speed={value.speed}
							onError={setError}
						/>
					) : null}
					{playing ? <MovePlayer frames={value.frames} speed={value.speed} /> : null}
					<ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
						{value.frames.map((frame, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: steps are an ordered list with no id
							<li key={index} className="flex flex-col gap-2">
								<CourtDiagram frame={frame} className="rounded-lg" />
								<p className="text-base">
									<strong className="text-primary">{index + 1}.</strong> {frame.note}
								</p>
							</li>
						))}
					</ol>
				</div>
			)}

			{move && move.versions.length > 1 && canEdit ? (
				<details className="rounded-lg border border-outline-variant bg-surface p-4">
					<summary className="cursor-pointer text-sm font-semibold">
						{t("coach.moves.versions")}
					</summary>
					<ul className="mt-3 flex flex-col gap-2 text-sm">
						{move.versions.map((version) => (
							<li key={version.versionNo} className="flex items-center justify-between gap-2">
								<span>
									{t("coach.moves.versionLine", {
										version: version.versionNo,
										author: version.authorName ?? "",
										date: formatDate(version.createdAt),
									})}
								</span>
								{version.versionNo !== move.currentVersion ? (
									<Button
										size="sm"
										variant="outline"
										disabled={busy}
										onClick={() =>
											run(async () => {
												const restored = await restoreMove(move.id, version.versionNo);
												setMove(restored);
												setValue(inputOf(restored));
											}, t("coach.moves.errorRestore"))
										}
									>
										{t("coach.moves.restore")}
									</Button>
								) : null}
							</li>
						))}
					</ul>
				</details>
			) : null}

			{move?.forkedFromId ? (
				<p className="text-sm text-on-surface-variant">{t("coach.moves.usedFrom")}</p>
			) : null}

			{move?.authorId && move.canEdit ? (
				<Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={busy}>
					{t("coach.moves.delete")}
				</Button>
			) : null}

			<ConfirmDialog
				open={confirmDelete}
				title={t("coach.moves.delete")}
				message={t("coach.moves.deleteConfirm", { title: move?.title ?? "" })}
				variant="danger"
				loading={busy}
				onCancel={() => setConfirmDelete(false)}
				onConfirm={() =>
					run(async () => {
						if (!move) return;
						await deleteMove(move.id);
						navigate("/treinador/biblioteca/jogadas");
					}, t("coach.moves.errorDelete"))
				}
			/>
		</div>
	);
}
