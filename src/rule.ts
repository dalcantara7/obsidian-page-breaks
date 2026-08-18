import type { PageBreaksSettings } from './settings';

/** The subset of settings that decides how a break is drawn. */
export type BreakLook = Pick<
	PageBreaksSettings,
	'lineStyle' | 'showLabel' | 'labelPrefix' | 'gapLines'
>;

export function lookOf(settings: PageBreaksSettings): BreakLook {
	return {
		lineStyle: settings.lineStyle,
		showLabel: settings.showLabel,
		labelPrefix: settings.labelPrefix,
		gapLines: settings.gapLines,
	};
}

export function sameLook(a: BreakLook, b: BreakLook): boolean {
	return (
		a.lineStyle === b.lineStyle &&
		a.showLabel === b.showLabel &&
		a.labelPrefix === b.labelPrefix &&
		a.gapLines === b.gapLines
	);
}

/** An empty prefix leaves a bare page number, with no stray leading space. */
export function labelText(prefix: string, page: number): string {
	const trimmed = prefix.trim();
	return trimmed ? `${trimmed} ${page}` : String(page);
}

/** Size of the blank space a break opens, as a CSS length. */
export function setGap(el: HTMLElement, gapLines: number): void {
	el.style.setProperty(
		'--pb-gap',
		`calc(${gapLines} * var(--line-height-normal, 1.5) * 1em)`,
	);
}

/**
 * Build the rule. It is absolutely positioned within whatever opened the gap —
 * the sized anchor in the editor, the padded block in reading view — so it
 * always lands centred in that space.
 */
export function createRule(
	parent: HTMLElement,
	page: number,
	look: BreakLook,
): HTMLElement {
	const rule = parent.createSpan({
		cls: ['pb-rule', `pb-rule--${look.lineStyle}`],
	});
	if (look.showLabel) {
		rule.createSpan({
			cls: 'pb-label',
			text: labelText(look.labelPrefix, page),
		});
	}
	return rule;
}
