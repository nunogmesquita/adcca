import { useState } from "react";
import { Crest } from "@/components/ui";

interface ArticleImageProps {
	readonly src: string | null;
	/** Empty when the article's name is right beside it. */
	readonly alt?: string;
	readonly className?: string;
	/** In view as the page opens: loads at once. */
	readonly priority?: boolean;
}

/** An article's photo, whole and on grey; the club crest when there is none or it fails to load. */
export function ArticleImage({
	src,
	alt = "",
	className = "",
	priority = false,
}: ArticleImageProps) {
	const [failed, setFailed] = useState<string | null>(null);
	return (
		<span
			className={`flex aspect-square items-center justify-center overflow-hidden bg-surface-dim ${className}`}
		>
			{src && failed !== src ? (
				<img
					src={src}
					alt={alt}
					loading={priority ? "eager" : "lazy"}
					onError={() => setFailed(src)}
					className="h-full w-full object-contain"
				/>
			) : (
				<Crest alt="" className="h-1/2 w-auto opacity-60" size={160} />
			)}
		</span>
	);
}
