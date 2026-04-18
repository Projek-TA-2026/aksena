"use client";

import { Download, QrCodeIcon } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type QrSize = "compact" | "large";

const QR_SIZE_MAP: Record<QrSize, number> = {
	compact: 140,
	large: 256,
};

export interface ExchangeQrData {
	exchangeId: string;
	token: string;
}

interface ParsedQrPayload {
	exchangeId?: unknown;
	token?: unknown;
}

export type ParseExchangeQrTokenResult =
	| { ok: true; token: string }
	| {
			ok: false;
			reason: "EMPTY" | "INVALID_TOKEN" | "MISMATCH_EXCHANGE_ID";
	  };

interface ExchangeQrCodeProps {
	exchangeId: string;
	qrCodeToken: string | null;
	title: string;
	size?: QrSize;
	className?: string;
}

export function buildQrPayload(data: ExchangeQrData): string {
	return JSON.stringify(data);
}

function getPayloadFromRawValue(rawValue: string): ParsedQrPayload | null {
	if (!rawValue.startsWith("{")) {
		return null;
	}

	try {
		const parsed = JSON.parse(rawValue) as ParsedQrPayload;
		if (!parsed || typeof parsed !== "object") {
			return null;
		}

		return parsed;
	} catch {
		return null;
	}
}

export function parseExchangeQrToken(
	rawValue: string,
	expectedExchangeId?: string
): ParseExchangeQrTokenResult {
	const trimmedRawValue = rawValue.trim();
	if (trimmedRawValue.length === 0) {
		return { ok: false, reason: "EMPTY" };
	}

	const payload = getPayloadFromRawValue(trimmedRawValue);
	if (
		payload &&
		expectedExchangeId &&
		typeof payload.exchangeId === "string" &&
		payload.exchangeId !== expectedExchangeId
	) {
		return { ok: false, reason: "MISMATCH_EXCHANGE_ID" };
	}

	if (payload) {
		const payloadToken =
			typeof payload.token === "string" ? payload.token.trim() : "";
		if (payloadToken.length === 0) {
			return { ok: false, reason: "INVALID_TOKEN" };
		}

		return { ok: true, token: payloadToken };
	}

	return { ok: true, token: trimmedRawValue };
}

function useQrDownload(
	canvasRef: React.RefObject<HTMLDivElement | null>,
	filename: string
) {
	return useCallback(() => {
		const container = canvasRef.current;
		if (!container) {
			return;
		}

		const canvas = container.querySelector("canvas");
		if (!canvas) {
			return;
		}

		const link = document.createElement("a");
		link.download = filename;
		link.href = canvas.toDataURL("image/png");
		link.click();
	}, [canvasRef, filename]);
}

export function ExchangeQrCode({
	exchangeId,
	qrCodeToken,
	title,
	size = "compact",
	className,
}: ExchangeQrCodeProps) {
	const [open, setOpen] = useState(false);
	const canvasRef = useRef<HTMLDivElement>(null);
	const qrSize = QR_SIZE_MAP[size];

	const filename = `qr-exchange-${exchangeId}.png`;
	const handleDownload = useQrDownload(canvasRef, filename);

	if (!qrCodeToken) {
		return null;
	}

	const qrPayload = buildQrPayload({ exchangeId, token: qrCodeToken });

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogTrigger asChild>
				<Button
					className={cn(
						"gap-2 rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]",
						className
					)}
					type="button"
					variant="outline"
				>
					<QrCodeIcon className="h-4 w-4" />
					Show QR Code
				</Button>
			</DialogTrigger>

			<DialogContent className="sm:max-w-sm">
				<DialogHeader>
					<DialogTitle>Exchange QR Code</DialogTitle>
					<DialogDescription>
						Show this QR code during the meetup to verify the exchange.
					</DialogDescription>
				</DialogHeader>

				<div className="flex flex-col items-center gap-4 py-2">
					<div
						className="rounded-xl border-2 border-border bg-white p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]"
						ref={canvasRef}
					>
						<QRCodeCanvas
							bgColor="#FFFFFF"
							fgColor="#000000"
							includeMargin={false}
							level="M"
							size={qrSize}
							value={qrPayload}
						/>
					</div>

					<div className="w-full space-y-1 text-center">
						<p className="truncate font-bold text-foreground text-sm">
							{title}
						</p>
						<p className="font-mono text-muted-foreground text-xs">
							ID: {exchangeId.slice(0, 12)}...
						</p>
					</div>
				</div>

				<Button
					className="w-full gap-2 rounded-lg border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]"
					onClick={handleDownload}
					type="button"
					variant="outline"
				>
					<Download className="h-4 w-4" />
					Download QR Code
				</Button>
			</DialogContent>
		</Dialog>
	);
}
