import { call } from "@orpc/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => {
	return {
		mockPrisma: {
			book: {
				findUnique: vi.fn(),
			},
			userBook: {
				findUnique: vi.fn(),
				create: vi.fn(),
				update: vi.fn(),
			},
			readingProgress: {
				upsert: vi.fn(),
			},
		},
	};
});

vi.mock("@aksena/db", () => ({
	default: mockPrisma,
}));

import { readingRouter } from "../routers/reading";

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

describe("reading router", () => {
	beforeEach(() => {
		vi.clearAllMocks();

		mockPrisma.book.findUnique.mockResolvedValue(null);
		mockPrisma.userBook.findUnique.mockResolvedValue(null);
		mockPrisma.userBook.create.mockResolvedValue(null);
		mockPrisma.userBook.update.mockResolvedValue(null);
		mockPrisma.readingProgress.upsert.mockResolvedValue(null);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("creates a READING entry with a startedAt timestamp", async () => {
		const now = new Date("2026-04-03T08:15:00.000Z");
		vi.useFakeTimers();
		vi.setSystemTime(now);

		mockPrisma.book.findUnique.mockResolvedValueOnce({
			id: "book-1",
			title: "Start Reading",
		});
		mockPrisma.userBook.create.mockResolvedValueOnce({
			id: "user-book-1",
			userId: "user-1",
			bookId: "book-1",
			status: "READING",
			startedAt: now,
			book: {
				id: "book-1",
				title: "Start Reading",
			},
		});

		const result = await call(
			readingRouter.addToList,
			{
				bookId: "book-1",
				status: "READING",
			},
			createContext()
		);

		expect(result.status).toBe("READING");
		expect(result.startedAt).toEqual(now);
		expect(mockPrisma.userBook.create).toHaveBeenCalledWith({
			data: {
				userId: "user-1",
				bookId: "book-1",
				status: "READING",
				startedAt: now,
			},
			include: {
				book: true,
			},
		});
	});
	it("increments progress sessions on repeated updates", async () => {
		const firstNow = new Date("2026-04-03T09:00:00.000Z");
		const secondNow = new Date("2026-04-03T09:05:00.000Z");

		mockPrisma.book.findUnique.mockResolvedValue({
			id: "book-2",
		});
		mockPrisma.userBook.findUnique
			.mockResolvedValueOnce(null)
			.mockResolvedValue({
				id: "user-book-2",
				status: "READING",
				startedAt: firstNow,
			});
		mockPrisma.userBook.create.mockResolvedValue({
			id: "user-book-2",
			status: "READING",
			startedAt: firstNow,
		});
		mockPrisma.readingProgress.upsert
			.mockResolvedValueOnce({
				id: "progress-1",
				userBookId: "user-book-2",
				currentPage: 10,
				totalPages: 100,
				percentage: 10,
				lastReadAt: firstNow,
			})
			.mockResolvedValueOnce({
				id: "progress-1",
				userBookId: "user-book-2",
				currentPage: 24,
				totalPages: 100,
				percentage: 24,
				lastReadAt: secondNow,
			});

		vi.useFakeTimers();
		vi.setSystemTime(firstNow);

		const firstResult = await call(
			readingRouter.updateProgress,
			{
				bookId: "book-2",
				currentPage: 10,
				totalPages: 100,
			},
			createContext()
		);

		vi.setSystemTime(secondNow);

		const secondResult = await call(
			readingRouter.updateProgress,
			{
				bookId: "book-2",
				currentPage: 24,
				totalPages: 100,
			},
			createContext()
		);

		expect(firstResult.percentage).toBe(10);
		expect(secondResult.percentage).toBe(24);
		expect(mockPrisma.readingProgress.upsert).toHaveBeenCalledTimes(2);
		expect(mockPrisma.readingProgress.upsert.mock.calls[0]?.[0]).toMatchObject({
			where: {
				userBookId: "user-book-2",
			},
			update: {
				currentPage: 10,
				totalPages: 100,
				percentage: 10,
				sessionCount: { increment: 1 },
			},
		});
		expect(mockPrisma.readingProgress.upsert.mock.calls[1]?.[0]).toMatchObject({
			where: {
				userBookId: "user-book-2",
			},
			update: {
				currentPage: 24,
				totalPages: 100,
				percentage: 24,
				sessionCount: { increment: 1 },
			},
		});
		expect(
			mockPrisma.readingProgress.upsert.mock.calls[0]?.[0].update.lastReadAt
		).toEqual(firstNow);
		expect(
			mockPrisma.readingProgress.upsert.mock.calls[1]?.[0].update.lastReadAt
		).toEqual(secondNow);
	});

	it("marks a book completed after reaching 100 percent progress", async () => {
		const now = new Date("2026-04-03T10:30:00.000Z");
		vi.useFakeTimers();
		vi.setSystemTime(now);

		mockPrisma.book.findUnique.mockResolvedValueOnce({
			id: "book-3",
		});
		mockPrisma.userBook.findUnique.mockResolvedValueOnce({
			id: "user-book-3",
			status: "WANT_TO_READ",
			startedAt: null,
		});
		mockPrisma.userBook.update
			.mockResolvedValueOnce({
				id: "user-book-3",
				status: "READING",
				startedAt: now,
			})
			.mockResolvedValueOnce({
				id: "user-book-3",
				status: "COMPLETED",
				startedAt: now,
				finishedAt: now,
			});
		mockPrisma.readingProgress.upsert.mockResolvedValueOnce({
			id: "progress-3",
			userBookId: "user-book-3",
			currentPage: 100,
			totalPages: 100,
			percentage: 100,
			lastReadAt: now,
		});

		const result = await call(
			readingRouter.updateProgress,
			{
				bookId: "book-3",
				currentPage: 100,
				totalPages: 100,
			},
			createContext()
		);

		expect(result.percentage).toBe(100);
		expect(mockPrisma.userBook.update).toHaveBeenCalledTimes(2);
		expect(mockPrisma.userBook.update.mock.calls[0]?.[0]).toMatchObject({
			where: {
				userId_bookId: {
					userId: "user-1",
					bookId: "book-3",
				},
			},
			data: {
				status: "READING",
				startedAt: now,
				finishedAt: null,
			},
			select: {
				id: true,
				status: true,
				startedAt: true,
			},
		});
		expect(mockPrisma.userBook.update.mock.calls[1]?.[0]).toMatchObject({
			where: {
				userId_bookId: {
					userId: "user-1",
					bookId: "book-3",
				},
			},
			data: {
				status: "COMPLETED",
				startedAt: now,
				finishedAt: now,
			},
		});
	});
});
