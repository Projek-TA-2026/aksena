import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { collectSubtreeIds } from "../lib/collect-subtree-ids";
import {
	getClientFingerprint,
	isWithinRequestDedupeWindow,
} from "../lib/request-dedupe";
import { SANITIZE_LIMITS } from "../lib/sanitize";

const reviewSelect = {
	id: true,
	rating: true,
	review: true,
	hasSpoilers: true,
	likesCount: true,
	commentsCount: true,
	viewsCount: true,
	createdAt: true,
	updatedAt: true,
	user: {
		select: {
			id: true,
			name: true,
			image: true,
			username: true,
		},
	},
	book: {
		select: {
			id: true,
			title: true,
			subtitle: true,
			authors: true,
			coverUrl: true,
			genres: true,
			averageRating: true,
			ratingCount: true,
			pageCount: true,
		},
	},
} as const;

const ANON_REVIEW_VIEW_DEDUPE_WINDOW_MS = 30_000;

export const brainrotRouter = {
	// Cursor-based infinite feed of book reviews
	getFeed: publicProcedure
		.input(
			z.object({
				cursor: z.string().nullish(),
				limit: z.number().min(1).max(20).default(5),
			})
		)
		.handler(async ({ input, context }) => {
			const currentUserId = context.session?.user?.id;

			const reviews = await prisma.bookRating.findMany({
				where: {
					review: { not: null },
				},
				take: input.limit + 1,
				...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
				orderBy: { createdAt: "desc" },
				select: reviewSelect,
			});

			let nextCursor: string | undefined;
			if (reviews.length > input.limit) {
				const nextItem = reviews.pop();
				nextCursor = nextItem?.id;
			}

			// Batch check if current user liked these reviews
			let likedReviewIds = new Set<string>();
			if (currentUserId && reviews.length > 0) {
				const likes = await prisma.reviewLike.findMany({
					where: {
						userId: currentUserId,
						ratingId: { in: reviews.map((r) => r.id) },
					},
					select: { ratingId: true },
				});
				likedReviewIds = new Set(likes.map((l) => l.ratingId));
			}

			// Batch check follow status
			let followingIds = new Set<string>();
			if (currentUserId && reviews.length > 0) {
				const authorIds = [...new Set(reviews.map((r) => r.user.id))].filter(
					(id) => id !== currentUserId
				);

				if (authorIds.length > 0) {
					const follows = await prisma.userFollow.findMany({
						where: {
							followerId: currentUserId,
							followingId: { in: authorIds },
						},
						select: { followingId: true },
					});
					followingIds = new Set(follows.map((f) => f.followingId));
				}
			}

			const items = reviews.map((review) => ({
				...review,
				isLiked: likedReviewIds.has(review.id),
				isFollowing: followingIds.has(review.user.id),
				isOwnReview: currentUserId === review.user.id,
			}));

			return { items, nextCursor };
		}),

	// Record a view on a review (called when slide becomes visible)
	recordView: publicProcedure
		.input(z.object({ reviewId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user?.id;

			// For authenticated users, deduplicate views
			if (userId) {
				const existing = await prisma.reviewView.findUnique({
					where: {
						ratingId_userId: {
							ratingId: input.reviewId,
							userId,
						},
					},
				});

				if (existing) {
					return { viewed: false };
				}

				await prisma.$transaction([
					prisma.reviewView.create({
						data: {
							ratingId: input.reviewId,
							userId,
						},
					}),
					prisma.bookRating.update({
						where: { id: input.reviewId },
						data: { viewsCount: { increment: 1 } },
					}),
				]);

				return { viewed: true };
			}

			const fingerprint = getClientFingerprint(context.headers);
			const shouldSkipAnonymousView = isWithinRequestDedupeWindow({
				namespace: "brainrot-review-view",
				resourceId: input.reviewId,
				fingerprint,
				windowMs: ANON_REVIEW_VIEW_DEDUPE_WINDOW_MS,
			});

			if (shouldSkipAnonymousView) {
				return { viewed: false };
			}

			// For anonymous users, increment with a short dedupe window by client fingerprint.
			await prisma.bookRating.update({
				where: { id: input.reviewId },
				data: { viewsCount: { increment: 1 } },
			});

			return { viewed: true };
		}),

	// Toggle like on a review
	toggleReviewLike: protectedProcedure
		.input(z.object({ reviewId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.reviewLike.findUnique({
				where: {
					ratingId_userId: {
						ratingId: input.reviewId,
						userId,
					},
				},
			});

			if (existing) {
				await prisma.$transaction([
					prisma.reviewLike.delete({
						where: { id: existing.id },
					}),
					prisma.bookRating.update({
						where: { id: input.reviewId },
						data: { likesCount: { decrement: 1 } },
					}),
				]);
				return { liked: false };
			}

			await prisma.$transaction([
				prisma.reviewLike.create({
					data: {
						ratingId: input.reviewId,
						userId,
					},
				}),
				prisma.bookRating.update({
					where: { id: input.reviewId },
					data: { likesCount: { increment: 1 } },
				}),
			]);

			return { liked: true };
		}),

	// Get comments for a review (top-level only, replies loaded separately)
	getComments: publicProcedure
		.input(
			z.object({
				reviewId: z.string(),
				cursor: z.string().nullish(),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input, context }) => {
			const currentUserId = context.session?.user?.id;

			const comments = await prisma.reviewComment.findMany({
				where: {
					ratingId: input.reviewId,
					parentId: null,
				},
				take: input.limit + 1,
				...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
				orderBy: { createdAt: "desc" },
				select: {
					id: true,
					content: true,
					likesCount: true,
					isEdited: true,
					createdAt: true,
					author: {
						select: {
							id: true,
							name: true,
							image: true,
							username: true,
						},
					},
					_count: {
						select: { replies: true },
					},
				},
			});

			let nextCursor: string | undefined;
			if (comments.length > input.limit) {
				const nextItem = comments.pop();
				nextCursor = nextItem?.id;
			}

			// Batch check likes
			let likedCommentIds = new Set<string>();
			if (currentUserId && comments.length > 0) {
				const likes = await prisma.reviewCommentLike.findMany({
					where: {
						userId: currentUserId,
						commentId: { in: comments.map((c) => c.id) },
					},
					select: { commentId: true },
				});
				likedCommentIds = new Set(likes.map((l) => l.commentId));
			}

			const items = comments.map((comment) => ({
				...comment,
				repliesCount: comment._count.replies,
				isLiked: likedCommentIds.has(comment.id),
				isOwn: currentUserId === comment.author.id,
			}));

			return { items, nextCursor };
		}),

	// Get replies for a comment
	getReplies: publicProcedure
		.input(
			z.object({
				commentId: z.string(),
				cursor: z.string().nullish(),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input, context }) => {
			const currentUserId = context.session?.user?.id;

			const replies = await prisma.reviewComment.findMany({
				where: { parentId: input.commentId },
				take: input.limit + 1,
				...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
				orderBy: { createdAt: "asc" },
				select: {
					id: true,
					content: true,
					likesCount: true,
					isEdited: true,
					createdAt: true,
					author: {
						select: {
							id: true,
							name: true,
							image: true,
							username: true,
						},
					},
				},
			});

			let nextCursor: string | undefined;
			if (replies.length > input.limit) {
				const nextItem = replies.pop();
				nextCursor = nextItem?.id;
			}

			// Batch check likes
			let likedIds = new Set<string>();
			if (currentUserId && replies.length > 0) {
				const likes = await prisma.reviewCommentLike.findMany({
					where: {
						userId: currentUserId,
						commentId: { in: replies.map((r) => r.id) },
					},
					select: { commentId: true },
				});
				likedIds = new Set(likes.map((l) => l.commentId));
			}

			const items = replies.map((reply) => ({
				...reply,
				isLiked: likedIds.has(reply.id),
				isOwn: currentUserId === reply.author.id,
			}));

			return { items, nextCursor };
		}),

	// Create a comment on a review
	createComment: protectedProcedure
		.input(
			z.object({
				reviewId: z.string(),
				content: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.COMMENT_CONTENT)
					.transform((s) => s.trim()),
				parentId: z.string().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			// Verify review exists
			const review = await prisma.bookRating.findUnique({
				where: { id: input.reviewId },
			});

			if (!review) {
				throw new ORPCError("NOT_FOUND", {
					message: "Review not found",
				});
			}

			// If replying, verify parent comment exists and belongs to this review
			if (input.parentId) {
				const parent = await prisma.reviewComment.findUnique({
					where: { id: input.parentId },
				});
				if (!parent || parent.ratingId !== input.reviewId) {
					throw new ORPCError("NOT_FOUND", {
						message: "Parent comment not found",
					});
				}
			}

			const comment = await prisma.$transaction(async (tx) => {
				const createdComment = await tx.reviewComment.create({
					data: {
						content: input.content,
						authorId: userId,
						ratingId: input.reviewId,
						parentId: input.parentId,
					},
					select: {
						id: true,
						content: true,
						likesCount: true,
						isEdited: true,
						createdAt: true,
						author: {
							select: {
								id: true,
								name: true,
								image: true,
								username: true,
							},
						},
					},
				});

				if (!input.parentId) {
					await tx.bookRating.update({
						where: { id: input.reviewId },
						data: { commentsCount: { increment: 1 } },
					});
				}

				return createdComment;
			});

			return { ...comment, isLiked: false, isOwn: true, repliesCount: 0 };
		}),

	// Delete a comment
	deleteComment: protectedProcedure
		.input(z.object({ commentId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const comment = await prisma.reviewComment.findUnique({
				where: { id: input.commentId },
			});

			if (!comment) {
				throw new ORPCError("NOT_FOUND", {
					message: "Comment not found",
				});
			}

			if (comment.authorId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the author can delete this comment",
				});
			}

			await prisma.$transaction(async (tx) => {
				const commentIds = await collectSubtreeIds({
					rootId: comment.id,
					fetchChildrenByParentIds: async (parentIds) =>
						await tx.reviewComment.findMany({
							where: {
								ratingId: comment.ratingId,
								parentId: { in: parentIds },
							},
							select: { id: true },
						}),
				});

				await tx.reviewComment.deleteMany({
					where: {
						id: { in: commentIds },
					},
				});

				const remainingCommentsCount = await tx.reviewComment.count({
					where: {
						ratingId: comment.ratingId,
						parentId: null,
					},
				});

				await tx.bookRating.update({
					where: { id: comment.ratingId },
					data: { commentsCount: remainingCommentsCount },
				});
			});

			return { success: true };
		}),

	// Toggle like on a comment
	toggleCommentLike: protectedProcedure
		.input(z.object({ commentId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.reviewCommentLike.findUnique({
				where: {
					commentId_userId: {
						commentId: input.commentId,
						userId,
					},
				},
			});

			if (existing) {
				await prisma.$transaction([
					prisma.reviewCommentLike.delete({
						where: { id: existing.id },
					}),
					prisma.reviewComment.update({
						where: { id: input.commentId },
						data: { likesCount: { decrement: 1 } },
					}),
				]);
				return { liked: false };
			}

			await prisma.$transaction([
				prisma.reviewCommentLike.create({
					data: {
						commentId: input.commentId,
						userId,
					},
				}),
				prisma.reviewComment.update({
					where: { id: input.commentId },
					data: { likesCount: { increment: 1 } },
				}),
			]);

			return { liked: true };
		}),
};
