import prisma from "@aksena/db";
import type { RedemptionItemType } from "@aksena/db/prisma/generated/enums";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { deductPoints, getUserPoints } from "../services/points";

const REDEEMABLE_CATALOG: {
	id: string;
	name: string;
	description: string;
	itemType: RedemptionItemType;
	pointsCost: number;
}[] = [
	{
		id: "badge-gold",
		name: "Gold Badge",
		description: "Gold profile badge",
		itemType: "BADGE",
		pointsCost: 500,
	},
	{
		id: "badge-platinum",
		name: "Platinum Badge",
		description: "Platinum profile badge",
		itemType: "BADGE",
		pointsCost: 1000,
	},
	{
		id: "exchange-discount-50",
		name: "50% Exchange Discount",
		description: "Half off your next exchange",
		itemType: "EXCHANGE_DISCOUNT",
		pointsCost: 200,
	},
	{
		id: "profile-theme",
		name: "Custom Profile Theme",
		description: "Unlock a custom profile theme",
		itemType: "PROFILE_CUSTOMIZATION",
		pointsCost: 300,
	},
	{
		id: "priority-listing",
		name: "Priority Listing",
		description: "Pin your listing to the top for 7 days",
		itemType: "SPECIAL_FEATURE",
		pointsCost: 150,
	},
];

export const redemptionRouter = {
	listRedeemableItems: publicProcedure.handler(async () => {
		const achievements = await prisma.achievement.findMany({
			where: { points: { gt: 0 } },
			orderBy: [{ category: "asc" }, { points: "asc" }],
		});

		const achievementsByCategory = achievements.reduce<
			Record<string, typeof achievements>
		>((acc, achievement) => {
			const category = achievement.category;
			if (!acc[category]) {
				acc[category] = [];
			}
			acc[category].push(achievement);
			return acc;
		}, {});

		return {
			catalog: REDEEMABLE_CATALOG,
			achievementsByCategory,
		};
	}),

	redeemItem: protectedProcedure
		.input(
			z.object({
				itemType: z.enum([
					"BADGE",
					"EXCHANGE_DISCOUNT",
					"PROFILE_CUSTOMIZATION",
					"SPECIAL_FEATURE",
				]),
				itemId: z.string(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const catalogItem = REDEEMABLE_CATALOG.find(
				(item) => item.id === input.itemId && item.itemType === input.itemType
			);

			if (!catalogItem) {
				throw new ORPCError("NOT_FOUND", {
					message: "Redeemable item not found",
				});
			}

			const userPoints = await getUserPoints(userId);

			if (userPoints.balance < catalogItem.pointsCost) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Insufficient points",
				});
			}

			await deductPoints({
				userId,
				amount: catalogItem.pointsCost,
				type: "SPENT_ON_BADGE",
				description: `Redeemed: ${catalogItem.name}`,
				referenceType: "redemption",
			});

			const redemption = await prisma.pointRedemption.create({
				data: {
					userId,
					itemType: catalogItem.itemType,
					itemId: catalogItem.id,
					pointsCost: catalogItem.pointsCost,
					status: "COMPLETED",
					processedAt: new Date(),
				},
			});

			return redemption;
		}),

	getRedemptionHistory: protectedProcedure
		.input(
			z.object({
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;
			const skip = (input.page - 1) * input.limit;

			const [redemptions, total] = await Promise.all([
				prisma.pointRedemption.findMany({
					where: { userId },
					skip,
					take: input.limit,
					orderBy: { createdAt: "desc" },
				}),
				prisma.pointRedemption.count({
					where: { userId },
				}),
			]);

			return {
				data: redemptions,
				pagination: {
					page: input.page,
					limit: input.limit,
					total,
					totalPages: Math.ceil(total / input.limit),
				},
			};
		}),
};
