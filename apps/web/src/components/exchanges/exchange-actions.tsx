"use client";

import { useMutation } from "@tanstack/react-query";
import {
	Camera,
	CheckCircle2,
	Coins,
	ImageUp,
	MessageSquare,
	ScanLine,
	Send,
	ShieldCheck,
	Square,
	Star,
	XCircle,
} from "lucide-react";
import {
	type ChangeEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";

import {
	ExchangeQrCode,
	parseExchangeQrToken,
} from "@/components/exchanges/qr-code";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { getInitials, getUserAvatarUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";

export interface ExchangeRequestData {
	id: string;
	requesterId: string;
	message: string | null;
	status: string;
	pointsOffered: number | null;
	createdAt: Date | string;
	requester: {
		id: string;
		name: string | null;
		image: string | null;
	};
}

export interface ExchangeDetailData {
	id: string;
	type: string;
	status: string;
	title: string;
	description: string | null;
	condition: string;
	isFree: boolean;
	pointsPrice: number | null;
	location: string | null;
	qrCodeToken: string | null;
	completedAt: Date | string | null;
	createdAt: Date | string;
	owner: {
		id: string;
		name: string | null;
		image: string | null;
	};
	books: Array<{
		id: string;
		title: string;
		author: string | null;
	}>;
	requests: ExchangeRequestData[];
}

interface ExchangeActionsProps {
	exchange: ExchangeDetailData;
	currentUserId: string;
}

interface BarcodeDetectorLike {
	detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorConstructorLike {
	new (options?: { formats?: string[] }): BarcodeDetectorLike;
	getSupportedFormats?: () => Promise<string[]>;
}

const QR_SCANNER_UNSUPPORTED_MESSAGE =
	"QR scanning is unavailable in this browser. Paste the token manually or use another device.";

function getBarcodeDetectorConstructor(): BarcodeDetectorConstructorLike | null {
	if (typeof globalThis === "undefined") {
		return null;
	}

	const detector = (
		globalThis as { BarcodeDetector?: BarcodeDetectorConstructorLike }
	).BarcodeDetector;

	return detector ?? null;
}

async function createQrDetector(
	detectorConstructor: BarcodeDetectorConstructorLike
): Promise<BarcodeDetectorLike> {
	if (typeof detectorConstructor.getSupportedFormats !== "function") {
		return new detectorConstructor();
	}

	const supportedFormats = await detectorConstructor.getSupportedFormats();
	if (supportedFormats.includes("qr_code")) {
		return new detectorConstructor({ formats: ["qr_code"] });
	}

	return new detectorConstructor();
}

function parseScannerError(error: unknown): string {
	if (error instanceof DOMException) {
		if (error.name === "NotAllowedError") {
			return "Camera permission was denied. Paste the token manually or upload a QR image.";
		}

		if (error.name === "NotFoundError") {
			return "No camera was found on this device.";
		}
	}

	return "Unable to start the camera scanner. You can still verify using manual token entry.";
}

function parseScanFailureReason(
	reason: "EMPTY" | "INVALID_TOKEN" | "MISMATCH_EXCHANGE_ID"
): string {
	if (reason === "MISMATCH_EXCHANGE_ID") {
		return "This QR code belongs to another exchange. Scan the meetup QR for this listing.";
	}

	return "Detected QR did not contain a valid exchange token.";
}

function StarRating({
	rating,
	onChange,
	disabled,
}: {
	rating: number;
	onChange: (value: number) => void;
	disabled?: boolean;
}) {
	const [hovered, setHovered] = useState(0);

	return (
		<div className="flex gap-1">
			{Array.from({ length: 5 }).map((_, i) => {
				const starValue = i + 1;
				const isFilled = starValue <= (hovered || rating);
				return (
					<button
						className={cn(
							"transition-colors",
							disabled ? "cursor-not-allowed" : "cursor-pointer"
						)}
						disabled={disabled}
						key={`star-${i.toString()}`}
						onBlur={() => setHovered(0)}
						onClick={() => onChange(starValue)}
						onMouseEnter={() => !disabled && setHovered(starValue)}
						onMouseLeave={() => setHovered(0)}
						type="button"
					>
						<Star
							className={cn(
								"h-7 w-7 transition-all",
								isFilled
									? "fill-amber-400 text-amber-400 drop-shadow-sm"
									: "text-muted-foreground/40"
							)}
						/>
					</button>
				);
			})}
		</div>
	);
}

function RequestActions({
	request,
	isOwner,
	exchangeId: _exchangeId,
}: {
	request: ExchangeRequestData;
	isOwner: boolean;
	exchangeId: string;
}) {
	const respondMutation = useMutation(
		orpc.exchange.respondToRequest.mutationOptions({
			onSuccess: (_data, variables) => {
				const actionLabel =
					variables.action === "ACCEPT" ? "accepted" : "declined";
				toast.success(`Request ${actionLabel} successfully`);
				invalidateOptimisticQuery(["exchange"]);
			},
		})
	);

	const isPending = request.status === "PENDING";

	if (!(isOwner && isPending)) {
		return null;
	}

	return (
		<div className="flex gap-2">
			<Button
				className="rounded-lg border-2 border-green-500/40 bg-green-500/15 font-bold text-green-500 text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-green-500/25 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
				disabled={respondMutation.isPending}
				onClick={() =>
					respondMutation.mutate({
						requestId: request.id,
						action: "ACCEPT",
					})
				}
				size="sm"
			>
				<CheckCircle2 className="mr-1 h-3.5 w-3.5" />
				Accept
			</Button>
			<Button
				className="rounded-lg border-2 border-destructive/40 bg-destructive/15 font-bold text-destructive text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-destructive/25 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
				disabled={respondMutation.isPending}
				onClick={() =>
					respondMutation.mutate({
						requestId: request.id,
						action: "REJECT",
					})
				}
				size="sm"
			>
				<XCircle className="mr-1 h-3.5 w-3.5" />
				Decline
			</Button>
		</div>
	);
}

function RequestExchangeDialog({ exchangeId }: { exchangeId: string }) {
	const [open, setOpen] = useState(false);
	const [message, setMessage] = useState("");
	const [pointsOffered, setPointsOffered] = useState("");

	const requestMutation = useMutation(
		orpc.exchange.request.mutationOptions({
			onSuccess: () => {
				toast.success("Request sent successfully!");
				invalidateOptimisticQuery(["exchange"]);
				setMessage("");
				setPointsOffered("");
				setOpen(false);
			},
		})
	);

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogTrigger asChild>
				<Button
					className="gap-2 rounded-lg border-2 border-primary/40 bg-primary/15 font-bold text-primary text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-primary/25 hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
					size="lg"
				>
					<Send className="h-4 w-4" />
					Request This Exchange
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<MessageSquare className="h-5 w-5 text-primary" />
						Request Exchange
					</DialogTitle>
					<DialogDescription>
						Send a message to the exchange owner explaining why you&apos;d like
						this book.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-2">
					<div className="space-y-2">
						<label
							className="font-bold text-foreground text-sm"
							htmlFor="request-message"
						>
							Message
						</label>
						<Textarea
							className="min-h-[100px] resize-none rounded-lg border-2 border-border bg-background font-medium text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.08)] transition-all focus:translate-x-0.5 focus:translate-y-0.5 focus:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.08)]"
							id="request-message"
							onChange={(e) => setMessage(e.target.value)}
							placeholder="Why do you want this book?"
							value={message}
						/>
					</div>

					<div className="space-y-2">
						<label
							className="font-bold text-foreground text-sm"
							htmlFor="points-offered"
						>
							Points Offered (optional)
						</label>
						<div className="relative">
							<Coins className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
							<input
								className="h-10 w-full rounded-lg border-2 border-border bg-background pr-3 pl-10 font-bold text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.08)] transition-all focus:translate-x-0.5 focus:translate-y-0.5 focus:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.08)] focus:outline-none"
								id="points-offered"
								min="0"
								onChange={(e) => setPointsOffered(e.target.value)}
								placeholder="0"
								type="number"
								value={pointsOffered}
							/>
						</div>
					</div>
				</div>

				<DialogFooter>
					<Button
						className="w-full gap-2 rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
						disabled={requestMutation.isPending}
						onClick={() =>
							requestMutation.mutate({
								exchangeId,
								message: message || undefined,
								pointsOffered: pointsOffered
									? Number(pointsOffered)
									: undefined,
							})
						}
					>
						{requestMutation.isPending ? (
							<span className="flex items-center gap-2">
								<span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
								Sending...
							</span>
						) : (
							<>
								<Send className="h-4 w-4" />
								Send Request
							</>
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function CompleteExchangeDialog({
	exchangeId,
	acceptedRequest,
	verificationToken,
}: {
	exchangeId: string;
	acceptedRequest?: ExchangeRequestData;
	verificationToken?: string;
}) {
	const [open, setOpen] = useState(false);
	const [rating, setRating] = useState(0);
	const [review, setReview] = useState("");

	const completeMutation = useMutation(
		orpc.exchange.complete.mutationOptions({
			onSuccess: () => {
				toast.success("Exchange completed! You earned 50 points!", {
					duration: 5000,
				});
				invalidateOptimisticQuery(["exchange"]);
				setOpen(false);
				setRating(0);
				setReview("");
			},
		})
	);

	if (!acceptedRequest) {
		return null;
	}

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogTrigger asChild>
				<Button
					className="gap-2 rounded-lg border-2 border-green-500/40 bg-green-500/15 font-bold text-green-500 text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-green-500/25 hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
					size="lg"
				>
					<CheckCircle2 className="h-4 w-4" />
					Complete Exchange
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<CheckCircle2 className="h-5 w-5 text-green-500" />
						Complete Exchange
					</DialogTitle>
					<DialogDescription>
						Confirm that this exchange has been completed. Both parties will
						earn 50 points!
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-2">
					<div className="flex items-center gap-3 rounded-lg border-2 border-border bg-muted/30 p-3">
						<Avatar className="h-9 w-9 border-2 border-border shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]">
							<AvatarImage
								alt={acceptedRequest.requester.name ?? "User"}
								src={getUserAvatarUrl(acceptedRequest.requester.image)}
							/>
							<AvatarFallback className="bg-muted font-bold text-muted-foreground text-xs">
								{getInitials(acceptedRequest.requester.name)}
							</AvatarFallback>
						</Avatar>
						<div>
							<p className="font-bold text-foreground text-sm">
								{acceptedRequest.requester.name ?? "User"}
							</p>
							<p className="font-medium text-muted-foreground text-xs">
								Exchange partner
							</p>
						</div>
					</div>

					<Separator className="border-border" />

					<fieldset aria-label="Rating" className="space-y-2">
						<span className="font-bold text-foreground text-sm">
							Rating (optional)
						</span>
						<StarRating
							disabled={completeMutation.isPending}
							onChange={setRating}
							rating={rating}
						/>
					</fieldset>

					<div className="space-y-2">
						<label
							className="font-bold text-foreground text-sm"
							htmlFor="complete-review"
						>
							Review (optional)
						</label>
						<Textarea
							className="min-h-[80px] resize-none rounded-lg border-2 border-border bg-background font-medium text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.08)] transition-all focus:translate-x-0.5 focus:translate-y-0.5 focus:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.08)]"
							disabled={completeMutation.isPending}
							id="complete-review"
							onChange={(e) => setReview(e.target.value)}
							placeholder="How was your experience?"
							value={review}
						/>
					</div>
				</div>

				<DialogFooter>
					<Button
						className="w-full gap-2 rounded-lg border-2 border-green-500/40 bg-green-500/15 font-bold text-green-500 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-green-500/25 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
						disabled={completeMutation.isPending}
						onClick={() =>
							completeMutation.mutate({
								exchangeId,
								requestId: acceptedRequest.id,
								verificationToken: verificationToken || undefined,
								rating: rating > 0 ? rating : undefined,
								review: review || undefined,
							})
						}
					>
						{completeMutation.isPending ? (
							<span className="flex items-center gap-2">
								<span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
								Completing...
							</span>
						) : (
							<>
								<CheckCircle2 className="h-4 w-4" />
								Confirm Completion
							</>
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function VerifyExchangeDialog({
	exchangeId,
	onVerified,
}: {
	exchangeId: string;
	onVerified: (completionToken: string) => void;
}) {
	const [open, setOpen] = useState(false);
	const [token, setToken] = useState("");
	const [scannerError, setScannerError] = useState<string | null>(null);
	const [scannerHint, setScannerHint] = useState<string | null>(null);
	const [isScannerActive, setIsScannerActive] = useState(false);
	const [isStartingScanner, setIsStartingScanner] = useState(false);
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const scanTimeoutRef = useRef<number | null>(null);
	const detectorRef = useRef<BarcodeDetectorLike | null>(null);

	const stopScanner = useCallback(() => {
		if (scanTimeoutRef.current !== null) {
			window.clearTimeout(scanTimeoutRef.current);
			scanTimeoutRef.current = null;
		}

		if (streamRef.current) {
			for (const track of streamRef.current.getTracks()) {
				track.stop();
			}
			streamRef.current = null;
		}

		detectorRef.current = null;

		if (videoRef.current) {
			videoRef.current.pause();
			videoRef.current.srcObject = null;
		}

		setIsScannerActive(false);
	}, []);

	useEffect(() => {
		if (!open) {
			stopScanner();
			setToken("");
			setScannerError(null);
			setScannerHint(null);
		}
	}, [open, stopScanner]);

	useEffect(() => {
		return () => {
			stopScanner();
		};
	}, [stopScanner]);

	const applyScannedValue = useCallback(
		(rawValue: string): boolean => {
			const parsed = parseExchangeQrToken(rawValue, exchangeId);
			if (!parsed.ok) {
				setScannerHint(null);
				setScannerError(parseScanFailureReason(parsed.reason));
				return false;
			}

			setToken(parsed.token);
			setScannerError(null);
			setScannerHint("QR detected. Press Verify QR to finish verification.");
			return true;
		},
		[exchangeId]
	);

	const runCameraScanLoop = useCallback(() => {
		const detector = detectorRef.current;
		const videoElement = videoRef.current;

		if (!(detector && videoElement)) {
			return;
		}

		const scanFrame = async () => {
			const activeDetector = detectorRef.current;
			const activeVideoElement = videoRef.current;
			if (!(activeDetector && activeVideoElement)) {
				return;
			}

			try {
				const detectedCodes = await activeDetector.detect(activeVideoElement);
				const firstRawValue = detectedCodes.find(
					(code) =>
						typeof code.rawValue === "string" && code.rawValue.trim().length > 0
				)?.rawValue;

				if (firstRawValue && applyScannedValue(firstRawValue)) {
					stopScanner();
					return;
				}
			} catch {
				// Ignore transient frame errors and continue scanning.
			}

			scanTimeoutRef.current = window.setTimeout(() => {
				scanFrame().catch(() => {
					// Ignore transient frame errors and continue scanning.
				});
			}, 300);
		};

		scanFrame().catch(() => {
			// Ignore transient frame errors and continue scanning.
		});
	}, [applyScannedValue, stopScanner]);

	const startCameraScanner = async () => {
		setScannerError(null);
		setScannerHint(null);
		setIsStartingScanner(true);

		try {
			const detectorConstructor = getBarcodeDetectorConstructor();
			if (!detectorConstructor) {
				setScannerError(QR_SCANNER_UNSUPPORTED_MESSAGE);
				return;
			}

			if (!navigator.mediaDevices?.getUserMedia) {
				setScannerError("Camera access is not available in this browser.");
				return;
			}

			stopScanner();
			const detector = await createQrDetector(detectorConstructor);
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: false,
				video: {
					facingMode: { ideal: "environment" },
				},
			});

			const videoElement = videoRef.current;
			if (!videoElement) {
				throw new Error("Scanner preview is unavailable");
			}

			detectorRef.current = detector;
			streamRef.current = stream;
			videoElement.srcObject = stream;
			await videoElement.play();
			setIsScannerActive(true);
			runCameraScanLoop();
		} catch (error) {
			stopScanner();
			setScannerError(parseScannerError(error));
		} finally {
			setIsStartingScanner(false);
		}
	};

	const handleCameraScannerToggle = async () => {
		if (isScannerActive) {
			stopScanner();
			setScannerHint(null);
			return;
		}

		await startCameraScanner();
	};

	const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
		const selectedFile = event.target.files?.[0];
		event.target.value = "";

		if (!selectedFile) {
			return;
		}

		setScannerError(null);
		setScannerHint(null);

		try {
			const detectorConstructor = getBarcodeDetectorConstructor();
			if (!detectorConstructor) {
				setScannerError(QR_SCANNER_UNSUPPORTED_MESSAGE);
				return;
			}

			const detector = await createQrDetector(detectorConstructor);
			const detectedCodes = await detector.detect(selectedFile);
			const firstRawValue = detectedCodes.find(
				(code) =>
					typeof code.rawValue === "string" && code.rawValue.trim().length > 0
			)?.rawValue;

			if (!firstRawValue) {
				setScannerError("No QR code was detected in that image.");
				return;
			}

			if (applyScannedValue(firstRawValue)) {
				toast.success(
					"QR image detected. Verify to complete the meetup check."
				);
			}
		} catch {
			setScannerError(
				"Unable to decode the selected image. Try another image or use camera scan."
			);
		}
	};

	const verifyMutation = useMutation(
		orpc.exchange.verifyQrCode.mutationOptions({
			onSuccess: (data) => {
				toast.success("QR verified. You can complete this exchange now.");
				onVerified(data.completionToken);
				invalidateOptimisticQuery(["exchange"]);
				stopScanner();
				setOpen(false);
			},
		})
	);

	const trimmedToken = token.trim();
	const renderCameraButtonContent = () => {
		if (isScannerActive) {
			return (
				<>
					<Square className="h-4 w-4" />
					Stop Camera
				</>
			);
		}

		if (isStartingScanner) {
			return (
				<span className="flex items-center gap-2">
					<span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
					Starting...
				</span>
			);
		}

		return (
			<>
				<Camera className="h-4 w-4" />
				Start Camera
			</>
		);
	};

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogTrigger asChild>
				<Button
					className="gap-2 rounded-lg border-2 border-blue-500/40 bg-blue-500/15 font-bold text-blue-600 text-sm shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-blue-500/25 hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
					type="button"
				>
					<ShieldCheck className="h-4 w-4" />
					Verify Meetup QR
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<ShieldCheck className="h-5 w-5 text-blue-600" />
						Verify Exchange QR
					</DialogTitle>
					<DialogDescription>
						Scan your partner&apos;s meetup QR code, upload a QR image, or paste
						the token manually to unlock completion.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-3 rounded-xl border-2 border-border bg-muted/30 p-3">
					<p className="font-bold text-foreground text-sm">Scanner</p>
					<div className="grid gap-2 sm:grid-cols-2">
						<Button
							className="gap-2 rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
							disabled={isStartingScanner}
							onClick={handleCameraScannerToggle}
							type="button"
							variant="outline"
						>
							{renderCameraButtonContent()}
						</Button>

						<Button
							className="relative gap-2 rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
							type="button"
							variant="outline"
						>
							<ImageUp className="h-4 w-4" />
							Upload QR Image
							<input
								accept="image/*"
								className="absolute inset-0 cursor-pointer opacity-0"
								onChange={handleImageUpload}
								type="file"
							/>
						</Button>
					</div>

					<div className="overflow-hidden rounded-lg border-2 border-border bg-background">
						{isScannerActive ? (
							<video
								autoPlay
								className="aspect-video h-auto w-full object-cover"
								muted
								playsInline
								ref={videoRef}
							/>
						) : (
							<div className="flex aspect-video items-center justify-center gap-2 px-4 text-center text-muted-foreground text-xs">
								<ScanLine className="h-4 w-4" />
								Start camera scan or upload a QR image.
							</div>
						)}
					</div>

					<p className="text-muted-foreground text-xs">
						Camera scan needs HTTPS and browser support for BarcodeDetector.
					</p>
					{scannerError && (
						<p className="font-medium text-destructive text-xs">
							{scannerError}
						</p>
					)}
					{scannerHint && (
						<p className="font-medium text-emerald-600 text-xs">
							{scannerHint}
						</p>
					)}
				</div>

				<div className="space-y-2 py-2">
					<label
						className="font-bold text-foreground text-sm"
						htmlFor="qr-token"
					>
						QR Token
					</label>
					<input
						className="h-10 w-full rounded-lg border-2 border-border bg-background px-3 font-medium text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,0.08)] transition-all focus:translate-x-0.5 focus:translate-y-0.5 focus:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.08)] focus:outline-none"
						id="qr-token"
						onChange={(event) => setToken(event.target.value)}
						placeholder="Paste token from QR payload"
						value={token}
					/>
				</div>

				<DialogFooter>
					<Button
						className="w-full gap-2 rounded-lg border-2 border-blue-500/40 bg-blue-500/15 font-bold text-blue-600 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-blue-500/25 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
						disabled={verifyMutation.isPending || trimmedToken.length === 0}
						onClick={() =>
							verifyMutation.mutate({ exchangeId, token: trimmedToken })
						}
						type="button"
					>
						{verifyMutation.isPending ? (
							<span className="flex items-center gap-2">
								<span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
								Verifying...
							</span>
						) : (
							<>
								<ShieldCheck className="h-4 w-4" />
								Verify QR
							</>
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export function ExchangeActions({
	exchange,
	currentUserId,
}: ExchangeActionsProps) {
	const [completionToken, setCompletionToken] = useState<string | null>(null);

	const isOwner = exchange.owner.id === currentUserId;
	const isReserved = exchange.status === "RESERVED";
	const isActive = exchange.status === "ACTIVE";
	const isCompleted = exchange.status === "COMPLETED";

	const acceptedRequest = exchange.requests.find(
		(r) => r.status === "ACCEPTED"
	);

	const isParticipant =
		isOwner || exchange.requests.some((r) => r.requesterId === currentUserId);

	const hasExistingRequest = exchange.requests.some(
		(r) => r.requesterId === currentUserId
	);

	const requiresVerification = Boolean(exchange.qrCodeToken);

	const renderCompletionAction = () => {
		if (requiresVerification) {
			if (completionToken) {
				return (
					<CompleteExchangeDialog
						acceptedRequest={acceptedRequest}
						exchangeId={exchange.id}
						verificationToken={completionToken}
					/>
				);
			}

			return (
				<p className="font-medium text-muted-foreground text-xs">
					Verify the meetup QR code before completing this exchange.
				</p>
			);
		}

		return (
			<CompleteExchangeDialog
				acceptedRequest={acceptedRequest}
				exchangeId={exchange.id}
			/>
		);
	};

	if (!currentUserId) {
		return null;
	}

	return (
		<div
			className="space-y-4"
			style={{ animation: "brick-stagger 0.5s ease-out 0.35s both" }}
		>
			{exchange.qrCodeToken && (isOwner || isParticipant) && (
				<div className="flex justify-center">
					<ExchangeQrCode
						exchangeId={exchange.id}
						qrCodeToken={exchange.qrCodeToken}
						title={exchange.title}
					/>
				</div>
			)}

			{isOwner && isActive && exchange.requests.length > 0 && (
				<div className="space-y-3">
					<h3 className="font-extrabold text-foreground text-sm">
						Pending Requests
					</h3>
					{exchange.requests
						.filter((r) => r.status === "PENDING")
						.map((request) => (
							<div
								className="flex items-center justify-between gap-3 rounded-xl border-2 border-border bg-card p-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
								key={request.id}
							>
								<div className="flex min-w-0 items-center gap-2">
									<Avatar className="h-8 w-8 shrink-0 border-2 border-border shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]">
										<AvatarImage
											alt={request.requester.name ?? "User"}
											src={getUserAvatarUrl(request.requester.image)}
										/>
										<AvatarFallback className="bg-muted font-bold text-muted-foreground text-xs">
											{getInitials(request.requester.name)}
										</AvatarFallback>
									</Avatar>
									<div className="min-w-0">
										<p className="truncate font-bold text-foreground text-sm">
											{request.requester.name ?? "User"}
										</p>
										{request.pointsOffered && (
											<p className="font-medium text-amber-500 text-xs">
												{request.pointsOffered} points offered
											</p>
										)}
									</div>
								</div>
								<RequestActions
									exchangeId={exchange.id}
									isOwner={isOwner}
									request={request}
								/>
							</div>
						))}
				</div>
			)}

			{!isOwner && isActive && !hasExistingRequest && (
				<div className="flex justify-center">
					<RequestExchangeDialog exchangeId={exchange.id} />
				</div>
			)}

			{!isOwner && isActive && hasExistingRequest && (
				<div className="flex justify-center">
					<div className="rounded-xl border-2 border-amber-500/40 bg-amber-500/10 px-6 py-3 text-center">
						<p className="font-bold text-amber-600 text-sm">
							You&apos;ve already requested this exchange
						</p>
						<p className="font-medium text-amber-600/70 text-xs">
							Waiting for the owner to respond
						</p>
					</div>
				</div>
			)}

			{isReserved && isParticipant && acceptedRequest && (
				<div className="space-y-4">
					<div className="flex justify-center">
						<div className="rounded-xl border-2 border-blue-500/40 bg-blue-500/10 px-6 py-3 text-center">
							<p className="font-bold text-blue-600 text-sm">
								This exchange is reserved
							</p>
							<p className="font-medium text-blue-600/70 text-xs">
								Meet up with your exchange partner to complete the trade
							</p>
						</div>
					</div>
					{requiresVerification && !completionToken && exchange.qrCodeToken && (
						<div className="flex justify-center">
							<VerifyExchangeDialog
								exchangeId={exchange.id}
								onVerified={setCompletionToken}
							/>
						</div>
					)}
					{requiresVerification && completionToken && (
						<div className="flex justify-center">
							<div className="rounded-xl border-2 border-green-500/40 bg-green-500/10 px-6 py-3 text-center">
								<p className="font-bold text-green-600 text-sm">
									QR verified successfully
								</p>
								<p className="font-medium text-green-600/70 text-xs">
									Completion is now unlocked for this exchange
								</p>
							</div>
						</div>
					)}
					<div className="flex justify-center">{renderCompletionAction()}</div>
				</div>
			)}

			{isCompleted && isParticipant && (
				<div className="flex justify-center">
					<div className="rounded-xl border-2 border-green-500/40 bg-green-500/10 px-6 py-3 text-center">
						<p className="font-bold text-green-600 text-sm">
							This exchange has been completed
						</p>
						<p className="font-medium text-green-600/70 text-xs">
							+50 points earned
						</p>
					</div>
				</div>
			)}
		</div>
	);
}
