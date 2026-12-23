import { useState } from "react";
import type { DiagramFrame } from "@/api/coachMoves";
import { ICONS } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { t } from "@/i18n";
import { downloadBlob, safeName } from "@/utils/pdfUtils";
import { animationOf, pictureOf } from "../movePicture";

interface MoveMediaProps {
	/** Names the files. */
	readonly title: string;
	readonly frames: readonly DiagramFrame[];
	/** The step the picture is taken of. */
	readonly frame: DiagramFrame;
	readonly playing: boolean;
	readonly onPlay: (playing: boolean) => void;
	readonly onError: (message: string) => void;
}

/** A move's play button, a picture of the step in sight, and the animation to send to someone. */
export function MoveMedia({ title, frames, frame, playing, onPlay, onError }: MoveMediaProps) {
	const [busy, setBusy] = useState(false);

	const download = async (make: () => Promise<Blob>, extension: string) => {
		setBusy(true);
		try {
			const plain = title.normalize("NFD").replace(/\p{M}/gu, "");
			downloadBlob(await make(), `${safeName(plain) || "jogada"}.${extension}`);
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
			<IconButton
				icon={ICONS.photo}
				label={t("coach.moves.animation.picture")}
				size="md"
				bordered
				className="bg-surface"
				disabled={busy}
				onClick={() => download(() => pictureOf(frame), "png")}
			/>
			{frames.length > 1 && (
				<IconButton
					icon={ICONS.download}
					label={t(busy ? "coach.moves.animation.preparing" : "coach.moves.animation.download")}
					size="md"
					bordered
					className="bg-surface"
					disabled={busy}
					onClick={() => download(() => animationOf(frames), "gif")}
				/>
			)}
		</div>
	);
}
