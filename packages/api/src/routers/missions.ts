import prisma from "@aksena/db";
import type { Prisma } from "@aksena/db/prisma/generated/client";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";

const LEVEL_THRESHOLDS = [
	0, 50, 150, 400, 800, 1500, 3000, 6000, 10_000, 20_000,
];

function calculateLevel(totalEarned: number): number {
	for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
		const threshold = LEVEL_THRESHOLDS[i];
		if (threshold !== undefined && totalEarned >= threshold) {
			return i + 1;
		}
	}
	return 1;
}

function extractProgressTarget(criteria: unknown): number {
	const c = criteria as Record<string, unknown>;
	return (
		(c.count as number) ??
		(c.scrollPercentage as number) ??
		(c.days as number) ??
		1
	);
}

async function awardMissionRewards(
	tx: Prisma.TransactionClient,
	userId: string,
	mission: { xpReward: number; pointReward: number; id: string; name: string }
) {
	const currentPoints = await tx.userPoints.upsert({
		where: { userId },
		create: {
			userId,
			balance: mission.xpReward + mission.pointReward,
			totalEarned: mission.xpReward,
			level: calculateLevel(mission.xpReward),
		},
		update: {
			totalEarned: { increment: mission.xpReward },
			balance: {
				increment: mission.xpReward + mission.pointReward,
			},
		},
	});

	const newLevel = calculateLevel(currentPoints.totalEarned);
	if (newLevel !== currentPoints.level) {
		await tx.userPoints.update({
			where: { userId },
			data: { level: newLevel },
		});
	}

	if (mission.pointReward > 0) {
		await tx.pointTransaction.create({
			data: {
				userId,
				type: "EARNED_FROM_MISSION",
				amount: mission.pointReward,
				balance: currentPoints.balance,
				description: `Completed mission: ${mission.name}`,
				referenceId: mission.id,
				referenceType: "mission",
			},
		});
	}
}

function isWithinCurrentPeriod(
	completedAt: Date,
	type: "DAILY" | "WEEKLY"
): boolean {
	const now = new Date();

	if (type === "DAILY") {
		const startOfDay = new Date(
			now.getFullYear(),
			now.getMonth(),
			now.getDate()
		);
		return completedAt >= startOfDay;
	}

	const dayOfWeek = now.getDay();
	const startOfWeek = new Date(
		now.getFullYear(),
		now.getMonth(),
		now.getDate() - dayOfWeek
	);
	return completedAt >= startOfWeek;
}

export const missionRouter = {
	getAvailableMissions: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const userPoints = await prisma.userPoints.findUnique({
			where: { userId },
		});
		const userLevel = userPoints?.level ?? 1;

		const missions = await prisma.mission.findMany({
			where: {
				isActive: true,
				requiredLevel: { lte: userLevel },
				OR: [{ maxLevel: null }, { maxLevel: { gte: userLevel } }],
			},
			orderBy: { sortOrder: "asc" },
		});

		const missionIds = missions.map((m) => m.id);

		const userMissions = await prisma.userMission.findMany({
			where: {
				userId,
				missionId: { in: missionIds },
			},
		});

		const userMissionMap = new Map(
			userMissions.map((um) => [um.missionId, um])
		);

		const active: Array<
			(typeof missions)[number] & {
				userMission: (typeof userMissions)[number];
			}
		> = [];
		const available: typeof missions = [];
		const completed: Array<
			(typeof missions)[number] & {
				userMission: (typeof userMissions)[number];
			}
		> = [];

		for (const mission of missions) {
			const userMission = userMissionMap.get(mission.id);

			if (!userMission) {
				available.push(mission);
			} else if (userMission.status === "ACTIVE") {
				active.push({ ...mission, userMission });
			} else if (userMission.status === "COMPLETED") {
				completed.push({ ...mission, userMission });
			}
		}

		return { active, available, completed };
	}),

	startMission: protectedProcedure
		.input(z.object({ missionId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const mission = await prisma.mission.findUnique({
				where: { id: input.missionId },
			});

			if (!mission?.isActive) {
				throw new ORPCError("NOT_FOUND", {
					message: "Mission not found or inactive",
				});
			}

			const userPoints = await prisma.userPoints.findUnique({
				where: { userId },
			});
			const userLevel = userPoints?.level ?? 1;

			if (userLevel < mission.requiredLevel) {
				throw new ORPCError("FORBIDDEN", {
					message: `You need to be level ${mission.requiredLevel} to start this mission`,
				});
			}

			const existingUserMission = await prisma.userMission.findUnique({
				where: {
					userId_missionId: {
						userId,
						missionId: input.missionId,
					},
				},
			});

			if (mission.type === "ONE_TIME" && existingUserMission) {
				throw new ORPCError("CONFLICT", {
					message: "You have already started or completed this mission",
				});
			}

			if (existingUserMission && mission.type !== "ONE_TIME") {
				return handleRecurringMissionStart(existingUserMission, mission);
			}

			const progressTarget = extractProgressTarget(mission.criteria);

			const userMission = await prisma.userMission.create({
				data: {
					userId,
					missionId: input.missionId,
					status: "ACTIVE",
					progress: 0,
					progressTarget,
				},
				include: { mission: true },
			});

			return userMission;
		}),

	updateMissionProgress: protectedProcedure
		.input(
			z.object({
				missionId: z.string(),
				progress: z.number().min(0),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const userMission = await prisma.userMission.findUnique({
				where: {
					userId_missionId: {
						userId,
						missionId: input.missionId,
					},
				},
				include: { mission: true },
			});

			if (!userMission || userMission.status !== "ACTIVE") {
				throw new ORPCError("NOT_FOUND", {
					message: "No active mission found",
				});
			}

			const isCompleted = input.progress >= userMission.progressTarget;

			if (!isCompleted) {
				return await prisma.userMission.update({
					where: { id: userMission.id },
					data: { progress: input.progress },
					include: { mission: true },
				});
			}

			const { mission } = userMission;

			return await prisma.$transaction(async (tx) => {
				const updatedMission = await tx.userMission.update({
					where: { id: userMission.id },
					data: {
						progress: input.progress,
						status: "COMPLETED",
						completedAt: new Date(),
						xpAwarded: mission.xpReward,
					},
					include: { mission: true },
				});

				await awardMissionRewards(tx, userId, mission);

				return updatedMission;
			});
		}),

	completeMission: protectedProcedure
		.input(z.object({ missionSlug: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const mission = await prisma.mission.findUnique({
				where: { slug: input.missionSlug },
			});

			if (!mission) {
				throw new ORPCError("NOT_FOUND", {
					message: "Mission not found",
				});
			}

			return await prisma.$transaction(async (tx) => {
				const existingUserMission = await tx.userMission.findUnique({
					where: {
						userId_missionId: {
							userId,
							missionId: mission.id,
						},
					},
				});

				const progressTarget = extractProgressTarget(mission.criteria);

				// Already completed — return early
				if (existingUserMission?.status === "COMPLETED") {
					return await tx.userMission.findUnique({
						where: { id: existingUserMission.id },
						include: { mission: true },
					});
				}

				let userMissionId: string;

				if (existingUserMission) {
					// Update existing active mission to completed
					const updated = await tx.userMission.update({
						where: { id: existingUserMission.id },
						data: {
							status: "COMPLETED",
							progress: progressTarget,
							completedAt: new Date(),
							xpAwarded: mission.xpReward,
						},
					});
					userMissionId = updated.id;
				} else {
					// Auto-start and complete
					const created = await tx.userMission.create({
						data: {
							userId,
							missionId: mission.id,
							status: "COMPLETED",
							progress: progressTarget,
							progressTarget,
							completedAt: new Date(),
							xpAwarded: mission.xpReward,
						},
					});
					userMissionId = created.id;
				}

				await awardMissionRewards(tx, userId, mission);

				return await tx.userMission.findUnique({
					where: { id: userMissionId },
					include: { mission: true },
				});
			});
		}),

	getMissionsByLevel: publicProcedure
		.input(z.object({ level: z.number().min(1).max(10).default(1) }))
		.handler(async ({ input }) => {
			return await prisma.mission.findMany({
				where: {
					isActive: true,
					requiredLevel: { lte: input.level },
					OR: [{ maxLevel: null }, { maxLevel: { gte: input.level } }],
				},
				orderBy: { sortOrder: "asc" },
			});
		}),
};

async function handleRecurringMissionStart(
	existingUserMission: {
		id: string;
		status: string;
		completedAt: Date | null;
	},
	mission: { type: string; criteria: unknown }
) {
	if (existingUserMission.status === "ACTIVE") {
		throw new ORPCError("CONFLICT", {
			message: "You already have this mission in progress",
		});
	}

	if (
		existingUserMission.status === "COMPLETED" &&
		existingUserMission.completedAt
	) {
		const periodType = mission.type as "DAILY" | "WEEKLY";

		if (isWithinCurrentPeriod(existingUserMission.completedAt, periodType)) {
			const periodLabel = mission.type === "DAILY" ? "today" : "this week";
			throw new ORPCError("CONFLICT", {
				message: `You have already completed this ${mission.type.toLowerCase()} mission ${periodLabel}`,
			});
		}

		// Period has elapsed — reset the record
		const progressTarget = extractProgressTarget(mission.criteria);

		return await prisma.userMission.update({
			where: { id: existingUserMission.id },
			data: {
				status: "ACTIVE",
				progress: 0,
				progressTarget,
				startedAt: new Date(),
				completedAt: null,
				xpAwarded: 0,
			},
			include: { mission: true },
		});
	}

	// Expired or other status — reset
	const progressTarget = extractProgressTarget(mission.criteria);

	return await prisma.userMission.update({
		where: { id: existingUserMission.id },
		data: {
			status: "ACTIVE",
			progress: 0,
			progressTarget,
			startedAt: new Date(),
			completedAt: null,
			xpAwarded: 0,
		},
		include: { mission: true },
	});
}
