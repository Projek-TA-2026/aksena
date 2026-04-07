import type { Metadata } from "next";
import { headers } from "next/headers";
import z from "zod";

import { EbookReader } from "@/components/reader/ebook-reader";
import type { ReaderPageProps } from "@/components/reader/reader-page.types";

export const metadata: Metadata = {
	title: "Reader",
};

interface EBookPageData {
	id: string;
	title: string;
	author: string;
	fileType: "EPUB" | "PDF";
	fileUrl: string;
	currentPage?: number;
}

type ReaderErrorVariant =
	| "not-found"
	| "forbidden"
	| "auth-required"
	| "unexpected";

class ReaderFetchError extends Error {
	readonly variant: ReaderErrorVariant;

	constructor(variant: ReaderErrorVariant, message: string) {
		super(message);
		this.name = "ReaderFetchError";
		this.variant = variant;
	}
}

const EBookPageDataSchema = z.object({
	id: z.string(),
	title: z.string(),
	author: z.string(),
	fileType: z.enum(["EPUB", "PDF"]),
	fileUrl: z.string().min(1),
	currentPage: z.number().min(0).optional(),
});

function extractErrorMessage(payload: unknown): string | null {
	if (typeof payload !== "object" || payload === null) {
		return null;
	}

	const raw = payload as {
		message?: unknown;
		error?: { message?: unknown };
	};

	if (typeof raw.message === "string") {
		return raw.message;
	}

	if (typeof raw.error?.message === "string") {
		return raw.error.message;
	}

	return null;
}

function createReaderFetchError(
	status: number,
	payload: unknown
): ReaderFetchError {
	const message = extractErrorMessage(payload);

	if (status === 404) {
		return new ReaderFetchError("not-found", message ?? "E-book not found");
	}

	if (status === 401) {
		return new ReaderFetchError(
			"auth-required",
			message ?? "Sign in to read this e-book"
		);
	}

	if (status === 403) {
		return new ReaderFetchError(
			"forbidden",
			message ?? "You do not have access to this e-book"
		);
	}

	return new ReaderFetchError(
		"unexpected",
		message ?? "Failed to fetch e-book"
	);
}

async function getEbookData(id: string): Promise<EBookPageData> {
	const serverUrl =
		process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:3000";
	const requestHeaders = await headers();
	const cookie = requestHeaders.get("cookie");
	const res = await fetch(`${serverUrl}/rpc/ebook.get`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(cookie ? { cookie } : {}),
		},
		body: JSON.stringify({ input: { id } }),
		cache: "no-store",
	});

	const payload: unknown = await res.json().catch(() => {
		return null;
	});

	if (!res.ok) {
		throw createReaderFetchError(res.status, payload);
	}

	const parsed = EBookPageDataSchema.safeParse(payload);
	if (!parsed.success) {
		throw new Error("Invalid e-book response");
	}

	return parsed.data;
}

function ReaderErrorState({ variant }: { variant: ReaderErrorVariant }) {
	const stateByVariant: Record<
		ReaderErrorVariant,
		{ title: string; description: string }
	> = {
		"not-found": {
			title: "E-book not found",
			description: "The requested e-book could not be loaded.",
		},
		forbidden: {
			title: "Access denied",
			description: "You do not have access to this e-book.",
		},
		"auth-required": {
			title: "Sign in required",
			description: "Sign in to read this e-book.",
		},
		unexpected: {
			title: "Unable to load e-book",
			description: "Something went wrong while loading the reader.",
		},
	};

	const state = stateByVariant[variant];

	return (
		<div className="flex h-svh flex-col items-center justify-center gap-4 text-center">
			<p className="font-medium text-lg">{state.title}</p>
			<p className="text-muted-foreground text-sm">{state.description}</p>
		</div>
	);
}

export default async function ReaderPage({ params }: ReaderPageProps) {
	const { id } = await params;

	try {
		const ebook = await getEbookData(id);
		return <EbookReader ebook={ebook} initialPage={ebook.currentPage} />;
	} catch (error) {
		if (error instanceof ReaderFetchError) {
			return <ReaderErrorState variant={error.variant} />;
		}

		return <ReaderErrorState variant="unexpected" />;
	}
}
