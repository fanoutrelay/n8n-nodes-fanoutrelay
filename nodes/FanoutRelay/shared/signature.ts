import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyRelaySignature(
	secret: string,
	header: string,
	body: string,
	nowSec = Math.floor(Date.now() / 1000),
	toleranceSec = 300,
): boolean {
	const parts: Record<string, string> = {};
	for (const item of header.split(',')) {
		const trimmed = item.trim();
		const eq = trimmed.indexOf('=');
		if (eq <= 0) continue;
		parts[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
	}
	if (!parts.t || !parts.v1) return false;
	const timestamp = Number(parts.t);
	if (!Number.isFinite(timestamp)) return false;
	if (Math.abs(nowSec - timestamp) > toleranceSec) return false;
	const expected = createHmac('sha256', secret).update(`${parts.t}.${body}`).digest('hex');
	const a = Buffer.from(expected);
	const b = Buffer.from(parts.v1);
	return a.length === b.length && timingSafeEqual(a, b);
}
