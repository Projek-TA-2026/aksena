import { BookOpen, Heart } from "lucide-react";
import Image from "next/image";

interface BookCoverProps {
	coverUrl: string | null;
	title: string;
	isFavorite: boolean;
}

export function BookCover({ coverUrl, title, isFavorite }: BookCoverProps) {
	return (
		<div className="relative h-28 w-[72px] shrink-0 overflow-hidden rounded-lg border-2 border-border bg-muted shadow-sm">
			{coverUrl ? (
				<Image
					alt={title}
					className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
					height={112}
					src={coverUrl}
					width={72}
				/>
			) : (
				<div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-muted p-2">
					<BookOpen className="h-5 w-5 text-muted-foreground/50" />
					<span className="line-clamp-2 text-center font-semibold text-[0.5rem] text-muted-foreground/70 leading-tight">
						{title}
					</span>
				</div>
			)}
			{isFavorite ? (
				<div className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-md border-2 border-border bg-card shadow-sm">
					<Heart className="h-2.5 w-2.5 fill-destructive text-destructive" />
				</div>
			) : null}
		</div>
	);
}
