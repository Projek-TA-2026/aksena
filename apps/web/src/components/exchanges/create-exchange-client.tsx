"use client";

import { env } from "@aksena/env/web";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
	ArrowLeft,
	ArrowRight,
	ArrowRightLeft,
	BookOpen,
	Camera,
	Check,
	Gift,
	Heart,
	Loader2,
	MapPin,
	Navigation,
	Plus,
	RefreshCw,
	Search,
	Sparkles,
	X,
	Zap,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useGeolocation } from "@/hooks";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";

const CONDITION_OPTIONS = [
	{ value: "LIKE_NEW" as const, label: "Like New", emoji: "✨" },
	{ value: "VERY_GOOD" as const, label: "Very Good", emoji: "⭐" },
	{ value: "GOOD" as const, label: "Good", emoji: "👍" },
	{ value: "ACCEPTABLE" as const, label: "Acceptable", emoji: "📖" },
];

const TYPE_OPTIONS = [
	{
		value: "DONATION" as const,
		label: "Donation",
		description: "Give away for free",
		icon: Gift,
		emoji: "🎁",
	},
	{
		value: "EXCHANGE" as const,
		label: "Exchange",
		description: "Trade for another",
		icon: ArrowRightLeft,
		emoji: "🔄",
	},
	{
		value: "BOTH" as const,
		label: "Both",
		description: "Open to either",
		icon: Heart,
		emoji: "💜",
	},
];

const DIGITS_ONLY = /^\d+$/;
const MAX_EXCHANGE_IMAGES = 4;
const MAX_EXCHANGE_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_EXCHANGE_IMAGE_TYPES = new Set([
	"image/jpeg",
	"image/png",
	"image/webp",
]);

type ExchangeImageUploadStatus = "uploading" | "uploaded" | "error";

interface ExchangeImageUploadItem {
	id: string;
	file: File;
	previewUrl: string;
	status: ExchangeImageUploadStatus;
	uploadedUrl?: string;
	uploadedPublicId?: string;
	errorMessage?: string;
}

interface SelectedBook {
	id?: string;
	title: string;
	author?: string;
}

interface ExchangeFormState {
	type: "DONATION" | "EXCHANGE" | "BOTH";
	title: string;
	description: string;
	condition: "LIKE_NEW" | "VERY_GOOD" | "GOOD" | "ACCEPTABLE";
	isFree: boolean;
	pointsPrice: string;
	location: string;
	latitude: string;
	longitude: string;
	showExactLocation: boolean;
	notes: string;
	selectedBooks: SelectedBook[];
	imageUrls: string[];
	imagePublicIds: string[];
}

interface ExchangeUploadSignatureResponse {
	apiKey: string;
	cloudName: string;
	folder: string;
	publicId: string;
	signature: string;
	timestamp: number;
	transformation: string;
	uploadPreset: string;
}

interface CloudinaryUploadResponse {
	error?: {
		message?: string;
	};
	public_id?: string;
	secure_url?: string;
}

const INITIAL_STATE: ExchangeFormState = {
	type: "EXCHANGE",
	title: "",
	description: "",
	condition: "GOOD",
	isFree: false,
	pointsPrice: "",
	location: "",
	latitude: "",
	longitude: "",
	showExactLocation: false,
	notes: "",
	selectedBooks: [],
	imageUrls: [],
	imagePublicIds: [],
};

const STEP_LABELS = ["Books", "Details", "Location", "Review"];
const STEP_ICONS = ["📚", "⚙️", "📍", "🚀"];

// ── Decorative LEGO Stud Strip ──────────────────────────────────────────────
function LegoStudStrip({
	count = 5,
	className,
}: {
	count?: number;
	className?: string;
}) {
	return (
		<div className={cn("flex items-center gap-1.5", className)}>
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="h-2.5 w-2.5 rounded-full bg-foreground/[0.06]"
					key={`stud-${i.toString()}`}
					style={{
						animation: "stud-pulse 3s ease-in-out infinite",
						animationDelay: `${i * 200}ms`,
					}}
				/>
			))}
		</div>
	);
}

// ── Step Indicator ───────────────────────────────────────────────────────────
function StepIndicator({
	currentStep,
	step,
}: {
	currentStep: number;
	step: number;
}) {
	const isCompleted = currentStep > step;
	const isCurrent = currentStep === step;

	return (
		<div className="flex flex-col items-center gap-1.5">
			<div
				className={cn(
					"flex h-11 w-11 items-center justify-center rounded-xl border-2 font-black text-sm transition-all duration-300",
					isCompleted &&
						"border-chart-4 bg-chart-4/20 text-chart-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]",
					isCurrent &&
						"scale-110 border-primary bg-primary/10 text-primary shadow-[3px_3px_0px_0px_rgba(0,0,0,0.2)]",
					!(isCompleted || isCurrent) &&
						"border-border bg-muted text-muted-foreground"
				)}
				style={
					isCurrent
						? { animation: "lego-bounce 2s ease-in-out infinite" }
						: undefined
				}
			>
				{isCompleted ? (
					<Check className="h-4 w-4" />
				) : (
					<span>{STEP_ICONS[step - 1]}</span>
				)}
			</div>
			<span
				className={cn(
					"font-black text-[10px] uppercase tracking-widest",
					isCurrent && "text-primary",
					isCompleted && "text-chart-4",
					!(isCompleted || isCurrent) && "text-muted-foreground"
				)}
			>
				{STEP_LABELS[step - 1]}
			</span>
		</div>
	);
}

function StepConnector({
	currentStep,
	step,
}: {
	currentStep: number;
	step: number;
}) {
	const isCompleted = currentStep > step;
	return (
		<div className="relative mx-1 h-1 flex-1 overflow-hidden rounded-full border border-border bg-muted">
			<div
				className={cn(
					"h-full rounded-full transition-all duration-500",
					isCompleted ? "bg-chart-4" : "w-0"
				)}
				style={{ width: isCompleted ? "100%" : "0%" }}
			/>
			{/* Segment notches for LEGO feel */}
			<div className="pointer-events-none absolute inset-0 flex">
				{Array.from({ length: 4 }).map((_, i) => (
					<div
						className="flex-1 border-foreground/10 border-r last:border-r-0"
						key={`conn-seg-${i.toString()}`}
					/>
				))}
			</div>
		</div>
	);
}

function formatBytes(bytes: number): string {
	const sizeInMb = bytes / (1024 * 1024);
	return `${sizeInMb.toFixed(1)}MB`;
}

interface ExchangeImageUploadSelection {
	nextUploads: ExchangeImageUploadItem[];
	rejectedMessages: string[];
}

function validateExchangeImageFile(selectedFile: File): string | null {
	if (!ACCEPTED_EXCHANGE_IMAGE_TYPES.has(selectedFile.type)) {
		return `${selectedFile.name}: use JPEG, PNG, or WEBP images.`;
	}

	if (selectedFile.size > MAX_EXCHANGE_IMAGE_SIZE_BYTES) {
		return `${selectedFile.name}: max ${formatBytes(MAX_EXCHANGE_IMAGE_SIZE_BYTES)}.`;
	}

	return null;
}

function createExchangeImageUploadItem(
	selectedFile: File
): ExchangeImageUploadItem {
	return {
		id: crypto.randomUUID(),
		file: selectedFile,
		previewUrl: URL.createObjectURL(selectedFile),
		status: "uploading",
	};
}

function collectExchangeImageUploads(
	selectedFiles: File[],
	availableSlots: number
): ExchangeImageUploadSelection {
	const rejectedMessages: string[] = [];
	const nextUploads: ExchangeImageUploadItem[] = [];

	for (const selectedFile of selectedFiles) {
		if (nextUploads.length >= availableSlots) {
			rejectedMessages.push(
				`Only ${MAX_EXCHANGE_IMAGES} images are allowed per listing.`
			);
			break;
		}

		const validationError = validateExchangeImageFile(selectedFile);
		if (validationError) {
			rejectedMessages.push(validationError);
			continue;
		}

		nextUploads.push(createExchangeImageUploadItem(selectedFile));
	}

	return {
		nextUploads,
		rejectedMessages,
	};
}

function BookCoverThumbnail({
	coverUrl,
	title,
}: {
	coverUrl?: string | null;
	title: string;
}) {
	if (coverUrl) {
		return (
			<Image
				alt={title}
				className="h-full w-full rounded-lg object-cover"
				height={48}
				src={coverUrl}
				width={40}
			/>
		);
	}
	return <BookOpen className="h-4 w-4 text-muted-foreground" />;
}

// ── Section Header ────────────────────────────────────────────────────────────
function StepHeader({
	emoji,
	title,
	subtitle,
}: {
	emoji: string;
	title: string;
	subtitle: string;
}) {
	return (
		<div
			className="relative overflow-hidden rounded-xl border-2 border-border bg-card p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]"
			style={{ animation: "lego-pop 0.4s ease-out both" }}
		>
			<LegoStudStrip className="absolute top-2 right-3 opacity-60" count={3} />
			<div className="flex items-center gap-3">
				<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-border bg-primary/10 text-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
					{emoji}
				</div>
				<div>
					<h2 className="font-black text-xl tracking-tight">{title}</h2>
					<p className="font-medium text-muted-foreground text-sm">
						{subtitle}
					</p>
				</div>
			</div>
		</div>
	);
}

// ── Step 1: Book Selection ────────────────────────────────────────────────────
function BookSelectionStep({
	formState,
	setFormState,
}: {
	formState: ExchangeFormState;
	setFormState: React.Dispatch<React.SetStateAction<ExchangeFormState>>;
}) {
	const [searchQuery, setSearchQuery] = useState("");
	const [manualTitle, setManualTitle] = useState("");
	const [manualAuthor, setManualAuthor] = useState("");
	const [showManual, setShowManual] = useState(false);

	const { data: searchResults, isLoading: isSearching } = useQuery(
		orpc.book.quickSearch.queryOptions({
			input: { query: searchQuery, limit: 10 },
			enabled: searchQuery.length >= 2,
		})
	);

	const { data: readingList } = useQuery(
		orpc.reading.getReadingList.queryOptions({
			input: { limit: 50 },
		})
	);

	const userBooks = readingList?.books ?? [];

	const filteredUserBooks =
		searchQuery.length >= 1
			? userBooks.filter(
					(ub) =>
						ub.book.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
						ub.book.authors.some((a) =>
							a.toLowerCase().includes(searchQuery.toLowerCase())
						)
				)
			: userBooks;

	const isBookSelected = (bookId: string) =>
		formState.selectedBooks.some((b) => b.id === bookId);

	const toggleBook = (book: {
		id: string;
		title: string;
		authors: string[];
		coverUrl?: string | null;
	}) => {
		setFormState((prev) => {
			const exists = prev.selectedBooks.find((b) => b.id === book.id);
			if (exists) {
				const updated = prev.selectedBooks.filter((b) => b.id !== book.id);
				return {
					...prev,
					selectedBooks: updated,
					title:
						updated.length > 0 ? updated.map((b) => b.title).join(", ") : "",
				};
			}
			const updated = [
				...prev.selectedBooks,
				{
					id: book.id,
					title: book.title,
					author: book.authors[0],
				},
			];
			return {
				...prev,
				selectedBooks: updated,
				title: updated.map((b) => b.title).join(", "),
			};
		});
	};

	const addManualBook = () => {
		if (!manualTitle.trim()) {
			return;
		}
		setFormState((prev) => {
			const updated = [
				...prev.selectedBooks,
				{ title: manualTitle.trim(), author: manualAuthor.trim() || undefined },
			];
			return {
				...prev,
				selectedBooks: updated,
				title: updated.map((b) => b.title).join(", "),
			};
		});
		setManualTitle("");
		setManualAuthor("");
		setShowManual(false);
	};

	const removeBook = (index: number) => {
		setFormState((prev) => {
			const updated = prev.selectedBooks.filter((_, i) => i !== index);
			return {
				...prev,
				selectedBooks: updated,
				title: updated.length > 0 ? updated.map((b) => b.title).join(", ") : "",
			};
		});
	};

	const handleManualTitleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter") {
			addManualBook();
		}
	};

	const handleManualAuthorKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter") {
			addManualBook();
		}
	};

	return (
		<div className="space-y-5">
			<StepHeader
				emoji="📚"
				subtitle="Choose books from your library or add them manually."
				title="Select Your Books"
			/>

			{/* Selected books badges */}
			{formState.selectedBooks.length > 0 && (
				<div
					className="flex flex-wrap gap-2 rounded-xl border-2 border-primary/30 bg-primary/5 p-3"
					style={{ animation: "lego-pop 0.3s ease-out both" }}
				>
					<p className="w-full font-black text-[10px] text-primary uppercase tracking-widest">
						⚡ {formState.selectedBooks.length} book
						{formState.selectedBooks.length > 1 ? "s" : ""} selected
					</p>
					{formState.selectedBooks.map((book, index) => (
						<Badge
							className="gap-1.5 rounded-lg border-2 border-primary/30 bg-primary/10 px-3 py-1.5 font-bold text-primary text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
							key={`${book.title}-${index.toString()}`}
							variant="outline"
						>
							<BookOpen className="h-3 w-3" />
							{book.title}
							{book.author && (
								<span className="font-normal text-primary/60">
									by {book.author}
								</span>
							)}
							<button
								className="ml-1 rounded-full p-0.5 hover:bg-primary/20"
								onClick={() => removeBook(index)}
								type="button"
							>
								<X className="h-3 w-3" />
							</button>
						</Badge>
					))}
				</div>
			)}

			{/* Search input */}
			<div className="relative">
				<Search className="absolute inset-y-0 left-3 my-auto h-4 w-4 text-muted-foreground" />
				<Input
					className="rounded-xl border-2 border-border bg-card pl-9 font-medium shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] focus:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
					onChange={(e) => setSearchQuery(e.target.value)}
					placeholder="Search your library or all books..."
					value={searchQuery}
				/>
			</div>

			{/* Global search results */}
			{searchQuery.length >= 2 && searchResults && searchResults.length > 0 && (
				<div
					className="space-y-2"
					style={{ animation: "brick-stagger 0.3s ease-out both" }}
				>
					<h3 className="flex items-center gap-1.5 font-black text-muted-foreground text-xs uppercase tracking-widest">
						<Sparkles className="h-3 w-3 text-accent" />
						All Books
					</h3>
					<div className="grid gap-2">
						{searchResults.map((book, i) => (
							<button
								className={cn(
									"flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all duration-200",
									isBookSelected(book.id)
										? "-translate-x-0.5 -translate-y-0.5 border-primary bg-primary/10 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]"
										: "border-border bg-card shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
								)}
								key={book.id}
								onClick={() => toggleBook(book)}
								style={{
									animation: "brick-stagger 0.3s ease-out both",
									animationDelay: `${i * 40}ms`,
								}}
								type="button"
							>
								<div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-border bg-muted">
									<BookCoverThumbnail
										coverUrl={book.coverUrl}
										title={book.title}
									/>
								</div>
								<div className="min-w-0 flex-1">
									<p className="truncate font-extrabold text-sm">
										{book.title}
									</p>
									<p className="truncate font-medium text-muted-foreground text-xs">
										{book.authors.join(", ")}
									</p>
								</div>
								{isBookSelected(book.id) && (
									<div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-chart-4 bg-chart-4/20">
										<Check className="h-3 w-3 text-chart-4" />
									</div>
								)}
							</button>
						))}
					</div>
				</div>
			)}

			{/* Searching spinner */}
			{searchQuery.length >= 2 && isSearching && (
				<div className="flex items-center justify-center gap-2 py-8">
					<div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
					<span className="font-bold text-muted-foreground text-sm">
						Searching...
					</span>
				</div>
			)}

			{/* User library */}
			{searchQuery.length < 2 && userBooks.length > 0 && (
				<div
					className="space-y-2"
					style={{ animation: "brick-stagger 0.4s ease-out 0.1s both" }}
				>
					<h3 className="flex items-center gap-1.5 font-black text-muted-foreground text-xs uppercase tracking-widest">
						<BookOpen className="h-3 w-3 text-primary" />
						Your Library
					</h3>
					<div className="grid gap-2">
						{filteredUserBooks.map((ub, i) => (
							<button
								className={cn(
									"flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all duration-200",
									isBookSelected(ub.bookId)
										? "-translate-x-0.5 -translate-y-0.5 border-primary bg-primary/10 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]"
										: "border-border bg-card shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
								)}
								key={ub.bookId}
								onClick={() =>
									toggleBook({
										id: ub.bookId,
										title: ub.book.title,
										authors: ub.book.authors,
										coverUrl: ub.book.coverUrl,
									})
								}
								style={{
									animation: "brick-stagger 0.3s ease-out both",
									animationDelay: `${i * 40}ms`,
								}}
								type="button"
							>
								<div className="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-border bg-muted">
									<BookCoverThumbnail
										coverUrl={ub.book.coverUrl}
										title={ub.book.title}
									/>
								</div>
								<div className="min-w-0 flex-1">
									<p className="truncate font-extrabold text-sm">
										{ub.book.title}
									</p>
									<p className="truncate font-medium text-muted-foreground text-xs">
										{ub.book.authors.join(", ")}
									</p>
								</div>
								{isBookSelected(ub.bookId) && (
									<div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-chart-4 bg-chart-4/20">
										<Check className="h-3 w-3 text-chart-4" />
									</div>
								)}
							</button>
						))}
					</div>
				</div>
			)}

			<Separator className="border-border" />

			{/* Manual book entry */}
			{showManual ? (
				<div
					className="space-y-3 rounded-xl border-2 border-border border-dashed bg-muted/30 p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]"
					style={{ animation: "lego-pop 0.3s ease-out both" }}
				>
					<h3 className="font-extrabold text-sm">✏️ Add a book manually</h3>
					<div className="space-y-2">
						<Label
							className="font-black text-xs uppercase tracking-widest"
							htmlFor="manual-title"
						>
							Title
						</Label>
						<Input
							className="rounded-xl border-2 border-border bg-card font-medium"
							id="manual-title"
							onChange={(e) => setManualTitle(e.target.value)}
							onKeyDown={handleManualTitleKeyDown}
							placeholder="Book title"
							value={manualTitle}
						/>
					</div>
					<div className="space-y-2">
						<Label
							className="font-black text-xs uppercase tracking-widest"
							htmlFor="manual-author"
						>
							Author (optional)
						</Label>
						<Input
							className="rounded-xl border-2 border-border bg-card font-medium"
							id="manual-author"
							onChange={(e) => setManualAuthor(e.target.value)}
							onKeyDown={handleManualAuthorKeyDown}
							placeholder="Author name"
							value={manualAuthor}
						/>
					</div>
					<div className="flex gap-2">
						<Button
							className="gap-2 rounded-xl border-2 border-border font-extrabold shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,0.15)]"
							disabled={!manualTitle.trim()}
							onClick={addManualBook}
							type="button"
						>
							<Plus className="h-4 w-4" />
							Add
						</Button>
						<Button
							className="rounded-xl border-2 border-border font-bold"
							onClick={() => {
								setShowManual(false);
								setManualTitle("");
								setManualAuthor("");
							}}
							type="button"
							variant="ghost"
						>
							Cancel
						</Button>
					</div>
				</div>
			) : (
				<Button
					className="gap-2 rounded-xl border-2 border-border border-dashed font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
					onClick={() => setShowManual(true)}
					type="button"
					variant="outline"
				>
					<Plus className="h-4 w-4" />
					Add Book Manually
				</Button>
			)}
		</div>
	);
}

// ── Step 2: Exchange Details ──────────────────────────────────────────────────
function ExchangeDetailsStep({
	formState,
	setFormState,
	imageUploads,
	onSelectImageFiles,
	onRetryImageUpload,
	onRemoveImageUpload,
	isUploadingImages,
}: {
	formState: ExchangeFormState;
	setFormState: React.Dispatch<React.SetStateAction<ExchangeFormState>>;
	imageUploads: ExchangeImageUploadItem[];
	onSelectImageFiles: (event: React.ChangeEvent<HTMLInputElement>) => void;
	onRetryImageUpload: (uploadId: string) => void;
	onRemoveImageUpload: (uploadId: string) => void;
	isUploadingImages: boolean;
}) {
	const handlePointsPriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const value = e.target.value;
		if (value === "" || DIGITS_ONLY.test(value)) {
			setFormState((prev) => ({
				...prev,
				pointsPrice: value,
			}));
		}
	};

	const canAddMoreImages = imageUploads.length < MAX_EXCHANGE_IMAGES;
	const uploadedImageCount = imageUploads.filter(
		(upload) => upload.status === "uploaded"
	).length;

	return (
		<div className="space-y-5">
			<StepHeader
				emoji="⚙️"
				subtitle="Set the type, condition, and pricing for your listing."
				title="Exchange Details"
			/>

			{/* Exchange type */}
			<div className="space-y-2">
				<Label className="font-black text-xs uppercase tracking-widest">
					Exchange Type
				</Label>
				<div className="grid grid-cols-3 gap-3">
					{TYPE_OPTIONS.map((opt, i) => {
						const Icon = opt.icon;
						return (
							<button
								className={cn(
									"flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all duration-200",
									formState.type === opt.value
										? "-translate-x-0.5 -translate-y-0.5 border-primary bg-primary/10 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.15)]"
										: "border-border bg-card shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
								)}
								key={opt.value}
								onClick={() =>
									setFormState((prev) => ({ ...prev, type: opt.value }))
								}
								style={{
									animation: "brick-stagger 0.3s ease-out both",
									animationDelay: `${i * 60}ms`,
								}}
								type="button"
							>
								<div
									className={cn(
										"flex h-10 w-10 items-center justify-center rounded-xl border-2 text-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]",
										formState.type === opt.value
											? "border-primary/40 bg-primary/20"
											: "border-border bg-muted"
									)}
								>
									{opt.emoji}
								</div>
								<Icon
									className={cn(
										"h-4 w-4",
										formState.type === opt.value
											? "text-primary"
											: "text-muted-foreground"
									)}
								/>
								<span
									className={cn(
										"font-extrabold text-xs",
										formState.type === opt.value
											? "text-primary"
											: "text-foreground"
									)}
								>
									{opt.label}
								</span>
								<span className="text-center font-medium text-[10px] text-muted-foreground">
									{opt.description}
								</span>
							</button>
						);
					})}
				</div>
			</div>

			{/* Condition */}
			<div className="space-y-2">
				<Label className="font-black text-xs uppercase tracking-widest">
					Book Condition
				</Label>
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
					{CONDITION_OPTIONS.map((opt, i) => (
						<button
							className={cn(
								"flex flex-col items-center gap-1.5 rounded-xl border-2 px-4 py-3 transition-all duration-200",
								formState.condition === opt.value
									? "-translate-x-0.5 -translate-y-0.5 border-primary bg-primary/10 text-primary shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]"
									: "border-border bg-card text-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
							)}
							key={opt.value}
							onClick={() =>
								setFormState((prev) => ({ ...prev, condition: opt.value }))
							}
							style={{
								animation: "brick-stagger 0.3s ease-out both",
								animationDelay: `${i * 50}ms`,
							}}
							type="button"
						>
							<span className="text-lg">{opt.emoji}</span>
							<span className="font-extrabold text-xs">{opt.label}</span>
						</button>
					))}
				</div>
			</div>

			<Separator className="border-border" />

			{/* Pricing */}
			<div className="space-y-4">
				{/* Free toggle */}
				<div className="flex items-center justify-between rounded-xl border-2 border-border bg-card p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]">
					<div className="space-y-0.5">
						<Label className="font-extrabold text-sm">🎁 Free listing</Label>
						<p className="font-medium text-muted-foreground text-xs">
							No points required for this exchange
						</p>
					</div>
					<button
						className={cn(
							"relative h-7 w-12 rounded-full border-2 transition-all duration-300",
							formState.isFree
								? "border-chart-4 bg-chart-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
								: "border-border bg-muted"
						)}
						onClick={() =>
							setFormState((prev) => ({
								...prev,
								isFree: !prev.isFree,
								pointsPrice: prev.isFree ? prev.pointsPrice : "",
							}))
						}
						type="button"
					>
						<div
							className={cn(
								"absolute top-0.5 h-4 w-4 rounded-full bg-card shadow-sm transition-all duration-300",
								formState.isFree ? "left-6" : "left-0.5"
							)}
						/>
					</button>
				</div>

				{/* Points price */}
				{!formState.isFree && (
					<div
						className="space-y-2"
						style={{ animation: "lego-pop 0.3s ease-out both" }}
					>
						<Label
							className="font-black text-xs uppercase tracking-widest"
							htmlFor="points-price"
						>
							Points Price
						</Label>
						<div className="relative">
							<Sparkles className="absolute inset-y-0 left-3 my-auto h-4 w-4 text-primary" />
							<Input
								className="rounded-xl border-2 border-border bg-card pl-9 font-extrabold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]"
								id="points-price"
								min={0}
								onChange={handlePointsPriceChange}
								placeholder="0"
								type="number"
								value={formState.pointsPrice}
							/>
						</div>
					</div>
				)}
			</div>

			<Separator className="border-border" />

			<div className="space-y-3">
				<div className="flex items-center justify-between">
					<Label className="font-black text-xs uppercase tracking-widest">
						Listing Photos
					</Label>
					<span className="font-bold text-[10px] text-muted-foreground uppercase tracking-widest">
						{uploadedImageCount}/{MAX_EXCHANGE_IMAGES} uploaded
					</span>
				</div>
				<p className="font-medium text-muted-foreground text-xs">
					Upload up to {MAX_EXCHANGE_IMAGES} images (JPEG, PNG, or WEBP). Max
					{formatBytes(MAX_EXCHANGE_IMAGE_SIZE_BYTES)} each.
				</p>

				<div className="flex items-center gap-2">
					<label
						className={cn(
							"inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-border border-dashed bg-card px-3 py-2 font-bold text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] transition-all",
							canAddMoreImages
								? "hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
								: "cursor-not-allowed opacity-60"
						)}
					>
						<input
							accept="image/jpeg,image/png,image/webp"
							className="sr-only"
							disabled={!canAddMoreImages}
							multiple
							onChange={onSelectImageFiles}
							type="file"
						/>
						<Camera className="h-4 w-4" />
						{canAddMoreImages ? "Add Photos" : "Photo Limit Reached"}
					</label>
					{isUploadingImages && (
						<div className="inline-flex items-center gap-1.5 rounded-lg border-2 border-primary/30 bg-primary/10 px-2.5 py-1 font-bold text-[11px] text-primary">
							<Loader2 className="h-3.5 w-3.5 animate-spin" />
							Uploading...
						</div>
					)}
				</div>

				{imageUploads.length > 0 && (
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
						{imageUploads.map((upload) => (
							<div
								className="space-y-1.5 rounded-xl border-2 border-border bg-card p-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]"
								key={upload.id}
							>
								<div className="relative aspect-square overflow-hidden rounded-lg border-2 border-border bg-muted">
									<Image
										alt={upload.file.name}
										className="object-cover"
										fill
										sizes="(max-width: 640px) 50vw, 25vw"
										src={upload.previewUrl}
										unoptimized
									/>

									<div className="absolute top-1.5 left-1.5 rounded-md border border-border bg-card/95 px-1.5 py-0.5 font-bold text-[10px]">
										{upload.status === "uploading" && (
											<span className="inline-flex items-center gap-1 text-primary">
												<Loader2 className="h-2.5 w-2.5 animate-spin" />
												Uploading
											</span>
										)}
										{upload.status === "uploaded" && (
											<span className="text-chart-4">Uploaded</span>
										)}
										{upload.status === "error" && (
											<span className="text-destructive">Failed</span>
										)}
									</div>

									<Button
										className="absolute top-1.5 right-1.5 h-6 w-6 rounded-md border-2 border-border bg-card/95 p-0"
										onClick={() => onRemoveImageUpload(upload.id)}
										type="button"
										variant="ghost"
									>
										<X className="h-3 w-3" />
									</Button>
								</div>

								{upload.status === "error" && (
									<div className="space-y-1">
										<p className="line-clamp-2 font-medium text-[10px] text-destructive leading-tight">
											{upload.errorMessage ?? "Upload failed. Please retry."}
										</p>
										<Button
											className="h-6 w-full gap-1 rounded-md border-2 border-border text-[10px]"
											onClick={() => onRetryImageUpload(upload.id)}
											type="button"
											variant="outline"
										>
											<RefreshCw className="h-2.5 w-2.5" />
											Retry
										</Button>
									</div>
								)}
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}

// ── Step 3: Location & Notes ──────────────────────────────────────────────────
function LocationNotesStep({
	formState,
	setFormState,
}: {
	formState: ExchangeFormState;
	setFormState: React.Dispatch<React.SetStateAction<ExchangeFormState>>;
}) {
	const { latitude, longitude, loading, error, getCurrentPosition } =
		useGeolocation({
			enableHighAccuracy: true,
			timeout: 10_000,
			maximumAge: 300_000,
		});

	const handleGetLocation = () => {
		getCurrentPosition();
	};

	const hasCoordinates = latitude !== null && longitude !== null;
	const getLocationButtonText = () => {
		if (loading) {
			return "Getting location...";
		}
		if (hasCoordinates) {
			return "Location shared";
		}
		return "Share Current Location";
	};

	return (
		<div className="space-y-5">
			<StepHeader
				emoji="📍"
				subtitle="Add location details and any additional notes."
				title="Location & Notes"
			/>

			{/* Location input */}
			<div className="space-y-2">
				<Label
					className="font-black text-xs uppercase tracking-widest"
					htmlFor="location"
				>
					Location
				</Label>
				<div className="relative">
					<MapPin className="absolute inset-y-0 left-3 my-auto h-4 w-4 text-primary" />
					<Input
						className="rounded-xl border-2 border-border bg-card pl-9 font-medium shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]"
						id="location"
						onChange={(e) =>
							setFormState((prev) => ({ ...prev, location: e.target.value }))
						}
						placeholder="City, neighborhood, or meeting spot"
						value={formState.location}
					/>
				</div>
			</div>

			{/* Share Current Location Button */}
			<div className="space-y-2">
				<Label className="font-black text-xs uppercase tracking-widest">
					Share Current Location
				</Label>
				<Button
					className={cn(
						"w-full gap-2 rounded-xl border-2 font-extrabold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)] transition-all",
						hasCoordinates
							? "border-chart-4 bg-chart-4/10 text-chart-4 hover:bg-chart-4/20"
							: "border-border bg-card hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
					)}
					onClick={handleGetLocation}
					type="button"
					variant="outline"
				>
					{loading ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						<Navigation className="h-4 w-4" />
					)}
					{getLocationButtonText()}
				</Button>
				{error && (
					<p className="font-medium text-destructive text-xs">
						{error.message}
					</p>
				)}
				{hasCoordinates && latitude !== null && longitude !== null && (
					<p className="font-medium text-muted-foreground text-xs">
						Coordinates captured: {latitude.toFixed(4)}, {longitude.toFixed(4)}
					</p>
				)}
			</div>

			{/* Show exact location toggle */}
			<div className="flex items-center justify-between rounded-xl border-2 border-border bg-card p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]">
				<div className="space-y-0.5">
					<Label className="font-extrabold text-sm">
						🗺️ Show exact location
					</Label>
					<p className="font-medium text-muted-foreground text-xs">
						Others can see your precise coordinates
					</p>
				</div>
				<button
					className={cn(
						"relative h-7 w-12 rounded-full border-2 transition-all duration-300",
						formState.showExactLocation
							? "border-chart-4 bg-chart-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
							: "border-border bg-muted"
					)}
					disabled={!hasCoordinates}
					onClick={() =>
						setFormState((prev) => ({
							...prev,
							showExactLocation: !prev.showExactLocation,
						}))
					}
					type="button"
				>
					<div
						className={cn(
							"absolute top-0.5 h-4 w-4 rounded-full bg-card shadow-sm transition-all duration-300",
							formState.showExactLocation ? "left-6" : "left-0.5"
						)}
					/>
				</button>
			</div>

			<Separator className="border-border" />

			{/* Notes */}
			<div className="space-y-2">
				<Label
					className="font-black text-xs uppercase tracking-widest"
					htmlFor="notes"
				>
					Notes
				</Label>
				<Textarea
					className="resize-none rounded-xl border-2 border-border bg-card font-medium shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]"
					id="notes"
					onChange={(e) =>
						setFormState((prev) => ({ ...prev, notes: e.target.value }))
					}
					placeholder="Any additional details about this exchange..."
					rows={4}
					value={formState.notes}
				/>
			</div>
		</div>
	);
}

// ── Step 4: Review & Submit ───────────────────────────────────────────────────
function ReviewSubmitStep({
	formState,
	setFormState,
}: {
	formState: ExchangeFormState;
	setFormState: React.Dispatch<React.SetStateAction<ExchangeFormState>>;
}) {
	const selectedType = TYPE_OPTIONS.find((t) => t.value === formState.type);
	const selectedCondition = CONDITION_OPTIONS.find(
		(c) => c.value === formState.condition
	);

	return (
		<div className="space-y-5">
			<StepHeader
				emoji="🚀"
				subtitle="Review your listing before posting."
				title="Review & Launch"
			/>

			{/* Summary card */}
			<Card
				className="border-2 border-border bg-card shadow-[4px_4px_0px_0px_rgba(0,0,0,0.12)]"
				style={{ animation: "lego-pop 0.4s ease-out 0.1s both" }}
			>
				<CardHeader className="pb-3">
					<CardTitle className="flex items-center gap-2 font-black text-base">
						<Sparkles className="h-4 w-4 text-primary" />
						Quest Summary
					</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4">
					{formState.selectedBooks.length > 0 && (
						<div className="space-y-1.5">
							<span className="font-black text-[10px] text-muted-foreground uppercase tracking-widest">
								📚 Books
							</span>
							<div className="flex flex-wrap gap-2">
								{formState.selectedBooks.map((book, index) => (
									<Badge
										className="gap-1.5 rounded-lg border-2 border-primary/30 bg-primary/10 px-3 py-1.5 font-bold text-primary text-xs"
										key={`${book.title}-${index.toString()}`}
										variant="outline"
									>
										<BookOpen className="h-3 w-3" />
										{book.title}
										{book.author && (
											<span className="font-normal text-primary/60">
												by {book.author}
											</span>
										)}
									</Badge>
								))}
							</div>
						</div>
					)}

					{formState.imageUrls.length > 0 && (
						<div className="space-y-1.5">
							<span className="font-black text-[10px] text-muted-foreground uppercase tracking-widest">
								🖼️ Photos
							</span>
							<div className="grid grid-cols-4 gap-2">
								{formState.imageUrls.map((imageUrl, index) => (
									<div
										className="relative aspect-square overflow-hidden rounded-lg border-2 border-border bg-muted"
										key={`${imageUrl}-${index.toString()}`}
									>
										<Image
											alt={`Exchange image ${index + 1}`}
											className="object-cover"
											fill
											sizes="96px"
											src={imageUrl}
										/>
									</div>
								))}
							</div>
						</div>
					)}

					<Separator className="border-border" />

					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-1">
							<span className="font-black text-[10px] text-muted-foreground uppercase tracking-widest">
								⚙️ Type
							</span>
							<div className="flex items-center gap-2">
								<span className="text-base">{selectedType?.emoji}</span>
								<span className="font-extrabold text-sm">
									{selectedType?.label}
								</span>
							</div>
						</div>
						<div className="space-y-1">
							<span className="font-black text-[10px] text-muted-foreground uppercase tracking-widest">
								📊 Condition
							</span>
							<div className="flex items-center gap-1.5">
								<span className="text-base">{selectedCondition?.emoji}</span>
								<span className="font-extrabold text-sm">
									{selectedCondition?.label}
								</span>
							</div>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-1">
							<span className="font-black text-[10px] text-muted-foreground uppercase tracking-widest">
								💎 Pricing
							</span>
							<div className="flex items-center gap-1.5">
								<Zap className="h-3.5 w-3.5 text-primary" />
								<span className="font-extrabold text-sm">
									{formState.isFree
										? "Free"
										: `${formState.pointsPrice || "0"} pts`}
								</span>
							</div>
						</div>
						{formState.location && (
							<div className="space-y-1">
								<span className="font-black text-[10px] text-muted-foreground uppercase tracking-widest">
									📍 Location
								</span>
								<div className="flex items-center gap-1.5">
									<MapPin className="h-3.5 w-3.5 text-primary" />
									<span className="truncate font-extrabold text-sm">
										{formState.location}
									</span>
								</div>
							</div>
						)}
					</div>

					{formState.notes && (
						<>
							<Separator className="border-border" />
							<div className="space-y-1">
								<span className="font-black text-[10px] text-muted-foreground uppercase tracking-widest">
									📝 Notes
								</span>
								<p className="font-medium text-muted-foreground text-sm leading-relaxed">
									{formState.notes}
								</p>
							</div>
						</>
					)}
				</CardContent>
			</Card>

			<Separator className="border-border" />

			{/* Listing title */}
			<div className="space-y-2">
				<Label
					className="font-black text-xs uppercase tracking-widest"
					htmlFor="exchange-title"
				>
					Listing Title
				</Label>
				<Input
					className="rounded-xl border-2 border-border bg-card font-extrabold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]"
					id="exchange-title"
					onChange={(e) =>
						setFormState((prev) => ({ ...prev, title: e.target.value }))
					}
					placeholder="Give your listing a title..."
					value={formState.title}
				/>
			</div>

			{/* Description */}
			<div className="space-y-2">
				<Label
					className="font-black text-xs uppercase tracking-widest"
					htmlFor="exchange-description"
				>
					Description (optional)
				</Label>
				<Textarea
					className="resize-none rounded-xl border-2 border-border bg-card font-medium shadow-[2px_2px_0px_0px_rgba(0,0,0,0.07)]"
					id="exchange-description"
					onChange={(e) =>
						setFormState((prev) => ({
							...prev,
							description: e.target.value,
						}))
					}
					placeholder="Describe your listing..."
					rows={3}
					value={formState.description}
				/>
			</div>
		</div>
	);
}

// ── Main Component ────────────────────────────────────────────────────────────
export function CreateExchangeClient() {
	const router = useRouter();
	const [currentStep, setCurrentStep] = useState(1);
	const [formState, setFormState] = useState<ExchangeFormState>(INITIAL_STATE);
	const [imageUploads, setImageUploads] = useState<ExchangeImageUploadItem[]>(
		[]
	);
	const imageUploadsRef = useRef<ExchangeImageUploadItem[]>([]);

	const syncFormImageUrls = (uploads: ExchangeImageUploadItem[]): void => {
		const uploadedItems = uploads.filter(
			(
				upload
			): upload is ExchangeImageUploadItem & {
				uploadedPublicId: string;
				uploadedUrl: string;
			} =>
				upload.status === "uploaded" &&
				typeof upload.uploadedUrl === "string" &&
				typeof upload.uploadedPublicId === "string"
		);

		const uploadedImageUrls = uploadedItems.map((upload) => upload.uploadedUrl);
		const uploadedImagePublicIds = uploadedItems.map(
			(upload) => upload.uploadedPublicId
		);

		setFormState((prev) => ({
			...prev,
			imagePublicIds: uploadedImagePublicIds,
			imageUrls: uploadedImageUrls,
		}));
	};

	useEffect(() => {
		imageUploadsRef.current = imageUploads;
	}, [imageUploads]);

	useEffect(() => {
		return () => {
			for (const upload of imageUploadsRef.current) {
				URL.revokeObjectURL(upload.previewUrl);
			}
		};
	}, []);

	const requestExchangeUploadSignature =
		async (): Promise<ExchangeUploadSignatureResponse> => {
			const response = await fetch(
				`${env.NEXT_PUBLIC_SERVER_URL}/api/uploads/exchanges/signature`,
				{
					method: "GET",
					credentials: "include",
				}
			);

			const responseBody = (await response.json().catch(() => null)) as
				| {
						message?: string;
				  }
				| ExchangeUploadSignatureResponse
				| null;

			if (!response.ok) {
				const errorMessage =
					typeof responseBody === "object" &&
					responseBody &&
					"message" in responseBody
						? responseBody.message
						: undefined;
				throw new Error(errorMessage ?? "Failed to prepare image upload");
			}

			if (
				typeof responseBody !== "object" ||
				responseBody === null ||
				!("signature" in responseBody)
			) {
				throw new Error(
					"Upload signing succeeded but signature payload is invalid"
				);
			}

			return responseBody;
		};

	const uploadExchangeImageFile = async (
		uploadFile: File
	): Promise<{ publicId: string; url: string }> => {
		const signaturePayload = await requestExchangeUploadSignature();

		const payload = new FormData();
		payload.append("file", uploadFile);
		payload.append("api_key", signaturePayload.apiKey);
		payload.append("timestamp", String(signaturePayload.timestamp));
		payload.append("signature", signaturePayload.signature);
		payload.append("upload_preset", signaturePayload.uploadPreset);
		payload.append("public_id", signaturePayload.publicId);
		payload.append("folder", signaturePayload.folder);
		payload.append("transformation", signaturePayload.transformation);

		const response = await fetch(
			`https://api.cloudinary.com/v1_1/${signaturePayload.cloudName}/image/upload`,
			{
				method: "POST",
				body: payload,
			}
		);

		const responseBody = (await response
			.json()
			.catch(() => null)) as CloudinaryUploadResponse | null;

		if (!response.ok) {
			throw new Error(
				responseBody?.error?.message ?? "Failed to upload image to Cloudinary"
			);
		}

		if (!(responseBody?.secure_url && responseBody.public_id)) {
			throw new Error(
				"Upload succeeded but Cloudinary did not return a URL and public ID"
			);
		}

		return {
			publicId: responseBody.public_id,
			url: responseBody.secure_url,
		};
	};

	const uploadImageItem = async (
		uploadId: string,
		uploadFile: File
	): Promise<void> => {
		setImageUploads((prev) =>
			prev.map((item) =>
				item.id === uploadId
					? {
							...item,
							status: "uploading",
							errorMessage: undefined,
						}
					: item
			)
		);

		try {
			const uploadResult = await uploadExchangeImageFile(uploadFile);

			setImageUploads((prev) => {
				const next: ExchangeImageUploadItem[] = prev.map((item) =>
					item.id === uploadId
						? {
								...item,
								status: "uploaded",
								uploadedPublicId: uploadResult.publicId,
								uploadedUrl: uploadResult.url,
								errorMessage: undefined,
							}
						: item
				);

				syncFormImageUrls(next);
				return next;
			});
		} catch (error) {
			const errorMessage =
				error instanceof Error ? error.message : "Failed to upload image";

			setImageUploads((prev) =>
				prev.map((item) =>
					item.id === uploadId
						? {
								...item,
								status: "error",
								errorMessage,
							}
						: item
				)
			);
		}
	};

	const handleSelectImageFiles = (
		event: React.ChangeEvent<HTMLInputElement>
	): void => {
		const selectedFiles = Array.from(event.target.files ?? []);
		event.target.value = "";

		if (selectedFiles.length === 0) {
			return;
		}

		const availableSlots = MAX_EXCHANGE_IMAGES - imageUploads.length;
		if (availableSlots <= 0) {
			toast.error(`You can upload up to ${MAX_EXCHANGE_IMAGES} images.`);
			return;
		}

		const { nextUploads, rejectedMessages } = collectExchangeImageUploads(
			selectedFiles,
			availableSlots
		);

		if (rejectedMessages.length > 0) {
			const [firstMessage, ...remainingMessages] = rejectedMessages;
			toast.error(
				remainingMessages.length > 0
					? `${firstMessage} (+${remainingMessages.length} more issue(s))`
					: firstMessage
			);
		}

		if (nextUploads.length === 0) {
			return;
		}

		setImageUploads((prev) => {
			const next = [...prev, ...nextUploads];
			syncFormImageUrls(next);
			return next;
		});

		for (const nextUpload of nextUploads) {
			uploadImageItem(nextUpload.id, nextUpload.file).catch(() => undefined);
		}
	};

	const handleRetryImageUpload = (uploadId: string): void => {
		const uploadToRetry = imageUploads.find((item) => item.id === uploadId);
		if (!uploadToRetry) {
			return;
		}

		uploadImageItem(uploadToRetry.id, uploadToRetry.file).catch(
			() => undefined
		);
	};

	const handleRemoveImageUpload = (uploadId: string): void => {
		setImageUploads((prev) => {
			const removedUpload = prev.find((item) => item.id === uploadId);
			if (removedUpload) {
				URL.revokeObjectURL(removedUpload.previewUrl);
			}

			const next = prev.filter((item) => item.id !== uploadId);
			syncFormImageUrls(next);
			return next;
		});
	};

	const hasUploadingImages = imageUploads.some(
		(upload) => upload.status === "uploading"
	);

	const createMutation = useMutation(
		orpc.exchange.create.mutationOptions({
			onSuccess: (data) => {
				toast.success("Exchange created successfully!");
				router.push(`/exchanges/${data.id}`);
			},
			onError: (error) => {
				toast.error(
					error instanceof Error ? error.message : "Failed to create exchange"
				);
			},
		})
	);

	const canGoNext = (): boolean => {
		switch (currentStep) {
			case 1: {
				return formState.selectedBooks.length > 0;
			}
			case 2: {
				return true;
			}
			case 3: {
				return true;
			}
			case 4: {
				return formState.title.trim().length > 0;
			}
			default: {
				return false;
			}
		}
	};

	const handleSubmit = () => {
		if (hasUploadingImages) {
			toast.error("Wait for image uploads to finish before submitting.");
			return;
		}

		const bookIds = formState.selectedBooks
			.filter((b) => b.id)
			.map((b) => b.id as string);
		const bookTitles = formState.selectedBooks.map((b) => b.title);
		const bookAuthors = formState.selectedBooks.map((b) => b.author ?? "");

		let pointsPriceValue: number | undefined;
		if (formState.isFree) {
			pointsPriceValue = undefined;
		} else if (formState.pointsPrice) {
			pointsPriceValue = Number(formState.pointsPrice);
		} else {
			pointsPriceValue = undefined;
		}

		createMutation.mutate({
			type: formState.type,
			title: formState.title,
			description: formState.description || undefined,
			condition: formState.condition,
			isFree: formState.isFree,
			pointsPrice: pointsPriceValue,
			location: formState.location || undefined,
			latitude: formState.latitude ? Number(formState.latitude) : undefined,
			longitude: formState.longitude ? Number(formState.longitude) : undefined,
			showExactLocation: formState.showExactLocation,
			notes: formState.notes || undefined,
			bookIds: bookIds.length > 0 ? bookIds : undefined,
			bookTitles: bookTitles.length > 0 ? bookTitles : undefined,
			bookAuthors: bookAuthors.length > 0 ? bookAuthors : undefined,
			imagePublicIds:
				formState.imagePublicIds.length > 0
					? formState.imagePublicIds
					: undefined,
			imageUrls:
				formState.imageUrls.length > 0 ? formState.imageUrls : undefined,
		});
	};

	const progressPct = ((currentStep - 1) / 3) * 100;

	const renderSubmitButtonContent = () => {
		if (createMutation.isPending) {
			return (
				<>
					<div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
					Launching...
				</>
			);
		}

		if (hasUploadingImages) {
			return (
				<>
					<Loader2 className="h-4 w-4 animate-spin" />
					Uploading images...
				</>
			);
		}

		return (
			<>
				<Sparkles className="h-4 w-4" />
				Launch Exchange
			</>
		);
	};

	return (
		<div className="min-h-screen bg-background text-foreground">
			{/* Header */}
			<header className="sticky top-0 z-50 border-border border-b-2 bg-card">
				<div className="relative overflow-hidden">
					{/* LEGO stud decorations */}
					<LegoStudStrip
						className="absolute top-2 right-4 opacity-40"
						count={6}
					/>

					<div className="flex items-center justify-between px-4 py-3 md:px-8">
						<Button
							className="gap-2 rounded-xl border-2 border-border font-extrabold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.12)]"
							onClick={() => router.back()}
							variant="ghost"
						>
							<ArrowLeft className="h-4 w-4" />
							Back
						</Button>

						<div className="flex items-center gap-2.5">
							<div className="flex h-8 items-center gap-1.5 rounded-lg border-2 border-primary bg-primary/10 px-3 font-black text-primary text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
								<Zap className="h-3.5 w-3.5" />
								New Exchange
							</div>
						</div>
					</div>

					{/* XP-style progress bar */}
					<div className="relative h-1.5 overflow-hidden bg-muted">
						<div
							className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-700"
							style={{
								width: `${progressPct}%`,
								animation: "xp-fill 0.7s ease-out",
							}}
						/>
						{/* Segment notches */}
						<div className="pointer-events-none absolute inset-0 flex">
							{Array.from({ length: 4 }).map((_, i) => (
								<div
									className="flex-1 border-foreground/10 border-r last:border-r-0"
									key={`prog-seg-${i.toString()}`}
								/>
							))}
						</div>
					</div>
				</div>
			</header>

			<main className="container mx-auto max-w-5xl px-4 py-8 md:px-6">
				{/* Step Wizard */}
				<div
					className="mb-8 flex items-center px-2"
					style={{ animation: "lego-pop 0.5s ease-out both" }}
				>
					{[1, 2, 3, 4].map((step, index) => (
						<div
							className="flex flex-1 items-center"
							key={`step-${step.toString()}`}
						>
							<StepIndicator currentStep={currentStep} step={step} />
							{index < 3 && (
								<StepConnector currentStep={currentStep} step={step} />
							)}
						</div>
					))}
				</div>

				{/* Form steps card */}
				<Card
					className="border-2 border-border bg-card shadow-[6px_6px_0px_0px_rgba(0,0,0,0.12)]"
					style={{ animation: "brick-stagger 0.4s ease-out 0.1s both" }}
				>
					<CardContent className="p-6">
						{currentStep === 1 && (
							<BookSelectionStep
								formState={formState}
								setFormState={setFormState}
							/>
						)}
						{currentStep === 2 && (
							<ExchangeDetailsStep
								formState={formState}
								imageUploads={imageUploads}
								isUploadingImages={hasUploadingImages}
								onRemoveImageUpload={handleRemoveImageUpload}
								onRetryImageUpload={handleRetryImageUpload}
								onSelectImageFiles={handleSelectImageFiles}
								setFormState={setFormState}
							/>
						)}
						{currentStep === 3 && (
							<LocationNotesStep
								formState={formState}
								setFormState={setFormState}
							/>
						)}
						{currentStep === 4 && (
							<ReviewSubmitStep
								formState={formState}
								setFormState={setFormState}
							/>
						)}
					</CardContent>
				</Card>

				{/* Navigation buttons */}
				<div
					className="mt-6 flex items-center justify-between"
					style={{ animation: "brick-stagger 0.4s ease-out 0.2s both" }}
				>
					<Button
						className={cn(
							"gap-2 rounded-xl border-2 border-border font-extrabold shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,0.12)]",
							currentStep === 1 && "invisible"
						)}
						onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
						type="button"
						variant="outline"
					>
						<ArrowLeft className="h-4 w-4" />
						Back
					</Button>

					{/* Step count badge */}
					<span className="font-black text-muted-foreground text-xs uppercase tracking-widest">
						Step {currentStep} / 4
					</span>

					{currentStep < 4 ? (
						<Button
							className="gap-2 rounded-xl border-2 border-border font-extrabold shadow-[4px_4px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_rgba(0,0,0,0.18)] disabled:translate-x-0 disabled:translate-y-0 disabled:opacity-50"
							disabled={!canGoNext()}
							onClick={() => setCurrentStep((s) => Math.min(4, s + 1))}
							type="button"
						>
							Next
							<ArrowRight className="h-4 w-4" />
						</Button>
					) : (
						<Button
							className="gap-2 rounded-xl border-2 border-border font-extrabold shadow-[4px_4px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_rgba(0,0,0,0.18)] disabled:translate-x-0 disabled:translate-y-0 disabled:opacity-50"
							disabled={
								!canGoNext() || createMutation.isPending || hasUploadingImages
							}
							onClick={handleSubmit}
							type="button"
						>
							{renderSubmitButtonContent()}
						</Button>
					)}
				</div>
			</main>
		</div>
	);
}
