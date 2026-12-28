import { useState } from "react";
import { type DiagramFrame, MOVE_SPEEDS } from "@/api/coachMoves";
import { ICONS } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { t } from "@/i18n";
import { downloadBlob, safeName } from "@/utils/pdfUtils";
import { pictureOf } from "../movePicture";
import { videoOf } from "../moveVideo";

interface MoveMediaProps {
	/** Names the files. */
	readonly title: string;
	readonly frames: readonly DiagramFrame[];
	/** The step the picture is taken of. */
	readonly frame: DiagramFrame;
	readonly playing: boolean;
	readonly onPlay: (playing: boolean) => void;
	readonly onError: (message: string) => void;
	/** How fast it plays, also in the video. */
	readonly speed?: number;
	/** Absent where the speed can only be seen. */
	readonly onSpeed?: (speed: number) => void;
}

/** A move's play button, a picture of the step in sight, and the video to send to someone. */
export function MoveMedia({
	title,
	frames,
	frame,
	playing,
	onPlay,
	onError,
	speed = 1,
	onSpeed,
}: MoveMediaProps) {
	const [busy, setBusy] = useState(false);

	const download = async (make: () => Promise<{ blob: Blob; extension: string }>) => {
		setBusy(true);
		try {
			const { blob, extension } = await make();
			const plain = title.normalize("NFD").replace(/\p{M}/gu, "");
			downloadBlob(blob, `${safeName(plain) || "jogada"}.${extension}`);
		} catch {
			onError(t("coach.moves.animation.error"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="flex gap-1">
			{frames.length > 1 && (
				<IconButton
					icon={playing ? "stop" : "play_arrow"}
					label={t(playing ? "coach.moves.animation.stop" : "coach.moves.animation.play")}
					tone="primary"
					size="md"
					bordered
					className="bg-surface"
					onClick={() => onPlay(!playing)}
				/>
			)}
			{frames.length > 1 && onSpeed && (
				<select
					aria-label={t("coach.moves.animation.speed")}
					title={t("coach.moves.animation.speed")}
					className="form-input w-auto"
					value={speed}
					onChange={(e) => onSpeed(Number(e.target.value))}
				>
					{MOVE_SPEEDS.map((option) => (
						<option key={option} value={option}>
							{String(option).replace(".", ",")}x
						</option>
					))}
				</select>
			)}
			<IconButton
				icon={ICONS.photo}
				label={t("coach.moves.animation.picture")}
				size="md"
				bordered
				className="bg-surface"
				disabled={busy}
				onClick={() => download(async () => ({ blob: await pictureOf(frame), extension: "png" }))}
			/>
			{frames.length > 1 && (
				<IconButton
					icon={ICONS.download}
					label={t(busy ? "coach.moves.animation.preparing" : "coach.moves.animation.download")}
					size="md"
					bordered
					className="bg-surface"
					disabled={busy}
					onClick={() => download(() => videoOf(frames, speed))}
				/>
			)}
		</div>
	);
}
