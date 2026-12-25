import type { ReactNode, Ref, SVGProps } from "react";
import type { DiagramFrame } from "@/api/coachMoves";
import {
	courtOps,
	type DiagramTheme,
	type DrawOp,
	frameBox,
	frameOps,
	legendOps,
	PALETTES,
	type Point,
} from "../diagramGeometry";

interface CourtDiagramProps {
	readonly frame: DiagramFrame;
	readonly theme?: DiagramTheme;
	/** What the diagram shows, read out in place of the picture; omit when a caption beside it says it. */
	readonly label?: string;
	readonly className?: string;
	/** Drawn over the move, in the same metre coordinates: the editor's handles. */
	readonly children?: ReactNode;
	readonly svgRef?: Ref<SVGSVGElement>;
	/** Events and attributes for the <svg> itself, for the editor. */
	readonly svgProps?: SVGProps<SVGSVGElement>;
}

/** A step of a move drawn on the court, from the same shapes the printed caderno uses. */
export function CourtDiagram({
	frame,
	theme = "screen",
	label,
	className = "",
	children,
	svgRef,
	svgProps,
}: CourtDiagramProps) {
	const palette = PALETTES[theme];
	const box = frameBox(frame);
	return (
		<svg
			ref={svgRef}
			viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
			className={`block h-auto w-full ${className}`}
			role={label ? "img" : undefined}
			aria-label={label}
			aria-hidden={label ? undefined : true}
			focusable="false"
			style={{ aspectRatio: `${box.w} / ${box.h}` }}
			{...svgProps}
		>
			<DrawOps ops={courtOps(palette)} />
			<DrawOps ops={frameOps(frame, palette)} />
			<DrawOps ops={legendOps(frame, palette)} />
			{children}
		</svg>
	);
}

const points = (list: Point[]) => list.map(([x, y]) => `${x},${y}`).join(" ");

/** Paints shapes from `diagramGeometry` as SVG. */
export function DrawOps({ ops }: { readonly ops: DrawOp[] }) {
	return <>{ops.map((o, i) => shape(o, `${o.op}-${i}`))}</>;
}

function shape(o: DrawOp, key: string): ReactNode {
	switch (o.op) {
		case "rect":
			return (
				<rect key={key} x={o.x} y={o.y} width={o.w} height={o.h} fill={o.fill} opacity={o.alpha} />
			);
		case "circle":
			return (
				<circle
					key={key}
					cx={o.cx}
					cy={o.cy}
					r={o.r}
					fill={o.fill}
					stroke={o.stroke}
					strokeWidth={o.width}
				/>
			);
		case "path": {
			const Shape = o.closed ? "polygon" : "polyline";
			return (
				<Shape
					key={key}
					points={points(o.points)}
					fill="none"
					stroke={o.stroke}
					strokeWidth={o.width}
					strokeDasharray={o.dash?.join(" ")}
					strokeLinecap={o.dash ? "butt" : "round"}
					strokeLinejoin="round"
					opacity={o.alpha}
				/>
			);
		}
		case "polygon":
			return <polygon key={key} points={points(o.points)} fill={o.fill} />;
		case "text":
			return (
				<text
					key={key}
					x={o.x}
					y={o.y}
					fill={o.fill}
					fontSize={o.size}
					fontWeight={o.bold ? 700 : 500}
					fontFamily="var(--font-body)"
					textAnchor={o.start ? "start" : "middle"}
					dominantBaseline="central"
				>
					{o.text}
				</text>
			);
	}
}
