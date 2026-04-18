import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAwardPoints, mockPrisma, mockTransaction } = vi.hoisted(() => {
	return {
		mockAwardPoints: vi.fn(),
		mockPrisma: {
			exchange: {
				findUnique: vi.fn(),
				update: vi.fn(),
			},
			exchangeRequest: {
				findUnique: vi.fn(),
				update: vi.fn(),
			},
			exchangeHistory: {
				create: vi.fn(),
			},
			$transaction: vi.fn(),
		},
		mockTransaction: {
			exchange: {
				update: vi.fn(),
			},
			exchangeRequest: {
				update: vi.fn(),
			},
			exchangeHistory: {
				create: vi.fn(),
			},
		},
	};
});

vi.mock("node:crypto", () => ({
	randomUUID: vi.fn(() => "token-rotated"),
}));

vi.mock("@aksena/db", () => ({
	default: mockPrisma,
}));

vi.mock("../services/points", () => ({
	awardPoints: mockAwardPoints,
}));

vi.mock("../services/cloudinary", () => ({
	deleteExchangeImageByPublicId: vi.fn(),
	resolveExchangeImagePublicIds: vi.fn(() => []),
}));

import { exchangeRouter } from "../routers/exchange";

function createContext(userId = "owner-1"): any {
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

describe("exchange router", () => {
	beforeEach(() => {
		vi.clearAllMocks();

		mockAwardPoints.mockResolvedValue({
			transaction: { id: "point-1" },
			balance: 50,
		});

		mockPrisma.exchange.findUnique.mockResolvedValue(null);
		mockPrisma.exchange.update.mockResolvedValue(null);
		mockPrisma.exchangeRequest.findUnique.mockResolvedValue(null);
		mockPrisma.exchangeRequest.update.mockResolvedValue(null);
		mockPrisma.exchangeHistory.create.mockResolvedValue({
			id: "history-1",
		});
		mockTransaction.exchange.update.mockResolvedValue(null);
		mockTransaction.exchangeRequest.update.mockResolvedValue(null);
		mockTransaction.exchangeHistory.create.mockResolvedValue({
			id: "history-1",
		});
		mockPrisma.$transaction.mockImplementation(async (callback) => {
			return await callback(mockTransaction as never);
		});
	});

	it("accepts a request and reserves the exchange with a QR token", async () => {
		mockPrisma.exchangeRequest.findUnique.mockResolvedValueOnce({
			id: "request-1",
			exchangeId: "exchange-1",
			requesterId: "requester-1",
			exchange: {
				ownerId: "owner-1",
			},
		});
		mockPrisma.exchange.update.mockResolvedValueOnce({
			id: "exchange-1",
			status: "RESERVED",
		});
		mockPrisma.exchangeRequest.update.mockResolvedValueOnce({
			id: "request-1",
			status: "ACCEPTED",
		});

		const result = await call(
			exchangeRouter.respondToRequest,
			{
				requestId: "request-1",
				action: "ACCEPT",
			},
			createContext()
		);

		expect(result).toEqual({
			id: "request-1",
			status: "ACCEPTED",
		});
		expect(mockPrisma.exchange.update).toHaveBeenCalledWith({
			where: { id: "exchange-1" },
			data: {
				status: "RESERVED",
				qrCodeToken: expect.any(String),
			},
		});
		expect(mockPrisma.exchangeRequest.update).toHaveBeenCalledWith({
			where: { id: "request-1" },
			data: {
				status: "ACCEPTED",
				respondedAt: expect.any(Date),
			},
		});
	});

	it("rotates the QR token on verification and requires the new token to complete", async () => {
		const initialToken = "token-initial";
		const acceptedRequest = {
			id: "request-1",
			requesterId: "requester-1",
			status: "ACCEPTED",
		};
		const verifiedExchange = {
			id: "exchange-1",
			ownerId: "owner-1",
			type: "DONATION",
			status: "RESERVED",
			qrCodeToken: initialToken,
			requests: [acceptedRequest],
		};

		mockPrisma.exchange.findUnique
			.mockResolvedValueOnce(verifiedExchange)
			.mockResolvedValue({
				...verifiedExchange,
				qrCodeToken: "token-rotated",
				books: [{ title: "Book One" }],
			});
		mockPrisma.exchange.update.mockResolvedValueOnce({
			id: "exchange-1",
			qrCodeToken: "token-rotated",
		});

		const verifyResult = await call(
			exchangeRouter.verifyQrCode,
			{
				exchangeId: "exchange-1",
				token: initialToken,
			},
			createContext("requester-1")
		);

		expect(verifyResult).toMatchObject({
			verified: true,
			exchangeId: "exchange-1",
			completionToken: expect.any(String),
		});
		expect(mockPrisma.exchange.update).toHaveBeenCalledWith({
			where: { id: "exchange-1" },
			data: { qrCodeToken: verifyResult.completionToken },
		});

		await expect(
			call(
				exchangeRouter.complete,
				{
					exchangeId: "exchange-1",
					requestId: "request-1",
					verificationToken: initialToken,
				},
				createContext("owner-1")
			)
		).rejects.toMatchObject({
			code: "BAD_REQUEST",
			message: "Invalid completion token",
		});

		const completeResult = await call(
			exchangeRouter.complete,
			{
				exchangeId: "exchange-1",
				requestId: "request-1",
				verificationToken: verifyResult.completionToken,
				rating: 5,
				review: "Great exchange",
			},
			createContext("owner-1")
		);

		expect(completeResult).toEqual({ id: "history-1" });
		expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
		expect(mockTransaction.exchange.update).toHaveBeenCalledWith({
			where: { id: "exchange-1" },
			data: {
				status: "COMPLETED",
				completedAt: expect.any(Date),
				qrCodeToken: null,
			},
		});
		expect(mockTransaction.exchangeRequest.update).toHaveBeenCalledWith({
			where: { id: "request-1" },
			data: { status: "COMPLETED" },
		});
		expect(mockTransaction.exchangeHistory.create).toHaveBeenCalledWith({
			data: {
				exchangeId: "exchange-1",
				fromUserId: "owner-1",
				toUserId: "requester-1",
				bookTitle: "Book One",
				exchangeType: "DONATION",
				pointsAmount: undefined,
				ratingGiven: 5,
				review: "Great exchange",
			},
		});
		expect(mockAwardPoints).toHaveBeenCalledTimes(2);
		expect(mockAwardPoints).toHaveBeenNthCalledWith(
			1,
			expect.objectContaining({
				userId: "owner-1",
				amount: 50,
				type: "EXCHANGE_COMPLETED",
				referenceId: "exchange-1",
				referenceType: "exchange",
			})
		);
		expect(mockAwardPoints).toHaveBeenNthCalledWith(
			2,
			expect.objectContaining({
				userId: "requester-1",
				amount: 50,
				type: "EXCHANGE_COMPLETED",
				referenceId: "exchange-1",
				referenceType: "exchange",
			})
		);
	});
});
