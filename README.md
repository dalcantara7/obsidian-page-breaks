# Page Breaks

Obsidian has no concept of a page, so long-form writing gives you no sense of
how long a piece is actually getting. This plugin draws a thin rule wherever a
page would end, and puts `Page 3 of 12` in the status bar next to the built-in
word and character counts.

Each break opens a few lines of blank space, so a page ending actually reads as
one instead of as a rule squeezed between two lines of text. That space is drawn
by the editor, not stored: **nothing is ever written into your notes** — no
inserted `---`, no HTML, no frontmatter. Turn the plugin off and your markdown is
byte-for-byte what it was.

## How a page is measured

A page is **500 words** by default, configurable in settings.

Words, not inches. A pixel- or geometry-based measure would drift every time you
resized the window, changed zoom, or toggled readable line length. Counting words
means the page count stays truthful regardless of how the editor happens to be
laid out.

YAML frontmatter is excluded from the count. Headings and code blocks are
counted as ordinary words, matching Obsidian's own word count.

## Images, video, and embedded notes

An embed takes up page space while contributing almost no words, so counting its
markup as prose would badly under-report an illustrated note. Instead every
embed is charged a cost in words — **125 by default**, a quarter of a page.

Only embeds sitting on a line of their own are charged; one in the middle of a
sentence is icon-sized and costs nothing. The bang is what makes an embed:
`![[photo.png]]` and `![alt](photo.png)` are charged, while `[[photo.png]]` and
`[alt](photo.png)` are ordinary links and count as the text they are. An
`![[...]]` shown inside a code block is being displayed rather than rendered, so
it counts as text too.

When one embed deserves a different cost, add `|pb<words>` to it:

```markdown
![[diagram.png|pb40]]           a small figure, 40 words
![[hero.jpg|pb500]]             a full page
![[clip.mp4|pb250]]             half a page
![[Some Note|pb800]]            an embedded note that runs long
```

`pb` is deliberately not a number, so Obsidian reads it as alias text and its
own sizing is untouched — `|400` still means 400 pixels wide, and the two
combine: `![[photo.png|pb250|400]]`.

Embedded notes are charged the same flat cost rather than having their contents
counted, so a chain of embeds can't send the count recursive.

## Where it draws

| Surface | Placement |
| --- | --- |
| Live Preview | At the exact word the page turns on, splitting the paragraph there |
| Source mode | At the exact word the page turns on, splitting the paragraph there |
| Reading view | At the bottom of the block the boundary falls in |

A real page break splits a paragraph mid-sentence, and so does this one in the
editor. Reading view has no anchor to split with, so it is block-accurate rather
than word-accurate. Page numbers come from the same index in all three, so they
never disagree.

The status bar shows `Page 3 of 12` while editing, and `12 pages` in Reading
view where there is no cursor.

## Settings

| Setting | Default | |
| --- | --- | --- |
| Show page breaks | on | Also available as a command |
| Words per page | 500 | |
| Image cost | 125 | Words an embed is worth; override per embed with `\|pb<words>` |
| Gap size | 3 | Blank space opened at each break, in lines of text |
| Line style | Dashed | Solid, dashed, dotted, double, or fade |
| Show page number | on | Label beside the rule |
| Page number prefix | `Page` | `pg` gives `pg 2`; empty gives a bare `2` |

Settings are declared through Obsidian's declarative settings API, so they turn
up in the settings search box rather than only under this plugin's own tab.
That API requires **Obsidian 1.13.0 or later**, which is the plugin's
`minAppVersion`.

The command **Page Breaks: Toggle visibility** hides and restores the rules in
all three modes at once. It ships unbound — assign a hotkey under
**Settings → Hotkeys**. The status bar page count stays visible either way.

Rules are hidden when printing or exporting to PDF.

## Development

```bash
npm install
npm run dev     # watch build
npm run build   # typecheck + production bundle
npm run lint
```

If your vault lives in iCloud Drive, keep dependencies out of sync:

```bash
mv node_modules node_modules.nosync && ln -s node_modules.nosync node_modules
```

## License

0-BSD, inherited from the Obsidian sample plugin template.
