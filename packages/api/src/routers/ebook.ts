import prisma from "@aksena/db";
import type { Prisma } from "@aksena/db/prisma/generated/client";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure } from "../index";

const publiclyAccessibleSources: Array<"OPEN_LIBRARY" | "GOOGLE_BOOKS"> = [
	"OPEN_LIBRARY",
	"GOOGLE_BOOKS",
];

const buildEbookAccessWhere = (userId: string): Prisma.EBookWhereInput => ({
	OR: [
		{ uploadedBy: userId },
		{ userEBooks: { some: { userId } } },
		{ source: { in: publiclyAccessibleSources } },
	],
});

export const ebookRouter = {
	get: protectedProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;
			const ebookSelect = {
				id: true,
				title: true,
				author: true,
				fileType: true,
				fileUrl: true,
				bookId: true,
				coverUrl: true,
				description: true,
				pages: true,
				userEBooks: {
					where: { userId },
					select: {
						currentPage: true,
						bookmarks: true,
						highlights: true,
						lastReadAt: true,
					},
				},
			} satisfies Prisma.EBookSelect;

			let ebook = await prisma.eBook.findFirst({
				where: {
					id: input.id,
					...buildEbookAccessWhere(userId),
				},
				select: ebookSelect,
			});

			if (!ebook) {
				ebook = await prisma.eBook.findFirst({
					where: {
						bookId: input.id,
						...buildEbookAccessWhere(userId),
					},
					orderBy: { createdAt: "desc" },
					select: ebookSelect,
				});
			}

			if (!ebook) {
				const exists = await prisma.eBook.findFirst({
					where: {
						OR: [{ id: input.id }, { bookId: input.id }],
					},
					select: { id: true },
				});

				if (!exists) {
					throw new ORPCError("NOT_FOUND", {
						message: "E-book not found",
					});
				}

				throw new ORPCError("FORBIDDEN", {
					message: "You do not have access to this e-book",
				});
			}

			const userState = ebook.userEBooks[0];

			return {
				id: ebook.id,
				title: ebook.title,
				author: ebook.author,
				fileType: ebook.fileType,
				fileUrl: ebook.fileUrl,
				bookId: ebook.bookId,
				coverUrl: ebook.coverUrl,
				description: ebook.description,
				pages: ebook.pages,
				currentPage: userState?.currentPage ?? 1,
				bookmarks: userState?.bookmarks ?? [],
				highlights: userState?.highlights ?? [],
				lastReadAt: userState?.lastReadAt ?? null,
			};
		}),

	listMine: protectedProcedure
		.input(
			z.object({
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;
			const where = buildEbookAccessWhere(userId);

			const [ebooks, total] = await Promise.all([
				prisma.eBook.findMany({
					where,
					skip: (input.page - 1) * input.limit,
					take: input.limit,
					orderBy: { createdAt: "desc" },
					select: {
						id: true,
						title: true,
						author: true,
						fileType: true,
						coverUrl: true,
						bookId: true,
						pages: true,
						userEBooks: {
							where: { userId },
							select: {
								currentPage: true,
								lastReadAt: true,
							},
						},
					},
				}),
				prisma.eBook.count({ where }),
			]);

			return {
				ebooks: ebooks.map((ebook) => {
					const userState = ebook.userEBooks[0];
					return {
						id: ebook.id,
						title: ebook.title,
						author: ebook.author,
						fileType: ebook.fileType,
						coverUrl: ebook.coverUrl,
						bookId: ebook.bookId,
						pages: ebook.pages,
						currentPage: userState?.currentPage ?? 1,
						lastReadAt: userState?.lastReadAt ?? null,
					};
				}),
				pagination: {
					page: input.page,
					limit: input.limit,
					total,
					totalPages: Math.ceil(total / input.limit),
				},
			};
		}),

	updateReadingState: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				currentPage: z.number().min(0).optional(),
				bookmarks: z.custom<Prisma.InputJsonValue>().optional(),
				highlights: z.custom<Prisma.InputJsonValue>().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const ebook = await prisma.eBook.findFirst({
				where: {
					id: input.id,
					...buildEbookAccessWhere(userId),
				},
				select: {
					id: true,
				},
			});

			if (!ebook) {
				throw new ORPCError("NOT_FOUND", {
					message: "E-book not found",
				});
			}

			const now = new Date();
			const updateData: Prisma.UserEBookUpdateInput = { lastReadAt: now };

			if (input.currentPage !== undefined) {
				updateData.currentPage = input.currentPage;
			}

			if (input.bookmarks !== undefined) {
				updateData.bookmarks = input.bookmarks;
			}

			if (input.highlights !== undefined) {
				updateData.highlights = input.highlights;
			}

			return prisma.userEBook.upsert({
				where: {
					userId_ebookId: {
						userId,
						ebookId: ebook.id,
					},
				},
				update: updateData,
				create: {
					userId,
					ebookId: ebook.id,
					currentPage: input.currentPage ?? 0,
					bookmarks: input.bookmarks ?? {},
					highlights: input.highlights ?? {},
					lastReadAt: now,
				},
			});
		}),

	getByBookId: protectedProcedure
		.input(z.object({ bookId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const ebook = await prisma.eBook.findFirst({
				where: {
					bookId: input.bookId,
					...buildEbookAccessWhere(userId),
				},
				orderBy: { createdAt: "desc" },
				select: {
					id: true,
					title: true,
					author: true,
					fileType: true,
					coverUrl: true,
					pages: true,
					userEBooks: {
						where: { userId },
						select: {
							currentPage: true,
						},
					},
				},
			});

			if (!ebook) {
				throw new ORPCError("NOT_FOUND", {
					message: "No e-book is available for this book",
				});
			}

			return {
				id: ebook.id,
				title: ebook.title,
				author: ebook.author,
				fileType: ebook.fileType,
				coverUrl: ebook.coverUrl,
				pages: ebook.pages,
				currentPage: ebook.userEBooks[0]?.currentPage ?? 1,
			};
		}),
};
