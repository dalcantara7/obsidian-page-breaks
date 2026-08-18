import { App, PluginSettingTab, Setting, debounce } from 'obsidian';
import type PageBreaksPlugin from './main';

export const LINE_STYLES = {
	solid: 'Solid',
	dashed: 'Dashed',
	dotted: 'Dotted',
	double: 'Double',
	fade: 'Fade',
} as const;

export type LineStyle = keyof typeof LINE_STYLES;

export interface PageBreaksSettings {
	enabled: boolean;
	wordsPerPage: number;
	imageCost: number;
	gapLines: number;
	lineStyle: LineStyle;
	showLabel: boolean;
	labelPrefix: string;
}

export const DEFAULT_SETTINGS: PageBreaksSettings = {
	enabled: true,
	wordsPerPage: 500,
	imageCost: 125,
	gapLines: 3,
	lineStyle: 'dashed',
	showLabel: true,
	labelPrefix: 'Page',
};

/**
 * The per-embed override is the only syntax this plugin asks anyone to learn,
 * so it is spelled out where the default is set rather than buried in a README.
 */
function imageCostDesc(): DocumentFragment {
	const desc = new DocumentFragment();
	desc.append(
		'How many words an embedded image, video, or note is worth. Only embeds on a line of their own are charged; one sitting mid-sentence costs nothing. Override a single embed by adding ',
	);
	desc.createEl('code', { text: '|pb<words>' });
	desc.append(' to it — ');
	desc.createEl('code', { text: '![[photo.png|pb250]]' });
	desc.append(
		' costs 250 words. Obsidian ignores it, so its own sizing such as ',
	);
	desc.createEl('code', { text: '|400' });
	desc.append(' still means width and can be combined: ');
	desc.createEl('code', { text: '![[photo.png|pb250|400]]' });
	desc.append('.');
	return desc;
}

export class PageBreaksSettingTab extends PluginSettingTab {
	/*
	 * Saving redraws every open editor and preview, so text fields — which fire
	 * on every keystroke — save on a trailing edge instead. Without this,
	 * typing "1500" into words per page passes through "1" and briefly builds a
	 * break after every word in the note.
	 */
	private readonly saveLater: () => void;

	constructor(
		app: App,
		private readonly plugin: PageBreaksPlugin,
	) {
		super(app, plugin);
		// resetTimer, so a save happens once typing stops rather than partway
		// through a burst — otherwise "1500" still saves on its way past "15".
		this.saveLater = debounce(
			() => void this.plugin.saveSettings(),
			400,
			true,
		);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName('Show page breaks')
			.setDesc(
				'Draw a rule wherever a page would end. The same toggle is available as a command you can bind to a hotkey.',
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enabled)
					.onChange(async (value) => {
						this.plugin.settings.enabled = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Words per page')
			.setDesc('How many words count as one page.')
			.addText((text) =>
				text
					.setPlaceholder(String(DEFAULT_SETTINGS.wordsPerPage))
					.setValue(String(this.plugin.settings.wordsPerPage))
					.onChange((value) => {
						const words = Number.parseInt(value, 10);
						if (!Number.isFinite(words) || words < 1) return;
						this.plugin.settings.wordsPerPage = words;
						this.saveLater();
					}),
			);

		new Setting(containerEl)
			.setName('Image cost')
			.setDesc(imageCostDesc())
			.addText((text) =>
				text
					.setPlaceholder(String(DEFAULT_SETTINGS.imageCost))
					.setValue(String(this.plugin.settings.imageCost))
					.onChange((value) => {
						const cost = Number.parseFloat(value);
						if (!Number.isFinite(cost) || cost < 0) return;
						this.plugin.settings.imageCost = cost;
						this.saveLater();
					}),
			);

		new Setting(containerEl)
			.setName('Gap size')
			.setDesc(
				'Blank space opened at each break, measured in lines of text.',
			)
			.addText((text) =>
				text
					.setPlaceholder(String(DEFAULT_SETTINGS.gapLines))
					.setValue(String(this.plugin.settings.gapLines))
					.onChange((value) => {
						const lines = Number.parseFloat(value);
						if (!Number.isFinite(lines) || lines < 0 || lines > 20) {
							return;
						}
						this.plugin.settings.gapLines = lines;
						this.saveLater();
					}),
			);

		new Setting(containerEl)
			.setName('Line style')
			.setDesc('How the break is drawn.')
			.addDropdown((dropdown) =>
				dropdown
					.addOptions(LINE_STYLES)
					.setValue(this.plugin.settings.lineStyle)
					.onChange(async (value) => {
						this.plugin.settings.lineStyle = value as LineStyle;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Show page number')
			.setDesc('Label each break with the page it starts.')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.showLabel)
					.onChange(async (value) => {
						this.plugin.settings.showLabel = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Page number prefix')
			.setDesc(
				'Text before the number on each break. Leave empty for just the number.',
			)
			.addText((text) =>
				text
					.setPlaceholder(DEFAULT_SETTINGS.labelPrefix)
					.setValue(this.plugin.settings.labelPrefix)
					.onChange((value) => {
						this.plugin.settings.labelPrefix = value;
						this.saveLater();
					}),
			);
	}
}
