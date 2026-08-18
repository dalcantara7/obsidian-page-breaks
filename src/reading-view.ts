import type { MarkdownPostProcessorContext } from 'obsidian';
import { indexDoc, lineRange, pageBreaks } from './pagination';
import { createRule, lookOf, setGap } from './rule';
import type { PageBreaksSettings } from './settings';

/**
 * Draws page breaks in Reading view.
 *
 * The post-processor sees one rendered block at a time, so each block is mapped
 * back to its source line range and checked against the same break offsets the
 * editor uses. There is no anchor to split a paragraph with here, so the gap is
 * padding on the block and the rule sits centred in it — block-accurate rather
 * than word-accurate. Page numbers come from the shared index, so they match
 * the editor and the status bar exactly.
 */
export function pageBreakPostProcessor(
	getSettings: () => PageBreaksSettings,
) {
	return (el: HTMLElement, ctx: MarkdownPostProcessorContext): void => {
		const settings = getSettings();
		if (!settings.enabled) return;
		if (el.hasClass('pb-host')) return;

		// Null inside embeds and callouts, where there is no source mapping.
		const section = ctx.getSectionInfo(el);
		if (!section) return;

		const index = indexDoc(section.text, settings.imageCost);
		const breaks = pageBreaks(index, settings.wordsPerPage);
		if (breaks.length === 0) return;

		const [from, to] = lineRange(
			index,
			section.lineStart,
			section.lineEnd,
			section.text.length,
		);
		// `end` rather than `start`: the rule goes at the foot of the block the
		// page ends in, which is where the last unit of the page lives.
		const found = breaks.find(({ end }) => end >= from && end < to);
		if (!found) return;

		el.addClass('pb-host');
		setGap(el, settings.gapLines);
		const rule = createRule(el, found.page, lookOf(settings));
		rule.addClass('pb-rule--block');
	};
}
