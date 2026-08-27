interface AvatarProps {
	initial: string;
	size?: "sm" | "md" | "lg";
	className?: string;
}

const sizeClasses = {
	sm: "h-10 w-10 text-sm",
	md: "h-16 w-16 text-xl",
	lg: "h-24 w-24 text-2xl",
};

export function Avatar({ initial, size = "lg", className = "" }: Readonly<AvatarProps>) {
	return (
		<div
			className={`shrink-0 rounded-full bg-surface-container-high flex items-center justify-center font-semibold text-text-muted ${sizeClasses[size]} ${className}`}
		>
			{initial}
		</div>
	);
}
