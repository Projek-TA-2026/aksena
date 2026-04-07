import type { Prisma } from "../prisma/generated/client";
import prisma from "../src/index";
import type { SeedOptions, SeedResult } from "./types";
import { createSeedResult, logProgress } from "./utils";

type MissionCategory =
	| "ONBOARDING"
	| "READING"
	| "SOCIAL"
	| "EXPLORATION"
	| "COLLECTION";
type MissionType = "ONE_TIME" | "DAILY" | "WEEKLY";

interface MissionData {
	slug: string;
	name: string;
	description: string;
	category: MissionCategory;
	type: MissionType;
	requiredLevel: number;
	maxLevel?: number;
	xpReward: number;
	pointReward: number;
	criteria: Prisma.InputJsonValue;
	sortOrder: number;
	isActive: boolean;
}

const MISSIONS: MissionData[] = [
	// ==================== LEVEL 1 - ONBOARDING / EASY ====================
	{
		slug: "explore-homepage",
		name: "Explorer's First Steps",
		description: "Scroll through the homepage to discover books",
		category: "EXPLORATION",
		type: "ONE_TIME",
		requiredLevel: 1,
		xpReward: 5,
		pointReward: 0,
		criteria: { type: "scroll_page", page: "home", scrollPercentage: 50 },
		sortOrder: 0,
		isActive: true,
	},
	{
		slug: "first-book-add",
		name: "Start Your Journey",
		description: "Add your first book to your reading list",
		category: "ONBOARDING",
		type: "ONE_TIME",
		requiredLevel: 1,
		xpReward: 10,
		pointReward: 0,
		criteria: { type: "add_book", count: 1 },
		sortOrder: 10,
		isActive: true,
	},
	{
		slug: "visit-library",
		name: "Library Explorer",
		description: "Visit a library page",
		category: "EXPLORATION",
		type: "ONE_TIME",
		requiredLevel: 1,
		xpReward: 5,
		pointReward: 0,
		criteria: { type: "visit_page", page: "libraries" },
		sortOrder: 20,
		isActive: true,
	},
	{
		slug: "complete-profile",
		name: "Identity Builder",
		description: "Fill out your profile bio and location",
		category: "ONBOARDING",
		type: "ONE_TIME",
		requiredLevel: 1,
		xpReward: 15,
		pointReward: 0,
		criteria: { type: "complete_profile", fields: ["bio", "location"] },
		sortOrder: 30,
		isActive: true,
	},
	{
		slug: "browse-genres",
		name: "Genre Scout",
		description: "Browse at least 3 different genres on the homepage",
		category: "EXPLORATION",
		type: "ONE_TIME",
		requiredLevel: 1,
		xpReward: 5,
		pointReward: 0,
		criteria: { type: "browse_genres", count: 3 },
		sortOrder: 40,
		isActive: true,
	},

	// ==================== LEVEL 2 ====================
	{
		slug: "add-five-books",
		name: "Growing Collection",
		description: "Add 5 books to your reading list",
		category: "COLLECTION",
		type: "ONE_TIME",
		requiredLevel: 2,
		xpReward: 20,
		pointReward: 0,
		criteria: { type: "add_book", count: 5 },
		sortOrder: 50,
		isActive: true,
	},
	{
		slug: "first-review",
		name: "Voice Your Opinion",
		description: "Write your first book review",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 2,
		xpReward: 25,
		pointReward: 0,
		criteria: { type: "write_review", count: 1 },
		sortOrder: 60,
		isActive: true,
	},
	{
		slug: "follow-reader",
		name: "Social Reader",
		description: "Follow another reader",
		category: "SOCIAL",
		type: "ONE_TIME",
		requiredLevel: 2,
		xpReward: 10,
		pointReward: 0,
		criteria: { type: "follow_user", count: 1 },
		sortOrder: 70,
		isActive: true,
	},
	{
		slug: "daily-visit",
		name: "Daily Check-in",
		description: "Visit Aksena today",
		category: "ONBOARDING",
		type: "DAILY",
		requiredLevel: 2,
		xpReward: 3,
		pointReward: 0,
		criteria: { type: "daily_login" },
		sortOrder: 80,
		isActive: true,
	},
	{
		slug: "explore-exchanges",
		name: "Exchange Scout",
		description: "Visit the book exchange page",
		category: "EXPLORATION",
		type: "ONE_TIME",
		requiredLevel: 2,
		xpReward: 10,
		pointReward: 0,
		criteria: { type: "visit_page", page: "exchanges" },
		sortOrder: 90,
		isActive: true,
	},

	// ==================== LEVEL 3 ====================
	{
		slug: "finish-first-book",
		name: "First Conquest",
		description: "Mark a book as completed",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 3,
		xpReward: 30,
		pointReward: 0,
		criteria: { type: "complete_book", count: 1 },
		sortOrder: 100,
		isActive: true,
	},
	{
		slug: "join-club",
		name: "Club Member",
		description: "Join a book club",
		category: "SOCIAL",
		type: "ONE_TIME",
		requiredLevel: 3,
		xpReward: 20,
		pointReward: 0,
		criteria: { type: "join_club", count: 1 },
		sortOrder: 110,
		isActive: true,
	},
	{
		slug: "rate-three-books",
		name: "The Critic",
		description: "Rate at least 3 books",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 3,
		xpReward: 15,
		pointReward: 0,
		criteria: { type: "rate_book", count: 3 },
		sortOrder: 120,
		isActive: true,
	},
	{
		slug: "weekly-reading",
		name: "Weekly Reader",
		description: "Log reading progress at least 3 times this week",
		category: "READING",
		type: "WEEKLY",
		requiredLevel: 3,
		xpReward: 15,
		pointReward: 0,
		criteria: { type: "log_progress", count: 3 },
		sortOrder: 130,
		isActive: true,
	},
	{
		slug: "explore-community",
		name: "Community Explorer",
		description: "Visit the community page and browse discussions",
		category: "EXPLORATION",
		type: "ONE_TIME",
		requiredLevel: 3,
		xpReward: 10,
		pointReward: 0,
		criteria: { type: "visit_page", page: "community" },
		sortOrder: 140,
		isActive: true,
	},

	// ==================== LEVEL 4 ====================
	{
		slug: "ten-reviews",
		name: "Seasoned Critic",
		description: "Write 10 book reviews",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 4,
		xpReward: 40,
		pointReward: 0,
		criteria: { type: "write_review", count: 10 },
		sortOrder: 150,
		isActive: true,
	},
	{
		slug: "create-exchange",
		name: "Book Trader",
		description: "Create your first book exchange listing",
		category: "SOCIAL",
		type: "ONE_TIME",
		requiredLevel: 4,
		xpReward: 30,
		pointReward: 0,
		criteria: { type: "create_exchange", count: 1 },
		sortOrder: 160,
		isActive: true,
	},
	{
		slug: "five-followers",
		name: "Rising Star",
		description: "Get 5 followers",
		category: "SOCIAL",
		type: "ONE_TIME",
		requiredLevel: 4,
		xpReward: 25,
		pointReward: 0,
		criteria: { type: "gain_followers", count: 5 },
		sortOrder: 170,
		isActive: true,
	},
	{
		slug: "complete-five-books",
		name: "Bookworm",
		description: "Complete 5 books",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 4,
		xpReward: 50,
		pointReward: 0,
		criteria: { type: "complete_book", count: 5 },
		sortOrder: 180,
		isActive: true,
	},
	{
		slug: "daily-reading-streak",
		name: "Consistency King",
		description: "Read every day for a week",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 4,
		xpReward: 35,
		pointReward: 0,
		criteria: { type: "reading_streak", days: 7 },
		sortOrder: 190,
		isActive: true,
	},

	// ==================== LEVEL 5+ ADVANCED ====================
	{
		slug: "genre-master",
		name: "Genre Master",
		description: "Read books from 5 different genres",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 5,
		xpReward: 40,
		pointReward: 0,
		criteria: { type: "genres_read", count: 5 },
		sortOrder: 200,
		isActive: true,
	},
	{
		slug: "complete-exchange",
		name: "Trade Complete",
		description: "Successfully complete a book exchange",
		category: "SOCIAL",
		type: "ONE_TIME",
		requiredLevel: 5,
		xpReward: 50,
		pointReward: 0,
		criteria: { type: "complete_exchange", count: 1 },
		sortOrder: 210,
		isActive: true,
	},
	{
		slug: "twenty-books",
		name: "Library Builder",
		description: "Have 20 books in your collection",
		category: "COLLECTION",
		type: "ONE_TIME",
		requiredLevel: 5,
		xpReward: 45,
		pointReward: 0,
		criteria: { type: "collection_size", count: 20 },
		sortOrder: 220,
		isActive: true,
	},
	{
		slug: "create-reading-group",
		name: "Group Leader",
		description: "Create a reading group",
		category: "SOCIAL",
		type: "ONE_TIME",
		requiredLevel: 6,
		xpReward: 40,
		pointReward: 0,
		criteria: { type: "create_reading_group", count: 1 },
		sortOrder: 230,
		isActive: true,
	},
	{
		slug: "marathon-reader",
		name: "Marathon Reader",
		description: "Read 5 books in a single month",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 7,
		xpReward: 75,
		pointReward: 0,
		criteria: { type: "books_in_month", count: 5 },
		sortOrder: 240,
		isActive: true,
	},
	{
		slug: "fifty-books",
		name: "Grand Collector",
		description: "Have 50 books in your collection",
		category: "COLLECTION",
		type: "ONE_TIME",
		requiredLevel: 8,
		xpReward: 80,
		pointReward: 0,
		criteria: { type: "collection_size", count: 50 },
		sortOrder: 250,
		isActive: true,
	},
	{
		slug: "legendary-streak",
		name: "Legendary Dedication",
		description: "Maintain a 30-day reading streak",
		category: "READING",
		type: "ONE_TIME",
		requiredLevel: 9,
		xpReward: 100,
		pointReward: 0,
		criteria: { type: "reading_streak", days: 30 },
		sortOrder: 260,
		isActive: true,
	},
];

export async function seedMissions(options: SeedOptions): Promise<SeedResult> {
	const result = createSeedResult("missions");
	logProgress("Seeding missions...", options.verbose);

	for (const mission of MISSIONS) {
		try {
			await prisma.mission.upsert({
				where: { slug: mission.slug },
				update: {
					name: mission.name,
					description: mission.description,
					category: mission.category,
					type: mission.type,
					requiredLevel: mission.requiredLevel,
					maxLevel: mission.maxLevel,
					xpReward: mission.xpReward,
					pointReward: mission.pointReward,
					criteria: mission.criteria,
					sortOrder: mission.sortOrder,
					isActive: mission.isActive,
				},
				create: {
					slug: mission.slug,
					name: mission.name,
					description: mission.description,
					category: mission.category,
					type: mission.type,
					requiredLevel: mission.requiredLevel,
					maxLevel: mission.maxLevel,
					xpReward: mission.xpReward,
					pointReward: mission.pointReward,
					criteria: mission.criteria,
					sortOrder: mission.sortOrder,
					isActive: mission.isActive,
				},
			});

			result.created++;
			logProgress(`Created mission: ${mission.name}`, options.verbose);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			result.errors.push(
				`Failed to create mission ${mission.slug}: ${errorMessage}`
			);
		}
	}

	return result;
}
