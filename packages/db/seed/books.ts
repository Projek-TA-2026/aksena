import prisma from "../src/index";
import type { SeedOptions, SeedResult } from "./types";
import { createSeedResult, logProgress } from "./utils";

// ---------------------------------------------------------------------------
// OpenLibrary API response types
// ---------------------------------------------------------------------------

interface OLSearchDoc {
	key: string;
	title: string;
	subtitle?: string;
	author_name?: string[];
	author_key?: string[];
	first_publish_year?: number;
	cover_i?: number;
	isbn?: string[];
	number_of_pages_median?: number;
	publisher?: string[];
	language?: string[];
	subject?: string[];
	ratings_average?: number;
	ratings_count?: number;
}

interface OLSearchResponse {
	docs: OLSearchDoc[];
	numFound: number;
}

interface OLWorksResponse {
	description?: string | { type: string; value: string };
}

// ---------------------------------------------------------------------------
// Seed category configuration
// ---------------------------------------------------------------------------

interface SeedCategory {
	subject: string;
	label: string;
	limit: number;
}

const SEED_CATEGORIES: SeedCategory[] = [
	{ subject: "classic_literature", label: "Classic Literature", limit: 15 },
	{ subject: "science_fiction", label: "Science Fiction", limit: 10 },
	{ subject: "fantasy", label: "Fantasy", limit: 10 },
	{ subject: "mystery", label: "Mystery & Thriller", limit: 10 },
	{ subject: "romance", label: "Romance", limit: 8 },
	{ subject: "horror", label: "Horror", limit: 8 },
	{ subject: "history", label: "History", limit: 8 },
	{ subject: "philosophy", label: "Philosophy", limit: 8 },
	{ subject: "science", label: "Science", limit: 8 },
	{ subject: "psychology", label: "Psychology", limit: 8 },
	{ subject: "biography", label: "Biography", limit: 8 },
	{ subject: "self-help", label: "Self-Help", limit: 5 },
	{ subject: "poetry", label: "Poetry", limit: 5 },
	{ subject: "business", label: "Business", limit: 5 },
];

// ---------------------------------------------------------------------------
// Internal book representation (pre-Prisma)
// ---------------------------------------------------------------------------

interface BookSeedData {
	olid: string;
	isbn10?: string;
	isbn13?: string;
	title: string;
	subtitle?: string;
	authors: string[];
	description?: string;
	coverUrl?: string;
	publisher?: string;
	publishedYear?: number;
	pageCount?: number;
	language?: string;
	genres: string[];
	subjects: string[];
	averageRating?: number;
	ratingCount?: number;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const OPEN_LIBRARY_SEARCH_URL = "https://openlibrary.org/search.json";
const OPEN_LIBRARY_WORKS_URL = "https://openlibrary.org/works";
const COVERS_BASE_URL = "https://covers.openlibrary.org/b/id";

const USER_AGENT = "AksenaApp/1.0 (aksena@example.com)";
const RATE_LIMIT_DELAY_MS = 350;

const LANGUAGE_MAP: Record<string, string> = {
	eng: "English",
	en: "English",
	spa: "Spanish",
	es: "Spanish",
	fre: "French",
	fr: "French",
	ger: "German",
	de: "German",
	ita: "Italian",
	it: "Italian",
	por: "Portuguese",
	pt: "Portuguese",
	rus: "Russian",
	ru: "Russian",
	jpn: "Japanese",
	ja: "Japanese",
	chi: "Chinese",
	zh: "Chinese",
	kor: "Korean",
	ko: "Korean",
	ara: "Arabic",
	ar: "Arabic",
	hin: "Hindi",
	hi: "Hindi",
	ind: "Indonesian",
	id: "Indonesian",
	dut: "Dutch",
	nl: "Dutch",
	swe: "Swedish",
	sv: "Swedish",
	lat: "Latin",
	la: "Latin",
};

// Regex for filtering out classification-like subjects (starts with digit or contains colon)
const CLASSIFICATION_PATTERN = /^\d|:/;

const GENRE_KEYWORDS = new Set([
	"fiction",
	"non-fiction",
	"nonfiction",
	"science fiction",
	"fantasy",
	"mystery",
	"thriller",
	"romance",
	"horror",
	"history",
	"philosophy",
	"science",
	"psychology",
	"biography",
	"autobiography",
	"memoir",
	"self-help",
	"poetry",
	"business",
	"classic",
	"classics",
	"literary fiction",
	"historical fiction",
	"adventure",
	"drama",
	"humor",
	"satire",
	"dystopia",
	"dystopian",
	"utopia",
	"young adult",
	"children",
	"crime",
	"detective",
	"suspense",
	"war",
	"politics",
	"religion",
	"spirituality",
	"art",
	"music",
	"travel",
	"cooking",
	"health",
	"education",
	"economics",
	"sociology",
	"anthropology",
	"nature",
	"environment",
	"technology",
	"mathematics",
	"astronomy",
	"physics",
	"chemistry",
	"biology",
	"medicine",
	"law",
	"journalism",
	"essays",
	"short stories",
	"graphic novel",
	"comics",
	"manga",
	"western",
	"paranormal",
	"supernatural",
	"gothic",
	"magical realism",
	"epic",
	"tragedy",
	"comedy",
	"folklore",
	"mythology",
	"fairy tales",
	"indonesian literature",
]);

// ---------------------------------------------------------------------------
// Rate limiter
// ---------------------------------------------------------------------------

let lastRequestTime = 0;

const delay = (ms: number): Promise<void> =>
	new Promise((resolve) => setTimeout(resolve, ms));

async function rateLimitedFetch(url: string): Promise<Response> {
	const now = Date.now();
	const elapsed = now - lastRequestTime;

	if (elapsed < RATE_LIMIT_DELAY_MS) {
		await delay(RATE_LIMIT_DELAY_MS - elapsed);
	}

	lastRequestTime = Date.now();

	return fetch(url, {
		headers: { "User-Agent": USER_AGENT },
	});
}

// ---------------------------------------------------------------------------
// Language normalizer
// ---------------------------------------------------------------------------

const normalizeLanguage = (code: string | undefined): string | undefined => {
	if (!code) {
		return undefined;
	}
	return LANGUAGE_MAP[code.toLowerCase()] ?? code.toUpperCase();
};

// ---------------------------------------------------------------------------
// ISBN helpers
// ---------------------------------------------------------------------------

const extractISBN13 = (isbns: string[]): string | undefined =>
	isbns.find((isbn) => isbn.length === 13 && isbn.startsWith("978"));

const extractISBN10 = (isbns: string[]): string | undefined =>
	isbns.find((isbn) => isbn.length === 10);

// ---------------------------------------------------------------------------
// Subject / genre filtering
// ---------------------------------------------------------------------------

const filterGenres = (subjects: string[], maxCount: number): string[] => {
	const matched: string[] = [];
	for (const subject of subjects) {
		const lower = subject.toLowerCase().trim();
		if (GENRE_KEYWORDS.has(lower) && !matched.includes(subject)) {
			matched.push(subject);
			if (matched.length >= maxCount) {
				break;
			}
		}
	}
	return matched;
};

const filterSubjects = (subjects: string[], maxCount: number): string[] => {
	const seen = new Set<string>();
	const filtered: string[] = [];

	for (const subject of subjects) {
		const trimmed = subject.trim();
		const lower = trimmed.toLowerCase();

		// Skip overly long or useless subjects
		if (trimmed.length > 80 || trimmed.length < 2) {
			continue;
		}
		// Skip subjects that look like classifications (contain colons or numbers)
		if (CLASSIFICATION_PATTERN.test(trimmed)) {
			continue;
		}

		if (!seen.has(lower)) {
			seen.add(lower);
			filtered.push(trimmed);
			if (filtered.length >= maxCount) {
				break;
			}
		}
	}

	return filtered;
};

// ---------------------------------------------------------------------------
// OpenLibrary API: Search by subject
// ---------------------------------------------------------------------------

const SEARCH_FIELDS = [
	"key",
	"title",
	"author_name",
	"author_key",
	"first_publish_year",
	"cover_i",
	"subject",
	"isbn",
	"number_of_pages_median",
	"publisher",
	"language",
	"subtitle",
	"ratings_average",
	"ratings_count",
].join(",");

async function searchBySubject(
	subject: string,
	limit: number
): Promise<OLSearchDoc[]> {
	const url = `${OPEN_LIBRARY_SEARCH_URL}?subject=${encodeURIComponent(subject)}&fields=${SEARCH_FIELDS}&limit=${limit}&lang=en`;

	const response = await rateLimitedFetch(url);

	if (!response.ok) {
		return [];
	}

	const data = (await response.json()) as OLSearchResponse;
	return data.docs ?? [];
}

// ---------------------------------------------------------------------------
// OpenLibrary API: Fetch description from Works API
// ---------------------------------------------------------------------------

async function fetchDescription(olid: string): Promise<string | undefined> {
	const url = `${OPEN_LIBRARY_WORKS_URL}/${olid}.json`;
	const response = await rateLimitedFetch(url);

	if (!response.ok) {
		return undefined;
	}

	const data = (await response.json()) as OLWorksResponse;

	if (!data.description) {
		return undefined;
	}

	if (typeof data.description === "string") {
		return data.description;
	}

	return data.description.value;
}

// ---------------------------------------------------------------------------
// Transform search doc → BookSeedData
// ---------------------------------------------------------------------------

const extractOlid = (key: string): string => {
	// key comes as "/works/OL45804W" — strip the prefix
	const parts = key.split("/");
	return parts.at(-1) ?? key;
};

const buildCoverUrl = (coverId: number | undefined): string | undefined => {
	if (!coverId) {
		return undefined;
	}
	return `${COVERS_BASE_URL}/${coverId}-L.jpg`;
};

const mapSearchDocToSeedData = (doc: OLSearchDoc): BookSeedData => {
	const olid = extractOlid(doc.key);
	const isbns = doc.isbn ?? [];
	const subjects = doc.subject ?? [];

	return {
		olid,
		isbn13: extractISBN13(isbns),
		isbn10: extractISBN10(isbns),
		title: doc.title,
		subtitle: doc.subtitle,
		authors: doc.author_name ?? [],
		coverUrl: buildCoverUrl(doc.cover_i),
		publisher: doc.publisher?.[0],
		publishedYear: doc.first_publish_year,
		pageCount: doc.number_of_pages_median,
		language: normalizeLanguage(doc.language?.[0]),
		genres: filterGenres(subjects, 5),
		subjects: filterSubjects(subjects, 10),
		averageRating: doc.ratings_average,
		ratingCount: doc.ratings_count,
	};
};

// ---------------------------------------------------------------------------
// Deduplication
// ---------------------------------------------------------------------------

interface DeduplicationState {
	seenOlids: Set<string>;
	seenIsbns: Set<string>;
	seenTitles: Set<string>;
}

const createDeduplicationState = (): DeduplicationState => ({
	seenOlids: new Set(),
	seenIsbns: new Set(),
	seenTitles: new Set(),
});

const isDuplicate = (
	book: BookSeedData,
	state: DeduplicationState
): boolean => {
	const titleKey = book.title.toLowerCase().trim();

	if (state.seenOlids.has(book.olid)) {
		return true;
	}
	if (book.isbn13 && state.seenIsbns.has(book.isbn13)) {
		return true;
	}
	if (book.isbn10 && state.seenIsbns.has(book.isbn10)) {
		return true;
	}
	if (state.seenTitles.has(titleKey)) {
		return true;
	}

	return false;
};

const markAsSeen = (book: BookSeedData, state: DeduplicationState): void => {
	state.seenOlids.add(book.olid);
	if (book.isbn13) {
		state.seenIsbns.add(book.isbn13);
	}
	if (book.isbn10) {
		state.seenIsbns.add(book.isbn10);
	}
	state.seenTitles.add(book.title.toLowerCase().trim());
};

// ---------------------------------------------------------------------------
// Collect books from all categories
// ---------------------------------------------------------------------------

async function collectBooksFromCategories(
	verbose?: boolean
): Promise<BookSeedData[]> {
	const books: BookSeedData[] = [];
	const dedupState = createDeduplicationState();

	for (const category of SEED_CATEGORIES) {
		logProgress(
			`Searching OpenLibrary for "${category.label}" (limit: ${category.limit})...`,
			verbose
		);

		try {
			const docs = await searchBySubject(category.subject, category.limit);

			let addedCount = 0;

			for (const doc of docs) {
				// Skip docs without a valid key
				if (!(doc.key && doc.title)) {
					continue;
				}

				const bookData = mapSearchDocToSeedData(doc);

				// Skip books without any authors
				if (bookData.authors.length === 0) {
					continue;
				}

				if (isDuplicate(bookData, dedupState)) {
					continue;
				}

				markAsSeen(bookData, dedupState);
				books.push(bookData);
				addedCount++;
			}

			logProgress(
				`  Found ${docs.length} results, added ${addedCount} unique books from "${category.label}"`,
				verbose
			);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			logProgress(
				`  Failed to search "${category.label}": ${message}`,
				verbose
			);
		}
	}

	return books;
}

// ---------------------------------------------------------------------------
// Enrich books with descriptions from Works API
// ---------------------------------------------------------------------------

async function enrichWithDescriptions(
	books: BookSeedData[],
	verbose?: boolean
): Promise<void> {
	logProgress(
		`Enriching ${books.length} books with descriptions from Works API...`,
		verbose
	);

	let enriched = 0;
	let failed = 0;

	for (const book of books) {
		try {
			const description = await fetchDescription(book.olid);

			if (description) {
				book.description = description;
				enriched++;
			}
		} catch {
			failed++;
		}

		// Log progress every 25 books
		if ((enriched + failed) % 25 === 0) {
			logProgress(
				`  Description progress: ${enriched} enriched, ${failed} failed of ${books.length}`,
				verbose
			);
		}
	}

	logProgress(
		`  Descriptions complete: ${enriched} enriched, ${failed} failed`,
		verbose
	);
}

// ---------------------------------------------------------------------------
// Persist books to database
// ---------------------------------------------------------------------------

async function persistBooks(
	books: BookSeedData[],
	result: SeedResult,
	verbose?: boolean
): Promise<void> {
	logProgress(`Persisting ${books.length} books to database...`, verbose);

	for (const book of books) {
		try {
			// Check for existing book by OLID, ISBN, or title
			const whereConditions: Record<string, string>[] = [];

			if (book.olid) {
				whereConditions.push({ olid: book.olid });
			}
			if (book.isbn13) {
				whereConditions.push({ isbn13: book.isbn13 });
			}
			if (book.isbn10) {
				whereConditions.push({ isbn10: book.isbn10 });
			}

			if (whereConditions.length > 0) {
				const existing = await prisma.book.findFirst({
					where: { OR: whereConditions },
				});

				if (existing) {
					result.skipped++;
					logProgress(`  Skipped (already exists): "${book.title}"`, verbose);
					continue;
				}
			}

			await prisma.book.create({
				data: {
					olid: book.olid,
					isbn10: book.isbn10,
					isbn13: book.isbn13,
					title: book.title,
					subtitle: book.subtitle,
					authors: book.authors,
					description: book.description,
					coverUrl: book.coverUrl,
					publisher: book.publisher,
					publishedYear: book.publishedYear,
					pageCount: book.pageCount,
					language: book.language,
					genres: book.genres,
					subjects: book.subjects,
					averageRating: book.averageRating,
					ratingCount: book.ratingCount ?? 0,
				},
			});

			result.created++;
			logProgress(`  Created: "${book.title}"`, verbose);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			result.errors.push(`Failed to create "${book.title}": ${message}`);
		}
	}
}

// ---------------------------------------------------------------------------
// Main seed function
// ---------------------------------------------------------------------------

export async function seedBooks(options: SeedOptions): Promise<SeedResult> {
	const result = createSeedResult("books");
	logProgress("Seeding books from OpenLibrary...", options.verbose);

	// Step 1: Search across all categories and collect unique books
	const books = await collectBooksFromCategories(options.verbose);
	logProgress(
		`Collected ${books.length} unique books across ${SEED_CATEGORIES.length} categories`,
		options.verbose
	);

	if (books.length === 0) {
		logProgress(
			"No books found from OpenLibrary. Check network connectivity.",
			options.verbose
		);
		return result;
	}

	// Step 2: Enrich each book with a description from the Works API
	await enrichWithDescriptions(books, options.verbose);

	// Step 3: Persist all books to the database
	await persistBooks(books, result, options.verbose);

	logProgress(
		`Book seeding complete: ${result.created} created, ${result.skipped} skipped, ${result.errors.length} errors`,
		options.verbose
	);

	return result;
}
