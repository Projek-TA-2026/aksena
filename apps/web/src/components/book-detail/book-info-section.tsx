"use client";

import { Crown, Zap } from "lucide-react";
import { formatRatingCount } from "@/components/book-detail/book-detail-utils";
import { StarDisplay } from "@/components/book-detail/star-display";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function getRarityBadge(rating: number): {
	label: string;
	className: string;
} | null {
	if (rating >= 4.8) {
		return {
			label: "LEGENDARY",
			className: "border-secondary bg-secondary text-secondary-foreground",
		};
	}
	if (rating >= 4.5) {
		return {
			label: "EPIC",
			className: "border-accent bg-accent text-accent-foreground",
		};
	}
	if (rating >= 4.0) {
		return {
			label: "RARE",
			className: "border-primary bg-primary text-primary-foreground",
		};
	}
	return null;
}

export function BookInfoSection({
	title,
	subtitle,
	authors,
	publishedYear,
	genres,
	averageRating,
	ratingCount,
}: {
	title: string;
	subtitle?: string | null;
	authors: string[];
	publishedYear?: number | null;
	genres: string[];
	averageRating: number;
	ratingCount: number;
}) {
	const rarity = getRarityBadge(averageRating);
	const xpReward = Math.round(averageRating * 10);

	return (
		<div
			className="space-y-5"
			style={{ animation: "brick-stagger 0.5s ease-out 0.1s both" }}
		>
			{/* Title with rarity badge */}
			<div className="space-y-2">
				<div className="flex flex-wrap items-center gap-3">
					<h1 className="font-black text-2xl leading-tight tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
						{title}
					</h1>
					{rarity && (
						<Badge
							className={cn(
								"border-2 font-black text-[10px] uppercase tracking-widest",
								rarity.className
							)}
						>
							<Crown className="mr-1 h-3 w-3" />
							{rarity.label}
						</Badge>
					)}
				</div>
				{subtitle && (
					<p className="text-lg text-muted-foreground">{subtitle}</p>
				)}
			</div>

			{/* Author & year — brick badges */}
			<div className="flex flex-wrap items-center gap-2">
				<span className="rounded-lg border-2 border-primary/30 bg-primary/10 px-3 py-1 font-bold text-sm">
					{authors.join(", ")}
				</span>
				{publishedYear && (
					<span className="rounded-lg border-2 border-border bg-muted px-3 py-1 font-bold text-sm">
						{publishedYear}
					</span>
				)}
			</div>

			{/* Genre bricks */}
			{genres.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{genres.map((genre, i) => (
						<span
							className="rounded-lg border-2 border-border bg-muted px-2.5 py-1 font-bold text-xs shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
							key={genre}
							style={{
								animation: "brick-stagger 0.3s ease-out both",
								animationDelay: `${(i + 1) * 50 + 200}ms`,
							}}
						>
							{genre}
						</span>
					))}
				</div>
			)}

			{/* Rating section — LEGO bar */}
			{ratingCount > 0 && (
				<div className="space-y-3">
					<div className="flex flex-wrap items-center gap-2 sm:gap-3">
						<StarDisplay rating={averageRating} size="md" />
						<div className="flex flex-wrap items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-2 py-1 sm:gap-2 sm:px-3 sm:py-1.5">
							<span className="font-extrabold text-xl">
								{averageRating.toFixed(1)}
							</span>
							<span className="text-muted-foreground text-sm">
								({formatRatingCount(ratingCount)} ulasan)
							</span>
						</div>
					</div>

					{/* Segmented rating bar */}
					<div className="space-y-1">
						<div className="flex items-center justify-between text-xs">
							<span className="font-bold text-muted-foreground">
								Rating Level
							</span>
							<span className="flex items-center gap-1 font-extrabold text-primary">
								<Zap className="h-3 w-3" />+{xpReward} XP
							</span>
						</div>
						<div className="relative h-3.5 overflow-hidden rounded-lg border-2 border-border bg-muted">
							<div
								className="h-full rounded-md bg-gradient-to-r from-primary to-accent transition-all duration-700"
								style={{
									width: `${(averageRating / 5) * 100}%`,
									animation: "xp-fill 1s ease-out",
								}}
							/>
							<div className="pointer-events-none absolute inset-0 flex">
								{Array.from({ length: 5 }).map((_, i) => (
									<div
										className="flex-1 border-foreground/[0.08] border-r last:border-r-0"
										key={`info-rating-seg-${i.toString()}`}
									/>
								))}
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
