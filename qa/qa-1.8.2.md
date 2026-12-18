# JMT Studio v1.8.2 — QA Record

**Version:** 1.8.2

## 580. Settings never freezes the window while it measures [B-834]

*B-834*

- [x] TC-5495: Open Settings with a large build cache: the window keeps responding (no Not Responding), and Cached Builds and Build Space each fill in when their size arrives.
- [x] TC-5496: Click Check Now while the sizes are still measuring: it shows Checking at once and finishes; no button waits for the measuring.
- [x] TC-5497: Clear the cached builds, and Reset build space: each measures again and the window stays responsive throughout.

## 581. A bundle shipped collapsed is put back together by the catalog's recipe [B-822]

*B-822*

- [x] TC-5498: Import BK Survivor2 Bundle (the base font plus the color pieces): the review lists each color as its own font with the catalog's name, demo and link; the pieces are not offered as fonts.
- [x] TC-5499: Import it: each color is an ordinary font in the library, its files linked to the ones already there (the added size is small), and each plays.
- [x] TC-5500: Import a copy that is close to the bundle but not complete: the review says so and offers Watch how to build them, which opens the vendor's how-to video.
- [x] TC-5501: Import the base font exported on its own, with no pieces: it comes in as a plain font, with no bundle message.
- [x] TC-5502: Play chips on a built color row play that color's sounds.

## 582. Found fonts take the folders that tell them apart [B-823]

*B-823*

- [x] TC-5503: Import a pack laid out Color/Crossguard/Proffie (KSith Survivor): each color comes in under a name that includes the folder that differs (Blue_Crossguard), not the same name for every color.

## 583. One import decision for every door: already yours, join, replace, bundles [B-824]

*B-824*

- [x] TC-5504: Import a font you already have, unchanged: the one already-in-your-library dialog shows and nothing is added.
- [x] TC-5505: Import a download holding all of one of your sources and more: it replaces that source, your fonts move onto it, and a font with sounds only it had keeps them and reads Customized.
- [x] TC-5506: Import a bundle beside a single font of the same name that the catalog names as a different product (Survivor2-Blue_v1): the bundle comes in as its own source.
- [x] TC-5507: Import a piece the catalog places in a bundle you hold: it joins that source, and the summary reports the bytes added and the size on disk.
- [x] TC-5508: Cancel any of these reviews: nothing in the library changed.
- [x] TC-5509: Bulk import a folder holding a bundle's pieces: they show as one bundle row with each font's own demo box; a bundle you already hold shows the same way with its pieces counted and its extras line, and the counts screen counts fonts.
- [x] TC-5510: Re-import an export holding a customized font: its row offers to restore the customized copy, with play chips and a demo box.
- [x] TC-5511: Import an SD card font, then its original download: the download replaces the source, the font moves onto its folder, and the summary says which sounds it keeps of its own.

## 584. Each font's tags on its row in a single import [B-039]

*B-039*

- [x] TC-5512: Import a zip of one catalog font (Dark Ani): the row's link panel is open with Demo and Tags, Tags filled from the catalog (Anakin Skywalker).
- [x] TC-5513: Type a tag in the row's Add tag box (Prequels) and press Enter: it becomes a chip, like the tag bars on a font and a source. Add to Library: the font is saved with both tags.
- [x] TC-5514: Import a bundle (Survivor2_Bundle_v1): each row's Tags shows that font's catalog tags without the bundle's own name, which every font still gets from the source.
- [x] TC-5515: Remove one row's tag chip with its x and add a tag on another, then import: the font without chips has only the source's tag, the other has its tags plus the new one.
- [x] TC-5516: Close a row's panel with the link button or Escape: Tags closes with Demo, and the button stays lit while the row has tags.
- [x] TC-5517: Type a tag in a row's Add tag box and click Add to Library without pressing Enter: the typed tag is saved too, as the bulk Tag all fonts bar does.
- [x] TC-5518: With a library that has tags, pick a suggestion in a row's Add tag box: it is added as a chip at once, as in the other tag bars.
- [x] TC-5519: Bulk review: open a catalog font's Details: Tags shows its catalog tags as chips (V-Der: Darth Vader). Add one with Enter, pick one from the suggestions, remove another font's chip with its x, leave text typed on a third, then Import: each font is saved with what its row showed, the typed text included.
- [x] TC-5520: Single import of more than one font (a bundle zip, a folder, or a download): Tag all fonts shows under Source Name; add a tag there and Add to Library: every font gets it, beside the source name and its own row tags. Import a single font: Tag all fonts is not shown.
- [x] TC-5521: Single import font card: the link button has no outline, its symbol sits 8px from the hum button as the name box sits 8px from the font button; the same in the bulk review.
- [x] TC-5522: Single import: open a font's Demo with the link button: the Demo field has paste and clear inside it, like every other link field. Copy a web address, click paste: it fills the field; copy plain text, click paste: nothing changes.

## 585. A bundle in the bulk review is one card of font cards

*B-822, B-824, B-835*

- [x] TC-5523: Bulk import a folder holding BK's Survivor2_Bundle_v1.zip with nothing of it in the library: the bundle is one dark card under BKSaberSounds showing 9 fonts (the base and the 8 colors the recipe builds), its Link filled with the bundle's store page, and a font card for each font: tick, name, folder, font and hum buttons, sound count, link button, Demo, and Details with Tags.
- [x] TC-5524: In that bundle card, play a color font's font and hum buttons: each plays that font's own sounds.
- [x] TC-5525: Tick Prefix font names with: every font card's name gains the prefix at once; change the prefix text: the names follow. Type over one card's name first, then tick the prefix: that name keeps what was typed. Import: the fonts carry the names the cards showed, the prefix added once.
- [x] TC-5526: Untick one font card in a bundle and import: that font is not added to the library; the rest are, in one source. The unticked font's files are still in the source, and its window offers it: + Add more fonts from source (1).
- [x] TC-5527: Bulk import KSith's separate Survivor II color zips plus _Extras.zip with nothing of it in the library: one Survivor II bundle card under KSith with 24 ticked font cards and a line under them, Extras _Extras.zip, 397 sounds; no row under Unknown and no archive with no sound font on the summary. Import: the extras are in the Survivor II source's Files.
- [x] TC-5528: Bulk import one zip that holds several fonts (KSith's Survivor II Bundle.zip) after importing it once and adding only some of its fonts (or deleting some): its files are all in the library, so the bundle counts as already in your library and every card starts unticked. Only the cards of fonts in the library say Already in your library. The bundle's own row has no note comparing the whole download to one of your fonts. The source's window offers the rest: + Add more fonts from source (N).
- [x] TC-5529: Bulk import the unzipped Survivor2_Bundle_v1 folder (one font for several boards with a tracks folder beside them): no shared tracks folder is reported, and after import the tracks folder is in the source's Files.
- [x] TC-5530: A source with fonts not yet in the library (import a bundle and add two of its fonts): its window's button reads + Add more fonts from source (N) with N the fonts left, and the tooltip says This source has N more fonts that are not in your library. Pick which to add. With every font added, no number shows and the tooltip says every font is in your library.

## Bug Log

| ID | Found in | Severity | Description | Status |
|----|----------|----------|-------------|--------|
| BUG-001 | TC-5500 | P4 | Near-miss review note: the Watch how to build them link drew in the browser's default dark blue on the dark dialog, hard to read. | Fixed in 211939d (app link blue) |

## Sign-off

- [x] All P1 bugs resolved
- [x] All P2 bugs resolved
- [x] P3/P4 bugs reviewed and triaged
- [ ] Both dark and light modes verified
- [x] Tested on Windows
- [ ] Tested on macOS
- [ ] Tested on Linux
- [x] **Windows code signing applied**
- [x] **Linux `.deb` metadata complete**
- [x] Ready to ship

macOS and Linux were not tested this cycle: nothing in 1.8.2 is platform specific (decided 2026-12-17). Ready to ship given 2026-12-17.

Key service at launch (published 2026-12-17 4:48 PM MST, read 4:49 PM MST): 44 installs (win32 37, darwin 4, linux 3), 11 replaced. Corrected 2026-12-17 10:50 PM MST: 23 of the 44 were our own dev and QA test profiles, which registered like installs; they are now marked dev and counted apart. That leaves 21: the 1.8 baseline of 10 plus 11 outside installs.
