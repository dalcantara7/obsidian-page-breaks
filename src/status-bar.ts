import { MarkdownView, debounce } from 'obsidian';
import { indexDoc, pageAt, totalPages } from './pagination';
import type PageBreaksPlugin from './main';

/**
 * `Page 3 of 12` beside the built-in word and character counts.
 *
 * Reading view has no cursor, so it falls back to the total on its own.
 */
export class PageStatus {
	private readonly el: HTMLElement;

	/** Debounced so a burst of keystrokes costs one recount, not one each. */
	readonly update: () => void;

	constructor(private readonly plugin: PageBreaksPlugin) {
		this.el = plugin.addStatusBarItem();
		this.el.addClass('pb-status');
		this.update = debounce(() => this.render(), 200, true);
	}

	private render(): void {
		const view = this.plugin.app.workspace.getActiveViewOfType(MarkdownView);
		if (!view) {
			this.el.setText('');
			return;
		}

		const { editor } = view;
		const { wordsPerPage, imageCost } = this.plugin.settings;
		const index = indexDoc(editor.getValue(), imageCost);
		const pages = totalPages(index, wordsPerPage);

		if (view.getMode() === 'preview') {
			this.el.setText(pages === 1 ? '1 page' : `${pages} pages`);
			return;
		}

		const offset = editor.posToOffset(editor.getCursor());
		this.el.setText(`Page ${pageAt(index, offset, wordsPerPage)} of ${pages}`);
	}
}
