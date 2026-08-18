import { RangeSetBuilder, StateEffect } from '@codemirror/state';
import {
	Decoration,
	DecorationSet,
	EditorView,
	PluginValue,
	ViewPlugin,
	ViewUpdate,
	WidgetType,
} from '@codemirror/view';
import { indexDoc, pageBreaks } from './pagination';
import { BreakLook, createRule, lookOf, sameLook, setGap } from './rule';
import type { PageBreaksSettings } from './settings';

/** Dispatched at every live editor when settings change. */
export const refreshPageBreaks = StateEffect.define<null>();

/**
 * The widget is a full-width inline block, so it cannot share a line with the
 * text around it: it drops onto a line of its own at exactly the boundary word,
 * opening the gap there even in the middle of a paragraph. The rule is
 * positioned inside it.
 */
class PageBreakWidget extends WidgetType {
	constructor(
		private readonly page: number,
		private readonly look: BreakLook,
	) {
		super();
	}

	eq(other: PageBreakWidget): boolean {
		return other.page === this.page && sameLook(other.look, this.look);
	}

	toDOM(): HTMLElement {
		const anchor = createSpan({ cls: 'pb-anchor' });
		setGap(anchor, this.look.gapLines);
		createRule(anchor, this.page, this.look);
		return anchor;
	}

	ignoreEvent(): boolean {
		return false;
	}
}

/**
 * Draws page breaks in Live Preview and Source mode — both are the same
 * CodeMirror instance, so one extension covers them.
 *
 * `views` collects every live editor so the plugin can force a rebuild when
 * settings change, without reaching into Obsidian's undocumented `editor.cm`.
 */
export function pageBreakExtension(
	getSettings: () => PageBreaksSettings,
	views: Set<EditorView>,
) {
	return ViewPlugin.fromClass(
		class implements PluginValue {
			decorations: DecorationSet;

			constructor(private readonly view: EditorView) {
				views.add(view);
				this.decorations = build(view, getSettings());
			}

			update(update: ViewUpdate): void {
				const refreshed = update.transactions.some((tr) =>
					tr.effects.some((effect) => effect.is(refreshPageBreaks)),
				);
				if (update.docChanged || refreshed) {
					this.decorations = build(update.view, getSettings());
				}
			}

			destroy(): void {
				views.delete(this.view);
			}
		},
		{ decorations: (plugin) => plugin.decorations },
	);
}

function build(
	view: EditorView,
	settings: PageBreaksSettings,
): DecorationSet {
	if (!settings.enabled) return Decoration.none;

	const { doc } = view.state;
	const index = indexDoc(doc.toString(), settings.imageCost);
	const breaks = pageBreaks(index, settings.wordsPerPage);
	const look = lookOf(settings);
	const builder = new RangeSetBuilder<Decoration>();

	for (const { start, page } of breaks) {
		if (start > doc.length) continue;
		builder.add(
			start,
			start,
			Decoration.widget({
				widget: new PageBreakWidget(page, look),
				// Before anything else at this offset, so the break clears any
				// markup Live Preview hides at the head of the word.
				side: -1,
			}),
		);
	}

	return builder.finish();
}
