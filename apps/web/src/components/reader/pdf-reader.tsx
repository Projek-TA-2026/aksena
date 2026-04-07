"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { GlobalWorkerOptions, getDocument, version } from "pdfjs-dist";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReaderState, ReaderTheme } from "./reader-types";

const THEME_BG: Record<ReaderTheme, string> = {
	light: "#ffffff",
	dark: "#1a1a1a",
	sepia: "#f4ecd8",
};

const PDF_SCALE = 1.5;

if (typeof window !== "undefined") {
	GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${version}/pdf.worker.min.mjs`;
}

interface PdfReaderProps {
	url: string;
	initialPage: number;
	onStateChange: (state: Partial<ReaderState>) => void;
	onBookmark: (cfi: string) => void;
	fontSize: number;
	theme: ReaderTheme;
	onNavigate: (handlers: {
		next: () => void;
		prev: () => void;
		goToPage: (page: number) => void;
		toggleBookmark: () => void;
	}) => void;
}

export function PdfReader({
	url,
	initialPage,
	onStateChange,
	onBookmark,
	theme,
	onNavigate,
}: PdfReaderProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const docRef = useRef<PDFDocumentProxy | null>(null);
	const currentPageRef = useRef(initialPage || 1);
	const totalPagesRef = useRef(0);
	const [isRendering, setIsRendering] = useState(false);

	const renderPage = useCallback(
		async (pageNum: number) => {
			const doc = docRef.current;
			const canvas = canvasRef.current;
			if (!(doc && canvas)) {
				return;
			}

			setIsRendering(true);
			try {
				const page = await doc.getPage(pageNum);
				const viewport = page.getViewport({ scale: PDF_SCALE });
				const ctx = canvas.getContext("2d");
				if (!ctx) {
					return;
				}

				canvas.height = viewport.height;
				canvas.width = viewport.width;

				await page.render({ canvas, canvasContext: ctx, viewport }).promise;

				currentPageRef.current = pageNum;
				onStateChange({
					currentPage: pageNum,
					totalPages: doc.numPages,
					progress: Math.round((pageNum / doc.numPages) * 100),
				});
			} finally {
				setIsRendering(false);
			}
		},
		[onStateChange]
	);

	useEffect(() => {
		const loadPdf = async () => {
			const doc = await getDocument(url).promise;
			docRef.current = doc;
			totalPagesRef.current = doc.numPages;
			onStateChange({ totalPages: doc.numPages });
			renderPage(initialPage || 1);
		};

		loadPdf();

		return () => {
			docRef.current?.destroy();
			docRef.current = null;
		};
	}, [url, initialPage, onStateChange, renderPage]);

	useEffect(() => {
		if (containerRef.current) {
			containerRef.current.style.backgroundColor = THEME_BG[theme];
		}
	}, [theme]);

	const goNext = useCallback(() => {
		const next = currentPageRef.current + 1;
		if (next <= totalPagesRef.current) {
			renderPage(next);
		}
	}, [renderPage]);

	const goPrev = useCallback(() => {
		const prev = currentPageRef.current - 1;
		if (prev >= 1) {
			renderPage(prev);
		}
	}, [renderPage]);

	const goToPage = useCallback(
		(page: number) => {
			if (page >= 1 && page <= totalPagesRef.current) {
				renderPage(page);
			}
		},
		[renderPage]
	);

	const toggleBookmark = useCallback(() => {
		onBookmark(String(currentPageRef.current));
	}, [onBookmark]);

	useEffect(() => {
		onNavigate({ next: goNext, prev: goPrev, goToPage, toggleBookmark });
	}, [goNext, goPrev, goToPage, toggleBookmark, onNavigate]);

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "ArrowRight" || e.key === "ArrowDown") {
				goNext();
			} else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
				goPrev();
			} else if (e.key === "b" && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				toggleBookmark();
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [goNext, goPrev, toggleBookmark]);

	return (
		<div
			className="flex h-full w-full items-center justify-center overflow-auto"
			ref={containerRef}
		>
			<canvas
				className="max-h-full max-w-full shadow-lg"
				ref={canvasRef}
				style={{
					opacity: isRendering ? 0.7 : 1,
					transition: "opacity 200ms",
				}}
			/>
		</div>
	);
}
