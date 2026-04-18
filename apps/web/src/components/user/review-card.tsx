"use client";

import { Eye, Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface ReviewCardProps {
	review: {
		id: string;
		rating: number;
		review: string | null;
		likesCount: number;
		viewsCount: number;
		commentsCount: number;
		createdAt: Date | string;
		book: {
			id: string;
			title: string;
			authors: string[];
			coverUrl: string | null;
		};
	};
}

function formatCount(count: number): string {
	if (count >= 1_000_000) {
		return `${(count / 1_000_000).toFixed(1)}M`;
	}
	if (count >= 1000) {
		return `${(count / 1000).toFixed(1)}K`;
	}
	return String(count);
}

export function ReviewCard({ review }: ReviewCardProps) {
	return (
		<Link
			className="group relative aspect-[3/4] overflow-hidden rounded-lg bg-muted"
			href={`/books/${review.book.id}`}
		>
			{review.book.coverUrl ? (
				<Image
					alt={review.book.title}
					className="object-cover transition-transform group-hover:scale-105"
					fill
					sizes="(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 20vw"
					src={review.book.coverUrl}
				/>
			) : (
				<div className="flex h-full w-full items-center justify-center bg-primary/10">
					<span className="px-2 text-center font-medium text-primary text-sm">
						{review.book.title}
					</span>
				</div>
			)}

			{/* Bottom gradient overlay with stats */}
			<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-8">
				<div className="flex items-center gap-3 text-white text-xs">
					<div className="flex items-center gap-1">
						<Eye className="size-3.5" />
						<span>{formatCount(review.viewsCount)}</span>
					</div>
					<div className="flex items-center gap-1">
						<Heart className="size-3.5" />
						<span>{formatCount(review.likesCount)}</span>
					</div>
				</div>
			</div>

			{/* Hover overlay with title */}
			<div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
				<div className="px-3 text-center">
					<p className="line-clamp-2 font-semibold text-sm text-white">
						{review.book.title}
					</p>
					<p className="mt-1 line-clamp-1 text-white/70 text-xs">
						{review.book.authors.join(", ")}
					</p>
				</div>
			</div>
		</Link>
	);
}
