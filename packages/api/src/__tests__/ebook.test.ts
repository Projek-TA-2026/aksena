import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => {
	return {
		mockPrisma: {
			eBook: {
				findFirst: vi.fn(),
				findMany: vi.fn(),
				count: vi.fn(),
			},
			userEBook: {
				upsert: vi.fn(),
			},
		},
	};
});

vi.mock("@aksena/db", () => ({
	default: mockPrisma,
}));

import { ebookRouter } from "../routers/ebook";

function createContext(userId = "user-1"): any {
	const now = new Date("2026-04-02T10:00:00.000Z");

	return {
		context: {
			session: {
				session: {
					id: "session-1",
					createdAt: now,
					updatedAt: now,
					userId,
					expiresAt: new Date(now.getTime() + 60_000),
					token: "session-token",
					ipAddress: null,
					userAgent: null,
				},
				user: {
					id: userId,
				},
			},
			headers: new Headers(),
		},
	} as any;
}

describe("ebook router", () => {
	beforeEach(() => {
		vi.clearAllMocks();

		mockPrisma.eBook.findFirst.mockResolvedValue(null);
		mockPrisma.eBook.findMany.mockResolvedValue([]);
		mockPrisma.eBook.count.mockResolvedValue(0);
		mockPrisma.userEBook.upsert.mockResolvedValue({
			id: "user-ebook-1",
			ebookId: "ebook-1",
			userId: "user-1",
			currentPage: 1,
			bookmarks: [],
			highlights: [],
			lastReadAt: new Date("2026-04-02T10:00:00.000Z"),
		});
	});

	it("returns ebook data by id with user reading state", async () => {
		const lastReadAt = new Date("2026-04-02T10:00:00.000Z");

		mockPrisma.eBook.findFirst.mockResolvedValueOnce({
			id: "ebook-1",
			title: "Reader Book",
			author: "Author",
			fileType: "EPUB",
			fileUrl: "https://example.com/reader-book.epub",
			bookId: "book-1",
			coverUrl: "https://example.com/cover.jpg",
			description: "A test ebook",
			pages: 240,
			userEBooks: [
				{
					currentPage: 42,
					bookmarks: [{ page: 5 }],
					highlights: [{ page: 6, text: "highlight" }],
					lastReadAt,
				},
			],
		});

		const result = await call(
			ebookRouter.get,
			{ id: "ebook-1" },
			createContext()
		);

		expect(result).toEqual({
			id: "ebook-1",
			title: "Reader Book",
			author: "Author",
			fileType: "EPUB",
			fileUrl: "https://example.com/reader-book.epub",
			bookId: "book-1",
			coverUrl: "https://example.com/cover.jpg",
			description: "A test ebook",
			pages: 240,
			currentPage: 42,
			bookmarks: [{ page: 5 }],
			highlights: [{ page: 6, text: "highlight" }],
			lastReadAt,
		});

		expect(mockPrisma.eBook.findFirst).toHaveBeenCalledTimes(1);
	});

	it("falls back to bookId lookup when the id lookup misses", async () => {
		mockPrisma.eBook.findFirst
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce({
				id: "ebook-2",
				title: "Fallback Ebook",
				author: "Fallback Author",
				fileType: "PDF",
				fileUrl: "https://example.com/fallback.pdf",
				bookId: "book-2",
				coverUrl: null,
				description: null,
				pages: 120,
				userEBooks: [],
			});

		const result = await call(
			ebookRouter.get,
			{ id: "book-2" },
			createContext()
		);

		expect(result.id).toBe("ebook-2");
		expect(result.currentPage).toBe(1);
		expect(mockPrisma.eBook.findFirst).toHaveBeenCalledTimes(2);
		expect(mockPrisma.eBook.findFirst.mock.calls[1]?.[0]).toEqual(
			expect.objectContaining({
				where: expect.objectContaining({
					bookId: "book-2",
				}),
			})
		);
	});

	it("rejects access when the ebook exists but is not available to the user", async () => {
		mockPrisma.eBook.findFirst
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce({ id: "ebook-3" });

		await expect(
			call(ebookRouter.get, { id: "ebook-3" }, createContext("user-2"))
		).rejects.toMatchObject({
			code: "FORBIDDEN",
			message: "You do not have access to this e-book",
		});
	});

	it("lists accessible ebooks with user state and pagination", async () => {
		const lastReadAt = new Date("2026-04-01T08:00:00.000Z");

		mockPrisma.eBook.findMany.mockResolvedValueOnce([
			{
				id: "ebook-1",
				title: "First Ebook",
				author: "Author A",
				fileType: "EPUB",
				coverUrl: "https://example.com/cover-a.jpg",
				bookId: "book-1",
				pages: 200,
				userEBooks: [
					{
						currentPage: 15,
						lastReadAt,
					},
				],
			},
			{
				id: "ebook-2",
				title: "Second Ebook",
				author: "Author B",
				fileType: "PDF",
				coverUrl: null,
				bookId: "book-2",
				pages: 90,
				userEBooks: [],
			},
		]);
		mockPrisma.eBook.count.mockResolvedValueOnce(2);

		const result = await call(
			ebookRouter.listMine,
			{ page: 1, limit: 20 },
			createContext()
		);

		expect(result).toEqual({
			ebooks: [
				{
					id: "ebook-1",
					title: "First Ebook",
					author: "Author A",
					fileType: "EPUB",
					coverUrl: "https://example.com/cover-a.jpg",
					bookId: "book-1",
					pages: 200,
					currentPage: 15,
					lastReadAt,
				},
				{
					id: "ebook-2",
					title: "Second Ebook",
					author: "Author B",
					fileType: "PDF",
					coverUrl: null,
					bookId: "book-2",
					pages: 90,
					currentPage: 1,
					lastReadAt: null,
				},
			],
			pagination: {
				page: 1,
				limit: 20,
				total: 2,
				totalPages: 1,
			},
		});

		expect(mockPrisma.eBook.findMany).toHaveBeenCalledTimes(1);
		expect(mockPrisma.eBook.count).toHaveBeenCalledTimes(1);
	});

	it("updates reading state through the userEBook upsert path", async () => {
		const now = new Date("2026-04-03T12:00:00.000Z");
		vi.useFakeTimers();
		vi.setSystemTime(now);

		mockPrisma.eBook.findFirst.mockResolvedValueOnce({ id: "ebook-1" });
		mockPrisma.userEBook.upsert.mockResolvedValueOnce({
			id: "user-ebook-1",
			ebookId: "ebook-1",
			userId: "user-1",
			currentPage: 88,
			bookmarks: [{ page: 8 }],
			highlights: [{ page: 9, text: "note" }],
			lastReadAt: now,
		});

		const result = await call(
			ebookRouter.updateReadingState,
			{
				id: "ebook-1",
				currentPage: 88,
				bookmarks: [{ page: 8 }],
				highlights: [{ page: 9, text: "note" }],
			},
			createContext()
		);

		expect(result).toEqual({
			id: "user-ebook-1",
			ebookId: "ebook-1",
			userId: "user-1",
			currentPage: 88,
			bookmarks: [{ page: 8 }],
			highlights: [{ page: 9, text: "note" }],
			lastReadAt: now,
		});
		expect(mockPrisma.userEBook.upsert).toHaveBeenCalledWith({
			where: {
				userId_ebookId: {
					userId: "user-1",
					ebookId: "ebook-1",
				},
			},
			update: {
				lastReadAt: now,
				currentPage: 88,
				bookmarks: [{ page: 8 }],
				highlights: [{ page: 9, text: "note" }],
			},
			create: {
				userId: "user-1",
				ebookId: "ebook-1",
				currentPage: 88,
				bookmarks: [{ page: 8 }],
				highlights: [{ page: 9, text: "note" }],
				lastReadAt: now,
			},
		});

		vi.useRealTimers();
	});

	it("returns the latest accessible ebook for a book id", async () => {
		mockPrisma.eBook.findFirst.mockResolvedValueOnce({
			id: "ebook-9",
			title: "Latest Ebook",
			author: "Latest Author",
			fileType: "EPUB",
			coverUrl: "https://example.com/latest.jpg",
			pages: 310,
			userEBooks: [{ currentPage: 77 }],
		});

		const result = await call(
			ebookRouter.getByBookId,
			{ bookId: "book-9" },
			createContext()
		);

		expect(result).toEqual({
			id: "ebook-9",
			title: "Latest Ebook",
			author: "Latest Author",
			fileType: "EPUB",
			coverUrl: "https://example.com/latest.jpg",
			pages: 310,
			currentPage: 77,
		});
	});

	it("rejects when no accessible ebook exists for the book id", async () => {
		mockPrisma.eBook.findFirst.mockResolvedValueOnce(null);

		await expect(
			call(ebookRouter.getByBookId, { bookId: "book-404" }, createContext())
		).rejects.toMatchObject({
			code: "NOT_FOUND",
			message: "No e-book is available for this book",
		});
	});
});
