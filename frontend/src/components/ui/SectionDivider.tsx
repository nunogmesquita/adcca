type DividerColor = "white" | "light" | "navy" | "primary";
type DividerDirection = "left" | "right";

interface SectionDividerProps {
	readonly topColor?: DividerColor;
	readonly bottomColor?: DividerColor;
	readonly direction?: DividerDirection;
}

const colorMap: Record<DividerColor, string> = {
	white: "#ffffff",
	light: "#f8f8f8",
	navy: "#22293c",
	primary: "#b30909",
};

export function SectionDivider({
	topColor = "white",
	bottomColor = "light",
	direction = "left",
}: SectionDividerProps) {
	const points = direction === "left" ? "0,0 100,0 100,100 0,40" : "0,0 100,0 100,40 0,100";

	return (
		<div className="relative -my-px h-[3vw] min-h-[20px] w-full overflow-hidden" aria-hidden="true">
			<svg
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				className="absolute inset-0 h-full w-full"
				aria-hidden="true"
			>
				<polygon points="0,0 100,0 100,100 0,100" fill={colorMap[bottomColor]} />
				<polygon points={points} fill={colorMap[topColor]} />
			</svg>
		</div>
	);
}
