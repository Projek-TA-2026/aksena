import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { adminProcedure } from "../index";

export const adminRouter = {
	getSystemStats: adminProcedure.handler(async () => {
		const [userCount, bookCount, exchangeCount, readingProgressCount] =
			await Promise.all([
				prisma.user.count(),
				prisma.book.count(),
				prisma.exchange.count(),
				prisma.readingProgress.count(),
			]);

		return {
			totalUsers: userCount,
			totalBooks: bookCount,
			totalExchanges: exchangeCount,
			totalReadingProgress: readingProgressCount,
		};
	}),

	getRecentActivity: adminProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const [recentUsers, recentExchanges, recentReviews] = await Promise.all([
				prisma.user.findMany({
					select: {
						id: true,
						name: true,
						email: true,
						image: true,
						createdAt: true,
					},
					orderBy: { createdAt: "desc" },
					take: input.limit,
				}),
				prisma.exchange.findMany({
					select: {
						id: true,
						title: true,
						type: true,
						status: true,
						createdAt: true,
						owner: {
							select: { id: true, name: true },
						},
					},
					orderBy: { createdAt: "desc" },
					take: input.limit,
				}),
				prisma.bookRating.findMany({
					select: {
						id: true,
						rating: true,
						review: true,
						createdAt: true,
						user: {
							select: { id: true, name: true },
						},
						book: {
							select: { id: true, title: true },
						},
					},
					orderBy: { createdAt: "desc" },
					take: input.limit,
				}),
			]);

			const activities: {
				id: string;
				type: "USER_JOINED" | "EXCHANGE_CREATED" | "REVIEW_ADDED";
				description: string;
				actor: string;
				timestamp: Date;
			}[] = [
				...recentUsers.map((u) => ({
					id: u.id,
					type: "USER_JOINED" as const,
					description: `${u.name} joined the platform`,
					actor: u.name,
					timestamp: u.createdAt,
				})),
				...recentExchanges.map((e) => ({
					id: e.id,
					type: "EXCHANGE_CREATED" as const,
					description: `${e.owner.name} posted "${e.title}"`,
					actor: e.owner.name,
					timestamp: e.createdAt,
				})),
				...recentReviews.map((r) => ({
					id: r.id,
					type: "REVIEW_ADDED" as const,
					description: `${r.user.name} reviewed "${r.book.title}"`,
					actor: r.user.name,
					timestamp: r.createdAt,
				})),
			];

			return activities
				.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
				.slice(0, input.limit);
		}),

	getAllUsers: adminProcedure.handler(() => {
		return prisma.user.findMany({
			select: {
				id: true,
				name: true,
				email: true,
				image: true,
				isAdmin: true,
				isBanned: true,
				bannedAt: true,
				banReason: true,
				createdAt: true,
			},
			orderBy: { createdAt: "desc" },
		});
	}),

	banUser: adminProcedure
		.input(
			z.object({
				userId: z.string(),
				reason: z.string().optional(),
			})
		)
		.handler(async ({ input }) => {
			const user = await prisma.user.findUnique({
				where: { id: input.userId },
			});

			if (!user) {
				throw new ORPCError("NOT_FOUND", { message: "User not found" });
			}

			if (user.isAdmin) {
				throw new ORPCError("FORBIDDEN", {
					message: "Cannot ban admin users",
				});
			}

			await prisma.session.deleteMany({
				where: { userId: input.userId },
			});

			return prisma.user.update({
				where: { id: input.userId },
				data: {
					isBanned: true,
					bannedAt: new Date(),
					banReason: input.reason ?? "No reason provided",
				},
			});
		}),

	unbanUser: adminProcedure
		.input(z.object({ userId: z.string() }))
		.handler(async ({ input }) => {
			const user = await prisma.user.findUnique({
				where: { id: input.userId },
			});

			if (!user) {
				throw new ORPCError("NOT_FOUND", { message: "User not found" });
			}

			return prisma.user.update({
				where: { id: input.userId },
				data: {
					isBanned: false,
					bannedAt: null,
					banReason: null,
				},
			});
		}),

	getAllExchanges: adminProcedure.handler(() => {
		return prisma.exchange.findMany({
			include: {
				owner: {
					select: { id: true, name: true, email: true },
				},
				books: {
					include: {
						book: {
							select: { id: true, title: true },
						},
					},
				},
			},
			orderBy: { createdAt: "desc" },
		});
	}),

	moderateExchange: adminProcedure
		.input(
			z.object({
				exchangeId: z.string(),
				status: z.enum(["ACTIVE", "COMPLETED", "CANCELLED", "EXPIRED"]),
			})
		)
		.handler(async ({ input }) => {
			const exchange = await prisma.exchange.findUnique({
				where: { id: input.exchangeId },
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", { message: "Exchange not found" });
			}

			return prisma.exchange.update({
				where: { id: input.exchangeId },
				data: { status: input.status },
			});
		}),

	deleteExchange: adminProcedure
		.input(z.object({ exchangeId: z.string() }))
		.handler(async ({ input }) => {
			const exchange = await prisma.exchange.findUnique({
				where: { id: input.exchangeId },
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", { message: "Exchange not found" });
			}

			return prisma.exchange.delete({
				where: { id: input.exchangeId },
			});
		}),

	getModerationQueue: adminProcedure.handler(async () => {
		const [pendingExchanges, reportedReviews, reportedUsers] =
			await Promise.all([
				prisma.exchange.findMany({
					where: { status: "PENDING" },
					include: {
						owner: { select: { id: true, name: true, email: true } },
						books: {
							include: { book: { select: { id: true, title: true } } },
						},
					},
					orderBy: { createdAt: "asc" },
					take: 20,
				}),
				prisma.report.findMany({
					where: { type: "BOOK_REVIEW", status: "PENDING" },
					include: {
						reporter: { select: { id: true, name: true } },
					},
					orderBy: { createdAt: "desc" },
					take: 20,
				}),
				prisma.report.findMany({
					where: { type: "USER", status: "PENDING" },
					include: {
						reporter: { select: { id: true, name: true } },
					},
					orderBy: { createdAt: "desc" },
					take: 20,
				}),
			]);

		return { pendingExchanges, reportedReviews, reportedUsers };
	}),

	approveExchange: adminProcedure
		.input(z.object({ exchangeId: z.string() }))
		.handler(async ({ input }) => {
			const exchange = await prisma.exchange.findUnique({
				where: { id: input.exchangeId },
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", { message: "Exchange not found" });
			}

			return prisma.exchange.update({
				where: { id: input.exchangeId },
				data: { status: "ACTIVE" },
			});
		}),

	rejectExchange: adminProcedure
		.input(z.object({ exchangeId: z.string() }))
		.handler(async ({ input }) => {
			const exchange = await prisma.exchange.findUnique({
				where: { id: input.exchangeId },
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", { message: "Exchange not found" });
			}

			return prisma.exchange.update({
				where: { id: input.exchangeId },
				data: { status: "CANCELLED" },
			});
		}),

	dismissReport: adminProcedure
		.input(z.object({ reportId: z.string() }))
		.handler(async ({ input }) => {
			const report = await prisma.report.findUnique({
				where: { id: input.reportId },
			});

			if (!report) {
				throw new ORPCError("NOT_FOUND", { message: "Report not found" });
			}

			return prisma.report.update({
				where: { id: input.reportId },
				data: { status: "DISMISSED", reviewedAt: new Date() },
			});
		}),

	actionReport: adminProcedure
		.input(
			z.object({
				reportId: z.string(),
				action: z.enum(["WARN", "REMOVE", "BAN"]),
			})
		)
		.handler(async ({ input }) => {
			const report = await prisma.report.findUnique({
				where: { id: input.reportId },
			});

			if (!report) {
				throw new ORPCError("NOT_FOUND", { message: "Report not found" });
			}

			if (input.action === "REMOVE" && report.type === "BOOK_REVIEW") {
				await prisma.bookRating.delete({
					where: { id: report.targetId },
				});
			}

			if (input.action === "BAN" && report.type === "USER") {
				await prisma.session.deleteMany({
					where: { userId: report.targetId },
				});
				await prisma.user.update({
					where: { id: report.targetId },
					data: { isBanned: true, bannedAt: new Date() },
				});
			}

			return prisma.report.update({
				where: { id: input.reportId },
				data: { status: "ACTIONED", reviewedAt: new Date() },
			});
		}),

	seedLibraries: adminProcedure
		.input(
			z.object({
				libraries: z.array(
					z.object({
						name: z.string(),
						address: z.string(),
						city: z.string(),
						province: z.string(),
						latitude: z.number(),
						longitude: z.number(),
						type: z.string().optional(),
					})
				),
			})
		)
		.handler(async ({ input }) => {
			const results = await Promise.all(
				input.libraries.map((lib) =>
					prisma.library.create({
						data: {
							name: lib.name,
							address: lib.address,
							city: lib.city,
							province: lib.province,
							latitude: lib.latitude,
							longitude: lib.longitude,
							type:
								(lib.type as "PERPUSTAKAAN_KABUPATEN") ||
								"PERPUSTAKAAN_KABUPATEN",
						},
					})
				)
			);

			return { created: results.length };
		}),
};
