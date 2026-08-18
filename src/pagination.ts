/*
 * Page arithmetic.
 *
 * Deliberately free of Obsidian and CodeMirror imports: the editor, the reading
 * view, and the status bar all read their numbers from here, so they can never
 * disagree about where a page ends.
 *
 * A page is a budget of words. Prose spends one word per word; an embed spends
 * whatever `embeds.ts` charges it, since a figure takes page space without
 * being prose. Everything downstream just walks that running total.
 */

import { findEmbeds } from './embeds';

export interface DocIndex {
	/** Start offset of every counted unit — a word, or a whole embed. */
	unitStarts: number[];
	/** End offset of every counted unit. */
	unitEnds: number[];
	/** Running cost in words, after each unit. */
	spent: number[];
	/** Start offset of every line, in document order. */
	lineStarts: number[];
	/** Cost of the whole document, in words. */
	total: number;
}

export interface PageBreak {
	/** Just after the last unit of the page. */
	end: number;
	/** First character of the next page. */
	start: number;
	/** The page this break begins. */
	page: number;
}

const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/;
const WORD = /\S+/g;

/** Offset where the prose starts, skipping any YAML frontmatter block. */
function bodyStart(text: string): number {
	const match = FRONTMATTER.exec(text);
	return match ? match[0].length : 0;
}

function buildIndex(text: string, imageCost: number): DocIndex {
	const body = bodyStart(text);
	const embeds = findEmbeds(text, body, imageCost);

	const unitStarts: number[] = [];
	const unitEnds: number[] = [];
	const spent: number[] = [];
	let total = 0;

	const push = (start: number, end: number, cost: number) => {
		unitStarts.push(start);
		unitEnds.push(end);
		total += cost;
		spent.push(total);
	};

	// Merge the two ordered streams: words, and the embeds that swallow them.
	let next = 0;
	let covered = body;
	WORD.lastIndex = body;
	let match: RegExpExecArray | null;
	while ((match = WORD.exec(text)) !== null) {
		while (next < embeds.length && (embeds[next]?.start ?? 0) <= match.index) {
			const embed = embeds[next];
			if (embed) {
				push(embed.start, embed.end, embed.cost);
				covered = Math.max(covered, embed.end);
			}
			next++;
		}
		// The embed's own markup is not prose; it was charged as a unit already.
		if (match.index < covered) continue;
		push(match.index, match.index + match[0].length, 1);
	}
	for (; next < embeds.length; next++) {
		const embed = embeds[next];
		if (embed) push(embed.start, embed.end, embed.cost);
	}

	const lineStarts = [0];
	for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) {
		lineStarts.push(i + 1);
	}

	return { unitStarts, unitEnds, spent, lineStarts, total };
}

let cachedText: string | null = null;
let cachedCost: number | null = null;
let cachedIndex: DocIndex | null = null;

/**
 * Index `text`, reusing the previous result when nothing has changed. The
 * reading view post-processor runs once per rendered block against the same
 * document, so this turns N scans per render into one.
 */
export function indexDoc(text: string, imageCost: number): DocIndex {
	if (cachedIndex && text === cachedText && imageCost === cachedCost) {
		return cachedIndex;
	}
	cachedText = text;
	cachedCost = imageCost;
	cachedIndex = buildIndex(text, imageCost);
	return cachedIndex;
}

function perPage(wordsPerPage: number): number {
	return Math.max(1, Math.floor(wordsPerPage));
}

export function totalCost(index: DocIndex): number {
	return index.total;
}

export function totalPages(index: DocIndex, wordsPerPage: number): number {
	return Math.max(1, Math.ceil(index.total / perPage(wordsPerPage)));
}

/**
 * Where each page after the first begins. A boundary landing on the very last
 * unit is dropped: an exactly-500-word note is one page, not one page plus an
 * empty second.
 *
 * Both edges of the gap between two units are reported, because the surfaces
 * need different ones. The editor draws at `start`, so the whitespace between
 * them stays behind on the page that is ending rather than indenting the first
 * character of the new one. Reading view maps a boundary to the block holding
 * it, which is the block `end` falls in.
 */
export function pageBreaks(
	index: DocIndex,
	wordsPerPage: number,
): PageBreak[] {
	const step = perPage(wordsPerPage);
	const breaks: PageBreak[] = [];
	let boundary = step;
	let page = 2;

	for (let i = 0; i < index.spent.length - 1; i++) {
		while (boundary <= (index.spent[i] ?? 0)) {
			const end = index.unitEnds[i];
			const start = index.unitStarts[i + 1];
			if (end !== undefined && start !== undefined) {
				// One costly embed can straddle several boundaries. They all
				// land in the same place, so keep one rule showing the page the
				// reader actually resumes on.
				const last = breaks[breaks.length - 1];
				if (last && last.start === start) last.page = page;
				else breaks.push({ end, start, page });
			}
			page++;
			boundary += step;
		}
	}

	return breaks;
}

/** Which page `offset` falls on, counting from 1. */
export function pageAt(
	index: DocIndex,
	offset: number,
	wordsPerPage: number,
): number {
	// Binary search for the number of units that end at or before `offset`.
	let lo = 0;
	let hi = index.unitEnds.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		const end = index.unitEnds[mid];
		if (end !== undefined && end <= offset) lo = mid + 1;
		else hi = mid;
	}
	const cost = lo > 0 ? (index.spent[lo - 1] ?? 0) : 0;
	const page = Math.floor(cost / perPage(wordsPerPage)) + 1;
	return Math.min(page, totalPages(index, wordsPerPage));
}

/**
 * Half-open offset range `[from, to)` covered by source lines `first`..`last`
 * (0-based, inclusive), for mapping a rendered reading-view block back onto the
 * document.
 */
export function lineRange(
	index: DocIndex,
	first: number,
	last: number,
	textLength: number,
): [number, number] {
	return [
		index.lineStarts[first] ?? textLength,
		index.lineStarts[last + 1] ?? textLength,
	];
}
