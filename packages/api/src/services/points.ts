import prisma from "@aksena/db";
import type { PointTransactionType } from "@aksena/db/prisma/generated/enums";

interface AwardPointsInput {
	userId: string;
	amount: number;
	type: PointTransactionType;
	description: string;
	referenceId?: string;
	referenceType?: string;
}

export async function awardPoints({
	userId,
	amount,
	type,
	description,
	referenceId,
	referenceType,
}: AwardPointsInput) {
	return await prisma.$transaction(async (tx) => {
		const userPoints = await tx.userPoints.upsert({
			where: { userId },
			create: {
				userId,
				balance: amount,
				totalEarned: amount,
			},
			update: {
				balance: { increment: amount },
				totalEarned: { increment: amount },
			},
		});

		const transaction = await tx.pointTransaction.create({
			data: {
				userId,
				type,
				amount,
				balance: userPoints.balance,
				description,
				referenceId,
				referenceType,
			},
		});

		return { transaction, balance: userPoints.balance };
	});
}

export async function deductPoints({
	userId,
	amount,
	type,
	description,
	referenceId,
	referenceType,
}: AwardPointsInput) {
	return await prisma.$transaction(async (tx) => {
		const current = await tx.userPoints.findUnique({
			where: { userId },
		});

		if (!current || current.balance < amount) {
			throw new Error("Insufficient points");
		}

		const userPoints = await tx.userPoints.update({
			where: { userId },
			data: {
				balance: { decrement: amount },
				totalSpent: { increment: amount },
			},
		});

		const transaction = await tx.pointTransaction.create({
			data: {
				userId,
				type,
				amount: -amount,
				balance: userPoints.balance,
				description,
				referenceId,
				referenceType,
			},
		});

		return { transaction, balance: userPoints.balance };
	});
}

export async function getUserPoints(userId: string): Promise<{
	balance: number;
	totalEarned: number;
	totalSpent: number;
	level: number;
}> {
	const userPoints = await prisma.userPoints.findUnique({
		where: { userId },
	});

	if (!userPoints) {
		return { balance: 0, totalEarned: 0, totalSpent: 0, level: 1 };
	}

	return userPoints;
}

export async function getPointsHistory(userId: string, page = 1, limit = 20) {
	const skip = (page - 1) * limit;

	const [transactions, total] = await Promise.all([
		prisma.pointTransaction.findMany({
			where: { userId },
			skip,
			take: limit,
			orderBy: { createdAt: "desc" },
		}),
		prisma.pointTransaction.count({
			where: { userId },
		}),
	]);

	return {
		data: transactions,
		pagination: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
}
