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
			className={`shrink-0 rounded-full bg-gray-200 flex items-center justify-center font-semibold text-gray-500 ${sizeClasses[size]} ${className}`}
		>
			{initial}
		</div>
	);
}
