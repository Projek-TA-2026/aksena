import { access, rm } from "node:fs/promises";
import path from "node:path";
import prisma from "@aksena/db";
import {
	extractCloudinaryPublicIdFromUrl,
	resolveExchangeImagePublicIds,
	uploadExchangeImageFromFile,
} from "../services/cloudinary";

interface MigrationFlags {
	apply: boolean;
	deleteLocalFiles: boolean;
	help: boolean;
	limit: number | null;
}

interface MigrationSummary {
	cloudinaryPublicIdsRecovered: number;
	exchangesNeedingMigration: number;
	exchangesScanned: number;
	exchangesUpdated: number;
	localFilesDeleted: number;
	localImagesDiscovered: number;
	localImagesFailed: number;
	localImagesMissing: number;
	localImagesPlanned: number;
	localImagesUploaded: number;
}

const LEGACY_UPLOAD_PATH_PREFIX = "/uploads/exchanges/";
const LEGACY_UPLOAD_FILE_NAME_PATTERN = /^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/;
const LEGACY_UPLOAD_DIRECTORY = path.resolve(
	import.meta.dirname,
	"../../../../apps/server/uploads/exchanges"
);

function printUsage(): void {
	console.log(`
Usage: bun run packages/api/src/scripts/migrate-exchange-images-to-cloudinary.ts [options]

Options:
  --apply                 Perform migration writes (default is dry-run)
  --delete-local-files    Remove migrated local files after successful upload
  --limit <n>             Process only the first n exchange records
  --help                  Show this help message
`);
}

function parsePositiveInteger(raw: string, optionName: string): number {
	const parsed = Number.parseInt(raw, 10);
	if (!Number.isInteger(parsed) || parsed <= 0) {
		throw new Error(`${optionName} must be a positive integer`);
	}

	return parsed;
}

function parseFlags(argv: string[]): MigrationFlags {
	let apply = false;
	let deleteLocalFiles = false;
	let help = false;
	let limit: number | null = null;

	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (typeof arg !== "string") {
			continue;
		}

		if (arg === "--apply") {
			apply = true;
			continue;
		}

		if (arg === "--delete-local-files") {
			deleteLocalFiles = true;
			continue;
		}

		if (arg === "--help") {
			help = true;
			continue;
		}

		if (arg === "--limit") {
			const nextValue = argv[index + 1];
			if (!nextValue) {
				throw new Error("--limit requires a value");
			}
			limit = parsePositiveInteger(nextValue, "--limit");
			index += 1;
			continue;
		}

		if (arg.startsWith("--limit=")) {
			limit = parsePositiveInteger(arg.slice("--limit=".length), "--limit");
			continue;
		}

		if (arg === "--dry-run") {
			apply = false;
			continue;
		}

		throw new Error(`Unknown option: ${arg}`);
	}

	if (!apply && deleteLocalFiles) {
		throw new Error("--delete-local-files can only be used with --apply");
	}

	return {
		apply,
		deleteLocalFiles,
		help,
		limit,
	};
}

function toErrorMessage(error: unknown): string {
	if (error instanceof Error) {
		return error.message;
	}

	if (typeof error === "object" && error !== null) {
		const message = (error as { message?: unknown }).message;
		if (typeof message === "string") {
			return message;
		}
	}

	return "Unknown error";
}

function resolveLegacyUploadFileName(assetUrl: string): string | null {
	let pathname = "";

	if (assetUrl.startsWith("/")) {
		pathname = assetUrl;
	} else {
		try {
			pathname = new URL(assetUrl).pathname;
		} catch {
			return null;
		}
	}

	if (!pathname.startsWith(LEGACY_UPLOAD_PATH_PREFIX)) {
		return null;
	}

	let decodedPathname = pathname;
	try {
		decodedPathname = decodeURIComponent(pathname);
	} catch {
		return null;
	}

	const fileName = decodedPathname.slice(LEGACY_UPLOAD_PATH_PREFIX.length);
	if (!LEGACY_UPLOAD_FILE_NAME_PATTERN.test(fileName)) {
		return null;
	}

	return fileName;
}

function resolveLegacyUploadFilePath(fileName: string): string {
	const absolutePath = path.resolve(LEGACY_UPLOAD_DIRECTORY, fileName);
	const uploadsBasePath = `${LEGACY_UPLOAD_DIRECTORY}${path.sep}`;

	if (
		absolutePath !== LEGACY_UPLOAD_DIRECTORY &&
		!absolutePath.startsWith(uploadsBasePath)
	) {
		throw new Error("Invalid legacy upload file path");
	}

	return absolutePath;
}

function areArraysEqual(left: string[], right: string[]): boolean {
	if (left.length !== right.length) {
		return false;
	}

	for (let index = 0; index < left.length; index += 1) {
		if (left[index] !== right[index]) {
			return false;
		}
	}

	return true;
}

async function fileExists(filePath: string): Promise<boolean> {
	try {
		await access(filePath);
		return true;
	} catch {
		return false;
	}
}

interface ExchangeRecord {
	id: string;
	title: string;
	imagePublicIds: string[];
	imageUrls: string[];
}

interface ProcessImageUrlInput {
	exchangeId: string;
	flags: MigrationFlags;
	imageUrl: string;
	nextImageUrls: string[];
	nextPublicIdSet: Set<string>;
	summary: MigrationSummary;
}

interface MigratedExchangeImages {
	normalizedExistingPublicIds: string[];
	nextImagePublicIds: string[];
	nextImageUrls: string[];
}

function normalizePublicIds(imagePublicIds: string[]): string[] {
	return imagePublicIds
		.map((imagePublicId) => imagePublicId.trim())
		.filter((imagePublicId) => imagePublicId.length > 0);
}

function addCloudinaryPublicIdFromUrl({
	imageUrl,
	nextImageUrls,
	nextPublicIdSet,
	summary,
}: Pick<
	ProcessImageUrlInput,
	"imageUrl" | "nextImageUrls" | "nextPublicIdSet" | "summary"
>): boolean {
	const parsedCloudinaryPublicId = extractCloudinaryPublicIdFromUrl(imageUrl);

	if (!parsedCloudinaryPublicId) {
		return false;
	}

	if (!nextPublicIdSet.has(parsedCloudinaryPublicId)) {
		nextPublicIdSet.add(parsedCloudinaryPublicId);
		summary.cloudinaryPublicIdsRecovered += 1;
	}

	nextImageUrls.push(imageUrl);
	return true;
}

async function processLegacyImageUrl({
	exchangeId,
	flags,
	imageUrl,
	nextImageUrls,
	nextPublicIdSet,
	summary,
}: ProcessImageUrlInput): Promise<boolean> {
	const localFileName = resolveLegacyUploadFileName(imageUrl);
	if (!localFileName) {
		return false;
	}

	summary.localImagesDiscovered += 1;
	const localFilePath = resolveLegacyUploadFilePath(localFileName);

	if (!(await fileExists(localFilePath))) {
		summary.localImagesMissing += 1;
		nextImageUrls.push(imageUrl);
		console.warn(
			`[migration][${exchangeId}] Missing local file ${localFileName}; leaving URL unchanged`
		);
		return true;
	}

	if (!flags.apply) {
		summary.localImagesPlanned += 1;
		nextImageUrls.push(imageUrl);
		return true;
	}

	try {
		const uploaded = await uploadExchangeImageFromFile({
			filePath: localFilePath,
			sourceFileName: localFileName,
		});

		nextImageUrls.push(uploaded.url);
		nextPublicIdSet.add(uploaded.publicId);
		summary.localImagesUploaded += 1;

		if (flags.deleteLocalFiles) {
			await rm(localFilePath, { force: true });
			summary.localFilesDeleted += 1;
		}
	} catch (error) {
		summary.localImagesFailed += 1;
		nextImageUrls.push(imageUrl);
		console.error(
			`[migration][${exchangeId}] Failed to migrate ${localFileName}: ${toErrorMessage(error)}`
		);
	}

	return true;
}

async function processImageUrl(input: ProcessImageUrlInput): Promise<void> {
	if (
		addCloudinaryPublicIdFromUrl({
			imageUrl: input.imageUrl,
			nextImageUrls: input.nextImageUrls,
			nextPublicIdSet: input.nextPublicIdSet,
			summary: input.summary,
		})
	) {
		return;
	}

	if (await processLegacyImageUrl(input)) {
		return;
	}

	input.nextImageUrls.push(input.imageUrl);
}

async function buildMigratedExchangeImages({
	exchange,
	flags,
	summary,
}: {
	exchange: ExchangeRecord;
	flags: MigrationFlags;
	summary: MigrationSummary;
}): Promise<MigratedExchangeImages> {
	const normalizedExistingPublicIds = normalizePublicIds(
		exchange.imagePublicIds
	);
	const nextPublicIdSet = new Set<string>(normalizedExistingPublicIds);
	const nextImageUrls: string[] = [];

	for (const imageUrl of exchange.imageUrls) {
		await processImageUrl({
			exchangeId: exchange.id,
			flags,
			imageUrl,
			nextImageUrls,
			nextPublicIdSet,
			summary,
		});
	}

	const nextImagePublicIds = resolveExchangeImagePublicIds({
		imagePublicIds: [...nextPublicIdSet],
		imageUrls: nextImageUrls,
	});

	return {
		normalizedExistingPublicIds,
		nextImagePublicIds,
		nextImageUrls,
	};
}

function getExchangeImageDiff({
	exchange,
	normalizedExistingPublicIds,
	nextImagePublicIds,
	nextImageUrls,
}: {
	exchange: ExchangeRecord;
	normalizedExistingPublicIds: string[];
	nextImagePublicIds: string[];
	nextImageUrls: string[];
}): { imagePublicIdsChanged: boolean; imageUrlsChanged: boolean } {
	return {
		imageUrlsChanged: !areArraysEqual(exchange.imageUrls, nextImageUrls),
		imagePublicIdsChanged: !areArraysEqual(
			normalizedExistingPublicIds,
			nextImagePublicIds
		),
	};
}

async function migrateExchangeImages(flags: MigrationFlags): Promise<void> {
	const exchanges = (await prisma.exchange.findMany({
		where: {
			imageUrls: {
				isEmpty: false,
			},
		},
		select: {
			id: true,
			title: true,
			imageUrls: true,
			imagePublicIds: true,
		},
		orderBy: {
			createdAt: "asc",
		},
		...(flags.limit ? { take: flags.limit } : {}),
	})) as ExchangeRecord[];

	const summary: MigrationSummary = {
		cloudinaryPublicIdsRecovered: 0,
		exchangesNeedingMigration: 0,
		exchangesScanned: exchanges.length,
		exchangesUpdated: 0,
		localFilesDeleted: 0,
		localImagesDiscovered: 0,
		localImagesFailed: 0,
		localImagesMissing: 0,
		localImagesPlanned: 0,
		localImagesUploaded: 0,
	};

	console.log(
		`[migration] Starting exchange image migration in ${
			flags.apply ? "apply" : "dry-run"
		} mode`
	);
	console.log(`[migration] Exchange records to scan: ${exchanges.length}`);

	for (const exchange of exchanges) {
		const { normalizedExistingPublicIds, nextImagePublicIds, nextImageUrls } =
			await buildMigratedExchangeImages({
				exchange,
				flags,
				summary,
			});

		const { imagePublicIdsChanged, imageUrlsChanged } = getExchangeImageDiff({
			exchange,
			normalizedExistingPublicIds,
			nextImagePublicIds,
			nextImageUrls,
		});
		const exchangeNeedsUpdate = imageUrlsChanged || imagePublicIdsChanged;

		if (!exchangeNeedsUpdate) {
			continue;
		}

		summary.exchangesNeedingMigration += 1;
		if (!flags.apply) {
			continue;
		}

		await prisma.exchange.update({
			where: { id: exchange.id },
			data: {
				imageUrls: nextImageUrls,
				imagePublicIds: nextImagePublicIds,
			},
		});
		summary.exchangesUpdated += 1;
		console.log(
			`[migration][${exchange.id}] Updated exchange ${JSON.stringify({
				title: exchange.title,
				urls: nextImageUrls.length,
				publicIds: nextImagePublicIds.length,
			})}`
		);
	}

	console.log("[migration] Completed exchange image migration");
	console.log(`[migration] Summary: ${JSON.stringify(summary, null, 2)}`);

	if (!flags.apply) {
		console.log(
			"[migration] Dry-run complete. Re-run with --apply to persist changes."
		);
	}
}

async function main(): Promise<void> {
	const flags = parseFlags(process.argv.slice(2));
	if (flags.help) {
		printUsage();
		return;
	}

	await migrateExchangeImages(flags);
}

main()
	.catch((error) => {
		console.error(`[migration] Failed: ${toErrorMessage(error)}`);
		process.exitCode = 1;
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
