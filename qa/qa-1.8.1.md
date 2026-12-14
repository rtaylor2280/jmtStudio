# JMT Studio v1.8.1 — QA Record (patch from release/1.8)

**Version:** 1.8.1
**Tester:** Ryan Taylor
**Date:** 2026-12-13 (release QA 2026-12-10 to 2026-12-13)
**Platform / OS:** Windows 11 Pro (primary), macOS, Linux

Mark each test: ✅ Pass · ❌ Fail · ⏭ Skip (note reason). Sections and TCs continue the 1.8.0 / 1.9.0 numbering.
Every ticked case passed on 1.8.1.

---

## 498. A selected in-use style card keeps its in-use tint

*B-734*

- [x] TC-5102: Style Library with a config open: select a style card the config uses: it keeps the blue in-use tint with the selected outline, as a selected in-use font card does on Sound Fonts.
- [x] TC-5103: Select a style card the config does not use: it shows the plain selected highlight. Clear the selection: the in-use card shows its plain in-use tint again.

## 499. A font's last used style keeps its colors

*B-738*

- [x] TC-5104: Use a style on a font's preset with custom colors in its quotes and save: the font window's Last used style shows the style's name only, with no color dots. The colors stay with the preset (TC-5105).
- [x] TC-5105: Add that font to a new preset: the style comes in with the same colors in its quotes.
- [x] TC-5106: Use the same style on two fonts in different colors: each font keeps its own colors.
- [x] TC-5107: Use a different style on the font's preset and save: the font window's Last used style shows the new style, and a new preset on that font comes in with the new style.

## 500. Studio Data version reads as a version

*B-700*

- [x] TC-5108: About on a fresh install: Studio Data reads v1.0 (or v1.n after a data update), never a sum of dataset versions like v9 or v11.

## 501. Studio Data is locked behind one door

*B-701*

- [x] TC-5109: On a fresh install that is online, finish toolchain setup: a compile error shows its friendly message (the error messages opened with this install's key).
- [x] TC-5110: Then go offline and restart Studio: the same compile error still shows its friendly message.
- [x] TC-5111: Open a font from the catalogue that you hold the sounds for: its creator and name show. A catalogue font you do not hold shows nothing more than before.
- [x] TC-5112: About: Studio Data checks for updates through the Worker and reads its version; the raw data repo cannot be fetched without it.

## 502. App browser navigation bar

*B-757*

- [x] TC-5113: Open a browser window from Studio (a font's download link, or Find on the web): a small faint bar sits in the top-left corner with back, forward and reload; back and forward are greyed on the first page.
- [x] TC-5114: Hover the bar: it turns solid and widens to show the page's address. Move the mouse away: it narrows and fades again.
- [x] TC-5115: Follow two links, then use back and forward on the bar: the window moves through the pages, and each button greys out at its end.
- [x] TC-5116: Alt+Left and Alt+Right, and the mouse's side buttons, go back and forward. On a Mac, Cmd+[ and Cmd+] do the same.
- [x] TC-5117: Click the address, type a site name (kyberphonic.com) and press Enter: that site loads. Type plain words and press Enter: a Google search for them loads. Press Esc while typing: the current address comes back.
- [x] TC-5118: Click reload: the page reloads. With Studio in light mode the bar is light; in dark mode it is dark.

## 503. A config brings in the Studio styles file beside it

*B-761*

- [x] TC-5119: SD Export a config to a card, delete two of its styles from the Style Library, then Read my SD card and open the config: the two styles come back, and a summary lists only those two.
- [x] TC-5120: Open the same config again: it just opens, with no summary.
- [x] TC-5121: Open a config from a folder (Open) with the Studio styles file beside it: nothing is brought in. Styles come in from a styles file only through Read my SD card.
- [x] TC-5122: With no Style Library at all, open a config whose Studio styles file is beside it: a Style Library is created from that file with the JMT header, and the summary says it was created and how many styles it holds.
- [x] TC-5123: Export the whole Style Library onto a card next to a config, delete some styles, then open the config: every missing style comes back, the ones already there are skipped.
- [x] TC-5124: A style that uses a segment: export, delete the style (keep the segment), and open the config: the style comes back once, with no duplicate or numbered copy, and the library still holds one copy of each segment.
- [x] TC-5125: A styles file beside the config that Studio did not write (hand-written, or a creator's file): nothing is brought in when the config opens.
- [x] TC-5126: In the card viewer, a Studio styles file or a creator's style file offers Add; when every style in it is already in the library, Add is greyed.
- [x] TC-5127: The summary has an Eject on a card and none for a folder; Done closes it.

## 504. Style Library Append matches by contents, not name

*B-746*

- [x] TC-5128: Append a file holding a style identical to one in the library (comments and spacing aside): it is skipped and nothing is added.
- [x] TC-5129: Append a file with a style of the same name and different code: it comes in as name_2, and the summary names the rename. An open config that came with it is updated to use name_2.
- [x] TC-5130: Append a file with a style whose code matches a library style under another name: nothing is added, and the summary says the config now uses the library's name.
- [x] TC-5131: Append a file with a creator credit line above a style: the style keeps the published name from the credit, not a renamed one.
- [x] TC-5132: Append when nothing is new: no summary shows.
- [x] TC-5133: Undo after an Append: the library returns to what it was before.

## 505. Exact match in quotes when searching

*B-763*

- [x] TC-5134: Style Library: search "_2" with the quotes: only styles whose name or text holds _2 show. Without quotes, the usual folded search runs.
- [x] TC-5135: Type only an opening quote, then text: the quote is ignored and the search runs as usual until the closing quote is typed, then it becomes exact.
- [x] TC-5136: Search " rey" (quote, space, rey, quote): a style named Rey... shows, Greyscale does not.
- [x] TC-5137: Curly quotes (typed on a phone or pasted) work the same as straight ones.
- [x] TC-5138: A pair of quotes with nothing between them filters nothing.
- [x] TC-5139: Sound Fonts search: "_2" in quotes matches exactly in the same way.
- [x] TC-5140: Hover either search box: the tooltip says to put text in quotes for an exact match.

## 506. The splash shows the JMT Studio seal

*B-770*

- [x] TC-5141: Start JMT Studio: the splash shows the round JMT seal with JMT STUDIO across the top between two small crystals and jmtfoundry.com along the bottom, with no white square around it, on a dark or light desktop.

## 507. Styles come in only through Read my Proffie SD card

*B-766*

- [x] TC-5142: Open a config with Open from a folder that holds a Studio styles file or a whole Style Library export beside it: the config just opens, with no styles summary and no style rename prompt.
- [x] TC-5143: Quit and restart Studio with that config last open: it is restored with no styles summary.
- [x] TC-5144: Read my Proffie SD card with a Studio SD Export on it, Open a config: the dialog says the config opens in the Config Manager as a copy (Save to keep it) and that the card's Style Library styles you don't already have will be added to yours; after opening, a summary says how many were added.
- [x] TC-5145: With no Style Library yet, do the same: the dialog says the card's styles will be the very first in your brand new Style Library; the summary says JMT Studio created your Style Library with N styles, counting only styles that stand on their own (not helpers or segments).
- [x] TC-5146: After that, the Style Library opens in card view, not code view.
- [x] TC-5147: In both dialogs no word wraps alone onto the last line.

## 508. Stacked messages darken the dialog underneath, everywhere

*B-035*

- [x] TC-5148: Open a font's source detail and click Export source...: the Export question darkens the source detail, which stays in place behind it, the same as a confirm over any other dialog, in dark and light themes. (Delete source... hides the source detail instead, since its subject is being deleted.)

## 509. A stopped compile is not an error

*B-689, B-696*

- [x] TC-5149: Start a compile and press Abort: the dialog says Compile Aborted and the status bar reads Compile stopped with no red dot; a compile that really fails still reads Compile error in red.

## 510. Common folder Shift+click selects, never opens

*B-720*

- [x] TC-5150: With no common folder open and none selected, Shift+click a common folder. It is selected and does not open.
- [x] TC-5151: Then Shift+click a second common folder. Both, and any between, are selected; neither opens.
- [x] TC-5152: Open a common folder, then Shift+click another. The range runs from the open folder to the clicked one, and the clicked one does not open.
- [x] TC-5153: A plain click on a common folder still opens and closes it.

## 511. Style Library button, dialog and confirm use one name

*B-758*

- [x] TC-5154: Open a config whose written-out styles are all already in the Style Library, and link the library. The presets panel button reads Use Library Styles.
- [x] TC-5155: Click it. The dialog title is Use Library Styles, the line under it reads: The presets switch to the library's copies of their styles. The confirm reads Switch Presets.
- [x] TC-5156: Open a config with styles not yet in the library. The button reads Add N Styles to Library, the dialog title Add Styles to Library, the line reads: Each unique style becomes one library entry, and the presets using it switch to it. The confirm reads Add N Styles.
- [x] TC-5157: In that dialog, untick every new style. The confirm changes to Switch Presets.

## 512. A half-typed quote stays in its preset; names read as written

*B-713*

- [x] TC-5158: In a config with several presets, delete the closing quote from one preset's font field. The Presets sidebar keeps every preset.
- [x] TC-5159: Delete the opening quote instead. Every preset still shows.
- [x] TC-5160: Put the quote back. The sidebar reads the same as before the edit.
- [x] TC-5161: A preset named Ezra\nBridger shows as Ezra\nBridger in the sidebar and in its name field.
- [x] TC-5162: Edit that preset's name and save. The config still has the \n in the name.
- [x] TC-5163: Link the Style Library and open Add Styles to Library. That preset's style is suggested as EzraBridger, and its row reads Ezra Bridger, blade 1.

## 513. A comma between font folders is caught before compile

*B-712*

- [x] TC-5164: With a voicepack prop on ProffieOS 8, change one preset's font to Blind_Cowboy,common and compile. Before You Compile warns that the preset separates its folders with a comma, and does not offer to add ;common.
- [x] TC-5165: Click Fix the separator. The font field becomes Blind_Cowboy;common and the warning is gone on the next compile.
- [x] TC-5166: Put commas in two presets' font lists. One warning counts 2 presets, the button reads Fix the separators, and it fixes both.
- [x] TC-5167: A font list with only semicolons raises no comma warning.

## 514. Style Library fields show their check mark

*B-598*

- [x] TC-5168: Open a style in the Style Library and click the link button in the Source row. The link box shows a check mark beside the x.
- [x] TC-5169: Type a link and click the check mark. The box closes and shows the link; the bottom button reads Discard until Save.
- [x] TC-5170: The name, Creator and Source pencils each show a check mark while editing, and it closes the field.
- [x] TC-5171: Close with Discard. The style keeps its old values.

## 515. Wrappers are their own group, not styles

*B-768*

- [x] TC-5172: Open a Style Library holding templates that take class INNER with no default. Each is listed under Wrappers in Style Blocks with its source, and none is a style card or counted in the styles total.
- [x] TC-5173: A template that needs only numbers with no default (BootNormTime, BootAccelSpin) is listed under Helpers.
- [x] TC-5174: A template whose class parameter has a default (VolumePercentBlade) stays where it was (a segment here).
- [x] TC-5175: Click a wrapper's row. Its style window opens with its creator, source, and tags.
- [x] TC-5176: A library whose wrapper has the note Add to preset as StylePtr<Name>() opens with the note reading StylePtr<Name<YourStyle>>(); a helper's note is removed; the blue Auto-fixed on load line names them.
- [x] TC-5177: In the Config Manager, give blade 2 a wrapper from the style picker. Its Inner Style fills from blade 1 and the config compiles.
- [x] TC-5178: Give blade 1 a wrapper. It is written with Black inside, not empty angle brackets.
- [x] TC-5179: A segment used by a wrapper lists the wrapper under its uses.

## 516. The card door shows its dialogs one at a time

*B-767*

- [x] TC-5180: Read my Proffie SD card on a card whose config uses a style's old name and whose styles file brings in a new style. Open the config: the styles summary shows alone.
- [x] TC-5181: Press Done. The review of names your library has changed opens on its own; Apply updates the preset.
- [x] TC-5182: A card whose config uses no old names: only the styles summary shows.
- [x] TC-5183: Open a config with an old style name from Open or recent files: the review shows at once, as before.

## 517. SD Export is the card for the open config

*B-765*

- [x] TC-5184: Open a config and go to Sound Fonts with nothing selected. SD Export shows, with no count, and its tooltip speaks of the In use fonts.
- [x] TC-5185: Click SD Export with nothing selected. The SD Export dialog opens with the In use fonts, no other question.
- [x] TC-5186: A preset whose track lives in another font's folder (Survivor2-Blue/tracks/x.wav): that font counts in In use and goes on the card whole.
- [x] TC-5187: Select a font the config does not use and click SD Export. It asks The config's fonts (n) / Config + selected (n) / Cancel, with the Export font folder note; each button exports what it says.
- [x] TC-5188: Select only fonts the config uses. SD Export goes straight to its dialog with the config's fonts.
- [x] TC-5189: Close the config. SD Export is hidden with nothing selected, and reads SD Export (n) with a selection, exporting just those.
- [x] TC-5190: A config that needs a common folder, with none in the library: the row reads Common folder: No common folder, with a blue + Import; Export is greyed until Fonts only is chosen.
- [x] TC-5191: Click + Import. SD Export closes and the common folder import chooser opens.
- [x] TC-5192: A config naming a common folder the library lacks while it has another: use the default instead is offered, with + Import beside it.

## 518. SD Export refuses a card the board cannot read

*B-762*

- [x] TC-5193: With only exFAT cards in the readers, click SD Export: the dialog opens with each card greyed as 'is exFAT', the reason on hover, and none can be chosen.
- [x] TC-5194: On Windows, an exFAT card over 32 GB also gets the line that Windows' own format offers FAT32 only up to 32 GB; a card of 32 GB or less does not.
- [x] TC-5195: With an exFAT card and a FAT32 card in, SD Export opens; the exFAT card is greyed in the card list as 'is exFAT' with the reason on hover, and the FAT32 card can be chosen.
- [x] TC-5196: An NTFS card is refused the same way, named as NTFS.
- [x] TC-5197: A FAT16 card is not refused for its format.
- [x] TC-5198: Read my SD card on an exFAT card: the report says The board can't read an exFAT card, with the same advice, and its files can still be read.
- [x] TC-5199: On a Mac, an exFAT card's advice names Disk Utility's MS-DOS (FAT).

## 519. Copy color and Paste color on a blade

*B-772*

- [x] TC-5202: Right-click a blade, Copy color; right-click a blade of another color: Paste color shows under Copy color, and pasting sets that blade's color; one Ctrl+Z puts it back.
- [x] TC-5203: After Copy color, copy any other text, then right-click a blade: Paste color is not shown. It is also not shown on a blade that already has the copied color.

## 520. A blade's right-click menu opens at once on a large config

*B-773*

- [x] TC-5204: Open a config with 50+ presets and two blades (primary_saber.h). Select a preset and right-click a blade tile: the menu opens at once, with its copy counts.
- [x] TC-5205: Close and reopen Studio on the same config: the preset list and blade tiles appear without a long black window after the splash.
- [x] TC-5206: Change a style's color argument default in the Style Library, then right-click a blade using that style in the Config Manager: its tile and Copy color show the new color (the index follows the edit).

## 521. The splash crossfades into the app, smoothly

*B-735*

- [x] TC-5207: Launch Studio with a config last open: the seal shows alone on black, then fades smoothly as the app with the config comes up under it. No stutter, no black gap between them.
- [x] TC-5208: Launch Studio: no toolbar, port row or Build Output is ever painted around the splash while it is up.
- [x] TC-5209: Launch Studio with no config last open: the splash ends and the empty screen shows, the same crossfade.

## 522. A Style Library template is written the way it compiles

*B-747*

- [x] TC-5210: On a blade, pick ChargingButtonStyle (a template whose values all have defaults) from the Style Library list: the code reads StylePtr<ChargingButtonStyle<>>(), and the blade panel shows its three values at their defaults.
- [x] TC-5211: Pick BatteryBladeStyle (a plain style): the code reads StylePtr<BatteryBladeStyle>(), no brackets.
- [x] TC-5212: Type StylePtr<Name<SET_A, SET_B>>() on a blade for a library template with no defaults, in two presets, and Compile: one finding names the style, both presets, and A and B, with a box and Set button per value stacked one to a line; typing a value and pressing Set fills it in both presets and the finding comes back with only B. An empty box changes nothing.
- [x] TC-5213: Open the Style Library: ChargingButtonStyle's note reads Add to preset as StylePtr<ChargingButtonStyle<>>().
- [x] TC-5214: Once the compile messages are published: compile StylePtr<ChargingButtonStyle>() and the error says 'ChargingButtonStyle needs <> after its name'; compile StylePtr<BatteryBladeStyle<>>() and it says 'BatteryBladeStyle takes no <>'.

## 523. A missing common folder can be imported from the Config Manager

*B-752*

- [x] TC-5215: With no common folder in the library, open a config that uses common (primary_saber.h): Common Folder reads 'Common folder needed' in red, and its dropdown's only row is '＋ Import common folder…', which opens the Import Common Folder chooser over the Config Manager.
- [x] TC-5216: Import a voicepack from there: the dropdown then lists it, and '＋ Import common folder…' stays as the last row. Nothing in the config changes until a folder is chosen.
- [x] TC-5217: With common folders in the library, open the Common Folder dropdown: '＋ Import common folder…' is the last row in every state.

## 524. Download version gets a config the version it needs

*B-733*

- [x] TC-5218: Open a config whose ProffieOS version is not installed: OS Version reads 'ProffieOS N needed' in red, naming the version.
- [x] TC-5219: Choose Download version…: the dialog starts on that release, and the field behind it still reads 'ProffieOS N needed' (not the previous config's version).
- [x] TC-5220: Download it: the field selects that version, not one from the previously open config.
- [x] TC-5221: On a config whose prop is jmt_fett263_wrapper.h and whose version (7.14 or later) is missing, choose Download version…: Version Name reads 'ProffieOS N +JMT' with the line 'This config uses jmt_fett263_wrapper.h, so the JMT add-ons will be installed with this version.' Download: progress shows 'Adding JMT add-ons…', the field selects the +JMT version, and Prop clears its red.
- [x] TC-5222: Same config asking for a version below 7.14: the dialog says the prop needs ProffieOS 7.14 or later, the name has no +JMT, and no add-ons are installed.
- [x] TC-5223: Remove '+JMT' from the Version Name before Download: the version is installed without the add-ons.

## 525. The app describes itself as an editor, compiler, and flasher

*B-059*

- [x] TC-5224: On Linux, open JMT Studio's listing in the App Center: the summary reads 'ProffieOS editor, compiler, and flasher' and the description 'Edit, compile, and flash ProffieOS configs, and manage your sound font library and SD cards.' No 'Configuration Tool' anywhere on the listing.

## 526. A bank's preset list shows only its own disabled presets

*B-579*

- [x] TC-5225: In a config with two banks (Jedi, Sith), disable a preset in Sith: Sith's preset list shows it grayed; Jedi's list does not show it at all.
- [x] TC-5226: Right-click in Jedi's list (nothing disabled there): no Enable All item. Right-click in Sith's list: Enable All is there, and it re-enables only Sith's disabled preset; a preset disabled in Jedi stays disabled.

## 527. A source zip export is built under a .partial name and renamed when complete

*B-419*

- [x] TC-5227: Export a large source as a zip to a folder and watch it in Explorer: while it writes, only '<name>.zip.partial' is there; when it finishes, only '<name>.zip'.
- [x] TC-5228: Start the same export and Cancel partway: neither the .zip nor the .partial is left in the folder.
- [x] TC-5229: With a finished zip already in the folder, export the same source over it and Cancel partway: the old zip is still there and opens whole.

## 528. Cancel is spelled with one L, and a cancel never reports success

*B-490*

- [x] TC-5230: Cancel partway through each of: an import from a folder, a source export, a common folder export, a tracks export and a library backup: an export ends saying Export stopped; an import closes its window with nothing added. None ends with a success message.
- [x] TC-5231: Cancel an SD Export partway: it says Export stopped and does not offer Eject as if the card were finished.
- [x] TC-5232: Anywhere a cancel message shows (Export canceled, Flash canceled, Canceling...), it is spelled with one L.

## 529. Add to Library from a custom expression keeps the blade's color string

*B-632*

- [x] TC-5233: On a blade whose style has a color string (e.g. StylePtr<...>("0,65535,0")), click Write Custom Expression, paste a written-out style, then Add to Library under a new name: the blade reads StylePtr<NewName>("0,65535,0"), the same color string.
- [x] TC-5234: Open the new style in the Style Library: it is the pasted code with its own default color; the green was not written into it.

## 530. A saved build keeps only the flashable firmware

*B-684*

- [x] TC-5235: Compile a config, then open its build-cache entry folder: about 0.6 MB, holding ProffieOS.ino.dfu but no .elf, .map or compile_commands.json.
- [x] TC-5236: Reopen the config (the build is restored from the saved copy) and Flash: Flash successful, and the board's version reports today's install time.
- [x] TC-5237: Compile and flash a JMT config, then reopen it and flash from the saved copy: the flash goes through (the JMT linkage check still passes from the saved verdict).
- [x] TC-5238: After a flash from a saved build, Board Forensics shows the flash record for that board.

## 532. A first flash of a board new to this computer waits for Windows to set it up

*B-691*

- [x] TC-5240: Put a board in bootloader mode by hand and Flash: when it comes back within a few seconds, the flash finishes as before (Board is back online), with no waiting line.
- [x] TC-5241: Flash from bootloader mode, unplug the board right after Flash successful, wait about 20 seconds and plug it back: at 10 seconds the line reads 'Waiting for the board. The first time a board is flashed on this computer, Windows sets it up, which can take a minute.', and when it is plugged back it is picked up; no 'Board not detected after restart'.
- [x] TC-5242: Flash from bootloader mode and leave the board unplugged: 'Board not detected after restart' appears only after about 45 seconds.
- [x] TC-5243: A board never flashed on this computer: flash it from bootloader mode; it is picked up when Windows finishes setting it up, without the 'not detected' message.
- [x] TC-5435: After a bootloader-mode flash, leave the board unplugged until 'Board not detected after restart' shows, then plug it back in with the window still open: the window turns to Board is back online and the status bar shows the board's port, without clicking Close.

## 533. The config-name check waits for the Config Manager after an import

*B-705*

- [x] TC-5244: With a config open that uses font X, go to Sound Fonts and import a changed copy of X; choose 'Add as a version of X': no 'A font in this config has another name' message appears while the import or its summary is open.
- [x] TC-5245: Close the summary and switch to the Config Manager: no message offers to rename X to the new version's name.
- [x] TC-5246: Rename a font that a config uses, then import something from Sound Fonts: the config's name check does not appear during the import; it appears when you go to the Config Manager with no dialog open.

## 534. Bulk import's analyze summary shows its full program-file explanation

*B-709*

- [x] TC-5247: Bulk import from a card holding new fonts, a corrupted font, a program file and a common folder: after analyze, the summary box shows every count and the whole red program-file explanation, with no scrollbar inside the box.
- [x] TC-5248: Make the window short enough that the summary does not fit: the import page scrolls as a whole; the explanation is never cut off inside the box.

## 535. A cut-off WAV is caught even when its sound data starts past byte 256

*B-710*

- [x] TC-5249: Bulk import a card holding a Greyscale-style font with one clash cut to half its length (e.g. QA_TESTING Binary_Light/clsh/clsh99.wav): analyze counts it as corrupted, and the font is imported without it (or it is marked), never as a clean file.
- [x] TC-5250: The same font with every file whole imports with nothing marked corrupted.
- [x] TC-5251: Read a card holding the SACRIFICE regression files (clsh01.wav cut from 36 KB to 14 KB, clsh05.wav whose header claims 4 GB): both are reported as damaged.
- [x] TC-5252: Bulk import a large card of good fonts: analyze takes about as long as before, and no good file is marked corrupted.

## 536. A card read under another time zone is not re-read on export

*B-717*

- [x] TC-5253: SD Export a font with tracks to the board's card on Windows, then export again from Linux or the Mac (a different UTC reading of the same card): Checking the destination finishes in seconds and does not read the tracks again.
- [x] TC-5254: Change one track on the card (different size) and export again: that track is the only one read and replaced.
- [x] TC-5255: After a daylight saving change, export to a card exported before it: no full re-read of the card.

## 537. Linux windows carry their own icon, and the .deb installs every icon size

*B-719*

- [x] TC-5256: On Linux, open Studio and a few of its windows, then run journalctl -b | grep 'Cannot send request of length': no lines from Studio.
- [x] TC-5257: After installing the .deb, ls /usr/share/icons/hicolor: jmt-studio.png sits under 16x16 through 512x512, and there is no 0x0 folder.
- [x] TC-5258: The Studio icon shows in the dock, the app grid, and Alt+Tab.

## 538. Build Output shows no engineering lines, and a saved log has no placeholder in its header

*B-721*

- [x] TC-5259: On a fresh install (or a new Windows user), open Studio and let the toolchain set up: the last line in Build Output is 'Toolchain ready.', with no 'Writing arduino-cli config...' after it.
- [x] TC-5260: Compile any config: Build Output has no '> arduino-cli' command line and no 'Skipping tool configuration' lines.
- [x] TC-5261: With no board chosen, export the build log: its header has no 'Board: Select board…' row. With a config whose ProffieOS version is missing, the header reads 'OS version: ProffieOS N needed'.

## 539. SD Export names the board's card 'via Proffieboard'

*B-724*

- [x] TC-5262: Share a board's card (sd 1) and mount a card in a reader, then open SD Export: the To dropdown lists the board's card as '<LABEL> (X:), via Proffieboard' and the reader card by its plain name.
- [x] TC-5263: Hover the board's card in the dropdown: 'The card in the Proffieboard, shared with this computer over USB mass storage.'
- [x] TC-5264: With only the board's card mounted, the To dropdown lists it as '<LABEL> (X:), via Proffieboard', already selected, with the same hover text.

## 540. A font renamed by the library-name offer takes its preset tracks with it

*B-729*

- [x] TC-5265: Open a config naming a font by an old name (e.g. DarkBeskar) whose preset track sits in that font (DarkBeskar/tracks/mando_theme.wav); Apply the 'other names in your library' offer: the font becomes Dark_Beskar and the track Dark_Beskar/tracks/mando_theme.wav; the TRACK field is not red.
- [x] TC-5266: Same with a font whose track folder is named differently in the library (Quantum_Style_2 keeps track/ not tracks/): the track becomes Quantum_Style_2/track/track01.wav.
- [x] TC-5267: Ctrl+Z once after Apply: both the font name and the track path go back.
- [x] TC-5268: A preset whose track is in a different font is left untouched by the rename.

## 541. Pre-flight stops a blade config row with no CONFIGARRAY

*B-731*

- [x] TC-5269: Remove CONFIGARRAY(presets) from the blade config rows of a config with one preset list and Compile: pre-flight stops it, naming the rows by line ('N blade configs on lines ... have no CONFIGARRAY') and saying why, with 'Add CONFIGARRAY(presets)'.
- [x] TC-5270: Click 'Add CONFIGARRAY(presets)': each row gets ', CONFIGARRAY(presets)' after its last blade, and the compile goes through.
- [x] TC-5271: A config with two preset lists and a row missing CONFIGARRAY: pre-flight stops it and offers no fix.

## 542. A large source export never leaves the app Not Responding

*B-737*

- [x] TC-5272: Select every source, right-click > Export source, Zip archive, to a folder on a removable drive: from the click through Checking the destination and Cataloging files, the window keeps answering clicks and never shows 'Not Responding'.
- [x] TC-5273: During Cataloging files, tick and untick 'Eject after completion' and drag the window: each responds at once.
- [x] TC-5274: Press Cancel: the button reads Canceling and the 'Eject after completion' box greys and cannot be changed. Start another export: the box is clickable again.
- [x] TC-5275: After a canceled export the destination folder holds no zip and no .partial.

## 543. A flash overflow counts against the board's real limit

*B-739*

- [x] TC-5276: Compile a config too big for a Proffieboard V3: the message reads 'Config overflow: N bytes over', where N is measured against 507,904 bytes (the linker's count plus 16,384).
- [x] TC-5277: Trim presets and compile again until it is just over the limit: the same 'Config overflow: N bytes over' wording carries on down to a small N; it never switches to raw 'Sketch too big' or 'text section exceeds available space' text.
- [x] TC-5278: On a Proffieboard V2 config that overflows, the number matches the linker's own count (the two limits agree there).

## 544. A folder of the same font is offered as a version, whatever else its source holds

*B-759*

- [x] TC-5279: With a source holding several versions of one font (Skoll, Skoll_2), import a FOLDER copy of Skoll with one or two new sounds: 'A version of a font you have' offers 'Add as a version of Skoll', and it lands in the same source.
- [x] TC-5280: Do the same from a source that also holds other fonts (a bundle): the folder is still offered as a version of the font it matches.
- [x] TC-5281: Import the same font as a ZIP: no version offer (a zip is a full source).
- [x] TC-5282: Import a folder identical to an existing version: the duplicate message, not a version offer.
- [x] TC-5283: After adding a version that carries one new sound, the summary reads '<Name> was added as another version of <font>' and 'stored in only <about the new sound's size> on disk', never 0 B.

## 545. SD Export always opens and finds cards while it is open

*B-722*

- [x] TC-5284: With no card mounted, SD Export is clickable; it opens the SD Export dialog, whose card part reads 'No SD card yet...' with a Refresh button, and Export is grey.
- [x] TC-5285: With the dialog open, share the board's card (sd 1) or put a card in a reader: within a few seconds the card appears (the board's as 'via Proffieboard') and Export lights, without closing the dialog or switching tabs.
- [x] TC-5286: With only a card SD Export cannot use (exFAT, or flagged as needing repair), the dialog opens and shows that card with its reason; Export stays grey. No separate 'No suitable card' box.
- [x] TC-5287: Pull or eject the card while the dialog is open: within a few seconds the card part returns to 'No SD card yet'.

## 546. The Serial Monitor reconnects after a flash

*B-697*

- [x] TC-5288: Open the Serial Monitor on a board and Flash: after Flash successful the monitor reconnects on its own (shows the port @ 115200) without clicking anything.
- [x] TC-5289: Flash, and unplug the board before the monitor reconnects; plug it back within 20 s: the monitor reads 'waiting for COMn...' and then connects.
- [x] TC-5290: Flash and leave the board unplugged: after about 20 s the monitor reads 'COMn didn't come back after the flash. Click ↺ (Refresh ports) to try again.', never 'Unknown error code 433'.
- [x] TC-5436: After the monitor says COMn didn't come back, plug the board back in without clicking anything: the monitor reads connecting COMn... and then COMn @ 115200 on its own, never error: Access denied.

## 547. The wait: tiers, clicks, and pickers

*B-663, B-779*

- [x] TC-5291: Sound Fonts, select all sources, right-click, Export source. The cursor shows busy at once and clicks and right-clicks on the cards do nothing; at about 0.4 s the screen dims and the blue ring turns in the center; at 2 s words and a seconds count appear under the ring, and the ring does not move when they appear. The Export window replaces it.
- [x] TC-5292: Switch between the four main tabs, click preset rows, and click in the editor. No ring or dimming appears.
- [x] TC-5293: Leave Studio idle for a minute with a board connected and a card in a reader. The wait never appears on its own.
- [x] TC-5294: Any action that opens a Windows file or folder picker (Open, Save As, an export's destination). If Windows is quick nothing is seen; clicks behind the picker never reach the app. With a slow drive the ring and Waiting for the Windows file picker appear until the picker shows.
- [x] TC-5295: Compile and Flash. The wait does not cover the app during either; their own progress shows as before.
- [x] TC-5296: A wait that offers Cancel (Pre-flight on a slow config). Cancel appears with the words at 2 s and stops the wait.

## 548. Exporting sources: getting ready and measuring

*B-775, B-777*

- [x] TC-5297: Sound Fonts, select all sources, right-click, Export source. Within 2 s the wait reads Getting N sources ready to export. with a seconds count and Cancel; the Export window opens when it finishes.
- [x] TC-5298: Same, press Cancel on the wait. It closes at once, no Export window opens, and nothing is written.
- [x] TC-5299: Export one source. The Export window opens with no wait shown.
- [x] TC-5300: Export all sources as Zip archive to a removable card. After the picker the window reads Measuring the export · i of N with the source name and Cancel, counting up.
- [x] TC-5301: Same, press Cancel while measuring. Export stopped, Nothing was copied, and the destination is unchanged.

## 549. SD Export shares the board's own card

*B-088, B-580*

- [x] TC-5302: Plug in a Proffieboard whose ProffieOS can share its card (8.x with the JMT plugin, or later than 4.6), its card not on the computer. SD Export: the card list offers Enable SD via Proffieboard. With plain ProffieOS 4.6 on the board, the row is not offered.
- [x] TC-5303: Pick Enable SD via Proffieboard: a small window says it is asking the board, then Waiting for the card to show up. Within a minute the board's card appears and is selected, shown as <label> (<letter>:), via Proffieboard, and the Enable row is gone.
- [x] TC-5304: With the board's card already showing as a drive, open SD Export: Enable SD via Proffieboard is not in the list.
- [x] TC-5305: Export to the board's card, then Eject in the result: it says Board restarted and ready to use, the card is no longer on the computer, and the saber plays its fonts.
- [x] TC-5306: Export again with Eject after completion ticked during the copy: the export finishes, ejects on its own, and says Board restarted and ready to use. The Serial Monitor reconnects by itself within a few seconds.
- [x] TC-5307: Change the config's common folder, export to the board's card, and choose Replace when asked: the card's common folder is replaced and the export completes through the board.
- [x] TC-5308: Eject the board's card from Explorer (or Finder) without restarting the board, then pick Enable SD via Proffieboard: the card comes back on the computer and is selected.
- [x] TC-5309: Open the board's port in another serial program first, then pick Enable SD via Proffieboard: it says another program is using the board's serial port, to close it and try again. Nothing else happens.
- [x] TC-5310: Click Export in SD Export: the progress window replaces the SD Export window with no flash of the uncovered screen between them.
- [x] TC-5311: Open the card list in SD Export, and Download Version's list on OS Versions: the placeholder does not show as a white bar, the highlight is blue, and both lists use the same text size.

## 550. Creator suggested from a readme's title line

*B-508*

- [x] TC-5312: With no font by Evil Otto Jr in the library, import D:\Downloads\Fallen Master by Evil Otto Jr.zip. Creator is empty, and under it: Suggested: Evil Otto Jr, from the first line of Proffie/Read Me Plz.txt, with Apply suggestion.
- [x] TC-5313: Same, click Apply suggestion: Creator reads Evil Otto Jr and the line under it says Applied suggestion: Evil Otto Jr. Add to Library: the font shows Evil Otto Jr as its creator.
- [x] TC-5314: Import a font whose readme has a Created by or Author: line (for example a Greyscale or Kyberphonic font). Creator is filled in from that line, as before, with no suggestion shown.
- [x] TC-5315: With Fallen Master already in the library under Evil Otto Jr, import the other download, D:\Downloads\Fallen_Master.zip. Creator is suggested as Evil Otto Jr, named in the readme (from the library), not from the first line.

## 551. Rename a proof of purchase; ticked sources stay in sight

*B-730*

- [x] TC-5316: Open a source with a receipt and click the receipt. Hovering the name at the top of the viewer highlights it, and a pencil shows beside it. Click the name: a field opens with the name filled in and selected, without the file extension, and a check mark in place of the pencil.
- [x] TC-5317: Same, change the name and press Enter (or click the check mark). The viewer and the source's receipt list show the new name followed by the file's extension (for example BVM receipt.pdf).
- [x] TC-5318: Open another source that has the same receipt: it shows the new name too. Open externally still opens the original file.
- [x] TC-5319: Click the name, change it, and press Escape: the name is unchanged. Click the name, clear the field, and press Enter: the receipt shows its file name again.
- [x] TC-5320: Open a readme (not a proof of purchase) in the viewer: no pencil, and clicking the name does nothing.
- [x] TC-5321: Link existing proof of purchase lists a renamed receipt by its new name, with the extension.
- [x] TC-5322: Add proof of purchase: Attach to sources shows Selected (1) with this source at the top. Search for a source, tick it, and clear the search: it is listed under Selected (2) at the top, and the rest follow under All sources.

## 552. Test style sends the style's credit

*B-714*

- [x] TC-5323: Style Library: Test on a Fett263 style card (for example a Rotoscope style). The editor opens with the copyright line and the library link in one comment above Layers<, and the blade draws.
- [x] TC-5324: Same, change something in the editor (a color, or Argify): the credit comment stays on top.
- [x] TC-5325: Test a style whose Creator is set (for example a JayDalorian style): creator: <name> is on top. Test a style with a source and link (for example WavingFlagUSA): source: and the link are on top.
- [x] TC-5326: Test a style of your own with no creator, source, or link: the editor opens with no comment on top, as before.
- [x] TC-5327: Open a credited style's window and press Test Style: its credit is on top. In a preset, Test Style on a blade using a credited library style: its credit is on top.
- [x] TC-5328: Test a style that uses library helpers (PowerSave25, BatteryLevelLocation): the blade draws, not Black, with the credit on top.

## 553. Get Styles: style sites in the in-app browser

*B-756*

- [x] TC-5329: Style Library > Get Styles (blue, beside Add Style): the Get Styles dialog shows profezzorn's Style Editor, NoSloppy's Style Editor, and Fett263's Style Library side by side, each with Open in JMT Studio and Open in my browser. The X, a click outside, and Escape each close it.
- [x] TC-5330: Each site's Open in my browser opens that site in the default browser, and each site's Open in JMT Studio opens it in the in-app browser.
- [x] TC-5331: In the in-app browser, copy a style: the blue bar shows Style, Copied at <time>, Cancel, and Add Style. Copying something that is not a style shows nothing.
- [x] TC-5332: With the bar up, copy a different style: the bar closes and reopens with the new time. Close the window: Add Style opens with the newer style pasted.
- [x] TC-5333: Copy a style, press Add Style on the bar: the window closes and Add Style opens with the style pasted.
- [x] TC-5334: Copy a style, press Cancel, then close the window: nothing opens.
- [x] TC-5335: A style already on the clipboard before Get Styles was opened is not caught; only copies made in the window count.
- [x] TC-5336: Fett263's Style Library in the in-app browser: build a style, press Get Style Code, then close the window. Name is filled with the name his page shows for the style (for example ControlMainMasterSolBaseColor).
- [x] TC-5337: Copy a Fett263 style from his site in your own browser, then Paste & Parse in Add Style: Name is filled from the comment (for example MainMasterSolBaseColor for Base Style Master Sol). A style copied as a using line keeps its own name.
- [x] TC-5338: Fett263's Style Library in the in-app browser: open a style's Enhancements screen. While his Get Style Code button is scrolled out of view, a blue Get Style Code button floats near the bottom (above the style bar when it is up). Pressing it scrolls his button into view and ours goes away; scrolling back up brings it back. It does not show on the other sites or before his Enhancements screen opens, and it never presses his button.

## 554. American spelling

*B-774*

- [x] TC-5339: Sound Fonts: open a customized font's details and hover show removed at the bottom. The tooltip ends "in gray".
- [x] TC-5340: Help > License: the text says license and licenses throughout, with no licence.
- [x] TC-5341: Import a font that is in the font catalog (for example a Kyberphonic font): it is still identified by the catalog, with its creator and source filled in as before.
- [x] TC-5342: A Greyscale Fonts font still shows Greyscale Fonts as its vendor, spelled with an e.

## 555. A style from a font goes onto its presets

*B-743*

- [x] TC-5343: With a font (EXE) in a preset of the open config whose blade 1 is the black placeholder, open the style file in EXE's own folder in Sound Fonts and Add to Style Library. After the Last used style question, Config Manager shows the preset's blade 1 on the new style, with no further question.
- [x] TC-5344: Same, with blade 1 on another style: 'Update the preset using this font?' names the preset and the style. Keep the current style leaves blade 1 as it was; Replace puts the new style there. With two presets on the font, the question lists both and Replace changes both.
- [x] TC-5345: Nothing changes and nothing is asked for: a preset already on that style, presets on other fonts, a config without the Style Library linked, or a style file found at the root of a bundle source (several different fonts).
- [x] TC-5346: A style file kept in a source of one font (with a customized copy or a version of that font in the library) behaves as in the first two cases for presets on any of those fonts. The config is edited, not saved: Undo takes it back.

## 556. Already in the library, with segments

*B-781*

- [x] TC-5347: Add segments (PowerSave25, BatteryLevelLocation, VolumePercentBlade) to a library style that came from a font (LiquidSword). Open that font's bladestyle.txt in Sound Fonts: Add to Style Library is grayed, and its hover says it is already in the Style Library as LiquidSword.
- [x] TC-5348: Same check from the font card's style file button: no second copy is offered.
- [x] TC-5349: A font's style file whose base layer or effects differ from every library style still offers Add to Style Library.

## 557. A card's copy replaces the font it matches

*B-728*

- [x] TC-5350: Bulk import a card holding a font the library has under the same name (Ahsoka), where the library's Ahsoka is not customized and the card's copy differs. The review row offers Replace Ahsoka and Add as version, with Replace chosen. Import: no Ahsoka_2 is made, Ahsoka has the card's files, and its tags, notes, links, source and presets in configs are unchanged. The summary says Ahsoka was replaced by the card's copy.
- [x] TC-5351: Same card, choose Add as version on the row: the card's copy comes in beside it as Ahsoka_2 and Ahsoka's files are untouched.
- [x] TC-5352: Same card, with the library's Ahsoka customized (a file of your own added): the row offers no Replace, and the card's copy comes in beside it as Ahsoka_2. Ahsoka keeps its own file.
- [x] TC-5353: Sound Fonts: open the source of a font with a version beside it (Nomad and Nomad_2). Right-click Nomad_2: Replace Nomad with this… Cancel at the question: both rows stay. Do it again and Replace: after Done, the source window shows only Nomad, without leaving and reopening it. Nomad has Nomad_2's files and keeps its tags, notes and links.
- [x] TC-5354: Replace X with this… on a version whose font is customized is refused, and both fonts are left as they were.
- [x] TC-5355: Replace from folder… on a font row in its source window: after Done, the row shows the new file count and size and Customized, without leaving and reopening the source.

## 558. The card's record on every export to removable media

*B-673*

- [x] TC-5356: Font folder, removable card with no jmt-studio-manifest.json: right-click a font > Export font folder… to the card root. A jmt-studio-manifest.json appears at the card root, listing the font.
- [x] TC-5357: Font folder, removable card with a record: export a second font to the same card. The record keeps what it held and adds the new font. Export the first font again: Nothing exported, it matches, and the card is not read back (it compares off the record).
- [x] TC-5358: Font folder, fixed drive (a folder on the PC): export a font there. The font is written and no jmt-studio-manifest.json is created.
- [x] TC-5359: Common folder, removable card with no record: a common already on the card, right-click the common > Export common folder… to the card: Nothing exported, it matches, and a record is created listing common.
- [x] TC-5360: Common folder, removable card with a record: export a common to it. The record keeps what it held and adds common.
- [x] TC-5361: Common folder, fixed drive: export a common to a PC folder. It is written and no record is created.
- [x] TC-5362: Tracks, removable card with no record: tracks already on the card, right-click the tracks card > Export… to the card: all tracks were already there, and a record is created listing tracks.
- [x] TC-5363: Tracks, removable card with a record: export tracks to it. The record keeps what it held and adds tracks.
- [x] TC-5364: Tracks, fixed drive: export tracks to a PC folder. They are written and no record is created there (it used to be).

## 559. Last used style follows the preset you edit

*B-782*

- [x] TC-5365: A font with no Last used style, used by two presets in a config (blue first, then red): open the config. The font's details show the style; picking the font for a preset with an empty blade 1 brings it back in red, the lower preset.
- [x] TC-5366: Edit the UPPER preset's blade 1 string (another color, or extra settings after it). The font now brings back that string, though the lower preset still uses the font.
- [x] TC-5367: Save the config, reorder its presets, close and reopen it: the font keeps the string from the edit. Opening another config that uses the font differently does not change it; editing that config's preset does.
- [x] TC-5368: Edit a preset to the default StylePtr<Name>(): the font brings back the style with empty parentheses.

## 560. A font's Last used style is read-only

*B-783*

- [x] TC-5369: Sound Fonts: a font's details show its Last used style as a blue underlined name, with no color dots and no pencil. A font with none shows (none) in dim italic, like (empty) beside Description.
- [x] TC-5370: Click the name: the style is tested in the Proffie Style Viewer with the font. Right-click > Open: the style's details open and the font details step aside. Close, Save, Discard, or a click outside each bring the font details back.
- [x] TC-5371: Right-click the name: Open, Test in style viewer, Remove. Test opens it in the Proffie Style Viewer. Remove shows (none); after closing the details, reopening shows (none) still.
- [x] TC-5372: A Last used style that is no longer in the Style Library shows as plain text with (not in library); clicking it does nothing, and right-click offers only Remove.

## 561. Fett263 version lines are not style tags

*B-786*

- [x] TC-5373: Style Library with Fett263 styles saved before this release (tags line ending in a version such as OS7.15 v3.44p): open the Tags filter. Expected: no OS6.x or OS7.x version entries are listed; real tags (Primary Saber, Cal Kestis) are. The cards show no version chip.
- [x] TC-5374: Add Style: paste a Fett263 style from the Style Library site (comment block with a version line). Expected: the Tags field does not hold the version. Save it, then view its code: the tags line ends with the version (for example // tags: Primary Saber, OS7.15 v3.44p).
- [x] TC-5375: Open a Fett263 style's details, add a tag, and Save. Expected: the new tag shows on the card; the version is still at the end of the tags line in the code and is not shown as a tag.
- [x] TC-5376: Bulk add several Fett263 styles at once. Expected: none of them gets the version as a tag; each keeps it at the end of its tags line in the code.
- [x] TC-5377: A style with no Fett263 version (your own, or another creator's): add and edit its tags. Expected: tags save and show as before, and no version line is added.

## 562. Test Style opens the Proffie Style Viewer

*B-785*

- [x] TC-5378: Config Manager: open a preset whose font is in the Sound Fonts library and click a blade's Test Style. Expected: the Proffie Style Viewer window opens fitted to the viewer (blade area and buttons, no empty space below), titled 'Proffie Style Viewer - <font> (played from this computer)'. With no click, the preon plays, then the ignition when the preon sound ends, then the hum, all from that font.
- [x] TC-5379: Config Manager: right-click a preset's blade style and choose 'Test in style viewer'. Expected: the same window and font as Test Style.
- [x] TC-5380: A preset whose font is not in the library (or a misspelled font folder). Expected: the viewer opens titled 'Proffie Style Viewer' with no font name, and the style shows with no sound.
- [x] TC-5381: Sound Fonts: open a font's details. Click its Last used style name. Expected: the viewer opens with that style and this font's sounds. Right-click the name: Open, Test in style viewer, and Remove; Open shows the style's details.
- [x] TC-5382: Sound Fonts: open a creator's style file shown for a font and click Test style. Expected: the viewer opens with that style and the font's sounds.
- [x] TC-5383: Style Library: a card's Test, the card right-click 'Test in style viewer', and Test Style in a style's details. Expected: each opens the viewer with the style and no sound, and no window opens in the outside browser.
- [x] TC-5384: With the viewer open, test a second style from any door. Expected: the same window loads the new style (no second window), and its title changes to the new font, or to no font.
- [x] TC-5385: In the viewer, click the ProffieOS Style Editor and Source links in the credit line. Expected: each opens in your browser; the viewer window stays on the viewer.
- [x] TC-5386: Hover each Test door listed above. Expected: every tooltip reads 'Open it in the Proffie Style Viewer', and every menu row reads 'Test in style viewer' except the preset list's '▶ Test style'; nothing in the app says 'style editor' for testing.
- [x] TC-5387: A font with a very long preon (OldGlory). Test a style with it. Expected: the blade ignites only when the preon sound ends, and the preon starts only once the hilt is on screen.
- [x] TC-5388: With the viewer open from any Test door: press Escape. Expected: it closes. Open it again and click anywhere on Studio beside it. Expected: it closes and Studio is usable. Open it again and click the Source link. Expected: the link opens in the browser and the viewer stays open.

## 563. Sizes match the computer's own file manager

*B-706*

- [x] TC-5389: Mac: Sound Fonts tab, read the library size in the footer. In Finder, Get Info on the library folder. Expected: the two agree to the rounding shown (for example Studio 8.93 GB, Finder 8.94 GB), not about 7% lower as before.
- [x] TC-5390: Mac: in Sound Fonts, compare a large font's size with Finder's Get Info on its folder, and a small one shown in MB. Expected: both agree with Finder to the rounding shown.
- [x] TC-5391: Mac: read a Proffie SD card. Compare the card's space used and free in Studio with Finder's Get Info on the card. Expected: they agree to the rounding shown.
- [x] TC-5392: Mac: OS Versions, the size shown for a version. Compare with Finder's Get Info on that version's folder. Expected: they agree to the rounding shown.
- [x] TC-5393: Windows: the same footer and an SD card's space. Compare with Explorer's Properties (Size). Expected: they agree with Explorer as before; nothing on Windows changed.

## 564. A blade tile's Style Library color holds from the first moment

*B-789*

- [x] TC-5394: Quit Studio and start it again with a config whose presets use Style Library styles with a base color (Vader R1 or similar). Watch the blade tiles as the config opens. Expected: each tile's color shows once and stays; it does not show, drop out, and come back.
- [x] TC-5395: With the config open, switch to Style Library and back, then open another config and come back. Expected: the tile colors are there each time, with no flicker.
- [x] TC-5396: Edit a style's color in the Style Library and save. Expected: the blade tiles using it pick up the new color.

## 566. Record a GIF in the Proffie Style Viewer

*B-790*

- [x] TC-5397: Open the viewer from any Test door and ignite. Click Record GIF at the top right. Expected: a 3-2-1 countdown, then about 5 seconds of recording, shown on the button. Swing during it.
- [x] TC-5398: When it ends. Expected: a save box titled 'Save the GIF' opens in Downloads, with the name the viewer gave it (proffie-style-<date>-<time>.gif, local time) and a GIF file type. Save. Expected: the file plays the blade as recorded.
- [x] TC-5399: Record again and press Cancel in the save box. Expected: nothing is saved and the viewer carries on.
- [x] TC-5400: Open viewer.jmtfoundry.com in a browser and record a GIF. Expected: it downloads the way the browser downloads files.

## 567. The style viewer's X retracts a lit blade, then closes

*B-791*

- [x] TC-5401: Open the viewer from any Test door with a font, let it ignite, and click the window's X. Expected: the blade retracts with the retraction sound, there is no post-off, and the window closes when the retraction ends.
- [x] TC-5402: Open it again and click X with the blade off. Expected: it closes at once.
- [x] TC-5403: With the blade lit: press Escape; then open it again, ignite, and click back on Studio. Expected: each closes at once, with no retraction.
- [x] TC-5404: With the viewer open and lit, quit Studio. Expected: Studio quits at once; the viewer does not hold it up.

## 568. Style viewer keys, preset steps, help, and twist and swing on

*B-787*

- [x] TC-5405: Open the viewer from a blade's Test Style with a font. Press Space. Expected: it ignites as the Power button does (with the preon when the font has one); Space again retracts. With a font that has no preon sound, Space ignites at once.
- [x] TC-5406: Lit: press C, S, B, and F (F only when the font has force sounds), and Q (only when it has quotes). Expected: clash, stab, blast, force, and a quote, each as its button does. Hold L, D, M, and K. Expected: lockup, drag, melt, and lightning block while held; each ends on letting go.
- [x] TC-5407: Hold Up or Down. Expected: the blade tilts, makes a swing sound, and springs back level on letting go. Hold Left or Right, lit or off. Expected: the hilt twists and springs back.
- [x] TC-5408: Off: twist 60 degrees or more (right mouse button across the blade, or hold Left or Right) and let go. Expected: it ignites at once with no preon. Lit: twist 60 degrees or more and let go. Expected: it retracts with no post-off. A smaller twist does neither. With Color change open, or Volume or Battery open, or a lockup held, a lit twist turns that and does not retract.
- [x] TC-5409: Off: hold Up or Down to 45 degrees or more and let go. Expected: it ignites with no preon as it swings back. Under 45, or a fast mouse swing, does not ignite it.
- [x] TC-5410: Opened from a preset, blade off: press N or >, then P or <. Expected: the next and previous preset's style, font, and track swap in place with no reload or flash, the font's font sound plays, the preset list in Studio follows, and it wraps at the ends. Lit, the keys do nothing. Opened from the Style Library or Sound Fonts, they do nothing.
- [x] TC-5411: Press T. Expected: the preset's track plays (or the font's first track); T again stops it. Expected: Studio dims behind the viewer while it is open and undims when it closes.
- [x] TC-5412: Click Help at the bottom right of the viewer. Expected: the help sheet opens, with an 'In JMT Studio' section at the end. Press Escape. Expected: the sheet closes and the viewer stays; Escape again closes the viewer.
- [x] TC-5413: Config Manager: right-click one preset in the preset list. Expected: '▶ Test style' sits under 'Show in library' and opens the viewer with that preset's first blade, its font and track, with N and P stepping. With two presets selected, or a disabled preset, the row is not there.

## 569. A flash never puts one board's firmware on the other board

*B-029*

- [x] TC-5414: A config set to Proffieboard V2, compiled, with a V3 board selected as the port: Flash. Expected: the board goes to bootloader mode, nothing is flashed, the flash window reads Not Flashed, and a dialog 'This firmware is for a different board' names the build's board (Proffieboard V2) and the connected board's serial (a Proffieboard V3), with one red Close. The board comes back on its port running what it had.
- [x] TC-5415: The same with a V3 build and a V2 board connected. Expected: the same stop; the dialog says the connected board is a Proffieboard V2 (or V1).
- [x] TC-5416: Click Close on that dialog. Expected: the dialog and the flash window both close in the one click.
- [x] TC-5417: A V3 build onto a V3 board, and a V2 build onto a V2 board. Expected: each flashes as before, and the Build Output shows a 'Board check:' line naming the board and saying it is the one this firmware is built for.
- [x] TC-5418: A V1 build (Proffieboard V1) onto a V2 board. Expected: it flashes (same chip), with the board check line.
- [x] TC-5419: Bootloader Mode: put a V3 board into bootloader mode from the port dropdown with a V2 build compiled, and flash. Expected: the same dialog; the board stays in bootloader mode. Pick Proffieboard V3, compile, flash. Expected: it flashes.

## 570. A font left half made by a kill is cleaned up at the next start

*B-502*

- [x] TC-5420: Import a large font from a zip (a minute or more to build) and, while it is being created, end Studio from Task Manager / Activity Monitor / kill. Start Studio. Expected: the font is not in the library, no folder for it is left in soundFonts/library, no .creating- file is left there, and the start-up log says 'removed 1 half-made font folder(s)'. Import it again. Expected: it imports cleanly under its name.
- [x] TC-5421: Create a font and duplicate a font normally. Expected: each works as before, and no .creating- file is left in soundFonts/library afterward.
- [x] TC-5422: Start Studio with a normal library. Expected: no font is removed or changed, and the start-up log has no 'half-made' line.

## 571. An import offers to add the styles that came with its fonts

*B-795*

- [x] TC-5423: Settings: set 'Add the styles that come with imported fonts to the Style Library' and 'Use a style added from a font as its Last used style' to Ask. Bulk import a folder of two fonts that each carry a style file in their own folder (one with one style, one with two), with the open config having a preset on one font with blade 1 on another style and a preset on the other with blade 1 on the black placeholder. Expected: after the fonts are made, one question 'Add included styles?' names both fonts and '3 styles', with Never add, Not now, Add and Always add.
- [x] TC-5424: Click Add. Expected: the three styles are in the Style Library, named from the font (the second style of a two-style file ends in 2), with the creator, link and file notes filled as Add Style fills them. One 'Use them as the Last used styles?' question follows, naming each style once when it carries its font's name; Use makes each the font's Last used style.
- [x] TC-5425: Then. Expected: one 'Update the preset using this font?' question names only the preset whose blade 1 was on another style; Replace puts the font's style there. The placeholder preset is filled with its font's style with no question. The bulk summary has 'Added 3 styles to the Style Library: ... Each is now its font's Last used style.'
- [x] TC-5426: Set both settings to Always and import one such font with Import Sound Font > Pick folder, with a placeholder preset on that font open. Expected: no questions; the style is added, becomes the font's Last used style, fills the placeholder preset, and the close-out says 'Added a style to the Style Library: <name>. It is now <font>'s Last used style.'
- [x] TC-5427: Not now, then Never add. Expected: nothing is added and the summary has no styles line; Never add sets the Settings row to Never and the next import asks nothing. An import whose fonts carry only styles already in the library, or a style file at a bundle's root, asks nothing. With no Style Library, nothing is asked.
- [x] TC-5428: Open Settings on a 1920x1080 screen at 100% scaling. Expected: the whole window shows with no scrollbar (Remembered choices closed).
- [x] TC-5434: Import fonts whose style files hold styles already in the Style Library (and two fonts sharing one new style). Expected: nothing is added twice; each font gets its style as its Last used style, and the summary says '<n> fonts now use their style as their Last used style: ...'.

## 572. A folder whose top holds one font's loose files beside its other fonts imports each font on its own

*B-793*

- [x] TC-5429: Bulk import a folder whose top holds one font's effect folders (drag, melt, lowbatt and so on, no font folder around them) beside folders of other fonts, with that font already in the library. Expected: the scan lists only the fonts in the folders, each on its own row with its own creator, link and demo; no row for the loose font, no 'A version of' line, no Replace.
- [x] TC-5430: Import them. Expected: each comes in as its own font and source; the library's copy of the loose font is unchanged (no _2, nothing replaced).
- [x] TC-5431: Import Sound Font > Pick folder on a font folder that holds whole fonts in folders inside it. Expected: Sound fonts found lists the outer font and each inner font; the outer font is created without the inner fonts' folders.
- [x] TC-5432: Bulk import a normal folder of fonts, a single font folder, and a card. Expected: the same fonts found as before.
- [x] TC-5433: Start a bulk import and press Cancel while it reads creators and previews (and again while it matches fonts). Expected: the window closes; it does not go on to the results with Cancel grayed. [BUG-010]

## 573. Cancel during a bulk import of a big zip stops at once

- [x] TC-5437: Bulk import a folder holding one large zip (several GB, ideally from a USB drive). While it reads the zip (Analyzing, no file names shown yet), click Cancel import: it stops within a second or two, and nothing is added to the library.
- [x] TC-5438: Bulk import the same folder and cancel once file names are showing: it stops promptly and nothing is added.

## 574. Board forensics sets up the driver on a computer new to bootloader mode, and saves the original before flashing

- [x] TC-5439: On a computer without JMT Studio's DFU driver, flash a board that has no records, recording it: forensics ends on Fix DFU Driver (no Flash anyway), with the line 'Board forensics needs it to copy the board's firmware. Nothing is flashed until the copy is made.'
- [x] TC-5440: Cancel on that Fix DFU Driver screen: nothing is flashed; the status bar reads 'Original firmware not saved' and Build Output says the original firmware was not saved.
- [x] TC-5441: Install DFU Driver there and accept the Windows prompt: the board's firmware is copied and saved as its original, then the flash runs; the board's records show the original before the flash.
- [x] TC-5442: Run Board Forensics on its own in the same situation: after the driver step the copy is made from bootloader mode, the board goes back to its firmware, and its port is selected again.
- [x] TC-5443: A forensics recording with no firmware copy shows 'firmware not copied' in Show Board Records.
- [x] TC-5444: When forensics cannot reach a board that did enter bootloader mode, its message says the board went into bootloader mode (Windows did not finish setting up its USB driver, or another program's driver is attached), not that it did not enter it.

## 575. A style named in all capitals, and Show in library [B-801]

*B-801*

- [x] TC-5445: Open a config whose presets use StylePtr<EXE>() (EXE is a Style Library style), change the color on the upper of two EXE presets on one font and save: that font's Last used style becomes EXE, though the other EXE preset is later in the file.
- [x] TC-5446: A preset using StylePtr<CYAN>() still reads as an inline color, not as a Style Library style.
- [x] TC-5447: Right after that save, right-click the preset and choose Show in library: the font's window shows the new Last used style (EXE), not the one from before the save.

## 576. A card of many fonts, two with a board in their names [B-802]

*B-802*

- [x] TC-5448: Bulk import from a copy of a card holding many fonts in their own folders, two of them with Proffie in their names (proffie_debug, stranger_proffie), plus common, commonold, tracks and a loose boot folder at its root: each font is listed as its own row (172 new on the crazy-card replica), not one blank row matched to another font.
- [x] TC-5449: + Import Sound Font, picking that card folder itself: it opens as a bundle with several fonts inside, one row per font with its own sound count, not as one font.
- [x] TC-5450: A real multi-board font folder (Proffie, CFX, Asteria and Xeno builds side by side) still imports as one font from its Proffie build.

## 577. The Style Library tab with no library [B-804]

*B-804*

- [x] TC-5455: OS Versions with nothing installed shows the same card as the empty Sound Fonts and Style Library tabs; Download Version opens Download, Import it opens Import Version.
- [x] TC-5456: A first launch makes an empty Style Library (my_styles.h holds only its header) and the Style Library tab shows its empty card: an icon, Your Style Library is empty, + Add Style, Get Styles, and Already have a my_styles.h? Add its styles.
- [x] TC-5457: From the empty library, + Add Style with Paste & Parse adds the style; it is in my_styles.h and shows as a card.
- [x] TC-5458: From the empty library, Get Styles > Open in JMT Studio, copy a style there and click Add Style: Studio's Add Style opens with it, and once named it is in my_styles.h.
- [x] TC-5459: From the empty library, Add its styles appends a chosen my_styles.h: every style in it is added, and the dialog counts them.
- [x] TC-5460: From the empty library, Create > Helper and Create > Style segment each add theirs, marked in my_styles.h; with only those, the tab says No styles in your Style Library yet.
- [x] TC-5461: An edit made in Code view and saved is in my_styles.h.
- [x] TC-5462: A config opened off a card with Studio's styles file beside it brings those styles into the library.
- [x] TC-5463: Add N Styles to Library on a config with written-out styles adds each one to the library and switches its presets to the new names.
- [x] TC-5464: Delete Library on a full library leaves an empty one (my_styles.h back to its header) and the empty card, with no In use filter or legend, no Helpers or Segments filter, and no count from before.
- [x] TC-5465: The style count reads 1 style for one style and N styles otherwise.

## 578. Getting-started guide: welcome, tours, tips and their data [B-742]

*B-742*

- [x] TC-5466: On a fresh profile, the welcome opens once the app has settled: Welcome to JMT Studio with three choices (I'm new to Proffie; I'm comfortable with Proffie, but new to JMT Studio; I know Proffie. What can this app do?), each on one line with its note, Skip for now, and a blue glow; it does not open again on later launches.
- [x] TC-5467: Hovering Skip for now shows "You can take the tour any time from Settings, the gear at the top right." and marks the gear; moving off clears it.
- [x] TC-5468: I'm new to Proffie runs 10 steps in tab order (Config Manager, Style Library, Sound Fonts, OS Versions) and reads true with no config open: each switches to its tab, rings that tab and lights its target, shows N of 10 with Back and Next; the last links Customizing Your Proffie and ends with Done.
- [x] TC-5469: I'm comfortable with Proffie, but new to JMT Studio runs 8 steps and I know Proffie. What can this app do? runs 9, both in tab order; Skip tour and Escape end a tour.
- [x] TC-5470: Settings > Show the tour again closes Settings and opens the welcome again, and turns tips back on.
- [x] TC-5471: After the welcome at the Beginner level, opening a config shows the code tip ("This is your config's code..."), which closes by itself after 8 s, then the presets tip beside the preset list; clicking a preset shows the preset detail tip; the first Save shows the Port and Compile tip.
- [x] TC-5472: Don't show tips stops every tip; Settings > Tips shows Off, and choosing a level brings tips back.
- [x] TC-5473: Settings fits without scrolling: Settings on the left, About on the right, the copyright line with View Terms and License, which shows the terms and the license and hides them again.
- [x] TC-5474: A newer guide published to the data repo is used after the next check, and one that fails the check (a bad checksum, a tour past 100 steps, an unknown mark) is ignored and the last good guide stays.
- [x] TC-5475: Guide data options work as written in local/guide-authoring.md: step place, seconds and mark (ring, pulse, zoom with hold, anchor and size, highlight, underline with speed, base, width, trail and thickness, and combinations); tip events (tab, dialog, click, hover, focus, change, config pattern, compile, flash, font, style and version events) with delay, count, after, dwell, place, mark, seconds (the pointer holds it open) and markOnly with markSeconds and untilClick; welcome columns, width, align and skipMark.
- [x] TC-5476: Tips have a level: the welcome's choice sets it (New to Proffie Beginner, comfortable with Proffie Intermediate, What can this app do Expert, Skip Expert), Settings > Tips shows it as Beginner, Intermediate, Expert or Off and changes it; Expert does not see a Beginner tip, and after switching to Beginner the tip shows.

## 579. Getting-started guide, second pass: light mode, first-run wait, chains, branches, ? marks and new triggers [B-805]

*B-805*

- [x] TC-5477: In light mode (and System on a light system) the welcome, tour cards and tips are white with dark text and the blue glow; in dark mode they are dark with light text.
- [x] TC-5478: First run with the network unreachable: the welcome opens within about 5 s with the guide the app shipped with. With Settings > Studio Data auto update off, it opens with no wait.
- [x] TC-5479: A tip that comes due while another is open waits and shows after that one is dismissed, instead of replacing it.
- [x] TC-5480: A tip whose event is dismissed:<tip id> shows right after that tip is dismissed with Got it or closes by itself (a chain).
- [x] TC-5481: A tip with choices shows them in place of Got it; picking one shows the tip for chose:<tip>:<choice>, and a choice with a tour starts that tour (a branch).
- [x] TC-5482: A tip's button text comes from button; button false removes it only on a timed tip; a tip with no timer always has a button.
- [x] TC-5483: A ? help mark sits at the corner of its target, follows the tip level, hides when tips are Off or a tour runs, and opens its mini tour or tip.
- [x] TC-5484: What a ? opens shows Keep showing this tour/tip, checked, on every step; clearing it and finishing, skipping or pressing Escape hides that ?. A mark with dismissible false shows no box.
- [x] TC-5485: Settings > Seen tips > Show tips again shows every tip again the next time it comes due and brings hidden ? marks back; the tip level stays.
- [x] TC-5486: Settings > Show the tour again opens the welcome with More tours listing the titled mini tours; one starts that tour.
- [x] TC-5487: A step { include: <tour> } plays that tour's steps in place, so two tours play as one with one step count; an include of a missing tour or of itself is refused by the check.
- [x] TC-5488: The spotlight mark darkens everything but the target (spotlightDim 10 to 90, 60 if unset); not drawn during a tour.
- [x] TC-5489: labels in the guide change the engine's words (Keep showing, More tours, Skip tour, Back, Next, Done, Got it, Don't show tips); unset keys keep the defaults.
- [x] TC-5490: board-connected fires when one Proffieboard (Proffieboard on COMn) or several (N Proffieboards, select port) show up; config-changed on the first unsaved change.
- [x] TC-5491: Opening a config also fires config-from-template, -blank, -card, -file or -restored by how it was opened; opening a source or a font's detail fires source-opened or font-opened.
- [x] TC-5492: A step or tip with when config-open or no-config shows only then (a skipped step leaves the step count); a target list uses the first target on screen.
- [x] TC-5493: A tip with afterEvents shows on its own event only after those events have happened (afterScope session: since Studio opened; ever: any time on this computer).
- [x] TC-5494: maxAppVersion leaves an item out of apps newer than that version; minAppVersion out of older ones.

## Bug Log

| ID | Found in | Severity | Description | Status |
|----|----------|----------|-------------|--------|
| BUG-001 | TC-5296 | P2 | QA01 Windows: after Cancel on the 'Preparing to compile...' card, Compile does nothing until Studio restarts (no dialog, no message). Steps: open a config, click Compile, click Cancel on the Preparing to compile card while it shows; click Compile again (real click): nothing. Cause read in code: renderer/buildPanel.js doCompile checks _gateCanceled at the SD-guard step (line ~857) BEFORE setGatePhase(true) resets it (line ~792), so once set it returns every time. Proof: D:\cody-scratch\qa-shots\FINDING compile dead after preparing-cancel.png; _gateCanceled stays true after the click. Found 2026-12-11 01:30, not fixed (overnight rule). | fixed 5406c36 |
| BUG-002 | TC-5233 | P2 | NOT A BUG (his call 12-11): a new style on blade 1 comes in with its own default color, by design; the color string carrying over is only the copy-to-other-presets case, already handled and tested. Blade 2 changing with it was the CrystalChamberAccelWrapper following blade 1 in B738_demo, also by design. TC-5233 expects the old string kept; it needs rewording to: the blade reads StylePtr<NewName>() with the new style's own color. | not a bug |
| BUG-003 | TC-5178 | P2 | His call 12-11: real but not critical; a wrapper on blade 1 is only reachable by hand (the dropdown leaves wrappers out for blade 1, rechecked live). Moved to a standard backlog card with no release. | moved to backlog |
| BUG-004 | - | P2 | Text typed in a preset's font-folder box, never chosen, is written into the NEXT preset you click. Win QA01, B738 copy: select preset 4 Qui-Gon (font Jinn_EP1), click the FONT FOLDER box, select all, type Zzq (no Enter, no list pick), then click preset 5 Kenobi in the list. Expected: Qui-Gon unchanged, the typing dropped (or applied to Qui-Gon). Actual: Qui-Gon still Jinn_EP1, Kenobi's line becomes { "Zzq;common", "K-NO-B/tracks/track1.wav", and the box shows Zzq. Same happened first by accident (Maul box 'Charg' -> Luke's font). Found during section 522, not tied to a TC. Real mouse/keyboard input over CDP. Not fixed. | not a bug |
| BUG-005 | TC-5212 | P2 | Add Style > Paste & Parse drops a template's header, and the saved style then breaks every config linked to the library. Win QA01: clipboard 'template<int A_MS, int B_MS>\nusing QATmplNoDef = Pulsing<Red, Pulsing<Blue, Green, B_MS>, A_MS>;', Style Library > Add Style > Paste & Parse: name QATmplNoDef, CODE shows only 'using QATmplNoDef = ...' (template line gone). + Add to Library writes my_styles.h 'using QATmplNoDef = Pulsing< Red, Pulsing<Blue, Green, B_MS>, A_MS >;' with note 'Add to preset as StylePtr<QATmplNoDef>()'. Compiling B738_demo (linked, does not use it): 'Line 5211: B_MS is not in this ProffieOS version' - line number is my_styles.h's, message blames the OS. Expected: template kept (as the 7 wrappers are), note StylePtr<QATmplNoDef<A_MS, B_MS>>-style. Blocks TC-5212 setup. Not fixed. | fixed 42db2b7 |
| BUG-006 | - | P3 | Style Library > Append opens a file picker titled 'Replace Style Library'. btn-styles-append (index.html:28297) calls electronAPI.replaceStylesFile -> ipc 'styles:replace' whose showOpenDialog title is 'Replace Style Library' (main.js:1055). On an Append, the title says the library is about to be replaced. Win QA01, shot D:\cody-scratch\qa-shots\5376 picker crop.png. Not fixed. | fixed dbe8c9f |
| BUG-007 | TC-5344 | P2 | 'Update the presets using this font?' > Replace does not replace. qa_559.h copy open in Config Manager, library linked; presets 'lower_red' and 'empty' both on font EXE with blade 1 StylePtr<MainHyperResponsiveRotoscopeVader>("0,1000,1"/"0,1000,2"). EXE style deleted from the Style Library, then Sound Fonts > EXE > bladestyle.txt > Add to Style Library > + Add to Library. The question appears and names both presets correctly; Replace closes it (and the font window), but both blade 1 lines are unchanged, in the editor and in Config Manager. Reproduced twice. The black-placeholder case (TC-5343) did fill StylePtr<EXE>() with no question. Win QA01, shot D:\cody-scratch\qa-shots\5344.png. Not fixed. | fixed afc39b9 |
| BUG-008 | - | P3 | Bulk import re-imports an identical common folder as a new copy every time. Win QA01, folder D:\cody-scratch\qa-bulk holding common\ (a copy of the library's ProffieOS_V2_Voicepack_English_C, same files). Each bulk import from that folder said 'Common folders (will be imported) 1' and '1 common folder imported', and the library now has ProffieOS_V2_Voicepack_English_C_2 and _C_3 beside English_C. Fonts in the same folder that match the library are skipped as 'already in your library'. Expected: an identical common folder is skipped like an identical font. Also wording: the font-row warning reads 'a program file removed from this font. It was not imported.' (lowercase start). Not fixed. | fixed a41a690 |
| BUG-009 | TC-5126 | P3 | Card viewer: a Studio styles file's 'Add to Style Library' is never greyed. With every style in the file already in the library it stays enabled and pressing it says 'Nothing new to add: all 5 styles from my_styles.h are already in your Style Library.' A creator's style file greys Add per style ('Already in your Style Library as EXE'). Seen on E: JMT_QA2 my_styles.h (qa_559 SD Export). Code: the styles-file branch in the card doc viewer (renderer/index.html ~16018) builds the action with no library check. | fixed e71b39e |
| BUG-010 | TC-5433 | P2 | Bulk import: Cancel during matching, creator reading or tracks check did not cancel; the analysis finished and showed results with Cancel grayed (found by Ryan during the B-793 repro). | fixed dbd86fa |
| BUG-011 | TC-5315 | P3 | A creator already in the library is not suggested when the readme's file name is not exactly readme/read me/license/credits/info: Fallen Master's 'Read Me Plz.txt' is never read. SEEN 12-12 dev: Evil Otto Jr in the library; a Fallen_Master zip whose 'Read Me Plz.txt' names Evil Otto Jr below line one -> 'No creator matched'. The same zip with the file renamed 'Read Me.txt' -> 'Suggested: Evil Otto Jr (a creator already in your library), named in Fallen_Master/Proffie/Read Me.txt'. CAUSE: soundFontVendors.js _LEARNED_DOC_RE = /(^\|\/)(read\s?me\|readme\|_readme\|license\|credits?\|info)\.(txt\|rtf\|md)$/i requires the whole name. FIX (proposed): allow other words around it, e.g. 'Read Me Plz.txt', 'Fallen Master Readme.txt'. | fixed 517019a |
| BUG-012 | TC-5230 | P3 | Cancel pressed while an export's progress window says 'Checking the destination... / Checking free space...' is ignored: the export continues and ends 'Export complete' with every file written. SEEN 12-12 dev, Export common folder (English_A, 219 files) to H:, Cancel clicked in that first second, twice: 221 files on disk both times, success summary. Cancel during the copy ('Exporting ... MB of MB') works (a real click: 'Export stopped. Nothing new was copied', folder empty). LIKELY CAUSE (unverified): the Cancel shown during the destination check has no cancel wired yet, and when the copy phase starts the progress window's cancel state is reset (clearCancel/setCancel), so the earlier press is lost. | fixed a054654 |
| BUG-013 | TC-5202 | P3 | Ctrl+Z right after Paste color on a blade tile does nothing until the code editor is clicked; then one Ctrl+Z puts the color back. Ryan 12-12: 'it should undo straight away like it does for other things'. SEEN QA01 (qa_ezra copy): Copy color on Vader R1, Paste color on Luke -> Red; Ctrl+Z with focus on the page after the menu does nothing (the config tab's undo is Monaco's only). | fixed 7fd4c91 |
| BUG-014 | TC-5242 | P2 | After a bootloader-mode flash whose board was not seen within 45 s, the flash window stopped watching: plugged back in with the window open, it kept saying 'Flash complete, but the board has not been detected yet. Try power cycling.' and the status bar stayed on No Proffieboard detected until Close. His words: 'it's not watching anymore... imagine they do that then say it stayed on this screen and wouldn't fix... but there wasn't actually a problem'. Fix: the watch goes on once a second until the window is closed; a board that returns flips it to Board is back online (renderer/buildPanel.js watchForSerialAfterDfu). Seen working 12-12 15:29: not detected at 130.8 s, plugged in, WebUSB check, Board is back online, status Proffieboard on COM20. | fixed c1d6e10 |
| BUG-015 | TC-5290 | P3 | Serial Monitor reconnect, two gaps seen on TC-5290 12-12: (1) after a flash whose board never came back, the line read 'The board didn't come back after the flash' instead of naming COM20, because the port is unselected while the board is away; (2) plugged back in, the monitor's one open attempt hit 'error: Opening COM20: Access denied' and stopped; his retry a few seconds later connected instantly. Fix (renderer/buildPanel.js): the wait names the port from before the flash, and a port that appears is opened with retries every 500 ms for up to 5 s before an error shows. | fixed d62afb8 |
| BUG-016 | TC-5437, TC-5438 | P2 | Cancel during a bulk import of a big zip waits minutes. Seen on 1.8.1-QA02 (Katie's computer): bulk import of a 15.8 GB library backup zip from a USB drive; Cancel showed 'Stopping... (discarding the font in progress)' and the import ended about 2 min 15 s later, nothing imported. Cause in code: before analyze, a zip source is read end to end to fingerprint it (hashZipFile), and that read never checks for Cancel; the next step does. | fixed 447c826 |
| BUG-017 | TC-5439, TC-5440, TC-5441, TC-5442, TC-5443, TC-5444 | P2 | Board forensics on a computer that has never had a board in bootloader mode cannot copy the original firmware. Seen on 1.8.1-QA02, Katie's new computer, 12-12: forensics at 9:02, 9:05 and 9:08 each waited about 25.7 s ('Board is in bootloader mode. Waiting for the USB driver to attach...', 'Timed out after 25.7s') and said 'The board did not enter bootloader mode, so its firmware was not copied', then offered Flash anyway. It had entered bootloader mode; Windows had no driver for it yet. The flash itself then offered Fix DFU Driver; after the install the flash's restart recorded the original (9:13) before flashing (9:16). A user who pressed Flash anyway on the first prompt would have lost the original. DONE, ffe79bc: the message names the real cause; a recording without a firmware copy is tagged 'firmware not copied'. REQUIRED FOR 1.8.1, his call 21:18 ('Flash once first is going to make it so they lose the original copy, and that's not acceptable'): when forensics sees the board in bootloader mode but cannot reach it, it shows the Install DFU Driver step itself, then finishes the copy, and only then flashes; in a flash and on its own. Canceling the driver step flashes nothing and says the original was not saved. | fixed 257d496 + ffe79bc |

## Sign-off

- [x] All P1 bugs resolved
- [x] All P2 bugs resolved
- [x] P3/P4 bugs reviewed and triaged
- [ ] Both dark and light modes verified
- [x] Tested on Windows
- [ ] Tested on macOS
- [ ] Tested on Linux
- [x] **Windows code signing applied**
- [ ] **Linux `.deb` metadata complete**
- [ ] Ready to ship
