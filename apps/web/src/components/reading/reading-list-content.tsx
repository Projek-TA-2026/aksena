"use client";

import { getReaderLevel } from "@aksena/api/lib/levels";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { BookOpen, Crown, Sparkles } from "lucide-react";
import {
	parseAsString,
	parseAsStringLiteral,
	useQueryState,
	useQueryStates,
} from "nuqs";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { orpc } from "@/utils/orpc";

import { BookCard } from "./reading-book-card";
import { EmptyState } from "./reading-empty-state";
import {
	PAGE_SIZE,
	SORT_BY_VALUES,
	SORT_ORDER_VALUES,
	STALE_TIME,
	TAB_VALUES,
	type TabValue,
} from "./reading-list-content.shared";
import { ReadingListContentLoading } from "./reading-list-content-loading";
import { ScrollEnd } from "./reading-scroll-end";
import { ScrollLoading } from "./reading-scroll-state";
import { SearchToolbar } from "./reading-search-toolbar";
import { StatsSection } from "./reading-stats-section";
import { TabSwitcher } from "./reading-tab-switcher";
import { XpBar } from "./reading-xp-bar";

/** Row of LEGO studs – decorative circular dots */
function LegoStudStrip({
	count = 4,
	className,
}: {
	count?: number;
	className?: string;
}) {
	return (
		<div className={className}>
			<div className="flex items-center gap-2">
				{Array.from({ length: count }).map((_, i) => (
					<div
						className="h-2.5 w-2.5 rounded-full bg-foreground/[0.06]"
						key={`stud-${String(i)}`}
						style={{
							animation: "stud-pulse 3s ease-in-out infinite",
							animationDelay: `${i * 200}ms`,
						}}
					/>
				))}
			</div>
		</div>
	);
}

export function ReadingListContent() {
	const [activeTab, setActiveTab] = useQueryState(
		"tab",
		parseAsStringLiteral(TAB_VALUES)
			.withDefault("READING")
			.withOptions({ history: "replace" })
	);

	const [{ searchQuery, sortBy, sortOrder, favoritesOnly }, setQueryParams] =
		useQueryStates({
			searchQuery: parseAsString
				.withDefault("")
				.withOptions({ history: "replace" }),
			sortBy: parseAsStringLiteral(SORT_BY_VALUES)
				.withDefault("addedAt")
				.withOptions({ history: "replace" }),
			sortOrder: parseAsStringLiteral(SORT_ORDER_VALUES)
				.withDefault("desc")
				.withOptions({ history: "replace" }),
			favoritesOnly: parseAsString
				.withDefault("false")
				.withOptions({ history: "replace" }),
		});

	const [debouncedSearch, setDebouncedSearch] = useState("");
	const [showFilters, setShowFilters] = useState(false);

	const favoritesOnlyBool = favoritesOnly === "true";

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearch(searchQuery);
		}, 300);

		return () => clearTimeout(timer);
	}, [searchQuery]);

	const { data: stats } = useQuery(
		orpc.reading.getStats.queryOptions({
			staleTime: 60_000,
		})
	);

	const {
		data,
		isPending,
		isFetchingNextPage,
		hasNextPage,
		fetchNextPage,
		isError,
	} = useInfiniteQuery(
		orpc.reading.getReadingListInfinite.infiniteOptions({
			input: (pageParam) => ({
				status: activeTab,
				limit: PAGE_SIZE,
				cursor: pageParam,
				search: debouncedSearch || undefined,
				sortBy,
				sortOrder,
				favoritesOnly: favoritesOnlyBool,
			}),
			initialPageParam: undefined as string | undefined,
			getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
			staleTime: STALE_TIME,
		})
	);

	const allBooks = useMemo(
		() => data?.pages.flatMap((page) => page.books) ?? [],
		[data]
	);

	const scrollParentRef = useRef<HTMLDivElement>(null);
	const rowCount = hasNextPage ? allBooks.length + 1 : allBooks.length;

	const rowVirtualizer = useVirtualizer({
		count: rowCount,
		getScrollElement: () => scrollParentRef.current,
		estimateSize: () => 140,
		overscan: 5,
	});

	const fetchNextPageCallback = useCallback(() => {
		if (hasNextPage && !isFetchingNextPage) {
			fetchNextPage();
		}
	}, [fetchNextPage, hasNextPage, isFetchingNextPage]);

	useEffect(() => {
		const virtualItems = rowVirtualizer.getVirtualItems();
		const lastItem = virtualItems.at(-1);

		if (!lastItem) {
			return;
		}

		if (
			lastItem.index >= allBooks.length - 1 &&
			hasNextPage &&
			!isFetchingNextPage
		) {
			fetchNextPageCallback();
		}
	}, [
		allBooks.length,
		fetchNextPageCallback,
		hasNextPage,
		isFetchingNextPage,
		rowVirtualizer,
	]);

	const tabCounts: Record<TabValue, number> = {
		READING: stats?.statusCounts.READING ?? 0,
		WANT_TO_READ: stats?.statusCounts.WANT_TO_READ ?? 0,
		COMPLETED: stats?.statusCounts.COMPLETED ?? 0,
		DROPPED: stats?.statusCounts.DROPPED ?? 0,
	};

	const readerLevel = getReaderLevel(stats?.totalEarned ?? 0);

	if (isPending && !data) {
		return <ReadingListContentLoading />;
	}

	const handleClearFilters = () => {
		setQueryParams({
			searchQuery: "",
			favoritesOnly: "false",
			sortBy: "addedAt",
			sortOrder: "desc",
		});
	};

	const renderBookList = () => {
		if (isError) {
			return (
				<div className="rounded-xl border-2 border-destructive/30 bg-destructive/5 p-8 text-center">
					<p className="font-extrabold text-destructive text-sm">
						Failed to load your reading list
					</p>
					<p className="mt-1 text-muted-foreground text-xs">
						Please try refreshing the page
					</p>
				</div>
			);
		}

		if (allBooks.length === 0 && !isPending) {
			return (
				<EmptyState
					hasFilters={
						favoritesOnlyBool ||
						debouncedSearch.length > 0 ||
						sortBy !== "addedAt"
					}
					onClearFilters={handleClearFilters}
					tab={activeTab}
				/>
			);
		}

		return (
			<div
				className="max-h-[calc(100vh-400px)] overflow-y-auto"
				ref={scrollParentRef}
			>
				<div
					className="relative w-full"
					style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
				>
					{rowVirtualizer.getVirtualItems().map((virtualRow) => {
						const isLoaderRow = virtualRow.index > allBooks.length - 1;
						const book = allBooks[virtualRow.index];
						let rowContent: ReactNode = null;

						if (isLoaderRow) {
							rowContent = (
								<div className="flex items-center justify-center py-4">
									{hasNextPage ? <ScrollLoading /> : <ScrollEnd />}
								</div>
							);
						} else if (book) {
							rowContent = (
								<div className="pb-3">
									<BookCard
										activeTab={activeTab}
										book={book}
										index={virtualRow.index}
									/>
								</div>
							);
						}

						return (
							<div
								className="absolute top-0 left-0 w-full"
								key={virtualRow.key}
								style={{
									height: `${virtualRow.size}px`,
									transform: `translateY(${virtualRow.start}px)`,
								}}
							>
								{rowContent}
							</div>
						);
					})}
				</div>
			</div>
		);
	};

	return (
		<div className="container px-4 py-6">
			{/* Header — LEGO Player Card style */}
			<div
				className="relative mb-5 overflow-hidden rounded-2xl border-2 border-border bg-card p-5 shadow-sm"
				style={{ animation: "lego-pop 0.5s ease-out both" }}
			>
				{/* Decorative studs */}
				<LegoStudStrip className="absolute top-3 left-3 opacity-60" count={3} />
				<LegoStudStrip
					className="absolute right-3 bottom-3 opacity-60"
					count={3}
				/>

				<div className="relative flex items-center gap-3">
					<div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-primary bg-primary shadow-sm">
						<BookOpen className="h-5 w-5 text-primary-foreground" />
					</div>
					<div>
						<div className="flex items-center gap-2">
							<h1 className="font-black text-2xl leading-tight tracking-tight">
								Reading Quest
							</h1>
							<div className="flex h-6 items-center gap-1 rounded-lg border-2 border-secondary bg-secondary px-2 font-black text-[0.6rem] text-secondary-foreground shadow-sm">
								<Crown className="h-3 w-3" />
								LV.{readerLevel.level}
							</div>
						</div>
						<p className="mt-0.5 flex items-center gap-1 font-medium text-muted-foreground text-xs">
							<Sparkles className="h-3 w-3 text-accent" />
							Track your literary adventures
						</p>
					</div>
				</div>
			</div>

			<div className="mb-5">
				<XpBar readerLevel={readerLevel} />
			</div>

			<StatsSection stats={stats} />

			<TabSwitcher
				activeTab={activeTab}
				onTabChange={setActiveTab}
				tabCounts={tabCounts}
			/>

			<SearchToolbar
				favoritesOnly={favoritesOnlyBool}
				onClearAll={handleClearFilters}
				onSearchChange={(value) => setQueryParams({ searchQuery: value })}
				onSortByChange={(value) => setQueryParams({ sortBy: value })}
				onSortOrderChange={() =>
					setQueryParams({ sortOrder: sortOrder === "asc" ? "desc" : "asc" })
				}
				onToggleFavorites={() =>
					setQueryParams({
						favoritesOnly: favoritesOnlyBool ? "false" : "true",
					})
				}
				onToggleFilters={() => setShowFilters((current) => !current)}
				searchQuery={searchQuery}
				showFilters={showFilters}
				sortBy={sortBy}
				sortOrder={sortOrder}
			/>

			{renderBookList()}

			{!(isPending || isError) &&
				allBooks.length > 0 &&
				!hasNextPage &&
				!isFetchingNextPage && (
					<div className="pt-4">
						<ScrollEnd />
					</div>
				)}
		</div>
	);
}
