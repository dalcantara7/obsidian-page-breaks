import {
	App,
	PluginSettingTab,
	SettingDefinitionItem,
	debounce,
} from 'obsidian';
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

type SettingKey = keyof PageBreaksSettings;

/** Controls the user types into, where saving should wait for a pause. */
const TYPED_KEYS = new Set<SettingKey>([
	'wordsPerPage',
	'imageCost',
	'gapLines',
	'labelPrefix',
]);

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

function wholeNumber(least: number) {
	return (value: number): string | void => {
		if (!Number.isFinite(value)) return 'Enter a number.';
		if (!Number.isInteger(value)) return 'Enter a whole number.';
		if (value < least) return `Enter ${least} or more.`;
	};
}

function numberBetween(least: number, most: number) {
	return (value: number): string | void => {
		if (!Number.isFinite(value)) return 'Enter a number.';
		if (value < least || value > most) {
			return `Enter a value between ${least} and ${most}.`;
		}
	};
}

export class PageBreaksSettingTab extends PluginSettingTab {
	/*
	 * Persisting redraws every open editor and preview, so typed controls save
	 * on a trailing edge. Without it, typing "1500" into words per page passes
	 * through "1" and briefly builds a break after every word in the note.
	 */
	private readonly saveLater: () => void;

	constructor(
		app: App,
		private readonly plugin: PageBreaksPlugin,
	) {
		super(app, plugin);
		this.saveLater = debounce(
			() => void this.plugin.saveSettings(),
			400,
			true,
		);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: 'Show page breaks',
				desc: 'Draw a rule wherever a page would end. Also available as a command you can bind to a hotkey.',
				control: {
					type: 'toggle',
					key: 'enabled',
					defaultValue: DEFAULT_SETTINGS.enabled,
				},
			},
			{
				type: 'group',
				heading: 'Page size',
				items: [
					{
						name: 'Words per page',
						desc: 'How many words count as one page.',
						control: {
							type: 'number',
							key: 'wordsPerPage',
							defaultValue: DEFAULT_SETTINGS.wordsPerPage,
							placeholder: String(DEFAULT_SETTINGS.wordsPerPage),
							min: 1,
							step: 50,
							validate: wholeNumber(1),
						},
					},
					{
						name: 'Image cost',
						desc: imageCostDesc(),
						aliases: ['image', 'video', 'embed', 'attachment', 'pb'],
						control: {
							type: 'number',
							key: 'imageCost',
							defaultValue: DEFAULT_SETTINGS.imageCost,
							placeholder: String(DEFAULT_SETTINGS.imageCost),
							min: 0,
							step: 25,
							validate: wholeNumber(0),
						},
					},
				],
			},
			{
				type: 'group',
				heading: 'Appearance',
				items: [
					{
						name: 'Gap size',
						desc: 'Blank space opened at each break, measured in lines of text.',
						aliases: ['spacing', 'margin'],
						control: {
							type: 'number',
							key: 'gapLines',
							defaultValue: DEFAULT_SETTINGS.gapLines,
							placeholder: String(DEFAULT_SETTINGS.gapLines),
							min: 0,
							max: 20,
							step: 0.5,
							validate: numberBetween(0, 20),
						},
					},
					{
						name: 'Line style',
						desc: 'How the break is drawn.',
						control: {
							type: 'dropdown',
							key: 'lineStyle',
							defaultValue: DEFAULT_SETTINGS.lineStyle,
							options: LINE_STYLES,
						},
					},
					{
						name: 'Show page number',
						desc: 'Label each break with the page it starts.',
						control: {
							type: 'toggle',
							key: 'showLabel',
							defaultValue: DEFAULT_SETTINGS.showLabel,
						},
					},
					{
						name: 'Page number prefix',
						desc: 'Text before the number on each break. Leave empty for just the number.',
						aliases: ['label'],
						visible: () => this.plugin.settings.showLabel,
						control: {
							type: 'text',
							key: 'labelPrefix',
							defaultValue: DEFAULT_SETTINGS.labelPrefix,
							placeholder: DEFAULT_SETTINGS.labelPrefix,
						},
					},
				],
			},
		];
	}

	/**
	 * The inherited implementation writes to `plugin.settings` but knows
	 * nothing about pushing the change into open editors and previews, which
	 * is what `saveSettings` does.
	 */
	override setControlValue(key: string, value: unknown): void | Promise<void> {
		Object.assign(this.plugin.settings, { [key]: value });

		// The prefix row's `visible` predicate reads showLabel, and predicates
		// are only re-evaluated on request.
		if (key === 'showLabel') this.refreshDomState();

		if (TYPED_KEYS.has(key as SettingKey)) {
			this.saveLater();
			return;
		}
		return this.plugin.saveSettings();
	}
}
