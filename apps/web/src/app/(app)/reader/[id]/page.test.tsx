import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { fetchMock, headersMock } = vi.hoisted(() => {
	return {
		fetchMock: vi.fn(),
		headersMock: vi.fn(() => new Headers({ cookie: "session=1" })),
	};
});

vi.mock("next/headers", () => ({
	headers: headersMock,
}));

vi.mock("@/components/reader/ebook-reader", () => ({
	EbookReader: ({
		ebook,
		initialPage,
	}: {
		ebook: { title: string };
		initialPage?: number;
	}) => {
		return (
			<div data-testid="ebook-reader">
				{ebook.title}:{initialPage ?? 1}
			</div>
		);
	},
}));

import ReaderPage from "./page";

describe("Reader page", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.unstubAllGlobals();
		headersMock.mockReturnValue(new Headers({ cookie: "session=1" }));
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("shows a not-found state when the ebook is missing", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			status: 404,
			json: async () => ({ message: "E-book not found" }),
		});

		const element = await ReaderPage({
			params: Promise.resolve({ id: "ebook-missing" }),
		});

		render(element);

		expect(screen.getByText("E-book not found")).toBeInTheDocument();
		expect(
			screen.getByText("The requested e-book could not be loaded.")
		).toBeInTheDocument();
	});

	it("shows an access-denied state when the ebook is forbidden", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			status: 403,
			json: async () => ({ message: "You do not have access to this e-book" }),
		});

		const element = await ReaderPage({
			params: Promise.resolve({ id: "ebook-forbidden" }),
		});

		render(element);

		expect(screen.getByText("Access denied")).toBeInTheDocument();
		expect(
			screen.getByText("You do not have access to this e-book.")
		).toBeInTheDocument();
	});

	it("shows a sign-in state when the backend returns unauthorized", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			status: 401,
			json: async () => ({ message: "Sign in to read this e-book" }),
		});

		const element = await ReaderPage({
			params: Promise.resolve({ id: "ebook-private" }),
		});

		render(element);

		expect(screen.getByText("Sign in required")).toBeInTheDocument();
		expect(
			screen.getByText("Sign in to read this e-book.")
		).toBeInTheDocument();
	});

	it("renders the ebook reader when the response is valid", async () => {
		fetchMock.mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: async () => ({
				id: "ebook-1",
				title: "Reader Book",
				author: "Author",
				fileType: "EPUB",
				fileUrl: "https://example.com/reader.epub",
				currentPage: 42,
			}),
		});

		const element = await ReaderPage({
			params: Promise.resolve({ id: "ebook-1" }),
		});

		render(element);

		expect(screen.getByTestId("ebook-reader")).toHaveTextContent(
			"Reader Book:42"
		);
		expect(fetchMock).toHaveBeenCalledWith(
			"http://localhost:3000/rpc/ebook.get",
			expect.objectContaining({
				method: "POST",
				headers: expect.objectContaining({
					cookie: "session=1",
				}),
			})
		);
	});
});
