import { type UseQueryOptions, useQuery } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { type BookCache, db } from "@/lib/db";
import { orpc } from "@/utils/orpc";

export interface UseOfflineBookOptions {
	bookId: string;
	enabled?: boolean;
	staleTime?: number;
}

export interface UseOfflineBookReturn {
	book: BookCache | undefined;
	cachedBook: BookCache | undefined;
	isLoading: boolean;
	isFromCache: boolean;
	isStale: boolean;
	error: unknown;
	refetch: () => void;
}

const STALE_THRESHOLD = 24 * 60 * 60 * 1000;

// API response type from book.getById
interface BookByIdResponse {
	id: string;
	title: string;
	subtitle?: string | null;
	authors: string[];
	coverUrl?: string | null;
	genres: string[];
	averageRating?: number | null;
	ratingCount: number;
	publishedYear?: number | null;
	pageCount?: number | null;
	description?: string | null;
	language?: string | null;
	publisher?: string | null;
	isbn10?: string | null;
	isbn13?: string | null;
	contentWarning?: string | null;
	ratings: Array<{
		id: string;
		rating: number;
		review: string | null;
		hasSpoilers: boolean;
		createdAt: Date | string;
		userId: string;
		bookId: string;
		likesCount: number;
		commentsCount: number;
		viewsCount: number;
		user: {
			id: string;
			name: string | null;
			image: string | null;
		};
	}>;
}

function mapToBookCache(data: BookByIdResponse): BookCache {
	const ratings = data.ratings.map((r) => ({
		id: r.id,
		rating: r.rating,
		review: r.review,
		hasSpoilers: r.hasSpoilers,
		createdAt: new Date(r.createdAt),
		userId: r.userId,
		bookId: r.bookId,
		likesCount: r.likesCount,
		commentsCount: r.commentsCount,
		viewsCount: r.viewsCount,
		user: r.user,
	}));

	return {
		id: data.id,
		title: data.title,
		subtitle: data.subtitle ?? undefined,
		authors: data.authors,
		coverUrl: data.coverUrl ?? undefined,
		genres: data.genres,
		averageRating: data.averageRating ?? undefined,
		ratingCount: data.ratingCount,
		publishedYear: data.publishedYear ?? undefined,
		pageCount: data.pageCount ?? undefined,
		description: data.description ?? undefined,
		language: data.language ?? undefined,
		publisher: data.publisher ?? undefined,
		isbn10: data.isbn10 ?? undefined,
		isbn13: data.isbn13 ?? undefined,
		contentWarning: data.contentWarning ?? undefined,
		ratings,
		cachedAt: Date.now(),
	};
}

export function useOfflineBook(
	options: UseOfflineBookOptions,
	queryOptions?: Omit<
		UseQueryOptions<BookCache, unknown, BookCache>,
		"queryKey" | "queryFn"
	>
): UseOfflineBookReturn {
	const { bookId, enabled = true, staleTime } = options;

	const cachedBook = useLiveQuery(() => db.books.get(bookId), [bookId]);

	const isStale = cachedBook
		? Date.now() - cachedBook.cachedAt > STALE_THRESHOLD
		: false;

	const bookQueryKey = orpc.book.getById.queryKey({
		input: { id: bookId },
	});

	const serverQuery = useQuery({
		queryKey: bookQueryKey,
		queryFn: async (): Promise<BookCache> => {
			const data = await orpc.book.getById.call({ id: bookId });
			return mapToBookCache(data);
		},
		enabled: enabled && !!bookId,
		networkMode: "offlineFirst",
		staleTime,
		...queryOptions,
	});

	useEffect(() => {
		if (!(serverQuery.isSuccess && serverQuery.data)) {
			return;
		}

		db.books.put(serverQuery.data).catch(() => {
			// Silently ignore cache errors
		});
	}, [serverQuery.data, serverQuery.isSuccess]);

	const book = serverQuery.data ?? cachedBook;
	const isFromCache = !serverQuery.data && !!cachedBook;
	const isLoading = !cachedBook && serverQuery.isLoading;

	return {
		book,
		cachedBook,
		isLoading,
		isFromCache,
		isStale,
		error: serverQuery.error,
		refetch: () => {
			serverQuery.refetch();
		},
	};
}
