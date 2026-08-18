/*
 * Finding embeds and deciding what they cost.
 *
 * An embedded image occupies page space but almost no words, so counting its
 * markup as prose badly under-reports how long an illustrated note really is.
 * Each embed is charged a cost in words instead: the configured default, or a
 * per-embed override written as `|pb<words>`.
 *
 * `pb` is deliberately non-numeric so Obsidian reads it as alias text and its
 * own `|400` sizing keeps working untouched.
 */

/** An embed found in the document, and the words it is charged. */
export interface Embed {
	start: number;
	end: number;
	cost: number;
}

// The bang is what makes these embeds; without it they are ordinary links and
// count as the text they are.
const WIKI_EMBED = /!\[\[([^\][\n]*)\]\]/g;
const MD_EMBED = /!\[([^\]\n]*)\]\(([^)\n]*)\)/g;

const COST = /^pb(\d+(?:\.\d+)?)$/i;

const FENCE = /^[ \t]*(?:```|~~~)/;
const INLINE_CODE = /`[^`\n]*`/g;

/**
 * Ranges holding code rather than prose. An `![[img.png]]` shown inside a code
 * block is being displayed as text, not rendered, so it costs nothing.
 */
function codeRanges(text: string): [number, number][] {
	const ranges: [number, number][] = [];

	let fenceStart = -1;
	let lineStart = 0;
	while (lineStart <= text.length) {
		let lineEnd = text.indexOf('\n', lineStart);
		if (lineEnd === -1) lineEnd = text.length;
		if (FENCE.test(text.slice(lineStart, lineEnd))) {
			if (fenceStart === -1) fenceStart = lineStart;
			else {
				ranges.push([fenceStart, lineEnd]);
				fenceStart = -1;
			}
		}
		lineStart = lineEnd + 1;
	}
	// An unterminated fence runs to the end of the document, the way Obsidian
	// renders it while you are still typing one.
	if (fenceStart !== -1) ranges.push([fenceStart, text.length]);

	INLINE_CODE.lastIndex = 0;
	let span: RegExpExecArray | null;
	while ((span = INLINE_CODE.exec(text)) !== null) {
		ranges.push([span.index, span.index + span[0].length]);
	}

	return ranges;
}

function inRange(ranges: [number, number][], offset: number): boolean {
	return ranges.some(([from, to]) => offset >= from && offset < to);
}

/** The `pb<words>` override, if one of the pipe-separated segments carries it. */
function overrideCost(descriptor: string): number | null {
	for (const segment of descriptor.split('|')) {
		const match = COST.exec(segment.trim());
		if (match?.[1] !== undefined) return Number.parseFloat(match[1]);
	}
	return null;
}

/**
 * Whether the embed sits alone on its line. One that does is a figure taking up
 * page space; one sitting mid-sentence is icon-sized and charged nothing.
 */
function isBlock(text: string, start: number, end: number): boolean {
	const lineStart = text.lastIndexOf('\n', start - 1) + 1;
	let lineEnd = text.indexOf('\n', end);
	if (lineEnd === -1) lineEnd = text.length;
	return (
		text.slice(lineStart, start).trim() === '' &&
		text.slice(end, lineEnd).trim() === ''
	);
}

/**
 * Every embed at or after `from`, in document order, with its cost already
 * resolved. Inline embeds are still reported — they cost nothing, but their
 * markup must not be counted as prose either.
 */
export function findEmbeds(
	text: string,
	from: number,
	defaultCost: number,
): Embed[] {
	const code = codeRanges(text);
	const found: Embed[] = [];

	const collect = (pattern: RegExp, descriptorOf: (m: RegExpExecArray) => string) => {
		pattern.lastIndex = from;
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(text)) !== null) {
			const start = match.index;
			const end = start + match[0].length;
			if (inRange(code, start)) continue;
			const override = overrideCost(descriptorOf(match));
			const base = isBlock(text, start, end) ? defaultCost : 0;
			found.push({ start, end, cost: override ?? base });
		}
	};

	// Wiki embeds keep the target in the first segment; the alias follows it.
	collect(WIKI_EMBED, (m) => (m[1] ?? '').split('|').slice(1).join('|'));
	// Markdown embeds carry any override in the alt text.
	collect(MD_EMBED, (m) => m[1] ?? '');

	return found.sort((a, b) => a.start - b.start);
}
