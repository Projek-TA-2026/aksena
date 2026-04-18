"use client";

import { env } from "@aksena/env/web";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useSignInDialog } from "@/components/auth/sign-in-dialog-context";
import { BookCover } from "@/components/book-detail/book-cover";
import { computeRatingDistribution } from "@/components/book-detail/book-detail-utils";
import { BookDetailsCards } from "@/components/book-detail/book-details-cards";
import { BookInfoSection } from "@/components/book-detail/book-info-section";
import { ContentWarningSection } from "@/components/book-detail/content-warning-section";
import { ErrorState } from "@/components/book-detail/error-state";
import { BookDetailLoadingState } from "@/components/book-detail/loading-state";
import { PageHeader } from "@/components/book-detail/page-header";
import { RatingDistributionCard } from "@/components/book-detail/rating-distribution-card";
import { ReviewCommentsDrawer } from "@/components/book-detail/review-comments-drawer";
import { ReviewFormSection } from "@/components/book-detail/review-form-section";
import { ReviewsListSection } from "@/components/book-detail/reviews-list-section";
import { SimilarBooksSection } from "@/components/book-detail/similar-books-section";
import { SynopsisSection } from "@/components/book-detail/synopsis-section";
import {
	cancelOptimisticQuery,
	getOptimisticSnapshot,
	invalidateOptimisticQuery,
	restoreOptimisticSnapshot,
	updateOptimisticData,
} from "@/components/brainrot/optimistic-infinite-cache";
import { Button } from "@/components/ui/button";
import { useOfflineBook } from "@/hooks/use-offline-book";
import { useReviewDraft } from "@/hooks/use-review-draft";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

interface BookDetailPageClientProps {
	id: string;
}

type BookDetailQueryData = Awaited<ReturnType<typeof orpc.book.getById.call>>;
type BookmarkProgressSnapshot = Record<string, unknown>;

export function BookDetailPageClient({ id }: BookDetailPageClientProps) {
	const router = useRouter();
	const { data: session } = authClient.useSession();
	const [isSynopsisExpanded, setIsSynopsisExpanded] = useState(false);
	const [isWarningExpanded, setIsWarningExpanded] = useState(false);
	const [ebookId, setEbookId] = useState<string | null>(null);
	const [commentsReviewId, setCommentsReviewId] = useState<string | null>(null);
	const [commentsCount, setCommentsCount] = useState(0);

	const { book, isLoading, isFromCache, isStale, error, refetch } =
		useOfflineBook({ bookId: id });

	const {
		state: draftState,
		setRating: setDraftRating,
		setReviewText: setDraftReviewText,
		setHasSpoilers: setDraftHasSpoilers,
	} = useReviewDraft({ bookId: id });

	const userRating = draftState.rating;
	const reviewText = draftState.reviewText;
	const hasSpoilers = draftState.hasSpoilers;

	const genre = book?.genres?.[0];
	const { data: similarBooksData } = useQuery(
		orpc.book.search.queryOptions({
			input: { genre, excludeId: id, limit: 6 },
			enabled: !!genre,
		})
	);

	const rateMutation = useMutation(
		orpc.reading.rate.mutationOptions({
			onMutate: async (variables) => {
				const bookQueryKey = orpc.book.getById.queryKey({ input: { id } });
				const reviewsInfiniteFilterKey = orpc.book.getReviews.key({
					type: "infinite",
				});

				await cancelOptimisticQuery(bookQueryKey);
				await cancelOptimisticQuery(reviewsInfiniteFilterKey);

				const previousBook =
					getOptimisticSnapshot<BookDetailQueryData>(bookQueryKey);

				const previousFormState = {
					reviewText,
					userRating,
					hasSpoilers,
				};

				if (previousBook && session?.user) {
					updateOptimisticData<BookDetailQueryData>(
						bookQueryKey,
						(currentBook) => {
							if (!currentBook) {
								return currentBook;
							}

							const existingRatingIndex = currentBook.ratings.findIndex(
								(r) => r.user.id === session.user.id
							);

							const optimisticRating = {
								id: `temp-${Date.now()}`,
								rating: variables.rating,
								review: variables.review ?? null,
								hasSpoilers: variables.hasSpoilers ?? false,
								createdAt: new Date(),
								updatedAt: new Date(),
								userId: session.user.id,
								bookId: id,
								likesCount: 0,
								commentsCount: 0,
								viewsCount: 0,
								user: {
									id: session.user.id,
									name: session.user.name ?? null,
									image: session.user.image ?? null,
								},
							};

							let newRatings: typeof currentBook.ratings;
							if (existingRatingIndex >= 0) {
								newRatings = [...currentBook.ratings];
								newRatings[existingRatingIndex] = optimisticRating;
							} else {
								newRatings = [optimisticRating, ...currentBook.ratings];
							}

							const totalRatings = newRatings.length;
							const sumRatings = newRatings.reduce(
								(sum, rating) => sum + rating.rating,
								0
							);
							const newAverageRating =
								totalRatings > 0 ? sumRatings / totalRatings : 0;

							return {
								...currentBook,
								ratings: newRatings,
								averageRating: newAverageRating,
								ratingCount: totalRatings,
							};
						}
					);
				}

				setDraftReviewText("");
				setDraftRating(0);
				setDraftHasSpoilers(false);

				return { previousBook, previousFormState };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(
					orpc.book.getById.queryKey({ input: { id } }),
					context?.previousBook
				);
				if (context?.previousFormState) {
					setDraftReviewText(context.previousFormState.reviewText);
					setDraftRating(context.previousFormState.userRating);
					setDraftHasSpoilers(context.previousFormState.hasSpoilers);
				}
			},
			onSettled: () => {
				invalidateOptimisticQuery(orpc.book.getById.key());
				invalidateOptimisticQuery(
					orpc.book.getReviews.key({ type: "infinite" })
				);
			},
		})
	);

	const bookmarkFilterKey = orpc.reading.getProgress.key({
		input: { bookId: id },
	});

	const toggleBookmark = useMutation(
		orpc.reading.toggleFavorite.mutationOptions({
			onMutate: async () => {
				await cancelOptimisticQuery(bookmarkFilterKey);
				const previousData =
					getOptimisticSnapshot<BookmarkProgressSnapshot>(bookmarkFilterKey);
				const currentIsFavorite = previousData?.isFavorite as
					| boolean
					| undefined;

				updateOptimisticData<BookmarkProgressSnapshot>(
					bookmarkFilterKey,
					(currentData) => ({
						...(currentData ?? {}),
						isFavorite: !currentIsFavorite,
					})
				);

				return { previousData };
			},
			onError: (_error, _variables, context) => {
				restoreOptimisticSnapshot(bookmarkFilterKey, context?.previousData);
				toast.error("Gagal mengubah status favorit");
			},
			onSuccess: (data) => {
				if (data?.isFavorite) {
					toast.success("Ditambahkan ke favorit");
				} else {
					toast.success("Dihapus dari favorit");
				}
			},
			onSettled: () => {
				invalidateOptimisticQuery(bookmarkFilterKey);
			},
		})
	);

	const handleBookmarkToggle = useCallback(() => {
		if (!session) {
			return;
		}
		toggleBookmark.mutate({ bookId: id });
	}, [toggleBookmark, id, session]);

	const { data: readingProgressData } = useQuery(
		orpc.reading.getProgress.queryOptions({
			input: { bookId: id },
			enabled: !!session?.user,
		})
	);

	const isBookmarked = !!readingProgressData?.isFavorite;

	const { openDialog: openSignInDialog } = useSignInDialog();

	const addToReadingList = useMutation(
		orpc.reading.addToList.mutationOptions({
			onSettled: () => {
				invalidateOptimisticQuery(orpc.reading.getProgress.key());
			},
		})
	);

	const handleAddToReadingList = useCallback(() => {
		if (!session) {
			openSignInDialog({ mode: "sign-in" });
			return;
		}
		addToReadingList.mutate({ bookId: id, status: "WANT_TO_READ" });
	}, [addToReadingList, id, session, openSignInDialog]);

	const deleteReviewMutation = useMutation(
		orpc.reading.deleteReview.mutationOptions({
			onSettled: () => {
				invalidateOptimisticQuery(orpc.book.getById.key());
				invalidateOptimisticQuery(
					orpc.book.getReviews.key({ type: "infinite" })
				);
			},
		})
	);

	const handleDeleteReview = useCallback(() => {
		deleteReviewMutation.mutate({ bookId: id });
	}, [deleteReviewMutation, id]);

	const handleOpenComments = useCallback((reviewId: string, count?: number) => {
		setCommentsReviewId(reviewId);
		setCommentsCount(count ?? 0);
	}, []);

	const handleCloseComments = useCallback(() => {
		setCommentsReviewId(null);
	}, []);

	useEffect(() => {
		let cancelled = false;

		if (!(book?.id && session?.user?.id)) {
			setEbookId(null);
			return () => {
				cancelled = true;
			};
		}

		const loadEbook = async () => {
			try {
				const ebook = await orpc.ebook.getByBookId.call({ bookId: id });
				if (!cancelled) {
					setEbookId(ebook.id);
				}
			} catch {
				if (!cancelled) {
					setEbookId(null);
				}
			}
		};

		loadEbook();

		return () => {
			cancelled = true;
		};
	}, [book?.id, id, session?.user?.id]);

	if (isLoading) {
		return <BookDetailLoadingState />;
	}

	if (error || !book) {
		return (
			<div className="min-h-screen">
				<PageHeader
					description={book?.description?.slice(0, 150) ?? undefined}
					onBack={() => router.back()}
					shareUrl={`${env.NEXT_PUBLIC_SERVER_URL}/books/${id}`}
					title={book?.title}
					viewBooksHref="/books"
				/>
				<ErrorState message="Buku tidak ditemukan" onRetry={() => refetch()} />
			</div>
		);
	}

	const similarBooks = similarBooksData?.books ?? [];
	const reviews = book.ratings.map((r) => ({
		...r,
		createdAt:
			r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt),
	}));
	const ratingDistribution = computeRatingDistribution(reviews);
	const averageRating = book.averageRating ?? 0;
	const ratingCount = book.ratingCount ?? 0;

	const handleSubmitReview = () => {
		if (userRating === 0) {
			return;
		}
		rateMutation.mutate({
			bookId: id,
			rating: userRating,
			review: reviewText || undefined,
			hasSpoilers,
		});
	};

	return (
		<div className="min-h-screen">
			<PageHeader
				description={book.description?.slice(0, 150) ?? undefined}
				isBookmarked={isBookmarked}
				onBack={() => router.back()}
				onBookmarkToggle={session ? handleBookmarkToggle : undefined}
				shareUrl={`${env.NEXT_PUBLIC_SERVER_URL}/books/${id}`}
				title={book.title}
				viewBooksHref="/books"
			/>
			<main className="container mx-auto px-3 py-6 sm:px-4 sm:py-8 md:px-6 lg:py-10">
				{isFromCache && (
					<div className="mb-4 rounded-lg border-2 border-amber-200 bg-amber-50 px-4 py-2 text-amber-800 text-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
						Viewing cached version{isStale && " (may be outdated)"}
					</div>
				)}
				<div className="grid grid-cols-1 gap-6 md:grid-cols-12 lg:gap-12">
					<div className="md:col-span-4 lg:col-span-3">
						<BookCover coverUrl={book.coverUrl} title={book.title} />
					</div>
					<div className="space-y-8 md:col-span-8 lg:col-span-9">
						<BookInfoSection
							authors={book.authors}
							averageRating={averageRating}
							genres={book.genres}
							publishedYear={book.publishedYear}
							ratingCount={ratingCount}
							subtitle={book.subtitle}
							title={book.title}
						/>
						{ebookId ? (
							<div className="-mt-3">
								<Button
									onClick={() => router.push(`/reader/${ebookId}`)}
									type="button"
									variant="default"
								>
									Read E-book
								</Button>
							</div>
						) : null}
						{readingProgressData ? null : (
							<div className="-mt-3">
								<Button
									className="gap-2"
									disabled={addToReadingList.isPending}
									onClick={handleAddToReadingList}
									type="button"
									variant="outline"
								>
									{addToReadingList.isPending
										? "Menambahkan..."
										: "Tambah ke Daftar Bacaan"}
								</Button>
							</div>
						)}
						<BookDetailsCards
							isbn10={book.isbn10}
							isbn13={book.isbn13}
							language={book.language}
							pageCount={book.pageCount}
							publisher={book.publisher}
						/>
						{book.contentWarning && (
							<ContentWarningSection
								contentWarning={book.contentWarning}
								isExpanded={isWarningExpanded}
								onToggle={() => setIsWarningExpanded(!isWarningExpanded)}
							/>
						)}
						{book.description && (
							<SynopsisSection
								description={book.description}
								isExpanded={isSynopsisExpanded}
								onToggle={() => setIsSynopsisExpanded(!isSynopsisExpanded)}
							/>
						)}
					</div>
				</div>
				{similarBooks.length > 0 && (
					<SimilarBooksSection
						books={similarBooks}
						onBookClick={(bookId) => router.push(`/books/${bookId}`)}
						onViewAllClick={() => router.push("/books")}
					/>
				)}

				{/* Reviews section */}
				<section className="mt-8 border-border border-t-2 pt-6 sm:mt-12 sm:pt-8">
					<div className="mb-4 hidden items-center justify-center gap-2 sm:mb-6 sm:flex">
						{Array.from({ length: 8 }).map((_, i) => (
							<div
								className="h-2 w-2 rounded-full bg-foreground/[0.06]"
								key={`review-stud-${i.toString()}`}
								style={{
									animation: "stud-pulse 3s ease-in-out infinite",
									animationDelay: `${i * 150}ms`,
								}}
							/>
						))}
					</div>

					<div className="grid gap-8 sm:gap-10 lg:grid-cols-12">
						<div className="space-y-6 lg:col-span-4">
							<div
								style={{
									animation: "brick-stagger 0.5s ease-out both",
								}}
							>
								<h2 className="mb-5 font-extrabold text-xl">Ulasan Pembaca</h2>
								<RatingDistributionCard
									averageRating={averageRating}
									ratingCount={ratingCount}
									ratingDistribution={ratingDistribution}
								/>
							</div>
							<ReviewFormSection
								hasSpoilers={hasSpoilers}
								isAuthenticated={!!session?.user}
								isPending={rateMutation.isPending}
								onHasSpoilersChange={setDraftHasSpoilers}
								onRatingChange={setDraftRating}
								onReviewTextChange={setDraftReviewText}
								onSubmit={handleSubmitReview}
								reviewText={reviewText}
								userRating={userRating}
							/>
						</div>
						<ReviewsListSection
							bookId={id}
							currentUserId={session?.user?.id ?? null}
							onDeleteReview={handleDeleteReview}
							onOpenComments={handleOpenComments}
						/>
					</div>
				</section>
			</main>

			{commentsReviewId && (
				<ReviewCommentsDrawer
					commentsCount={commentsCount}
					isOpen={commentsReviewId !== null}
					onClose={handleCloseComments}
					reviewId={commentsReviewId}
				/>
			)}
		</div>
	);
}
