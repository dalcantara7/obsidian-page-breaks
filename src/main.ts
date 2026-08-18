import { EditorView } from '@codemirror/view';
import { MarkdownView, Notice, Plugin } from 'obsidian';
import { pageBreakExtension, refreshPageBreaks } from './editor-extension';
import { pageBreakPostProcessor } from './reading-view';
import {
	DEFAULT_SETTINGS,
	PageBreaksSettingTab,
	PageBreaksSettings,
} from './settings';
import { PageStatus } from './status-bar';

export default class PageBreaksPlugin extends Plugin {
	settings!: PageBreaksSettings;

	/** Every live editor, so settings changes can force a redraw. */
	private readonly editorViews = new Set<EditorView>();
	private status!: PageStatus;

	async onload() {
		await this.loadSettings();
		this.status = new PageStatus(this);

		const getSettings = () => this.settings;

		this.registerEditorExtension(
			pageBreakExtension(getSettings, this.editorViews),
		);
		// There is no workspace event for cursor movement, so the status bar
		// listens to the editor directly.
		this.registerEditorExtension(
			EditorView.updateListener.of((update) => {
				if (update.docChanged || update.selectionSet) {
					this.status.update();
				}
			}),
		);
		this.registerMarkdownPostProcessor(pageBreakPostProcessor(getSettings));
		this.registerEvent(
			this.app.workspace.on('active-leaf-change', () =>
				this.status.update(),
			),
		);

		this.addCommand({
			id: 'toggle',
			name: 'Toggle visibility',
			callback: async () => {
				this.settings.enabled = !this.settings.enabled;
				await this.saveSettings();
				new Notice(
					this.settings.enabled
						? 'Page breaks on'
						: 'Page breaks off',
				);
			},
		});

		this.addSettingTab(new PageBreaksSettingTab(this.app, this));
		this.app.workspace.onLayoutReady(() => this.status.update());
	}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<PageBreaksSettings>,
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.redraw();
	}

	/** Push the current settings into every open editor and preview. */
	private redraw() {
		for (const view of this.editorViews) {
			view.dispatch({ effects: refreshPageBreaks.of(null) });
		}
		this.app.workspace.iterateAllLeaves((leaf) => {
			const { view } = leaf;
			if (view instanceof MarkdownView && view.getMode() === 'preview') {
				view.previewMode.rerender(true);
			}
		});
		this.status.update();
	}
}
