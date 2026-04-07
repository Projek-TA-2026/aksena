import type { AppRouterClient } from "@aksena/api/routers/index";
export const SKELETON_KEYS = [
	"skeleton-1",
	"skeleton-2",
	"skeleton-3",
	"skeleton-4",
	"skeleton-5",
	"skeleton-6",
] as const;

export const TABS = [
	{ label: "Reading", value: "READING" },
	{ label: "Want to Read", value: "WANT_TO_READ" },
	{ label: "Completed", value: "COMPLETED" },
] as const;

export type ReadingTab = (typeof TABS)[number]["value"];

type ReadingListResponse = Awaited<
	ReturnType<AppRouterClient["reading"]["getReadingList"]>
>;

export type UserBook = ReadingListResponse["books"][number];
