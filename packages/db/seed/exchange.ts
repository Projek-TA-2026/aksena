import prisma from "../src/index";
import type { SeedOptions, SeedResult } from "./types";
import { createSeedResult, logProgress, randomElement } from "./utils";

const CITIES: Record<string, { latitude: number; longitude: number }> = {
	Jakarta: { latitude: -6.2088, longitude: 106.8456 },
	Bandung: { latitude: -6.9175, longitude: 107.6191 },
	Surabaya: { latitude: -7.2575, longitude: 112.7521 },
	Yogyakarta: { latitude: -7.7956, longitude: 110.3695 },
	Medan: { latitude: 3.5952, longitude: 98.6722 },
	Semarang: { latitude: -6.9666, longitude: 110.4196 },
	Malang: { latitude: -7.9797, longitude: 112.6304 },
};

interface ExchangeListingData {
	type: "DONATION" | "EXCHANGE" | "BOTH";
	status: "PENDING" | "ACTIVE" | "RESERVED" | "COMPLETED";
	title: string;
	description?: string;
	condition: "LIKE_NEW" | "VERY_GOOD" | "GOOD" | "ACCEPTABLE";
	isFree: boolean;
	pointsPrice?: number;
	location: string;
	bookTitle: string;
	bookAuthor: string;
	notes?: string;
}

const EXCHANGE_LISTINGS: ExchangeListingData[] = [
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "Laskar Pelangi - Andrea Hirata (Donasi)",
		description:
			"Buku kondisi sangat bagus, sudah dibaca sekali. Mau didonasikan ke yang membutuhkan.",
		condition: "LIKE_NEW",
		isFree: true,
		location: "Jakarta",
		bookTitle: "Laskar Pelangi",
		bookAuthor: "Andrea Hirata",
		notes:
			"Pickup di daerah Kemang atau bisa kirim via kurir dengan ongkir ditanggung penerima.",
	},
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "Bumi Manusia - Pramoedya Ananta Toer",
		description:
			"Novel klasik karya Pramoedya. Kondisi masih bagus dengan sedikit lipatan di cover.",
		condition: "GOOD",
		isFree: true,
		location: "Bandung",
		bookTitle: "Bumi Manusia",
		bookAuthor: "Pramoedya Ananta Toer",
		notes: "Bisa pickup di Dago atau Braga.",
	},
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "Filosofi Teras - Henry Manampiring",
		description:
			"Buku self-improvement populer. Kondisi sangat bagus seperti baru.",
		condition: "VERY_GOOD",
		isFree: true,
		location: "Surabaya",
		bookTitle: "Filosofi Teras",
		bookAuthor: "Henry Manampiring",
	},
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "Atomic Habits - James Clear",
		description:
			"Bestseller internasional tentang membangun kebiasaan. Kondisi sangat bagus.",
		condition: "LIKE_NEW",
		isFree: true,
		location: "Yogyakarta",
		bookTitle: "Atomic Habits",
		bookAuthor: "James Clear",
		notes: "Versi terjemahan bahasa Indonesia.",
	},
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "The Alchemist - Paulo Coelho",
		description: "Novel inspiratif karya Paulo Coelho. Kondisi standar.",
		condition: "GOOD",
		isFree: true,
		location: "Medan",
		bookTitle: "The Alchemist",
		bookAuthor: "Paulo Coelho",
	},
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "Sapiens - Yuval Noah Harari",
		description:
			"Buku sejarah umat manusia yang sangat populer. Kondisi sangat bagus.",
		condition: "VERY_GOOD",
		isFree: true,
		location: "Semarang",
		bookTitle: "Sapiens",
		bookAuthor: "Yuval Noah Harari",
	},
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "Clean Code - Robert C. Martin",
		description:
			"Buku wajib untuk programmer. Kondisi standar dengan catatan di beberapa halaman.",
		condition: "GOOD",
		isFree: true,
		location: "Jakarta",
		bookTitle: "Clean Code",
		bookAuthor: "Robert C. Martin",
		notes: "Ada highlight dan catatan di beberapa halaman.",
	},
	{
		type: "DONATION",
		status: "ACTIVE",
		title: "Pulang - Tere Liye",
		description: "Novel terbaru Tere Liye. Kondisi sangat bagus seperti baru.",
		condition: "LIKE_NEW",
		isFree: true,
		location: "Malang",
		bookTitle: "Pulang",
		bookAuthor: "Tere Liye",
	},
	{
		type: "EXCHANGE",
		status: "ACTIVE",
		title: "1984 - George Orwell",
		description: "Novel distopia klasik. Mencari tukar dengan buku fiksi lain.",
		condition: "GOOD",
		isFree: false,
		pointsPrice: 50,
		location: "Jakarta",
		bookTitle: "1984",
		bookAuthor: "George Orwell",
	},
	{
		type: "EXCHANGE",
		status: "ACTIVE",
		title: "The Great Gatsby - F. Scott Fitzgerald",
		description: "Klasik sastra Amerika. Kondisi sangat bagus.",
		condition: "VERY_GOOD",
		isFree: false,
		pointsPrice: 30,
		location: "Bandung",
		bookTitle: "The Great Gatsby",
		bookAuthor: "F. Scott Fitzgerald",
	},
	{
		type: "EXCHANGE",
		status: "ACTIVE",
		title: "To Kill a Mockingbird - Harper Lee",
		description: "Novel klasik Pulitzer winner. Kondisi standar.",
		condition: "GOOD",
		isFree: false,
		pointsPrice: 25,
		location: "Surabaya",
		bookTitle: "To Kill a Mockingbird",
		bookAuthor: "Harper Lee",
	},
	{
		type: "EXCHANGE",
		status: "ACTIVE",
		title: "Pride and Prejudice - Jane Austen",
		description: "Novel romansa klasik. Kondisi sangat bagus.",
		condition: "LIKE_NEW",
		isFree: false,
		pointsPrice: 40,
		location: "Yogyakarta",
		bookTitle: "Pride and Prejudice",
		bookAuthor: "Jane Austen",
	},
	{
		type: "EXCHANGE",
		status: "ACTIVE",
		title: "The Catcher in the Rye - J.D. Salinger",
		description: "Novel coming-of-age klasik. Kondisi standar.",
		condition: "GOOD",
		isFree: false,
		pointsPrice: 20,
		location: "Medan",
		bookTitle: "The Catcher in the Rye",
		bookAuthor: "J.D. Salinger",
	},
	{
		type: "EXCHANGE",
		status: "ACTIVE",
		title: "Brave New World - Aldous Huxley",
		description: "Novel distopia klasik. Kondisi sangat bagus.",
		condition: "VERY_GOOD",
		isFree: false,
		pointsPrice: 35,
		location: "Semarang",
		bookTitle: "Brave New World",
		bookAuthor: "Aldous Huxley",
	},
	{
		type: "EXCHANGE",
		status: "ACTIVE",
		title: "The Hobbit - J.R.R. Tolkien",
		description:
			"Prequel Lord of the Rings. Kondisi sangat bagus, edisi hardcover.",
		condition: "LIKE_NEW",
		isFree: false,
		pointsPrice: 60,
		location: "Jakarta",
		bookTitle: "The Hobbit",
		bookAuthor: "J.R.R. Tolkien",
		notes: "Edisi hardcover dengan ilustrasi.",
	},
	{
		type: "BOTH",
		status: "ACTIVE",
		title: "Dilan 1990 - Pidi Baiq",
		description:
			"Novel populer remaja Indonesia. Bisa didonasikan atau ditukar dengan poin.",
		condition: "GOOD",
		isFree: false,
		pointsPrice: 15,
		location: "Bandung",
		bookTitle: "Dilan 1990",
		bookAuthor: "Pidi Baiq",
	},
	{
		type: "BOTH",
		status: "ACTIVE",
		title: "Negeri 5 Menara - Ahmad Fuadi",
		description:
			"Novel inspiratif tentang pesantren. Kondisi sangat bagus, bisa donasi atau tukar.",
		condition: "VERY_GOOD",
		isFree: false,
		pointsPrice: 25,
		location: "Surabaya",
		bookTitle: "Negeri 5 Menara",
		bookAuthor: "Ahmad Fuadi",
	},
	{
		type: "BOTH",
		status: "ACTIVE",
		title: "Perahu Kertas - Dee Lestari",
		description:
			"Novel romantis karya Dee Lestari. Kondisi sangat bagus, fleksibel untuk donasi atau tukar.",
		condition: "LIKE_NEW",
		isFree: false,
		pointsPrice: 20,
		location: "Yogyakarta",
		bookTitle: "Perahu Kertas",
		bookAuthor: "Dee Lestari",
	},
	{
		type: "BOTH",
		status: "ACTIVE",
		title: "Ronggeng Dukuh Paruk - Ahmad Tohari",
		description:
			"Novel sastra Indonesia klasik. Kondisi standar, terbuka untuk donasi atau pertukaran.",
		condition: "GOOD",
		isFree: false,
		pointsPrice: 18,
		location: "Medan",
		bookTitle: "Ronggeng Dukuh Paruk",
		bookAuthor: "Ahmad Tohari",
	},
	{
		type: "BOTH",
		status: "ACTIVE",
		title: "Cantik Itu Luka - Eka Kurniawan",
		description:
			"Novel pemenang penghargaan sastra. Kondisi sangat bagus, bisa donasi atau tukar.",
		condition: "VERY_GOOD",
		isFree: false,
		pointsPrice: 30,
		location: "Semarang",
		bookTitle: "Cantik Itu Luka",
		bookAuthor: "Eka Kurniawan",
	},
];

const REQUEST_MESSAGES = [
	"Saya tertarik dengan buku ini. Bisa minta informasi lebih lanjut?",
	"Lagi cari buku ini untuk koleksi saya. Masih tersedia?",
	"Buku ini sangat cocok untuk adik saya. Apakah masih available?",
	"Sudah lama ingin membaca buku ini. Semoga masih ada.",
	"Tertarik untuk tukar. Bisa diskusi lebih lanjut?",
];

async function createExchangeListing(
	listing: ExchangeListingData,
	ownerId: string,
	index: number
): Promise<{ exchangeId: string } | null> {
	const cityCoords = CITIES[listing.location];
	if (!cityCoords) {
		return null;
	}

	const exchange = await prisma.exchange.create({
		data: {
			id: `exchange_${index + 1}_${Date.now()}`,
			ownerId,
			type: listing.type,
			status: listing.status,
			title: listing.title,
			description: listing.description,
			condition: listing.condition,
			isFree: listing.isFree,
			pointsPrice: listing.pointsPrice,
			location: listing.location,
			latitude: cityCoords.latitude,
			longitude: cityCoords.longitude,
			showExactLocation: false,
			notes: listing.notes,
			imageUrls: [],
			viewsCount: Math.floor(Math.random() * 100) + 10,
			requestCount: 0,
		},
	});

	await prisma.exchangeBook.create({
		data: {
			id: `exchange_book_${index + 1}_${Date.now()}`,
			exchangeId: exchange.id,
			title: listing.bookTitle,
			author: listing.bookAuthor,
		},
	});

	return { exchangeId: exchange.id };
}

async function createExchangeRequests(
	exchanges: { id: string; ownerId: string; title: string }[],
	users: { id: string; name: string }[],
	result: SeedResult,
	verbose?: boolean
): Promise<void> {
	const requestUsers = users.filter((u) => !u.id.startsWith("user_1_"));

	for (const exchange of exchanges.slice(0, 10)) {
		const potentialRequesters = requestUsers.filter(
			(u) => u.id !== exchange.ownerId
		);
		if (potentialRequesters.length === 0) {
			continue;
		}

		const requester = randomElement(potentialRequesters);
		const message = randomElement(REQUEST_MESSAGES);

		try {
			await prisma.exchangeRequest.create({
				data: {
					id: `request_${exchange.id}_${Date.now()}`,
					exchangeId: exchange.id,
					requesterId: requester.id,
					message,
					status: "PENDING",
				},
			});

			await prisma.exchange.update({
				where: { id: exchange.id },
				data: { requestCount: { increment: 1 } },
			});

			result.created++;
			logProgress(`Created request for: ${exchange.title}`, verbose);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			result.errors.push(
				`Failed to create request for ${exchange.title}: ${errorMessage}`
			);
		}
	}
}

export async function seedExchange(options: SeedOptions): Promise<SeedResult> {
	const result = createSeedResult("exchange");
	logProgress("Seeding exchange listings...", options.verbose);

	const users = await prisma.user.findMany({
		where: { isBanned: false },
		select: { id: true, name: true },
	});

	if (users.length === 0) {
		result.errors.push("No users found. Run seedUsers first.");
		return result;
	}

	const existingExchanges = await prisma.exchange.findMany({
		select: { title: true },
	});
	const existingTitles = new Set(existingExchanges.map((e) => e.title));

	for (let i = 0; i < EXCHANGE_LISTINGS.length; i++) {
		const listing = EXCHANGE_LISTINGS[i];
		if (!listing) {
			result.errors.push(`Listing at index ${i} is undefined`);
			continue;
		}

		if (existingTitles.has(listing.title)) {
			result.skipped++;
			logProgress(
				`Exchange "${listing.title}" already exists, skipping`,
				options.verbose
			);
			continue;
		}

		const owner = users[i % users.length];
		if (!owner) {
			result.errors.push(`No owner found for listing ${listing.title}`);
			continue;
		}

		try {
			await createExchangeListing(listing, owner.id, i);
			result.created++;
			logProgress(`Created exchange: ${listing.title}`, options.verbose);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			result.errors.push(
				`Failed to create exchange ${listing.title}: ${errorMessage}`
			);
		}
	}

	const createdExchanges = await prisma.exchange.findMany({
		where: { status: "ACTIVE" },
		select: { id: true, ownerId: true, title: true },
	});

	await createExchangeRequests(
		createdExchanges,
		users,
		result,
		options.verbose
	);

	return result;
}
