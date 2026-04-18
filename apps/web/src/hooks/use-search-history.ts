import { useLiveQuery } from "dexie-react-hooks";
import { useCallback } from "react";
import { db, type SearchHistory } from "@/lib/db";

export interface UseSearchHistoryOptions {
	limit?: number;
}

export interface UseSearchHistoryReturn {
	searches: SearchHistory[];
	saveSearch: (query: string, resultCount?: number) => Promise<void>;
	removeSearch: (query: string) => Promise<void>;
	clearHistory: () => Promise<void>;
	isLoading: boolean;
}

export function useSearchHistory(
	options?: UseSearchHistoryOptions
): UseSearchHistoryReturn {
	const { limit = 10 } = options ?? {};

	const searches = useLiveQuery(
		() => db.searches.orderBy("timestamp").reverse().limit(limit).toArray(),
		[limit]
	);

	const saveSearch = useCallback(
		async (query: string, resultCount?: number): Promise<void> => {
			const trimmed = query.trim();
			if (trimmed.length === 0) {
				return;
			}

			await db.searches.put({
				query: trimmed,
				timestamp: Date.now(),
				resultCount,
			});

			const allSearches = await db.searches
				.orderBy("timestamp")
				.reverse()
				.toArray();
			if (allSearches.length > 50) {
				const toDelete = allSearches.slice(50).map((s) => s.query);
				await Promise.all(toDelete.map((q) => db.searches.delete(q)));
			}
		},
		[]
	);

	const removeSearch = useCallback(async (query: string): Promise<void> => {
		await db.searches.delete(query);
	}, []);

	const clearHistory = useCallback(async (): Promise<void> => {
		await db.searches.clear();
	}, []);

	return {
		searches: searches ?? [],
		saveSearch,
		removeSearch,
		clearHistory,
		isLoading: searches === undefined,
	};
}

export function useRecentSearches(limit = 5): SearchHistory[] {
	const searches = useLiveQuery(
		() => db.searches.orderBy("timestamp").reverse().limit(limit).toArray(),
		[limit]
	);
	return searches ?? [];
}
