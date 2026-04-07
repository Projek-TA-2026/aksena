import prisma from "../src/index";
import type { SeedOptions, SeedResult } from "./types";
import {
	createSeedResult,
	logProgress,
	randomElement,
	randomElements,
} from "./utils";

interface ClubData {
	name: string;
	description: string;
	image?: string;
	isPrivate: boolean;
	category: string;
	location?: string;
	slug: string;
}

interface ReadingGroupData {
	name: string;
	description?: string;
	startDate: Date;
	endDate?: Date;
	status: "ACTIVE" | "COMPLETED" | "CANCELLED";
}

interface PostData {
	title?: string;
	content: string;
}

const GENRE_CLUBS: ClubData[] = [
	{
		name: "Fiksi Fantasi Indonesia",
		description:
			"Komunitas pecinta novel fantasi Indonesia. Diskusi tentang dunia magis, karakter epik, dan petualangan yang tak terlupakan. Mari bersama menjelajahi negeri khayalan!",
		category: "Fiksi",
		slug: "fiksi-fantasi-indonesia",
		isPrivate: false,
	},
	{
		name: "Mystery & Thriller Club",
		description:
			"Untuk pecinta teka-teki dan ketegangan. Diskusi novel misteri, thriller, dan detective fiction dari berbagai penulis lokal dan internasional.",
		category: "Mystery",
		slug: "mystery-thriller-club",
		isPrivate: false,
	},
	{
		name: "Romance Readers ID",
		description:
			"Tempat berkumpul para penggemar novel romance. Dari sweet romance hingga steamy scenes, dari konflik keluarga hingga second chance love.",
		category: "Romance",
		slug: "romance-readers-id",
		isPrivate: false,
	},
	{
		name: "Sci-Fi Nusantara",
		description:
			"Menjelajahi dunia fiksi ilmiah dan futuristik. Diskusi tentang space opera, cyberpunk, dystopia, dan eksplorasi teknologi masa depan.",
		category: "Sci-Fi",
		slug: "sci-fi-nusantara",
		isPrivate: false,
	},
	{
		name: "Non-Fiksi Circle",
		description:
			"Komunitas pembaca buku non-fiksi. Sejarah, biografi, self-help, sains populer, dan pengetahuan yang memperkaya hidup.",
		category: "Non-Fiksi",
		slug: "non-fiksi-circle",
		isPrivate: false,
	},
	{
		name: "Sastra Klasik",
		description:
			"Mengapresiasi karya sastra klasik Indonesia dan dunia. Dari Sitti Nurbaya hingga Pride and Prejudice, mari menikmati keindahan sastra abadi.",
		category: "Sastra",
		slug: "sastra-klasik",
		isPrivate: false,
	},
];

const AGE_CLUBS: ClubData[] = [
	{
		name: "Young Readers Indonesia",
		description:
			"Komunitas untuk pembaca muda usia 15-25 tahun. Diskusi Young Adult, coming-of-age stories, dan buku-buku yang relevan dengan generasi muda.",
		category: "Young Adult",
		slug: "young-readers-indonesia",
		isPrivate: false,
	},
	{
		name: "Profesional Book Club",
		description:
			"Untuk para profesional usia 25-45 tahun yang ingin mengembangkan diri melalui membaca. Fokus pada buku pengembangan karir, kepemimpinan, dan work-life balance.",
		category: "Professional",
		slug: "profesional-book-club",
		isPrivate: false,
	},
	{
		name: "Senior Reading Circle",
		description:
			"Komunitas pembaca dewasa usia 45+. Berbagi pengalaman hidup melalui literatur dan diskusi mendalam tentang kehidupan.",
		category: "Senior",
		slug: "senior-reading-circle",
		isPrivate: false,
	},
];

const PROFESSIONAL_CLUBS: ClubData[] = [
	{
		name: "Tech Books Indonesia",
		description:
			"Komunitas pembaca buku teknologi dan programming. Dari Clean Code hingga System Design, mari tingkatkan skill teknis bersama.",
		category: "Technology",
		slug: "tech-books-indonesia",
		isPrivate: false,
	},
	{
		name: "Business & Finance Readers",
		description:
			"Diskusi buku bisnis, keuangan, dan investasi. Belajar dari para ahli dan membangun mindset entrepreneur yang solid.",
		category: "Business",
		slug: "business-finance-readers",
		isPrivate: false,
	},
	{
		name: "Academic Circle",
		description:
			"Tempat diskusi akademik dan riset. Untuk mahasiswa, peneliti, dan siapa saja yang tertarik dengan pengetahuan mendalam.",
		category: "Academic",
		slug: "academic-circle",
		isPrivate: false,
	},
];

const REGIONAL_CLUBS: ClubData[] = [
	{
		name: "Jakarta Book Club",
		description:
			"Komunitas pembaca Jakarta dan sekitarnya. Meetup offline, book swap, dan diskusi buku bareng warga Jabodetabek.",
		category: "Regional",
		location: "Jakarta",
		slug: "jakarta-book-club",
		isPrivate: false,
	},
	{
		name: "Bandung Reading Community",
		description:
			"Para pembaca di Bandung berkumpul di sini. Dari Cihampelas hingga Dago, mari membangun komunitas literasi Bandung.",
		category: "Regional",
		location: "Bandung",
		slug: "bandung-reading-community",
		isPrivate: false,
	},
	{
		name: "Surabaya Book Lovers",
		description:
			"Komunitas pecinta buku Surabaya dan Jawa Timur. Diskusi, review, dan berbagi rekomendasi buku bareng.",
		category: "Regional",
		location: "Surabaya",
		slug: "surabaya-book-lovers",
		isPrivate: false,
	},
	{
		name: "Yogyakarta Literasi",
		description:
			"Kota pelajar, kota literasi. Komunitas pembaca Yogyakarta yang aktif dalam kegiatan literasi dan diskusi buku.",
		category: "Regional",
		location: "Yogyakarta",
		slug: "yogyakarta-literasi",
		isPrivate: false,
	},
];

const ALL_CLUBS: ClubData[] = [
	...GENRE_CLUBS,
	...AGE_CLUBS,
	...PROFESSIONAL_CLUBS,
	...REGIONAL_CLUBS,
];

const READING_GROUPS: ReadingGroupData[] = [
	{
		name: "Laskar Pelangi Reading Group",
		description:
			"Membaca dan mendiskusikan karya monumental Andrea Hirata tentang perjuangan anak Belitung meraih mimpi.",
		startDate: new Date(Date.now()),
		status: "ACTIVE",
	},
	{
		name: "Bumi Manusia Discussion",
		description:
			"Menyelami dunia Tetralogi Buru Pramoedya Ananta Toer. Diskusi mendalam tentang kolonialisme dan perjuangan.",
		startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
		status: "ACTIVE",
	},
	{
		name: "Atomic Habits Study Group",
		description:
			"Belajar membangun kebiasaan baik dan menghilangkan kebiasaan buruk bersama James Clear.",
		startDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
		endDate: new Date(Date.now() + 27 * 24 * 60 * 60 * 1000),
		status: "ACTIVE",
	},
	{
		name: "Filosofi Teras Reading Circle",
		description:
			"Menjelajahi filsafat Stoa dan penerapannya dalam kehidupan modern Indonesia bersama Henry Manampiring.",
		startDate: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000),
		status: "ACTIVE",
	},
	{
		name: "1984 Orwell Discussion",
		description:
			"Membahas klasik distopia George Orwell yang semakin relevan di era digital. Big Brother is watching you.",
		startDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
		endDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
		status: "ACTIVE",
	},
	{
		name: "Sapiens Reading Journey",
		description:
			"Perjalanan melintasi sejarah umat manusia bersama Yuval Noah Harari. Dari Homo erectus hingga Homo deus.",
		startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
		status: "ACTIVE",
	},
	{
		name: "The Alchemist Seekers",
		description:
			"Menemukan Personal Legend kita bersama Santiago. Perjalanan spiritual yang menginspirasi.",
		startDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
		endDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
		status: "COMPLETED",
	},
	{
		name: "Clean Code Book Club",
		description:
			"Belajar menulis kode yang bersih, terbaca, dan maintainable bersama Robert C. Martin.",
		startDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
		status: "ACTIVE",
	},
];

const SAMPLE_POSTS: PostData[] = [
	{
		title: "Selamat Datang di Komunitas!",
		content:
			"Halo semua! Selamat datang di klub kami. Mari berkenalan dan ceritakan buku apa yang sedang kamu baca. Jangan lupa untuk follow thread ini agar tidak ketinggalan diskusi seru!",
	},
	{
		title: "Rekomendasi Buku Minggu Ini",
		content:
			"Hari ini saya mau share rekomendasi buku yang baru selesai saya baca. Ceritanya sangat menyentuh dan bikin saya ngerasa relate banget dengan karakter utamanya. Ada yang sudah baca juga?",
	},
	{
		title: "Diskusi: Apa yang membuat buku bagus?",
		content:
			"Saya penasaran, menurut kalian apa sih yang membuat sebuah buku itu 'bagus'? Plot yang menarik? Karakter yang berkembang? Atau gaya penulisan yang indah? Share pendapatmu di kolom komentar!",
	},
	{
		title: "Progress Membaca Bulan Ini",
		content:
			"Alhamdulillah bulan ini berhasil menyelesaikan 4 buku! Target tahun ini 24 buku, sekarang sudah 8 buku. Gimana dengan kalian? Ada yang mau sharing progress?",
	},
	{
		title: "Tips Membaca Lebih Banyak",
		content:
			"Beberapa tips yang membantu saya membaca lebih banyak:\n\n1. Selalu bawa buku kemana-mana\n2. Baca 30 menit sebelum tidur\n3. Kurangi screen time\n4. Join reading challenge\n\nAda tips lain dari kalian?",
	},
	{
		title: "Event Bulan Ini: Reading Sprint!",
		content:
			"Yuk ikutan reading sprint akhir bulan ini! Target: baca sebanyak mungkin selama 24 jam. Kita akan live discussion di grup setiap 4 jam. Siap-siap snack dan bukunya!",
	},
	{
		title: "Book Review: Novel Terbaru Penulis Lokal",
		content:
			"Baru selesai baca novel terbaru dari penulis favorit. Tidak mengecewakan sama sekali! Karakternya kompleks, plot twist-nya unexpected, dan ending-nya satisfying. Rating: 4.5/5 bintang.",
	},
	{
		title: "Perkenalan Member Baru",
		content:
			"Halo semuanya, saya member baru di sini. Suka banget baca novel fantasi dan mystery. Sedang mencari rekomendasi buku untuk dibaca selanjutnya. Ada suggestion?",
	},
	{
		title: "Pertanyaan: E-book vs Fisik?",
		content:
			"Saya lagi bingung mau mulai koleksi e-book atau tetap fisik. Menurut kalian lebih enak mana? Dari sisi harga, praktis, dan pengalaman membaca. Mohon masukannya!",
	},
	{
		title: "Quote Hari Ini",
		content:
			'"A reader lives a thousand lives before he dies. The man who never reads lives only one." - George R.R. Martin\n\nQuote favorit saya yang selalu menginspirasi untuk terus membaca. Bagaimana dengan kalian? Share quote favoritmu!',
	},
];

interface ClubInfo {
	id: string;
	slug: string;
	name: string;
}

async function createClubWithMembers(
	clubData: ClubData,
	ownerId: string,
	users: { id: string }[]
): Promise<ClubInfo | null> {
	const existingClub = await prisma.club.findUnique({
		where: { slug: clubData.slug },
	});

	if (existingClub) {
		return {
			id: existingClub.id,
			slug: existingClub.slug ?? clubData.slug,
			name: existingClub.name,
		};
	}

	const club = await prisma.club.create({
		data: {
			name: clubData.name,
			description: clubData.description,
			image: clubData.image,
			ownerId,
			isPrivate: clubData.isPrivate,
			category: clubData.category,
			location: clubData.location,
			slug: clubData.slug,
			memberCount: 1,
		},
	});

	await prisma.clubMember.create({
		data: {
			clubId: club.id,
			userId: ownerId,
			role: "OWNER",
		},
	});

	const potentialMembers = users.filter((u) => u.id !== ownerId);
	const selectedMembers = randomElements(
		potentialMembers,
		Math.min(5, potentialMembers.length)
	);

	for (const member of selectedMembers) {
		await prisma.clubMember.create({
			data: {
				clubId: club.id,
				userId: member.id,
				role: "MEMBER",
			},
		});
	}

	await prisma.club.update({
		where: { id: club.id },
		data: { memberCount: 1 + selectedMembers.length },
	});

	return {
		id: club.id,
		slug: club.slug ?? clubData.slug,
		name: club.name,
	};
}

async function seedClubs(
	users: { id: string; name: string }[],
	result: SeedResult,
	verbose?: boolean
): Promise<ClubInfo[]> {
	const createdClubs: ClubInfo[] = [];

	for (const [index, clubData] of ALL_CLUBS.entries()) {
		const ownerIndex = index % users.length;
		const owner = users[ownerIndex];
		if (!owner) {
			result.errors.push(`No owner found for club at index ${index}`);
			continue;
		}

		try {
			const club = await createClubWithMembers(clubData, owner.id, users);
			if (club) {
				createdClubs.push(club);
				result.created++;
				logProgress(`Created club: ${clubData.name}`, verbose);
			} else {
				result.skipped++;
				logProgress(`Club ${clubData.name} already exists, skipping`, verbose);
			}
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			result.errors.push(
				`Failed to create club ${clubData.name}: ${errorMessage}`
			);
		}
	}

	return createdClubs;
}

async function seedReadingGroups(
	users: { id: string }[],
	books: { id: string }[],
	result: SeedResult,
	verbose?: boolean
): Promise<void> {
	for (const groupData of READING_GROUPS) {
		try {
			const existingGroup = await prisma.readingGroup.findFirst({
				where: { name: groupData.name },
			});

			if (existingGroup) {
				result.skipped++;
				logProgress(
					`Reading group ${groupData.name} already exists, skipping`,
					verbose
				);
				continue;
			}

			if (books.length === 0) {
				result.skipped++;
				logProgress(
					`Skipping reading group ${groupData.name}: no books available`,
					verbose
				);
				continue;
			}

			const bookId = randomElement(books).id;
			const group = await prisma.readingGroup.create({
				data: {
					name: groupData.name,
					description: groupData.description,
					bookId,
					startDate: groupData.startDate,
					endDate: groupData.endDate,
					status: groupData.status,
				},
			});

			const selectedMembers = randomElements(users, Math.min(6, users.length));
			for (const member of selectedMembers) {
				await prisma.readingGroupMember.create({
					data: {
						groupId: group.id,
						userId: member.id,
						progressPercent: Math.random() * 100,
					},
				});
			}

			result.created++;
			logProgress(`Created reading group: ${groupData.name}`, verbose);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			result.errors.push(
				`Failed to create reading group ${groupData.name}: ${errorMessage}`
			);
		}
	}
}

async function seedPosts(
	users: { id: string }[],
	clubs: ClubInfo[],
	result: SeedResult,
	verbose?: boolean
): Promise<void> {
	for (const postData of SAMPLE_POSTS) {
		const author = randomElement(users);
		const club = clubs.length > 0 ? randomElement(clubs) : null;

		try {
			const existingPost = await prisma.post.findFirst({
				where: {
					authorId: author.id,
					title: postData.title,
				},
			});

			if (existingPost) {
				result.skipped++;
				continue;
			}

			await prisma.post.create({
				data: {
					title: postData.title,
					content: postData.content,
					authorId: author.id,
					clubId: club?.id ?? null,
				},
			});

			if (club) {
				await prisma.club.update({
					where: { id: club.id },
					data: { postCount: { increment: 1 } },
				});
			}

			result.created++;
			logProgress(`Created post: ${postData.title ?? "Untitled"}`, verbose);
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : String(error);
			result.errors.push(`Failed to create post: ${errorMessage}`);
		}
	}
}

export async function seedCommunity(options: SeedOptions): Promise<SeedResult> {
	const result = createSeedResult("community");
	logProgress("Seeding community data...", options.verbose);

	const users = await prisma.user.findMany({
		where: { isBanned: false },
		select: { id: true, name: true },
	});

	if (users.length === 0) {
		result.errors.push("No users found. Run user seed first.");
		return result;
	}

	logProgress(`Found ${users.length} users`, options.verbose);

	const createdClubs = await seedClubs(users, result, options.verbose);

	logProgress(
		`Created ${createdClubs.length} clubs, creating reading groups...`,
		options.verbose
	);

	const books = await prisma.book.findMany({
		select: { id: true },
		take: 20,
	});

	await seedReadingGroups(users, books, result, options.verbose);

	logProgress("Creating sample posts...", options.verbose);

	await seedPosts(users, createdClubs, result, options.verbose);

	return result;
}
