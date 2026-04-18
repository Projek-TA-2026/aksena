"use client";

import { MOODS } from "@aksena/config";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
	ArrowUpToLine,
	BookOpen,
	Brain,
	ChevronDown,
	ChevronUp,
	CloudRain,
	Loader2,
	Smile,
	Sparkles,
	Zap,
} from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { useEventListener } from "@/hooks";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";
import { BookLoading } from "./book-loading";
import { BookSlide } from "./book-slide";
import { BookSlideWrapper } from "./book-slide-wrapper";

const PAGE_SIZE = 10;
const PREFETCH_THRESHOLD = 3;

const iconNameToComponent = {
	Smile,
	CloudRain,
	Zap,
	Brain,
} as const;

/** Row of LEGO studs — decorative circular dots */
function LegoStudStrip({
	count = 4,
	className,
}: {
	count?: number;
	className?: string;
}) {
	return (
		<div className={cn("flex items-center gap-2", className)}>
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="h-2.5 w-2.5 rounded-full bg-foreground/[0.06]"
					key={`feed-stud-${i.toString()}`}
					style={{
						animation: "stud-pulse 3s ease-in-out infinite",
						animationDelay: `${i * 200}ms`,
					}}
				/>
			))}
		</div>
	);
}

export function BookFeed() {
	const [currentIndex, setCurrentIndex] = useState(0);
	const [selectedMood, setSelectedMood] = useQueryState(
		"mood",
		parseAsString
			.withDefault("happy" as string)
			.withOptions({ history: "replace" })
	);
	const feedRef = useRef<HTMLDivElement>(null);

	const { data, isPending, isFetchingNextPage, hasNextPage, fetchNextPage } =
		useInfiniteQuery(
			orpc.book.search.infiniteOptions({
				input: (pageParam) => ({
					limit: PAGE_SIZE,
					mood: selectedMood,
					page: pageParam,
					sortBy: "popularity" as const,
					sortOrder: "desc" as const,
				}),
				initialPageParam: 1,
				getNextPageParam: (lastPage) => {
					const { page, totalPages } = lastPage.pagination;
					return page < totalPages ? page + 1 : undefined;
				},
				staleTime: 60_000,
				gcTime: 300_000,
			})
		);

	const allBooks = useMemo(
		() => data?.pages.flatMap((page) => page.books) ?? [],
		[data]
	);

	const totalBooks = data?.pages[0]?.pagination.total ?? 0;

	const handleVisibilityChange = useCallback(
		(index: number, isIntersecting: boolean) => {
			if (isIntersecting) {
				setCurrentIndex(index);
			}
		},
		[]
	);

	useEffect(() => {
		if (
			currentIndex >= allBooks.length - PREFETCH_THRESHOLD &&
			hasNextPage &&
			!isFetchingNextPage
		) {
			fetchNextPage();
		}
	}, [
		currentIndex,
		allBooks.length,
		hasNextPage,
		isFetchingNextPage,
		fetchNextPage,
	]);

	const scrollToIndex = useCallback(
		(index: number) => {
			const clamped = Math.max(0, Math.min(index, allBooks.length - 1));
			const target = feedRef.current?.querySelector(
				`[data-index="${clamped}"]`
			);
			if (target) {
				target.scrollIntoView({ behavior: "smooth", block: "start" });
			}
		},
		[allBooks.length]
	);

	useEventListener("keydown", (e) => {
		if (
			e.target instanceof HTMLInputElement ||
			e.target instanceof HTMLTextAreaElement ||
			document.querySelector("[data-slot='dialog-overlay']")
		) {
			return;
		}

		if (e.key === "ArrowDown" || e.key === "j") {
			e.preventDefault();
			scrollToIndex(currentIndex + 1);
		}
		if (e.key === "ArrowUp" || e.key === "k") {
			e.preventDefault();
			scrollToIndex(currentIndex - 1);
		}
		if (e.key === "g") {
			e.preventDefault();
			scrollToIndex(0);
		}
	});

	const handleMoodChange = (mood: string) => {
		setSelectedMood(mood);
		scrollToIndex(0);
	};

	if (isPending) {
		return (
			<div className="flex h-full flex-col">
				<BookLoading />
			</div>
		);
	}

	if (allBooks.length === 0) {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-4">
				<div
					className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-border bg-muted shadow-sm"
					style={{ animation: "lego-pop 0.5s ease-out both" }}
				>
					<BookOpen className="h-8 w-8 text-muted-foreground" />
				</div>
				<p className="font-extrabold text-lg">No books found</p>
				<p className="max-w-sm text-center text-muted-foreground text-sm">
					Try a different mood to discover new adventures.
				</p>
			</div>
		);
	}

	const progressPercentage =
		totalBooks > 0 ? ((currentIndex + 1) / totalBooks) * 100 : 0;

	return (
		<div className="flex h-full flex-col">
			{/* Feed content */}
			<div
				className="scrollbar-hide relative flex-1 overflow-y-auto"
				ref={feedRef}
				style={{ scrollSnapType: "y mandatory" }}
			>
				{allBooks.map((book, index) => (
					<BookSlideWrapper
						book={book}
						index={index}
						key={book.id}
						onVisibilityChange={handleVisibilityChange}
						root={feedRef.current}
					>
						<BookSlide book={book} isActive={currentIndex === index} />
					</BookSlideWrapper>
				))}
			</div>

			{/* Bottom bar — LEGO control panel */}
			<div className="relative border-border border-t-2 bg-card px-2 py-2 sm:px-4 sm:py-2.5">
				{/* Decorative studs */}
				<LegoStudStrip
					className="absolute top-1.5 left-3 hidden opacity-40 sm:flex"
					count={2}
				/>
				<LegoStudStrip
					className="absolute right-3 bottom-1.5 hidden opacity-40 sm:flex"
					count={2}
				/>

				<div className="relative flex items-center justify-between gap-2 sm:gap-3">
					{/* Navigation bricks */}
					<div className="flex items-center gap-1.5">
						<button
							className={cn(
								"rounded-lg border-2 border-border p-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm",
								currentIndex === 0 && "pointer-events-none opacity-30"
							)}
							disabled={currentIndex === 0}
							onClick={() => scrollToIndex(0)}
							type="button"
						>
							<ArrowUpToLine className="h-3.5 w-3.5" />
						</button>
						<button
							className={cn(
								"rounded-lg border-2 border-border p-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm",
								currentIndex === 0 && "pointer-events-none opacity-30"
							)}
							disabled={currentIndex === 0}
							onClick={() => scrollToIndex(currentIndex - 1)}
							type="button"
						>
							<ChevronUp className="h-3.5 w-3.5" />
						</button>
						<button
							className={cn(
								"rounded-lg border-2 border-border p-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm",
								currentIndex >= allBooks.length - 1 &&
									!hasNextPage &&
									"pointer-events-none opacity-30"
							)}
							disabled={currentIndex >= allBooks.length - 1 && !hasNextPage}
							onClick={() => scrollToIndex(currentIndex + 1)}
							type="button"
						>
							<ChevronDown className="h-3.5 w-3.5" />
						</button>
					</div>

					{/* Mood bricks — chunky pills, horizontally scrollable on mobile */}
					<div className="scrollbar-hide flex items-center gap-1 overflow-x-auto sm:gap-1.5">
						{MOODS.map((mood, i) => {
							const IconComponent =
								iconNameToComponent[
									mood.iconName as keyof typeof iconNameToComponent
								];
							const isActive = selectedMood === mood.id;
							return (
								<button
									className={cn(
										"flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 font-extrabold text-xs transition-all duration-200 hover:-translate-y-0.5",
										isActive
											? "border-primary bg-primary text-primary-foreground shadow-sm"
											: "border-border text-muted-foreground hover:border-primary/50 hover:shadow-sm"
									)}
									key={mood.id}
									onClick={() => handleMoodChange(mood.id)}
									style={{
										animation: "brick-stagger 0.3s ease-out both",
										animationDelay: `${i * 50}ms`,
									}}
									type="button"
								>
									{IconComponent ? <IconComponent className="h-3 w-3" /> : null}
									<span className="hidden sm:inline">{mood.label}</span>
								</button>
							);
						})}
					</div>

					{/* Progress & counter bricks */}
					<div className="flex items-center gap-3">
						{/* Segmented progress mini-bar */}
						<div className="hidden items-center gap-2 md:flex">
							<div className="relative h-2.5 w-20 overflow-hidden rounded-md border-2 border-border bg-muted">
								<div
									className="h-full rounded-sm bg-gradient-to-r from-primary to-accent transition-all duration-500"
									style={{ width: `${progressPercentage}%` }}
								/>
								<div className="pointer-events-none absolute inset-0 flex">
									{Array.from({ length: 5 }).map((_, i) => (
										<div
											className="flex-1 border-foreground/[0.06] border-r last:border-r-0"
											key={`prog-seg-${i.toString()}`}
										/>
									))}
								</div>
							</div>
						</div>

						<div className="flex items-center gap-2">
							{isFetchingNextPage && (
								<Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
							)}
							<Badge
								className="border-2 border-border font-extrabold text-[10px]"
								variant="secondary"
							>
								<Sparkles className="mr-1 h-2.5 w-2.5" />
								{currentIndex + 1} / {totalBooks}
							</Badge>
						</div>

						{/* Keyboard shortcuts */}
						<span className="hidden items-center gap-1 text-[10px] text-muted-foreground lg:flex">
							<kbd className="rounded-md border-2 border-border bg-muted px-1 py-0.5 font-bold font-mono">
								g
							</kbd>{" "}
							start
							<kbd className="ml-1 rounded-md border-2 border-border bg-muted px-1 py-0.5 font-bold font-mono">
								j
							</kbd>
							/
							<kbd className="rounded-md border-2 border-border bg-muted px-1 py-0.5 font-bold font-mono">
								k
							</kbd>{" "}
							nav
						</span>
					</div>
				</div>
			</div>
		</div>
	);
}
