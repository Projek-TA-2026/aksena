import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { SANITIZE_LIMITS } from "../lib/sanitize";

const createEventSchema = z.object({
	title: z
		.string()
		.min(1)
		.max(SANITIZE_LIMITS.TITLE)
		.transform((s) => s.trim()),
	description: z
		.string()
		.max(5000)
		.transform((s) => s?.trim())
		.optional(),
	eventType: z.enum(["ONLINE", "OFFLINE", "HYBRID"]),
	coverImage: z.string().max(500).optional(),
	location: z
		.string()
		.max(SANITIZE_LIMITS.LOCATION)
		.transform((s) => s?.trim())
		.optional(),
	latitude: z.number().min(-90).max(90).optional(),
	longitude: z.number().min(-180).max(180).optional(),
	eventDate: z.coerce.date(),
	endDate: z.coerce.date().optional(),
	maxParticipants: z.number().int().min(1).optional(),
	clubId: z.string().optional(),
});

const updateEventSchema = z.object({
	eventId: z.string(),
	data: z.object({
		title: z
			.string()
			.min(1)
			.max(SANITIZE_LIMITS.TITLE)
			.transform((s) => s.trim())
			.optional(),
		description: z
			.string()
			.max(5000)
			.transform((s) => s?.trim())
			.optional(),
		eventType: z.enum(["ONLINE", "OFFLINE", "HYBRID"]).optional(),
		coverImage: z.string().max(500).optional(),
		location: z
			.string()
			.max(SANITIZE_LIMITS.LOCATION)
			.transform((s) => s?.trim())
			.optional(),
		latitude: z.number().min(-90).max(90).optional(),
		longitude: z.number().min(-180).max(180).optional(),
		eventDate: z.coerce.date().optional(),
		endDate: z.coerce.date().optional(),
		maxParticipants: z.number().int().min(1).optional(),
	}),
});

export const eventsRouter = {
	create: protectedProcedure
		.input(createEventSchema)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			if (
				input.eventType !== "ONLINE" &&
				!input.location &&
				!input.latitude &&
				!input.longitude
			) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Location is required for offline and hybrid events",
				});
			}

			const event = await prisma.event.create({
				data: {
					title: input.title,
					description: input.description,
					eventType: input.eventType,
					coverImage: input.coverImage,
					location: input.location,
					latitude: input.latitude,
					longitude: input.longitude,
					eventDate: input.eventDate,
					endDate: input.endDate,
					maxParticipants: input.maxParticipants,
					hostId: userId,
					clubId: input.clubId,
				},
				include: {
					host: {
						select: { id: true, name: true, image: true },
					},
					_count: { select: { rsvps: true } },
				},
			});

			await prisma.eventRSVP.create({
				data: {
					eventId: event.id,
					userId,
					status: "GOING",
				},
			});

			return event;
		}),

	update: protectedProcedure
		.input(updateEventSchema)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const event = await prisma.event.findUnique({
				where: { id: input.eventId },
			});

			if (!event) {
				throw new ORPCError("NOT_FOUND", {
					message: "Event not found",
				});
			}

			if (event.hostId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the host can update the event",
				});
			}

			return await prisma.event.update({
				where: { id: input.eventId },
				data: input.data,
				include: {
					host: {
						select: { id: true, name: true, image: true },
					},
					_count: { select: { rsvps: true } },
				},
			});
		}),

	delete: protectedProcedure
		.input(z.object({ eventId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const event = await prisma.event.findUnique({
				where: { id: input.eventId },
			});

			if (!event) {
				throw new ORPCError("NOT_FOUND", {
					message: "Event not found",
				});
			}

			if (event.hostId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the host can delete the event",
				});
			}

			await prisma.event.delete({ where: { id: input.eventId } });

			return { success: true };
		}),

	getById: publicProcedure
		.input(z.object({ eventId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session?.user?.id;

			const event = await prisma.event.findUnique({
				where: { id: input.eventId },
				include: {
					host: {
						select: { id: true, name: true, image: true },
					},
					club: {
						select: { id: true, name: true, slug: true },
					},
					rsvps: {
						include: {
							user: {
								select: {
									id: true,
									name: true,
									image: true,
								},
							},
						},
						orderBy: { createdAt: "asc" },
					},
					_count: { select: { rsvps: true } },
				},
			});

			if (!event) {
				throw new ORPCError("NOT_FOUND", {
					message: "Event not found",
				});
			}

			const currentUserRsvp = userId
				? event.rsvps.find((r) => r.userId === userId)
				: null;

			const goingCount = event.rsvps.filter((r) => r.status === "GOING").length;
			const interestedCount = event.rsvps.filter(
				(r) => r.status === "INTERESTED"
			).length;

			return {
				...event,
				currentUserRsvp,
				goingCount,
				interestedCount,
			};
		}),

	list: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				cursor: z.string().optional(),
				eventType: z.enum(["ONLINE", "OFFLINE", "HYBRID"]).optional(),
				clubId: z.string().optional(),
				upcoming: z.boolean().default(true),
			})
		)
		.handler(async ({ input }) => {
			const where: Record<string, unknown> = {};

			if (input.eventType) {
				where.eventType = input.eventType;
			}

			if (input.clubId) {
				where.clubId = input.clubId;
			}

			if (input.upcoming) {
				where.eventDate = { gte: new Date() };
			}

			if (input.cursor) {
				where.id = { lt: input.cursor };
			}

			const events = await prisma.event.findMany({
				where,
				take: input.limit + 1,
				orderBy: { eventDate: "asc" },
				include: {
					host: {
						select: { id: true, name: true, image: true },
					},
					club: {
						select: { id: true, name: true },
					},
					_count: { select: { rsvps: true } },
				},
			});

			let nextCursor: string | undefined;
			if (events.length > input.limit) {
				const lastItem = events.pop();
				nextCursor = lastItem?.id;
			}

			return { events, nextCursor };
		}),

	rsvp: protectedProcedure
		.input(
			z.object({
				eventId: z.string(),
				status: z.enum(["GOING", "INTERESTED"]),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const event = await prisma.event.findUnique({
				where: { id: input.eventId },
				include: { _count: { select: { rsvps: true } } },
			});

			if (!event) {
				throw new ORPCError("NOT_FOUND", {
					message: "Event not found",
				});
			}

			if (
				event.maxParticipants &&
				input.status === "GOING" &&
				event._count.rsvps >= event.maxParticipants
			) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Event has reached maximum participants",
				});
			}

			const existing = await prisma.eventRSVP.findUnique({
				where: {
					eventId_userId: { eventId: input.eventId, userId },
				},
			});

			if (existing) {
				return await prisma.eventRSVP.update({
					where: { id: existing.id },
					data: { status: input.status },
					include: {
						user: {
							select: { id: true, name: true, image: true },
						},
					},
				});
			}

			return await prisma.eventRSVP.create({
				data: {
					eventId: input.eventId,
					userId,
					status: input.status,
				},
				include: {
					user: {
						select: { id: true, name: true, image: true },
					},
				},
			});
		}),

	cancelRsvp: protectedProcedure
		.input(z.object({ eventId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.eventRSVP.findUnique({
				where: {
					eventId_userId: { eventId: input.eventId, userId },
				},
			});

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "RSVP not found",
				});
			}

			await prisma.eventRSVP.delete({ where: { id: existing.id } });

			return { success: true };
		}),

	getAttendees: publicProcedure
		.input(
			z.object({
				eventId: z.string(),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input }) => {
			const rsvps = await prisma.eventRSVP.findMany({
				where: { eventId: input.eventId },
				take: input.limit,
				orderBy: { createdAt: "asc" },
				include: {
					user: {
						select: {
							id: true,
							name: true,
							image: true,
						},
					},
				},
			});

			return rsvps;
		}),
};
