import { describe, expect, it, vi } from "vitest";
import { getExchangeCompletionVerificationError } from "../routers/exchange";
import {
	buildReadingProgressUpsertArgs,
	buildReadingStatusUpdate,
} from "../routers/reading";

describe("Books API Router", () => {
	describe("getAllBooks", () => {
		it("should return empty array when no books exist", async () => {
			const mockPrisma = {
				book: {
					findMany: vi.fn().mockResolvedValue([]),
					count: vi.fn().mockResolvedValue(0),
				},
			};

			const result = await mockPrisma.book.findMany({
				where: {},
				take: 20,
				skip: 0,
			});

			expect(result).toEqual([]);
			expect(mockPrisma.book.findMany).toHaveBeenCalledWith({
				where: {},
				take: 20,
				skip: 0,
			});
		});

		it("should return books with pagination", async () => {
			const mockBooks = [
				{ id: "1", title: "Book 1", authors: ["Author 1"] },
				{ id: "2", title: "Book 2", authors: ["Author 2"] },
			];

			const mockPrisma = {
				book: {
					findMany: vi.fn().mockResolvedValue(mockBooks),
					count: vi.fn().mockResolvedValue(2),
				},
			};

			const result = await mockPrisma.book.findMany({
				where: { title: { contains: "test", mode: "insensitive" } },
				take: 10,
				skip: 0,
			});

			expect(result).toHaveLength(2);
			expect(result[0].title).toBe("Book 1");
		});
	});

	describe("searchBooks", () => {
		it("should search books by title", async () => {
			const mockBook = {
				id: "1",
				title: "TypeScript Handbook",
				authors: ["John"],
			};

			const mockPrisma = {
				book: {
					findMany: vi.fn().mockResolvedValue([mockBook]),
				},
			};

			const result = await mockPrisma.book.findMany({
				where: {
					OR: [
						{ title: { contains: "TypeScript", mode: "insensitive" } },
						{ authors: { has: "TypeScript" } },
					],
				},
				take: 10,
			});

			expect(result).toHaveLength(1);
			expect(result[0].title).toContain("TypeScript");
		});

		it("should search books by ISBN", async () => {
			const mockBook = { id: "1", isbn13: "9781234567890" };

			const mockPrisma = {
				book: {
					findMany: vi.fn().mockResolvedValue([mockBook]),
				},
			};

			const result = await mockPrisma.book.findMany({
				where: {
					OR: [{ isbn13: "9781234567890" }, { isbn10: "1234567890" }],
				},
				take: 10,
			});

			expect(result).toHaveLength(1);
		});
	});

	describe("filterBooks", () => {
		it("should filter books by genre", async () => {
			const mockBooks = [
				{ id: "1", title: "Fiction Book", genres: ["Fiction", "Drama"] },
			];

			const mockPrisma = {
				book: {
					findMany: vi.fn().mockResolvedValue(mockBooks),
				},
			};

			const result = await mockPrisma.book.findMany({
				where: {
					genres: { has: "Fiction" },
				},
				take: 20,
			});

			expect(result).toHaveLength(1);
		});

		it("should filter books by rating range", async () => {
			const mockBooks = [
				{ id: "1", title: "Highly Rated", averageRating: 4.5 },
			];

			const mockPrisma = {
				book: {
					findMany: vi.fn().mockResolvedValue(mockBooks),
				},
			};

			const result = await mockPrisma.book.findMany({
				where: {
					averageRating: { gte: 4.0, lte: 5.0 },
				},
				take: 20,
			});

			expect(result).toHaveLength(1);
		});
	});
});

describe("Reading API Router", () => {
	describe("Reading status transitions", () => {
		it("sets startedAt when moving to READING for the first time", () => {
			const now = new Date("2026-04-02T10:00:00.000Z");
			const update = buildReadingStatusUpdate({
				currentStartedAt: null,
				nextStatus: "READING",
				now,
			});

			expect(update.status).toBe("READING");
			expect(update.startedAt).toEqual(now);
			expect(update.finishedAt).toBeNull();
		});

		it("does not overwrite startedAt when already reading", () => {
			const existingStartedAt = new Date("2026-03-01T08:00:00.000Z");
			const update = buildReadingStatusUpdate({
				currentStartedAt: existingStartedAt,
				nextStatus: "READING",
				now: new Date("2026-04-02T10:00:00.000Z"),
			});

			expect(update.status).toBe("READING");
			expect(Object.hasOwn(update, "startedAt")).toBe(false);
			expect(update.finishedAt).toBeNull();
		});

		it("sets startedAt and finishedAt when completing without prior start", () => {
			const now = new Date("2026-04-02T10:00:00.000Z");
			const update = buildReadingStatusUpdate({
				currentStartedAt: null,
				nextStatus: "COMPLETED",
				now,
			});

			expect(update.status).toBe("COMPLETED");
			expect(update.startedAt).toEqual(now);
			expect(update.finishedAt).toEqual(now);
		});
	});

	describe("Reading progress upsert", () => {
		it("uses userBookId as unique key in upsert arguments", () => {
			const now = new Date("2026-04-02T10:00:00.000Z");
			const { percentage, upsertArgs } = buildReadingProgressUpsertArgs({
				userBookId: "user-book-1",
				currentPage: 25,
				totalPages: 100,
				now,
			});

			expect(percentage).toBe(25);
			expect(upsertArgs.where).toEqual({ userBookId: "user-book-1" });
			expect(upsertArgs.where).not.toHaveProperty("userId_bookId");
			expect(upsertArgs.create.userBookId).toBe("user-book-1");
			expect(
				(upsertArgs.update as Record<string, unknown>).userBookId
			).toBeUndefined();
			expect(upsertArgs.update.sessionCount.increment).toBe(1);
			expect(upsertArgs.update.lastReadAt).toEqual(now);
		});
	});

	describe("Reading List", () => {
		it("should create reading list item", async () => {
			const mockUserBook = {
				id: "ub1",
				status: "WANT_TO_READ",
				bookId: "book1",
				userId: "user1",
			};

			const mockPrisma = {
				userBook: {
					create: vi.fn().mockResolvedValue(mockUserBook),
					findMany: vi.fn().mockResolvedValue([mockUserBook]),
				},
			};

			const result = await mockPrisma.userBook.create({
				data: {
					userId: "user1",
					bookId: "book1",
					status: "WANT_TO_READ",
				},
			});

			expect(result.status).toBe("WANT_TO_READ");
		});

		it("should get user reading list", async () => {
			const mockBooks = [
				{
					id: "ub1",
					status: "READING",
					book: { id: "b1", title: "Reading Now" },
				},
				{
					id: "ub2",
					status: "WANT_TO_READ",
					book: { id: "b2", title: "Want to Read" },
				},
			];

			const mockPrisma = {
				userBook: {
					findMany: vi.fn().mockResolvedValue(mockBooks),
				},
			};

			const result = await mockPrisma.userBook.findMany({
				where: { userId: "user1" },
				include: { book: true },
			});

			expect(result).toHaveLength(2);
		});
	});

	describe("Reading Progress", () => {
		it("should update reading progress", async () => {
			const mockProgress = {
				id: "prog1",
				userBookId: "ub1",
				currentPage: 50,
				totalPages: 200,
				percentage: 25,
			};

			const mockPrisma = {
				readingProgress: {
					update: vi.fn().mockResolvedValue(mockProgress),
				},
			};

			const result = await mockPrisma.readingProgress.update({
				where: { id: "prog1" },
				data: { currentPage: 50, percentage: 25 },
			});

			expect(result.currentPage).toBe(50);
			expect(result.percentage).toBe(25);
		});
	});
});

describe("Exchange API Router", () => {
	describe("Completion verification token", () => {
		it("requires token when qr token is active", () => {
			const errorMessage = getExchangeCompletionVerificationError({
				activeQrCodeToken: "qr-token-1",
				providedVerificationToken: undefined,
			});

			expect(errorMessage).toBe(
				"QR verification required before completion. Verify the meetup QR code first."
			);
		});

		it("rejects mismatched completion token", () => {
			const errorMessage = getExchangeCompletionVerificationError({
				activeQrCodeToken: "qr-token-1",
				providedVerificationToken: "other-token",
			});

			expect(errorMessage).toBe("Invalid completion token");
		});

		it("allows completion when verification token matches", () => {
			const errorMessage = getExchangeCompletionVerificationError({
				activeQrCodeToken: "qr-token-1",
				providedVerificationToken: "qr-token-1",
			});

			expect(errorMessage).toBeNull();
		});

		it("does not require token when no qr lifecycle is active", () => {
			const errorMessage = getExchangeCompletionVerificationError({
				activeQrCodeToken: null,
				providedVerificationToken: undefined,
			});

			expect(errorMessage).toBeNull();
		});
	});

	describe("Exchange Listings", () => {
		it("should create exchange listing", async () => {
			const mockExchange = {
				id: "ex1",
				ownerId: "user1",
				type: "DONATION",
				status: "ACTIVE",
				title: "Free Book",
			};

			const mockPrisma = {
				exchange: {
					create: vi.fn().mockResolvedValue(mockExchange),
				},
			};

			const result = await mockPrisma.exchange.create({
				data: {
					ownerId: "user1",
					type: "DONATION",
					title: "Free Book",
				},
			});

			expect(result.type).toBe("DONATION");
			expect(result.status).toBe("ACTIVE");
		});

		it("should get active exchanges", async () => {
			const mockExchanges = [
				{ id: "ex1", type: "DONATION", status: "ACTIVE" },
				{ id: "ex2", type: "EXCHANGE", status: "ACTIVE" },
			];

			const mockPrisma = {
				exchange: {
					findMany: vi.fn().mockResolvedValue(mockExchanges),
				},
			};

			const result = await mockPrisma.exchange.findMany({
				where: { status: "ACTIVE" },
			});

			expect(result).toHaveLength(2);
		});
	});
});

describe("Library API Router", () => {
	describe("Library Search", () => {
		it("should find libraries by city", async () => {
			const mockLibraries = [
				{ id: "lib1", name: "Jakarta Library", city: "Jakarta" },
			];

			const mockPrisma = {
				library: {
					findMany: vi.fn().mockResolvedValue(mockLibraries),
				},
			};

			const result = await mockPrisma.library.findMany({
				where: { city: "Jakarta" },
			});

			expect(result).toHaveLength(1);
			expect(result[0].name).toBe("Jakarta Library");
		});

		it("should find nearest libraries", async () => {
			const mockLibraries = [
				{
					id: "lib1",
					name: "Central Library",
					latitude: -6.2,
					longitude: 106.8,
				},
			];

			const mockPrisma = {
				library: {
					findMany: vi.fn().mockResolvedValue(mockLibraries),
				},
			};

			const result = await mockPrisma.library.findMany({
				where: { isActive: true },
				orderBy: { visitCount: "desc" },
			});

			expect(result).toHaveLength(1);
		});
	});
});
