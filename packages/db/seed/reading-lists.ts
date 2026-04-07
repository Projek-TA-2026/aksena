import prisma from "../src/index";
import type { SeedOptions, SeedResult } from "./types";
import {
	createSeedResult,
	logProgress,
	randomDate,
	randomElement,
	randomElements,
	randomInt,
} from "./utils";

const STATUS_WEIGHTS = {
	WANT_TO_READ: 0.4,
	READING: 0.2,
	COMPLETED: 0.35,
	DROPPED: 0.05,
};

const SAMPLE_REVIEWS = [
	"Buku yang sangat menginspirasi. Karakter utama sangat relatable dan cerahnya ending bikin senang.",
	"Penulis suka banget membangun tension. Twist di akhir gak kerasa sama sekali!",
	"Untuk novel pertama, ini sudah sangat bagus. Ada beberapa bagian yang agak drag, tapi overall worth it.",
	"Konsepnya menarik, tapi eksekusinya kurang konsisten. Endingnya juga terasa terburu-buru.",
	"Salah satu buku terbaik yang pernah saya baca. Sangat mengubah cara pandang saya tentang hidup.",
	"Alur ceritanya smooth banget, gak kerasa udah abis 300 halaman. Highly recommended!",
	"Karakter-karakternya berkembang dengan natural. Dialognya juga enak dibaca.",
	"Awalnya agak lambat, tapi setelah babak kedua gak bisa berhenti baca. Endingnya satisfying.",
	"Bahasanya indah, puitis, tapi tetap mudah dipahami. Salah satu favorit saya tahun ini.",
	"Twist-nya predictable sih, tapi tetap enjoyable. Cocok untuk light reading.",
	"Depth karakternya kurang, tapi world-building-nya amazing. Semoga sequelnya lebih baik.",
	"Buku wajib baca untuk semua umur. Pesan moralnya tersampaikan dengan baik tanpa terasa menggurui.",
];

const SAMPLE_NOTES = [
	"Recommended sama teman kantoran",
	"Beli di Gramedia sale",
	"Buku favorit tahun ini",
	"Must read!",
	"Lupa naruh di mana dulu, baru ketemu",
	"Udah lama pengen baca",
	"Dapat recommendation dari booktok",
	"Buku paling mahal yang pernah saya beli haha",
	"Birthday gift dari sahabat",
	"Re-read untuk kedua kalinya",
];

type UserBookStatus = "WANT_TO_READ" | "READING" | "COMPLETED" | "DROPPED";

function getWeightedStatus(): UserBookStatus {
	const random = Math.random();
	let cumulative = 0;

	for (const [status, weight] of Object.entries(STATUS_WEIGHTS)) {
		cumulative += weight;
		if (random <= cumulative) {
			return status as UserBookStatus;
		}
	}

	return "WANT_TO_READ";
}

function randomRating(): number {
	const ratings = [3.5, 4.0, 4.5, 5.0];
	return randomElement(ratings);
}

function randomBoolean(probability = 0.5): boolean {
	return Math.random() < probability;
}

interface BookData {
	id: string;
	pageCount: number | null;
}

interface UserBookDates {
	addedAt: Date;
	startedAt: Date | null;
	finishedAt: Date | null;
}

function calculateDates(status: UserBookStatus, now: Date): UserBookDates {
	const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
	const addedAt = randomDate(oneYearAgo, now);
	let startedAt: Date | null = null;
	let finishedAt: Date | null = null;

	if (status === "READING" || status === "COMPLETED") {
		startedAt = randomDate(addedAt, now);
	}

	if (status === "COMPLETED" && startedAt) {
		finishedAt = randomDate(startedAt, now);
	}

	return { addedAt, startedAt, finishedAt };
}

async function createReadingProgress(
	userBookId: string,
	totalPages: number,
	isCompleted: boolean,
	startedAt: Date | null,
	finishedAt: Date | null,
	now: Date
): Promise<void> {
	const normalizedTotalPages = Math.max(1, totalPages);
	const currentPage = isCompleted
		? normalizedTotalPages
		: randomInt(1, Math.max(1, normalizedTotalPages - 10));
	const percentage = isCompleted
		? 100
		: Math.round((currentPage / normalizedTotalPages) * 100);
	const lastReadAt = isCompleted
		? (finishedAt ?? now)
		: randomDate(startedAt ?? now, now);
	const sessionCount = isCompleted ? randomInt(5, 20) : randomInt(1, 10);
	const totalReadingTime = isCompleted
		? randomInt(300, 2000)
		: randomInt(30, 600);

	await prisma.readingProgress.create({
		data: {
			userBook: {
				connect: {
					id: userBookId,
				},
			},
			currentPage,
			totalPages: normalizedTotalPages,
			percentage,
			lastReadAt,
			sessionCount,
			totalReadingTime,
		},
	});
}

async function createBookRatingIfEligible(
	userId: string,
	bookId: string,
	verbose?: boolean
): Promise<void> {
	if (!randomBoolean(0.7)) {
		return;
	}

	const rating = randomRating();
	const hasReview = randomBoolean(0.6);
	const review = hasReview ? randomElement(SAMPLE_REVIEWS) : null;
	const hasSpoilers = review ? randomBoolean(0.2) : false;

	await prisma.bookRating.create({
		data: {
			userId,
			bookId,
			rating,
			review,
			hasSpoilers,
		},
	});

	logProgress(`Created BookRating for user ${userId}: ${rating}/5`, verbose);
}

async function processBookForUser(
	userId: string,
	book: BookData,
	now: Date,
	result: SeedResult,
	verbose?: boolean
): Promise<void> {
	const existingUserBook = await prisma.userBook.findUnique({
		where: {
			userId_bookId: {
				userId,
				bookId: book.id,
			},
		},
	});

	if (existingUserBook) {
		result.skipped++;
		return;
	}

	const status = getWeightedStatus();
	const isFavorite = randomBoolean(0.15);
	const hasNotes = randomBoolean(0.3);
	const notes = hasNotes ? randomElement(SAMPLE_NOTES) : null;
	const { addedAt, startedAt, finishedAt } = calculateDates(status, now);
	const totalPages =
		book.pageCount && book.pageCount > 0 ? book.pageCount : randomInt(200, 500);

	const userBook = await prisma.userBook.create({
		data: {
			userId,
			bookId: book.id,
			status,
			isFavorite,
			notes,
			addedAt,
			startedAt,
			finishedAt,
		},
	});

	result.created++;
	logProgress(
		`Created UserBook for user ${userId} with status ${status}`,
		verbose
	);

	if (status === "READING") {
		await createReadingProgress(
			userBook.id,
			totalPages,
			false,
			startedAt,
			null,
			now
		);
		logProgress(`Created ReadingProgress for user ${userId}`, verbose);
	}

	if (status === "COMPLETED") {
		await createReadingProgress(
			userBook.id,
			totalPages,
			true,
			startedAt,
			finishedAt,
			now
		);
		logProgress(
			`Created ReadingProgress (completed) for user ${userId}`,
			verbose
		);
		await createBookRatingIfEligible(userId, book.id, verbose);
	}
}

export async function seedReadingLists(
	options: SeedOptions
): Promise<SeedResult> {
	const result = createSeedResult("readingLists");
	logProgress("Seeding reading lists...", options.verbose);

	try {
		const users = await prisma.user.findMany({
			where: {
				isBanned: false,
			},
			select: { id: true },
		});

		if (users.length === 0) {
			result.errors.push("No non-banned users found. Run users seed first.");
			return result;
		}

		const books = await prisma.book.findMany({
			select: { id: true, pageCount: true },
		});

		if (books.length === 0) {
			result.errors.push("No books found. Run books seed first.");
			return result;
		}

		logProgress(
			`Found ${users.length} users and ${books.length} books`,
			options.verbose
		);

		const now = new Date();

		for (const user of users) {
			const bookCount = randomInt(5, 15);
			const selectedBooks = randomElements(books, bookCount);

			for (const book of selectedBooks) {
				if (book) {
					await processBookForUser(user.id, book, now, result, options.verbose);
				}
			}
		}

		logProgress(
			`Finished seeding reading lists. Created: ${result.created}, Skipped: ${result.skipped}`,
			options.verbose
		);
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		result.errors.push(`Failed to seed reading lists: ${errorMessage}`);
	}

	return result;
}
