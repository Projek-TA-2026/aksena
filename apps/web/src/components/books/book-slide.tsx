"use client";

import { BookOpen, Crown, Star, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BookSlideProps {
	book: {
		id: string;
		title: string;
		subtitle?: string | null;
		authors: string[];
		coverUrl?: string | null;
		averageRating?: number | null;
		ratingCount: number;
		publishedYear?: number | null;
		genres: string[];
		language?: string | null;
		pageCount?: number | null;
		contentRating?: string | null;
	};
	isActive: boolean;
}

function getRarityInfo(rating: number): {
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

/** Decorative row of LEGO studs */
function StudRow({
	count = 4,
	className,
}: {
	count?: number;
	className?: string;
}) {
	return (
		<div className={cn("flex items-center gap-1.5", className)}>
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="h-2 w-2 rounded-full bg-foreground/[0.06]"
					key={`slide-stud-${i.toString()}`}
					style={{
						animation: "stud-pulse 3s ease-in-out infinite",
						animationDelay: `${i * 200}ms`,
					}}
				/>
			))}
		</div>
	);
}

export function BookSlide({ book, isActive }: BookSlideProps) {
	const rating = book.averageRating ?? 0;
	const roundedRating = Math.round(rating * 2) / 2;
	const rarity = getRarityInfo(rating);
	const xpReward = Math.round(rating * 10);

	return (
		<div
			className={cn(
				"flex h-full w-full max-w-5xl flex-col justify-center gap-4 p-3 transition-all duration-500 sm:gap-6 sm:p-6 md:p-10",
				isActive ? "opacity-100" : "opacity-90"
			)}
			style={{
				animation: isActive ? "lego-pop 0.5s ease-out both" : undefined,
			}}
		>
			{/* Main card — LEGO baseplate */}
			<div className="relative overflow-hidden rounded-xl border-2 border-border bg-card p-4 shadow-md sm:rounded-2xl sm:p-6 md:p-8">
				{/* Corner studs */}
				<StudRow className="absolute top-3 left-3 opacity-50" count={3} />
				<StudRow className="absolute right-3 bottom-3 opacity-50" count={3} />

				<div className="relative flex flex-col gap-5 sm:gap-8 md:flex-row">
					{/* Cover — brick frame */}
					<div className="relative mx-auto w-full max-w-[200px] flex-shrink-0 sm:max-w-xs md:mx-0 md:w-56">
						<div className="relative aspect-[2/3] overflow-hidden rounded-xl border-2 border-border shadow-lg">
							{book.coverUrl ? (
								<Image
									alt={book.title}
									className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
									fill
									priority
									src={book.coverUrl}
								/>
							) : (
								<div className="flex h-full w-full items-center justify-center bg-muted">
									<BookOpen className="h-12 w-12 text-muted-foreground/30" />
								</div>
							)}

							{/* Rarity badge overlay */}
							{rarity && (
								<div
									className={cn(
										"absolute top-2 left-2 rounded-md border-2 px-2 py-0.5 font-black text-[9px] uppercase tracking-widest shadow-sm",
										rarity.className
									)}
								>
									{rarity.label}
								</div>
							)}

							{/* Page count brick */}
							{book.pageCount && (
								<div className="absolute top-2 right-2 rounded-md border-2 border-border bg-card/90 px-1.5 py-0.5 font-bold text-[9px] backdrop-blur-sm">
									{book.pageCount}p
								</div>
							)}
						</div>

						{/* LEGO stud divider below cover */}
						<div className="flex items-center justify-center gap-1.5 py-2">
							{Array.from({ length: 5 }).map((_, i) => (
								<div
									className="h-2 w-2 rounded-full bg-foreground/[0.06]"
									key={`cover-stud-${i.toString()}`}
								/>
							))}
						</div>

						{/* XP reward brick */}
						<div className="flex items-center justify-center gap-2 rounded-lg border-2 border-primary bg-primary/10 px-3 py-1.5 shadow-sm">
							<Zap className="h-4 w-4 text-primary" />
							<span className="font-black text-primary text-sm">
								+{xpReward} XP
							</span>
						</div>
					</div>

					{/* Book info — text bricks */}
					<div className="flex flex-1 flex-col justify-center gap-3 sm:gap-5">
						{/* Title block */}
						<div className="space-y-1.5 sm:space-y-2">
							<div className="flex flex-wrap items-center gap-2 sm:gap-3">
								<h1 className="font-black text-xl tracking-tight sm:text-2xl md:text-3xl">
									{book.title}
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
							{book.subtitle && (
								<p className="text-base text-muted-foreground">
									{book.subtitle}
								</p>
							)}
							<p className="font-medium text-muted-foreground text-sm">
								{book.authors.join(", ")}
							</p>
						</div>

						{/* Star rating — brick bar */}
						<div className="flex flex-wrap items-center gap-2 sm:gap-3">
							<div className="flex items-center gap-0.5">
								{[1, 2, 3, 4, 5].map((star) => {
									const isFull = star <= roundedRating;
									const isHalf = star - 0.5 === roundedRating;
									let starClass = "text-muted-foreground/30";
									if (isFull) {
										starClass = "fill-secondary text-secondary";
									} else if (isHalf) {
										starClass = "fill-secondary/50 text-secondary";
									}

									return (
										<Star
											className={cn("h-4 w-4 sm:h-5 sm:w-5", starClass)}
											key={star}
										/>
									);
								})}
							</div>
							<div className="flex items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-2 py-0.5 sm:gap-2 sm:px-2.5 sm:py-1">
								<span className="font-extrabold text-xs sm:text-sm">
									{rating.toFixed(1)}
								</span>
								<span className="hidden text-muted-foreground text-xs sm:inline">
									({book.ratingCount.toLocaleString()} ratings)
								</span>
							</div>
						</div>

						{/* Rating progress — segmented LEGO bar */}
						<div className="space-y-1">
							<div className="flex items-center justify-between text-xs">
								<span className="font-bold text-muted-foreground">
									Rating Level
								</span>
								<span className="font-extrabold text-primary">
									{rating.toFixed(1)} / 5.0
								</span>
							</div>
							<div className="relative h-3.5 overflow-hidden rounded-lg border-2 border-border bg-muted">
								<div
									className="h-full rounded-md bg-gradient-to-r from-primary to-accent transition-all duration-700"
									style={{
										width: `${(rating / 5) * 100}%`,
										animation: isActive ? "xp-fill 1s ease-out" : undefined,
									}}
								/>
								{/* Segment notches */}
								<div className="pointer-events-none absolute inset-0 flex">
									{Array.from({ length: 5 }).map((_, i) => (
										<div
											className="flex-1 border-foreground/[0.08] border-r last:border-r-0"
											key={`rating-seg-${i.toString()}`}
										/>
									))}
								</div>
							</div>
						</div>

						{/* Genre bricks */}
						<div className="flex flex-wrap gap-2">
							{book.genres.slice(0, 5).map((genre, i) => (
								<span
									className="rounded-lg border-2 border-border bg-muted px-2.5 py-1 font-bold text-xs shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
									key={genre}
									style={{
										animation: "brick-stagger 0.3s ease-out both",
										animationDelay: `${(i + 1) * 60}ms`,
									}}
								>
									{genre}
								</span>
							))}
						</div>

						{/* Meta info bricks */}
						<div className="flex flex-wrap gap-1.5 sm:gap-3">
							{book.publishedYear && (
								<div className="flex items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-3 py-1.5 text-xs shadow-sm">
									<span className="font-extrabold">{book.publishedYear}</span>
									<span className="text-muted-foreground">year</span>
								</div>
							)}
							{book.language && (
								<div className="flex items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-3 py-1.5 text-xs shadow-sm">
									<span className="font-extrabold uppercase">
										{book.language}
									</span>
									<span className="text-muted-foreground">lang</span>
								</div>
							)}
							{book.pageCount && (
								<div className="flex items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-3 py-1.5 text-xs shadow-sm">
									<span className="font-extrabold">{book.pageCount}</span>
									<span className="text-muted-foreground">pages</span>
								</div>
							)}
							{book.contentRating && (
								<div className="flex items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-3 py-1.5 text-xs shadow-sm">
									<span className="font-extrabold">{book.contentRating}</span>
								</div>
							)}
						</div>

						{/* Action button — chunky brick CTA */}
						<Link className="block" href={`/books/${book.id}`}>
							<Button
								className="w-full gap-2 rounded-xl border-2 font-extrabold shadow-sm sm:w-auto"
								size="lg"
							>
								<BookOpen className="h-4 w-4" />
								View Details
							</Button>
						</Link>
					</div>
				</div>
			</div>
		</div>
	);
}
