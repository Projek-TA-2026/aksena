"use client";

import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { Loader2, MessageCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useSignInDialog } from "@/components/auth/sign-in-dialog-context";
import { ReviewCard } from "@/components/book-detail/review-card";
import {
	cancelInfiniteOptimisticQuery,
	getInfiniteOptimisticSnapshot,
	invalidateInfiniteOptimisticQuery,
	restoreInfiniteOptimisticSnapshot,
	updateInfiniteOptimisticData,
} from "@/components/brainrot/optimistic-infinite-cache";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useIntersectionObserver } from "@/hooks";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

const REVIEWS_PAGE_SIZE = 10;

type ReviewSort = "relevant" | "newest" | "highest" | "lowest";

interface ReviewItem {
	id: string;
	rating: number;
	review?: string | null;
	hasSpoilers: boolean;
	createdAt: Date | string;
	likesCount: number;
	commentsCount: number;
	userId: string;
	user: { name?: string | null; image?: string | null };
}

interface ReviewsPage {
	reviews: ReviewItem[];
	[key: string]: unknown;
}

export function ReviewsListSection({
	bookId,
	currentUserId,
	onDeleteReview,
	onOpenComments,
}: {
	bookId: string;
	currentUserId: string | null;
	onDeleteReview: () => void;
	onOpenComments: (reviewId: string, count?: number) => void;
}) {
	const [sortBy, setSortBy] = useState<ReviewSort>("relevant");
	const { data: session } = authClient.useSession();
	const { openDialog } = useSignInDialog();
	const likedReviewIds = useRef(new Set<string>());

	const reviewsFilterKey = orpc.book.getReviews.key({ type: "infinite" });

	const {
		data,
		isPending,
		isError,
		hasNextPage,
		isFetchingNextPage,
		fetchNextPage,
	} = useInfiniteQuery(
		orpc.book.getReviews.infiniteOptions({
			input: (pageParam: number) => ({
				bookId,
				page: pageParam,
				limit: REVIEWS_PAGE_SIZE,
				sortBy,
			}),
			initialPageParam: 1,
			getNextPageParam: (lastPage) => {
				const nextPage = lastPage.pagination.page + 1;
				if (nextPage > lastPage.pagination.totalPages) {
					return undefined;
				}
				return nextPage;
			},
			staleTime: 30_000,
		})
	);

	const reviews = useMemo(
		() => data?.pages.flatMap((page) => page.reviews) ?? [],
		[data]
	);

	const { ref: loadMoreRef, isIntersecting } = useIntersectionObserver({
		rootMargin: "250px",
		threshold: 0,
	});

	useEffect(() => {
		if (!(isIntersecting && hasNextPage) || isFetchingNextPage) {
			return;
		}

		fetchNextPage();
	}, [fetchNextPage, hasNextPage, isFetchingNextPage, isIntersecting]);

	const handleSortChange = (value: string) => {
		switch (value) {
			case "newest":
			case "highest":
			case "lowest":
			case "relevant": {
				setSortBy(value);
				break;
			}
			default: {
				setSortBy("relevant");
			}
		}
	};

	const toggleReviewLike = useMutation(
		orpc.brainrot.toggleReviewLike.mutationOptions({
			onMutate: async ({ reviewId }) => {
				await cancelInfiniteOptimisticQuery(reviewsFilterKey);
				const previousData =
					getInfiniteOptimisticSnapshot<ReviewsPage>(reviewsFilterKey);
				const wasLiked = likedReviewIds.current.has(reviewId);

				if (wasLiked) {
					likedReviewIds.current.delete(reviewId);
				} else {
					likedReviewIds.current.add(reviewId);
				}

				updateInfiniteOptimisticData<ReviewsPage>(
					reviewsFilterKey,
					(infiniteData) => {
						if (!infiniteData) {
							return infiniteData;
						}

						return {
							...infiniteData,
							pages: infiniteData.pages.map((page) => ({
								...page,
								reviews: page.reviews.map((review) => {
									if (review.id === reviewId) {
										return {
											...review,
											likesCount: wasLiked
												? review.likesCount - 1
												: review.likesCount + 1,
										};
									}

									return review;
								}),
							})),
						};
					}
				);

				return { previousData };
			},
			onError: (_error, { reviewId }, context) => {
				restoreInfiniteOptimisticSnapshot(
					reviewsFilterKey,
					context?.previousData
				);
				const wasLiked = likedReviewIds.current.has(reviewId);
				if (wasLiked) {
					likedReviewIds.current.delete(reviewId);
				} else {
					likedReviewIds.current.add(reviewId);
				}
				toast.error("Gagal mengubah status membantu");
			},
			onSuccess: (data) => {
				if (data?.liked) {
					toast.success("Ulasan ditandai membantu");
				} else {
					toast.success("Tanda membantu dihapus");
				}
			},
			onSettled: () => {
				invalidateInfiniteOptimisticQuery(reviewsFilterKey);
			},
		})
	);

	const handleLike = useCallback(
		(reviewId: string) => {
			if (!session) {
				openDialog({ mode: "sign-in" });
				return;
			}
			toggleReviewLike.mutate({ reviewId });
		},
		[toggleReviewLike, session, openDialog]
	);

	const handleReply = useCallback(
		(reviewId: string, commentsCount?: number) => {
			onOpenComments(reviewId, commentsCount);
		},
		[onOpenComments]
	);

	return (
		<div className="space-y-6 lg:col-span-8">
			<div className="flex items-center justify-between">
				<h3 className="font-bold text-xl">Ulasan Terkini</h3>
				<Select onValueChange={handleSortChange} value={sortBy}>
					<SelectTrigger className="w-[160px]">
						<SelectValue placeholder="Urutkan" />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="relevant">Paling Relevan</SelectItem>
						<SelectItem value="newest">Terbaru</SelectItem>
						<SelectItem value="highest">Rating Tertinggi</SelectItem>
						<SelectItem value="lowest">Rating Terendah</SelectItem>
					</SelectContent>
				</Select>
			</div>
			{isPending ? (
				<div className="space-y-4">
					{Array.from({ length: 3 }).map((_, index) => (
						<Card key={`review-loading-${index.toString()}`}>
							<CardContent className="p-6">
								<div className="h-20 animate-pulse rounded-lg bg-muted" />
							</CardContent>
						</Card>
					))}
				</div>
			) : null}
			{isError ? (
				<Card>
					<CardContent className="py-10 text-center">
						<p className="font-semibold text-destructive text-sm">
							Gagal memuat ulasan
						</p>
						<p className="mt-1 text-muted-foreground text-xs">
							Coba muat ulang halaman
						</p>
					</CardContent>
				</Card>
			) : null}
			{reviews.length > 0 ? (
				<div className="space-y-4">
					{reviews.map((review) => (
						<ReviewCard
							isLiked={likedReviewIds.current.has(review.id)}
							isOwn={review.userId === currentUserId}
							key={review.id}
							onDelete={
								review.userId === currentUserId ? onDeleteReview : undefined
							}
							onLike={() => handleLike(review.id)}
							onReply={() => handleReply(review.id, review.commentsCount)}
							review={review}
						/>
					))}
					{hasNextPage ? (
						<div className="pt-2" ref={loadMoreRef}>
							<div className="flex items-center justify-center gap-2 text-muted-foreground text-sm">
								{isFetchingNextPage ? (
									<>
										<Loader2 className="h-4 w-4 animate-spin" />
										Memuat ulasan berikutnya...
									</>
								) : (
									"Scroll ke bawah untuk memuat ulasan lainnya"
								)}
							</div>
						</div>
					) : (
						<p className="py-2 text-center text-muted-foreground text-sm">
							Semua ulasan sudah ditampilkan
						</p>
					)}
				</div>
			) : (
				<Card>
					<CardContent className="flex flex-col items-center justify-center py-12">
						<MessageCircle className="mb-4 h-12 w-12 text-muted-foreground" />
						<p className="text-muted-foreground">Belum ada ulasan</p>
						<p className="text-muted-foreground text-sm">
							Jadilah yang pertama memberikan ulasan
						</p>
					</CardContent>
				</Card>
			)}
			{hasNextPage ? (
				<Button
					className="w-full"
					disabled={isFetchingNextPage}
					onClick={() => fetchNextPage()}
					variant="outline"
				>
					{isFetchingNextPage ? "Memuat..." : "Muat Ulasan Lainnya"}
				</Button>
			) : null}
		</div>
	);
}
