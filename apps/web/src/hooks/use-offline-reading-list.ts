import { useInfiniteQuery } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { type CachedReadingListItem, db } from "@/lib/db";
import { orpc } from "@/utils/orpc";

export interface UseOfflineReadingListOptions {
	status?: "WANT_TO_READ" | "READING" | "COMPLETED" | "DROPPED";
	staleTime?: number;
}

export interface UseOfflineReadingListReturn {
	items: CachedReadingListItem[];
	cachedItems: CachedReadingListItem[];
	isLoading: boolean;
	isFromCache: boolean;
	hasMore: boolean;
	fetchMore: () => void;
	refresh: () => void;
}

export function useOfflineReadingList(
	options?: UseOfflineReadingListOptions
): UseOfflineReadingListReturn {
	const { status, staleTime = 60_000 } = options ?? {};

	const cachedItems = useLiveQuery(() => {
		if (status) {
			return db.readingList.where("status").equals(status).toArray();
		}
		return db.readingList.toArray();
	}, [status]);

	const { data, isLoading, fetchNextPage, hasNextPage, refetch } =
		useInfiniteQuery({
			...orpc.reading.getReadingListInfinite.infiniteOptions({
				input: (cursor) => ({
					status,
					limit: 20,
					cursor,
				}),
				initialPageParam: undefined as string | undefined,
				getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
			}),
			networkMode: "offlineFirst",
			staleTime,
		});

	const serverItems = data?.pages.flatMap((page) => page.books) ?? [];

	useEffect(() => {
		if (serverItems.length > 0) {
			const cacheItems = serverItems.map(
				(ub): CachedReadingListItem => ({
					id: ub.id,
					bookId: ub.book.id,
					bookTitle: ub.book.title,
					bookAuthors: ub.book.authors,
					coverUrl: ub.book.coverUrl ?? undefined,
					status: ub.status,
					progress: ub.progress?.percentage,
					isFavorite: ub.isFavorite,
					cachedAt: Date.now(),
				})
			);

			db.transaction("rw", db.readingList, async () => {
				await Promise.all(cacheItems.map((item) => db.readingList.put(item)));
			});
		}
	}, [serverItems]);

	const items =
		serverItems.length > 0
			? serverItems.map(
					(ub): CachedReadingListItem => ({
						id: ub.id,
						bookId: ub.book.id,
						bookTitle: ub.book.title,
						bookAuthors: ub.book.authors,
						coverUrl: ub.book.coverUrl ?? undefined,
						status: ub.status,
						progress: ub.progress?.percentage,
						isFavorite: ub.isFavorite,
						cachedAt: Date.now(),
					})
				)
			: (cachedItems ?? []);

	return {
		items,
		cachedItems: cachedItems ?? [],
		isLoading: isLoading && !cachedItems,
		isFromCache: serverItems.length === 0 && (cachedItems?.length ?? 0) > 0,
		hasMore: hasNextPage ?? false,
		fetchMore: fetchNextPage,
		refresh: () => refetch(),
	};
}

export function useCachedReadingList(
	status?: CachedReadingListItem["status"]
): CachedReadingListItem[] {
	const items = useLiveQuery(() => {
		if (status) {
			return db.readingList.where("status").equals(status).toArray();
		}
		return db.readingList.orderBy("cachedAt").reverse().toArray();
	}, [status]);
	return items ?? [];
}
