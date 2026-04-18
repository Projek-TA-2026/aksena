"use client";

import Image from "next/image";
import { BookCoverPlaceholder } from "@/components/ui/book-cover-placeholder";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface BookCardProps {
	title: string;
	author: string;
	progress: number;
	image?: string;
	className?: string;
}

export function BookCard({
	title,
	author,
	progress,
	image,
	className,
}: BookCardProps) {
	return (
		<div className={cn("group space-y-3", className)}>
			<div className="relative aspect-2/3 overflow-hidden rounded-lg bg-muted shadow-md transition-all group-hover:-translate-y-1 group-hover:shadow-xl">
				{image ? (
					<Image
						alt={title}
						className="object-cover"
						fill
						sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
						src={image}
					/>
				) : (
					<BookCoverPlaceholder title={title} />
				)}
				{progress > 0 && (
					<div className="absolute top-2 right-2 rounded bg-black/70 px-1.5 py-0.5 font-bold text-[10px] text-white backdrop-blur-sm">
						{progress}%
					</div>
				)}
			</div>
			<div className="space-y-1">
				<h3 className="line-clamp-1 font-semibold text-base transition-colors group-hover:text-primary">
					{title}
				</h3>
				<p className="line-clamp-1 text-muted-foreground text-xs">{author}</p>
				<Progress className="h-1.5" value={progress} />
			</div>
		</div>
	);
}
