import type { DiagramTool } from "../diagramEdits";
import { ballOps } from "../diagramGeometry";
import { DrawOps } from "./CourtDiagram";

/** The small picture on each drawing tool, matching how the court and the print legend draw it. */
export function ToolGlyph({ tool }: { readonly tool: DiagramTool }) {
	return (
		<svg viewBox="0 0 26 18" width="26" height="18" aria-hidden="true" focusable="false">
			{glyph(tool)}
		</svg>
	);
}

function glyph(tool: DiagramTool) {
	const stroke = { stroke: "currentColor", strokeWidth: 2, fill: "none" } as const;
	switch (tool) {
		case "SELECT":
			return <path d="M9 2l9 9-4 1 3 5-2 1-3-5-3 3z" fill="currentColor" />;
		case "OURS":
			return <circle cx="13" cy="9" r="7" fill="#d42020" />;
		case "THEIRS":
			return <circle cx="13" cy="9" r="7" fill="#ff9245" />;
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
		case "BLOCK":
			return <rect x="11" y="2" width="4" height="14" rx="1.5" fill="currentColor" />;
		case "ZONE":
			return <rect x="3" y="3" width="20" height="12" rx="2" fill="#ff9245" opacity="0.55" />;
		case "TEXT":
			return <path d="M6 4h14M13 4v11" {...stroke} />;
	}
}
