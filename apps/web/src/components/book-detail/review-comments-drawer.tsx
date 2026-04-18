"use client";

import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { Loader2, MessageSquare } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { useSignInDialog } from "@/components/auth/sign-in-dialog-context";
import { CommentInput } from "@/components/brainrot/comment-input";
import { CommentItem } from "@/components/brainrot/comment-item";
import type { ReviewCommentItem } from "@/components/brainrot/types";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";
import {
	cancelInfiniteOptimisticQuery,
	getInfiniteOptimisticSnapshot,
	invalidateInfiniteOptimisticQuery,
	restoreInfiniteOptimisticSnapshot,
	updateInfiniteOptimisticData,
} from "../brainrot/optimistic-infinite-cache";

interface ReviewCommentsDrawerProps {
	reviewId: string;
	commentsCount: number;
	isOpen: boolean;
	onClose: () => void;
}

interface CommentsPage {
	items: ReviewCommentItem[];
	nextCursor: string | null;
}

function LegoStudStrip({ count = 5 }: { count?: number }) {
	return (
		<div className="flex items-center gap-1.5">
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="size-2 rounded-full bg-foreground/[0.06]"
					key={`stud-${i.toString()}`}
					style={{
						animation: "stud-pulse 3s ease-in-out infinite",
						animationDelay: `${i * 180}ms`,
					}}
				/>
			))}
		</div>
	);
}

export function ReviewCommentsDrawer({
	reviewId,
	commentsCount,
	isOpen,
	onClose,
}: ReviewCommentsDrawerProps) {
	const { data: session } = authClient.useSession();
	const { openDialog } = useSignInDialog();
	const [replyTarget, setReplyTarget] = useState<{
		commentId: string;
		authorName: string;
	} | null>(null);

	const commentsFilterKey = orpc.brainrot.getComments.key({
		type: "infinite",
	});

	const commentsInfiniteKey = orpc.brainrot.getComments.infiniteKey({
		input: (cursor: string | undefined) => ({
			reviewId,
			cursor,
			limit: 20,
		}),
		initialPageParam: undefined as string | undefined,
	});

	const { data, isPending, isFetchingNextPage, hasNextPage, fetchNextPage } =
		useInfiniteQuery(
			orpc.brainrot.getComments.infiniteOptions({
				input: (cursor: string | undefined) => ({
					reviewId,
					cursor,
					limit: 20,
				}),
				initialPageParam: undefined as string | undefined,
				getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
				enabled: isOpen,
			})
		);

	const createComment = useMutation(
		orpc.brainrot.createComment.mutationOptions({
			onMutate: async (variables) => {
				await cancelInfiniteOptimisticQuery(commentsFilterKey);
				const previousData =
					getInfiniteOptimisticSnapshot<CommentsPage>(commentsInfiniteKey);

				const user = session?.user;
				if (!user) {
					return { previousData };
				}

				if (variables.parentId) {
					updateInfiniteOptimisticData<CommentsPage>(
						commentsInfiniteKey,
						(infiniteData) => {
							if (!infiniteData) {
								return infiniteData;
							}

							const newPages = infiniteData.pages.map((page) => ({
								...page,
								items: page.items.map((comment) => {
									if (comment.id === variables.parentId) {
										return {
											...comment,
											repliesCount: comment.repliesCount + 1,
										};
									}
									return comment;
								}),
							}));

							return { ...infiniteData, pages: newPages };
						}
					);

					setReplyTarget(null);
					return { previousData };
				}

				const tempComment = {
					id: `temp-${crypto.randomUUID()}`,
					content: variables.content,
					likesCount: 0,
					isEdited: false,
					createdAt: new Date(),
					author: {
						id: user.id,
						name: user.name,
						image: user.image ?? null,
						username: null,
					},
					repliesCount: 0,
					isLiked: false,
					isOwn: true,
				} as ReviewCommentItem;

				updateInfiniteOptimisticData<CommentsPage>(
					commentsInfiniteKey,
					(infiniteData) => {
						if (!infiniteData) {
							return {
								pages: [{ items: [tempComment], nextCursor: null }],
								pageParams: [null],
							};
						}

						const newPages = [...infiniteData.pages];
						if (newPages.length > 0) {
							newPages[0] = {
								...newPages[0],
								items: [tempComment, ...newPages[0].items],
							};
						}

						return { ...infiniteData, pages: newPages };
					}
				);

				setReplyTarget(null);

				return { previousData };
			},
			onError: (_error, _variables, context) => {
				restoreInfiniteOptimisticSnapshot(
					commentsInfiniteKey,
					context?.previousData
				);
			},
			onSettled: (_data, _error, variables) => {
				invalidateInfiniteOptimisticQuery(commentsFilterKey);

				if (variables.parentId) {
					invalidateInfiniteOptimisticQuery(
						orpc.brainrot.getReplies.key({ type: "infinite" })
					);
				}
			},
		})
	);

	const toggleCommentLike = useMutation(
		orpc.brainrot.toggleCommentLike.mutationOptions({
			onMutate: async (variables) => {
				await cancelInfiniteOptimisticQuery(commentsFilterKey);
				const previousData =
					getInfiniteOptimisticSnapshot<CommentsPage>(commentsInfiniteKey);

				updateInfiniteOptimisticData<CommentsPage>(
					commentsInfiniteKey,
					(infiniteData) => {
						if (!infiniteData) {
							return infiniteData;
						}

						const newPages = infiniteData.pages.map((page) => ({
							...page,
							items: page.items.map((comment) => {
								if (comment.id === variables.commentId) {
									const newIsLiked = !comment.isLiked;
									const newLikesCount = newIsLiked
										? comment.likesCount + 1
										: Math.max(0, comment.likesCount - 1);
									return {
										...comment,
										isLiked: newIsLiked,
										likesCount: newLikesCount,
									};
								}
								return comment;
							}),
						}));

						return { ...infiniteData, pages: newPages };
					}
				);

				return { previousData };
			},
			onError: (_error, _variables, context) => {
				restoreInfiniteOptimisticSnapshot(
					commentsInfiniteKey,
					context?.previousData
				);
			},
			onSettled: () => {
				invalidateInfiniteOptimisticQuery(commentsFilterKey);
			},
		})
	);

	const deleteComment = useMutation(
		orpc.brainrot.deleteComment.mutationOptions({
			onMutate: async (variables) => {
				await cancelInfiniteOptimisticQuery(commentsFilterKey);
				const previousData =
					getInfiniteOptimisticSnapshot<CommentsPage>(commentsInfiniteKey);

				updateInfiniteOptimisticData<CommentsPage>(
					commentsInfiniteKey,
					(infiniteData) => {
						if (!infiniteData) {
							return infiniteData;
						}

						const newPages = infiniteData.pages.map((page) => ({
							...page,
							items: page.items.filter(
								(comment) => comment.id !== variables.commentId
							),
						}));

						return { ...infiniteData, pages: newPages };
					}
				);

				return { previousData };
			},
			onError: (_error, _variables, context) => {
				restoreInfiniteOptimisticSnapshot(
					commentsInfiniteKey,
					context?.previousData
				);
			},
			onSettled: () => {
				invalidateInfiniteOptimisticQuery(commentsFilterKey);
			},
		})
	);

	const allComments = useMemo(
		() => data?.pages.flatMap((page) => page.items) ?? [],
		[data]
	);

	const scrollParentRef = useRef<HTMLDivElement>(null);

	const handleSubmit = useCallback(
		(content: string) => {
			if (!session) {
				openDialog({ mode: "sign-in" });
				return;
			}
			createComment.mutate({
				reviewId,
				content,
				parentId: replyTarget?.commentId,
			});
		},
		[createComment, reviewId, replyTarget, session, openDialog]
	);

	const handleLike = useCallback(
		(commentId: string) => {
			if (!session) {
				openDialog({ mode: "sign-in" });
				return;
			}
			toggleCommentLike.mutate({ commentId });
		},
		[toggleCommentLike, session, openDialog]
	);

	const handleDelete = useCallback(
		(commentId: string) => {
			deleteComment.mutate({ commentId });
		},
		[deleteComment]
	);

	const handleReply = useCallback((commentId: string, authorName: string) => {
		setReplyTarget({ commentId, authorName });
	}, []);

	const handleCancelReply = useCallback(() => {
		setReplyTarget(null);
	}, []);

	return (
		<Drawer
			onOpenChange={(open) => !open && onClose()}
			open={isOpen}
			repositionInputs={false}
		>
			<DrawerContent className="max-h-[85dvh]">
				<DrawerHeader className="relative pt-2 pb-3">
					<div className="mb-2 flex items-center justify-between px-1">
						<LegoStudStrip count={4} />
						<LegoStudStrip count={4} />
					</div>

					<div className="flex items-center gap-2.5">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-border bg-primary/10 text-primary shadow-xs">
							<MessageSquare className="size-4" />
						</div>
						<DrawerTitle className="font-black text-base">
							{commentsCount} {commentsCount === 1 ? "komentar" : "komentar"}
						</DrawerTitle>
					</div>

					<DrawerDescription className="sr-only">
						Komentar untuk ulasan ini
					</DrawerDescription>
				</DrawerHeader>

				<div className="mx-4 border-border border-t-2" />

				<div className="flex-1 overflow-y-auto px-4 py-1" ref={scrollParentRef}>
					{isPending && (
						<div className="flex items-center justify-center py-10">
							<div className="flex flex-col items-center gap-3">
								<Loader2 className="size-6 animate-spin text-muted-foreground" />
								<span className="font-semibold text-muted-foreground text-xs">
									Memuat komentar...
								</span>
							</div>
						</div>
					)}

					{!isPending && allComments.length === 0 && (
						<div className="flex flex-col items-center justify-center py-10 text-center">
							<div className="mb-3 flex size-14 items-center justify-center rounded-xl border-2 border-border bg-muted/50 shadow-sm">
								<MessageSquare className="size-6 text-muted-foreground" />
							</div>
							<p className="font-extrabold text-foreground text-sm">
								Belum ada komentar
							</p>
							<p className="mt-1 font-medium text-muted-foreground text-xs">
								Jadilah yang pertama berkomentar
							</p>
						</div>
					)}

					{!isPending && allComments.length > 0 && (
						<div className="space-y-1">
							{allComments.map((comment) => (
								<CommentItem
									comment={comment}
									key={comment.id}
									onDelete={handleDelete}
									onLike={handleLike}
									onReply={handleReply}
								/>
							))}
							{hasNextPage && (
								<div className="flex justify-center py-4">
									{isFetchingNextPage ? (
										<span className="flex items-center gap-1.5 rounded-xl border-2 border-border bg-muted/50 px-3 py-1.5 font-semibold text-muted-foreground text-xs shadow-xs">
											<Loader2 className="size-3 animate-spin" />
											Memuat komentar lainnya...
										</span>
									) : (
										<button
											className="rounded-xl border-2 border-border bg-muted/50 px-3 py-1.5 font-semibold text-muted-foreground text-xs shadow-xs hover:border-primary/50 hover:text-primary"
											onClick={() => fetchNextPage()}
											type="button"
										>
											Muat komentar lainnya
										</button>
									)}
								</div>
							)}
						</div>
					)}
				</div>

				<CommentInput
					isSubmitting={createComment.isPending}
					onCancelReply={handleCancelReply}
					onSubmit={handleSubmit}
					placeholder={
						session ? "Tambahkan komentar..." : "Masuk untuk berkomentar..."
					}
					replyingTo={replyTarget?.authorName}
				/>
			</DrawerContent>
		</Drawer>
	);
}
