import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { collectSubtreeIds } from "../lib/collect-subtree-ids";
import { SANITIZE_LIMITS } from "../lib/sanitize";

export const communityRouter = {
	getReadingGroups: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				category: z.string().optional(),
			})
		)
		.handler(async ({ input }) => {
			const where: Record<string, unknown> = {
				status: "ACTIVE",
			};

			return await prisma.readingGroup.findMany({
				where,
				take: input.limit,
				orderBy: { createdAt: "desc" },
				include: {
					book: {
						select: {
							id: true,
							title: true,
							coverUrl: true,
							authors: true,
						},
					},
					_count: {
						select: { members: true },
					},
				},
			});
		}),

	getActivityFeed: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input }) => {
			const [reviews, userBooks, achievements] = await Promise.all([
				prisma.bookRating.findMany({
					take: input.limit,
					orderBy: { createdAt: "desc" },
					include: {
						user: { select: { id: true, name: true, image: true } },
						book: { select: { id: true, title: true } },
					},
				}),
				prisma.userBook.findMany({
					where: { status: "COMPLETED" },
					take: input.limit,
					orderBy: { finishedAt: "desc" },
					include: {
						user: { select: { id: true, name: true, image: true } },
						book: { select: { id: true, title: true } },
					},
				}),
				prisma.userAchievement.findMany({
					take: input.limit,
					orderBy: { earnedAt: "desc" },
					include: {
						user: { select: { id: true, name: true, image: true } },
						achievement: true,
					},
				}),
			]);

			const feed = [
				...reviews.map((r) => ({
					id: r.id,
					type: "REVIEW" as const,
					user: r.user,
					book: r.book,
					rating: r.rating,
					timestamp: r.createdAt,
				})),
				...userBooks.map((ub) => ({
					id: ub.id,
					type: "COMPLETED" as const,
					user: ub.user,
					book: ub.book,
					timestamp: ub.finishedAt ?? ub.addedAt,
				})),
				...achievements.map((ua) => ({
					id: ua.id,
					type: "ACHIEVEMENT" as const,
					user: ua.user,
					achievement: ua.achievement,
					timestamp: ua.earnedAt,
				})),
			];

			return feed
				.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
				.slice(0, input.limit);
		}),

	getClubs: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				category: z.string().optional(),
			})
		)
		.handler(async ({ input }) => {
			const where: Record<string, unknown> = {
				isPrivate: false,
			};

			if (input.category) {
				where.category = input.category;
			}

			return await prisma.club.findMany({
				where,
				take: input.limit,
				orderBy: { createdAt: "desc" },
				include: {
					_count: {
						select: { members: true },
					},
				},
			});
		}),

	getDiscussionForums: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			return await prisma.post.findMany({
				where: { clubId: null },
				take: input.limit,
				orderBy: { createdAt: "desc" },
				include: {
					author: { select: { id: true, name: true, image: true } },
					_count: { select: { comments: true } },
				},
			});
		}),

	joinGroup: protectedProcedure
		.input(z.object({ groupId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", {
					message: "Unauthorized",
				});
			}

			return await prisma.readingGroupMember.create({
				data: {
					groupId: input.groupId,
					userId,
				},
			});
		}),

	createClub: protectedProcedure
		.input(
			z.object({
				name: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.NAME)
					.transform((s) => s.trim()),
				description: z
					.string()
					.max(SANITIZE_LIMITS.DESCRIPTION)
					.transform((s) => s?.trim())
					.optional(),
				image: z.string().max(500).optional(),
				isPrivate: z.boolean().optional(),
				category: z.string().max(100).optional(),
				location: z
					.string()
					.max(SANITIZE_LIMITS.LOCATION)
					.transform((s) => s?.trim())
					.optional(),
				latitude: z.number().min(-90).max(90).optional(),
				longitude: z.number().min(-180).max(180).optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const slug = input.name
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, "-")
				.replace(/^-|-$/g, "");

			const club = await prisma.club.create({
				data: {
					name: input.name,
					description: input.description,
					image: input.image,
					isPrivate: input.isPrivate ?? false,
					category: input.category,
					location: input.location,
					latitude: input.latitude,
					longitude: input.longitude,
					slug,
					ownerId: userId,
					memberCount: 1,
				},
			});

			await prisma.clubMember.create({
				data: {
					clubId: club.id,
					userId,
					role: "OWNER",
				},
			});

			return club;
		}),

	updateClub: protectedProcedure
		.input(
			z.object({
				clubId: z.string(),
				data: z.object({
					name: z
						.string()
						.min(1)
						.max(SANITIZE_LIMITS.NAME)
						.transform((s) => s.trim())
						.optional(),
					description: z
						.string()
						.max(SANITIZE_LIMITS.DESCRIPTION)
						.transform((s) => s?.trim())
						.optional(),
					image: z.string().max(500).optional(),
					isPrivate: z.boolean().optional(),
					category: z.string().max(100).optional(),
					location: z
						.string()
						.max(SANITIZE_LIMITS.LOCATION)
						.transform((s) => s?.trim())
						.optional(),
					latitude: z.number().min(-90).max(90).optional(),
					longitude: z.number().min(-180).max(180).optional(),
				}),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const membership = await prisma.clubMember.findUnique({
				where: { clubId_userId: { clubId: input.clubId, userId } },
			});

			if (
				!membership ||
				(membership.role !== "OWNER" && membership.role !== "ADMIN")
			) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only owner or admin can update the club",
				});
			}

			return await prisma.club.update({
				where: { id: input.clubId },
				data: input.data,
			});
		}),

	joinClub: protectedProcedure
		.input(z.object({ clubId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const existing = await prisma.clubMember.findUnique({
				where: { clubId_userId: { clubId: input.clubId, userId } },
			});

			if (existing) {
				throw new ORPCError("CONFLICT", { message: "Already a member" });
			}

			const member = await prisma.clubMember.create({
				data: {
					clubId: input.clubId,
					userId,
					role: "MEMBER",
				},
			});

			await prisma.club.update({
				where: { id: input.clubId },
				data: { memberCount: { increment: 1 } },
			});

			return member;
		}),

	leaveClub: protectedProcedure
		.input(z.object({ clubId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const membership = await prisma.clubMember.findUnique({
				where: { clubId_userId: { clubId: input.clubId, userId } },
			});

			if (!membership) {
				throw new ORPCError("NOT_FOUND", { message: "Not a member" });
			}

			if (membership.role === "OWNER") {
				throw new ORPCError("FORBIDDEN", {
					message: "Owner cannot leave the club. Transfer ownership first.",
				});
			}

			await prisma.clubMember.delete({
				where: { id: membership.id },
			});

			await prisma.club.update({
				where: { id: input.clubId },
				data: { memberCount: { decrement: 1 } },
			});

			return { success: true };
		}),

	createPost: protectedProcedure
		.input(
			z.object({
				content: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.POST_CONTENT)
					.transform((s) => s.trim()),
				title: z
					.string()
					.max(SANITIZE_LIMITS.TITLE)
					.transform((s) => s?.trim())
					.optional(),
				clubId: z.string().optional(),
				bookId: z.string().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			return await prisma.post.create({
				data: {
					title: input.title,
					content: input.content,
					authorId: userId,
					clubId: input.clubId,
					bookId: input.bookId,
				},
			});
		}),

	updatePost: protectedProcedure
		.input(
			z.object({
				postId: z.string(),
				content: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.POST_CONTENT)
					.transform((s) => s.trim()),
				title: z
					.string()
					.max(SANITIZE_LIMITS.TITLE)
					.transform((s) => s?.trim())
					.optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const post = await prisma.post.findUnique({
				where: { id: input.postId },
			});

			if (!post) {
				throw new ORPCError("NOT_FOUND", { message: "Post not found" });
			}

			if (post.authorId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the author can update the post",
				});
			}

			return await prisma.post.update({
				where: { id: input.postId },
				data: {
					title: input.title,
					content: input.content,
				},
			});
		}),

	deletePost: protectedProcedure
		.input(z.object({ postId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const post = await prisma.post.findUnique({
				where: { id: input.postId },
				include: { club: true },
			});

			if (!post) {
				throw new ORPCError("NOT_FOUND", { message: "Post not found" });
			}

			const isAuthor = post.authorId === userId;

			let isClubAdmin = false;
			if (post.clubId) {
				const membership = await prisma.clubMember.findUnique({
					where: { clubId_userId: { clubId: post.clubId, userId } },
				});
				isClubAdmin =
					membership?.role === "OWNER" || membership?.role === "ADMIN";
			}

			if (!(isAuthor || isClubAdmin)) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the author or club admin can delete the post",
				});
			}

			return await prisma.post.delete({
				where: { id: input.postId },
			});
		}),

	createComment: protectedProcedure
		.input(
			z.object({
				postId: z.string(),
				content: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.COMMENT_CONTENT)
					.transform((s) => s.trim()),
				parentId: z.string().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			return await prisma.comment.create({
				data: {
					content: input.content,
					authorId: userId,
					postId: input.postId,
					parentId: input.parentId,
				},
			});
		}),

	updateComment: protectedProcedure
		.input(
			z.object({
				commentId: z.string(),
				content: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.COMMENT_CONTENT)
					.transform((s) => s.trim()),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const comment = await prisma.comment.findUnique({
				where: { id: input.commentId },
			});

			if (!comment) {
				throw new ORPCError("NOT_FOUND", { message: "Comment not found" });
			}

			if (comment.authorId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the author can update the comment",
				});
			}

			return await prisma.comment.update({
				where: { id: input.commentId },
				data: {
					content: input.content,
					isEdited: true,
				},
			});
		}),

	deleteComment: protectedProcedure
		.input(z.object({ commentId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const comment = await prisma.comment.findUnique({
				where: { id: input.commentId },
			});

			if (!comment) {
				throw new ORPCError("NOT_FOUND", { message: "Comment not found" });
			}

			if (comment.authorId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the author can delete the comment",
				});
			}

			await prisma.$transaction(async (tx) => {
				const commentIds = await collectSubtreeIds({
					rootId: comment.id,
					fetchChildrenByParentIds: async (parentIds) =>
						await tx.comment.findMany({
							where: {
								postId: comment.postId,
								parentId: { in: parentIds },
							},
							select: { id: true },
						}),
				});

				await tx.comment.deleteMany({
					where: {
						id: { in: commentIds },
					},
				});
			});

			return comment;
		}),

	likePost: protectedProcedure
		.input(z.object({ postId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const existing = await prisma.postLike.findUnique({
				where: { postId_userId: { postId: input.postId, userId } },
			});

			if (existing) {
				await prisma.postLike.delete({
					where: { id: existing.id },
				});

				await prisma.post.update({
					where: { id: input.postId },
					data: { likesCount: { decrement: 1 } },
				});

				return { liked: false, id: existing.id };
			}

			const like = await prisma.postLike.create({
				data: {
					postId: input.postId,
					userId,
				},
			});

			await prisma.post.update({
				where: { id: input.postId },
				data: { likesCount: { increment: 1 } },
			});

			return { liked: true, id: like.id };
		}),

	createReadingGroup: protectedProcedure
		.input(
			z.object({
				name: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.NAME)
					.transform((s) => s.trim()),
				description: z
					.string()
					.max(SANITIZE_LIMITS.DESCRIPTION)
					.transform((s) => s?.trim())
					.optional(),
				bookId: z.string(),
				startDate: z.coerce.date(),
				endDate: z.coerce.date().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const group = await prisma.readingGroup.create({
				data: {
					name: input.name,
					description: input.description,
					bookId: input.bookId,
					startDate: input.startDate,
					endDate: input.endDate,
				},
			});

			await prisma.readingGroupMember.create({
				data: {
					groupId: group.id,
					userId,
				},
			});

			return group;
		}),

	leaveGroup: protectedProcedure
		.input(z.object({ groupId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const membership = await prisma.readingGroupMember.findUnique({
				where: { groupId_userId: { groupId: input.groupId, userId } },
			});

			if (!membership) {
				throw new ORPCError("NOT_FOUND", { message: "Not a member" });
			}

			await prisma.readingGroupMember.delete({
				where: { id: membership.id },
			});

			return { success: true };
		}),

	getReadingGroupById: publicProcedure
		.input(z.object({ groupId: z.string() }))
		.handler(async ({ input, context }) => {
			const currentUserId = context.session?.user?.id;

			const group = await prisma.readingGroup.findUnique({
				where: { id: input.groupId },
				include: {
					book: {
						select: {
							id: true,
							title: true,
							coverUrl: true,
							authors: true,
							description: true,
							pageCount: true,
						},
					},
					members: {
						include: {
							user: {
								select: {
									id: true,
									name: true,
									image: true,
								},
							},
						},
						orderBy: { progressPercent: "desc" },
					},
					_count: {
						select: { members: true },
					},
				},
			});

			if (!group) {
				throw new ORPCError("NOT_FOUND", { message: "Group not found" });
			}

			const posts = await prisma.post.findMany({
				where: { bookId: group.bookId },
				include: {
					author: {
						select: { id: true, name: true, image: true },
					},
					comments: {
						include: {
							author: {
								select: { id: true, name: true, image: true },
							},
						},
						orderBy: { createdAt: "asc" },
					},
					_count: {
						select: { comments: true },
					},
				},
				orderBy: { createdAt: "desc" },
				take: 20,
			});

			const totalProgress = group.members.reduce(
				(sum, m) => sum + m.progressPercent,
				0
			);
			const averageProgress =
				group.members.length > 0 ? totalProgress / group.members.length : 0;

			const isMember = currentUserId
				? group.members.some((m) => m.userId === currentUserId)
				: false;

			const currentUserMember = currentUserId
				? group.members.find((m) => m.userId === currentUserId)
				: null;

			return {
				...group,
				averageProgress,
				isMember,
				currentUserProgress: currentUserMember?.progressPercent ?? 0,
				posts,
			};
		}),

	updateGroupProgress: protectedProcedure
		.input(
			z.object({
				groupId: z.string(),
				progressPercent: z.number().min(0).max(100),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const membership = await prisma.readingGroupMember.findUnique({
				where: { groupId_userId: { groupId: input.groupId, userId } },
			});

			if (!membership) {
				throw new ORPCError("NOT_FOUND", {
					message: "Not a member of this group",
				});
			}

			return await prisma.readingGroupMember.update({
				where: { id: membership.id },
				data: { progressPercent: input.progressPercent },
			});
		}),

	getClubById: publicProcedure
		.input(z.object({ clubId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;

			const club = await prisma.club.findUnique({
				where: { id: input.clubId },
				include: {
					owner: {
						select: { id: true, name: true, image: true },
					},
					members: {
						include: {
							user: {
								select: { id: true, name: true, image: true },
							},
						},
						orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
					},
					posts: {
						include: {
							author: {
								select: { id: true, name: true, image: true },
							},
							_count: {
								select: { comments: true, likes: true },
							},
						},
						orderBy: { createdAt: "desc" },
						take: 20,
					},
					_count: {
						select: { members: true, posts: true },
					},
				},
			});

			if (!club) {
				throw new ORPCError("NOT_FOUND", { message: "Club not found" });
			}

			const userMembership = userId
				? await prisma.clubMember.findUnique({
						where: {
							clubId_userId: { clubId: input.clubId, userId },
						},
					})
				: null;

			const userLikedPosts = userId
				? await prisma.postLike.findMany({
						where: {
							userId,
							postId: { in: club.posts.map((p) => p.id) },
						},
						select: { postId: true },
					})
				: [];

			const likedPostIds = new Set(userLikedPosts.map((l) => l.postId));

			return {
				...club,
				userMembership,
				posts: club.posts.map((post) => ({
					...post,
					isLiked: likedPostIds.has(post.id),
				})),
			};
		}),

	updateClubMemberRole: protectedProcedure
		.input(
			z.object({
				clubId: z.string(),
				memberId: z.string(),
				role: z.enum(["OWNER", "ADMIN", "MEMBER"]),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", { message: "Unauthorized" });
			}

			const requesterMembership = await prisma.clubMember.findUnique({
				where: {
					clubId_userId: { clubId: input.clubId, userId },
				},
			});

			if (!requesterMembership || requesterMembership.role !== "OWNER") {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the owner can update member roles",
				});
			}

			const targetMember = await prisma.clubMember.findUnique({
				where: { id: input.memberId },
			});

			if (!targetMember || targetMember.clubId !== input.clubId) {
				throw new ORPCError("NOT_FOUND", { message: "Member not found" });
			}

			if (targetMember.role === "OWNER" && input.role !== "OWNER") {
				throw new ORPCError("FORBIDDEN", {
					message: "Cannot change owner role. Transfer ownership instead.",
				});
			}

			const updatedMember = await prisma.clubMember.update({
				where: { id: input.memberId },
				data: { role: input.role },
				include: {
					user: {
						select: { id: true, name: true, image: true },
					},
				},
			});

			return updatedMember;
		}),
};
