"use client";

import { BookOpen, Star } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";

interface ActivityCardProps {
	type: "review" | "completion";
	book: {
		id: string;
		title: string;
		coverUrl?: string | null;
		authors: string[];
	};
	date: Date | string;
	rating?: number;
}

function formatRelativeDate(date: Date | string): string {
	const now = new Date();
	const targetDate = new Date(date);
	const diffMs = now.getTime() - targetDate.getTime();
	const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

	if (diffDays === 0) {
		return "Hari ini";
	}
	if (diffDays === 1) {
		return "Kemarin";
	}
	if (diffDays < 7) {
		return `${diffDays} hari yang lalu`;
	}
	if (diffDays < 30) {
		return `${Math.floor(diffDays / 7)} minggu yang lalu`;
	}
	if (diffDays < 365) {
		return `${Math.floor(diffDays / 30)} bulan yang lalu`;
	}
	return `${Math.floor(diffDays / 365)} tahun yang lalu`;
}

export function ActivityCard({ type, book, date, rating }: ActivityCardProps) {
	const router = useRouter();

	return (
		<button
			className="group flex w-full cursor-pointer gap-4 rounded-lg border border-border/50 bg-card p-4 text-left transition-all hover:bg-accent/50"
			onClick={() => router.push(`/books/${book.id}`)}
			type="button"
		>
			<div className="relative h-20 w-14 flex-shrink-0 overflow-hidden rounded bg-muted">
				{book.coverUrl ? (
					<Image
						alt={book.title}
						className="object-cover"
						fill
						sizes="56px"
						src={book.coverUrl}
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center">
						<BookOpen className="h-6 w-6 text-muted-foreground" />
					</div>
				)}
			</div>
			<div className="min-w-0 flex-1">
				<p className="line-clamp-1 font-medium text-sm transition-colors group-hover:text-primary">
					{book.title}
				</p>
				<p className="line-clamp-1 text-muted-foreground text-xs">
					{book.authors.join(", ")}
				</p>
				<div className="mt-2 flex items-center gap-2">
					<span className="text-muted-foreground text-xs">
						{type === "review" ? "Ulasan" : "Selesai dibaca"} •{" "}
						{formatRelativeDate(date)}
					</span>
					{rating !== undefined && (
						<div className="flex items-center gap-1">
							<Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
							<span className="font-medium text-xs">{rating.toFixed(1)}</span>
						</div>
					)}
				</div>
			</div>
		</button>
	);
}
