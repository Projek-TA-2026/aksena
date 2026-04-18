"use client";

import { Check, Copy, Link2, Share2 } from "lucide-react";
import {
	EmailIcon,
	EmailShareButton,
	FacebookIcon,
	FacebookShareButton,
	LineIcon,
	LineShareButton,
	TelegramIcon,
	TelegramShareButton,
	TwitterIcon,
	TwitterShareButton,
	WhatsappIcon,
	WhatsappShareButton,
} from "next-share";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";

interface ShareDialogProps {
	url: string;
	title?: string;
	description?: string;
	children?: React.ReactNode;
}

export function ShareDialog({
	url,
	title,
	description,
	children,
}: ShareDialogProps) {
	const [copied, setCopied] = useState(false);
	const [open, setOpen] = useState(false);

	const handleCopyLink = useCallback(async () => {
		try {
			await navigator.clipboard.writeText(url);
			setCopied(true);
			toast.success("Tautan berhasil disalin");
			setTimeout(() => setCopied(false), 2000);
		} catch {
			const input = document.createElement("input");
			input.value = url;
			document.body.appendChild(input);
			input.select();
			document.execCommand("copy");
			document.body.removeChild(input);
			setCopied(true);
			toast.success("Tautan berhasil disalin");
			setTimeout(() => setCopied(false), 2000);
		}
	}, [url]);

	const handleNativeShare = useCallback(async () => {
		if (navigator.share) {
			try {
				await navigator.share({ title, text: description, url });
			} catch {
				// User cancelled or error
			}
		} else {
			setOpen(true);
		}
	}, [title, description, url]);

	const shareButtons = [
		{
			component: FacebookShareButton,
			icon: FacebookIcon,
			label: "Facebook",
		},
		{
			component: TwitterShareButton,
			icon: TwitterIcon,
			label: "X/Twitter",
		},
		{
			component: WhatsappShareButton,
			icon: WhatsappIcon,
			label: "WhatsApp",
		},
		{
			component: TelegramShareButton,
			icon: TelegramIcon,
			label: "Telegram",
		},
		{
			component: LineShareButton,
			icon: LineIcon,
			label: "LINE",
		},
		{
			component: EmailShareButton,
			icon: EmailIcon,
			label: "Email",
		},
	];

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogTrigger asChild>
				{children ?? (
					<Button size="icon" variant="ghost">
						<Share2 className="h-5 w-5" />
					</Button>
				)}
			</DialogTrigger>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Bagikan</DialogTitle>
					<DialogDescription>
						Bagikan buku ini ke platform favorit Anda
					</DialogDescription>
				</DialogHeader>
				<div className="flex flex-col gap-6">
					{/* Native share button (mobile) or trigger for dialog (desktop) */}
					{typeof navigator !== "undefined" && "share" in navigator && (
						<Button className="w-full" onClick={handleNativeShare} size="lg">
							<Share2 className="mr-2 h-5 w-5" />
							Bagikan...
						</Button>
					)}

					{/* Social media buttons grid */}
					<div className="grid grid-cols-3 gap-4">
						{shareButtons.map(
							({ component: ShareButton, icon: Icon, label }) => (
								<ShareButton
									className="flex flex-col items-center gap-2 rounded-lg p-2 transition-colors hover:bg-muted"
									key={label}
									quote={description}
									title={title}
									url={url}
								>
									<Icon round size={36} />
									<span className="text-muted-foreground text-xs">{label}</span>
								</ShareButton>
							)
						)}
					</div>

					{/* Copy link section */}
					<div className="flex items-center gap-2">
						<div className="relative flex-1">
							<Link2 className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
							<input
								className="h-10 w-full rounded-md border bg-background px-3 pr-3 pl-9 text-sm"
								readOnly
								type="text"
								value={url}
							/>
						</div>
						<Button
							onClick={handleCopyLink}
							size="icon"
							variant={copied ? "secondary" : "default"}
						>
							{copied ? (
								<Check className="h-4 w-4" />
							) : (
								<Copy className="h-4 w-4" />
							)}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
