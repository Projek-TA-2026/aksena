import { describe, expect, it } from "vitest";

import { buildQrPayload, parseExchangeQrToken } from "./qr-code";

describe("parseExchangeQrToken", () => {
	it("parses plain token input", () => {
		const result = parseExchangeQrToken("token-123", "exchange-1");

		expect(result).toEqual({ ok: true, token: "token-123" });
	});

	it("parses generated QR payload JSON", () => {
		const payload = buildQrPayload({
			exchangeId: "exchange-1",
			token: "token-abc",
		});
		const result = parseExchangeQrToken(payload, "exchange-1");

		expect(result).toEqual({ ok: true, token: "token-abc" });
	});

	it("rejects payload from a different exchange", () => {
		const payload = buildQrPayload({
			exchangeId: "exchange-a",
			token: "token-abc",
		});
		const result = parseExchangeQrToken(payload, "exchange-b");

		expect(result).toEqual({
			ok: false,
			reason: "MISMATCH_EXCHANGE_ID",
		});
	});

	it("rejects payload without token", () => {
		const result = parseExchangeQrToken(
			'{"exchangeId":"exchange-1"}',
			"exchange-1"
		);

		expect(result).toEqual({ ok: false, reason: "INVALID_TOKEN" });
	});

	it("rejects empty value", () => {
		const result = parseExchangeQrToken("   ");

		expect(result).toEqual({ ok: false, reason: "EMPTY" });
	});
});
