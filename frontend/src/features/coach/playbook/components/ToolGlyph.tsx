import type { DrawnMaterial, PlayerSide } from "@/api/coachMoves";
import { type DiagramTool, isMaterial, isSide } from "../diagramEdits";
import { ballOps, itemOps, OBJECT_SIZE, PALETTES } from "../diagramGeometry";
import { DrawOps } from "./CourtDiagram";

/** The small picture on each drawing tool, matching how the court and the print legend draw it. */
export function ToolGlyph({ tool }: { readonly tool: DiagramTool }) {
	if (isMaterial(tool)) {
		// The object itself, as it goes on the court, with a little air around it.
		const [w, h] = OBJECT_SIZE[tool].map((side) => side + 0.3) as [number, number];
		return (
			<svg
				viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`}
				width="26"
				height="18"
				aria-hidden="true"
				focusable="false"
			>
				<DrawOps ops={itemOps({ kind: "OBJECT", x: 0, y: 0, material: tool }, PALETTES.screen)} />
			</svg>
		);
	}
	return (
		<svg viewBox="0 0 26 18" width="26" height="18" aria-hidden="true" focusable="false">
			{isSide(tool) ? (
				<circle cx="13" cy="9" r="7" fill={PALETTES.screen.sides[tool].fill} />
			) : (
				glyph(tool)
			)}
		</svg>
	);
}

function glyph(tool: Exclude<DiagramTool, DrawnMaterial | PlayerSide>) {
	const stroke = { stroke: "currentColor", strokeWidth: 2, fill: "none" } as const;
	switch (tool) {
		case "SELECT":
			return <path d="M9 2l9 9-4 1 3 5-2 1-3-5-3 3z" fill="currentColor" />;
		case "KEEPER":
			return <circle cx="13" cy="9" r="6.5" fill="#ffffff" stroke="#22293c" strokeWidth="1.5" />;
		case "BALL":
			return <DrawOps ops={ballOps(13, 9, 7)} />;
		case "PASS":
			return <path d="M2 9h18M16 5l5 4-5 4" {...stroke} />;
		case "RUN":
			return <path d="M2 9h18M16 5l5 4-5 4" {...stroke} strokeDasharray="3 2.5" />;
		case "DRIBBLE":
			return <path d="M2 9q2.5-4 5 0t5 0t5 0t5 0" {...stroke} />;
		case "SHOT":
			return (
				<>
					<path d="M2 7h17M2 11h17" {...stroke} strokeWidth={1.5} />
					<path d="M18 4l5 5-5 5z" fill="currentColor" />
				</>
			);
		case "LINE":
			return <path d="M3 15L23 3" {...stroke} />;
		case "BLOCK":
			return <rect x="11" y="2" width="4" height="14" rx="1.5" fill="currentColor" />;
		case "ZONE":
			return <rect x="3" y="3" width="20" height="12" rx="2" fill="#ff9245" opacity="0.55" />;
		case "TEXT":
			return <path d="M6 4h14M13 4v11" {...stroke} />;
	}
}
