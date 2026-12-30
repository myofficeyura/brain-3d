# Brain 3D

Explore an Obsidian vault inside a rotating human brain, and watch your AI agents walk through it while they work. Each dot is a Markdown note, each line a link between two notes. Notes live in the brain region that suits their topic: projects in the frontal lobe, music in the temporal lobe, people in the amygdala. The regions are a memory aid. They make no claim about neuroscience.

[**Download Brain 3D**](https://github.com/myofficeyura/brain-3d/releases/latest/download/Brain-3D.zip) · Best in desktop Chrome or Edge · No installation

![Brain 3D showing the built-in synthetic demo](preview.png)

## Try it first

Open the extracted `index.html` to explore more than 1,200 sample notes. Click **Cinema** or press **F** to hide names and watch the brain turn. **Space** pauses the orbit, dragging gives you control, and **Esc** exits. Choose **Pause pulses** to stop the traveling lights. Motion starts disabled if your system requests reduced motion.

Click **Agents**, then **Watch a demo**, to see made-up agents at work in the sample notes.

The small traveling lights only illustrate the links. Real agent activity always carries a name tag. For public recordings, use the demo before opening any vault. Cinema hides labels but your graph shape can still reveal patterns.

## What you can do

- **Agents, live.** See Claude Code, Codex and Antigravity move from note to note while they work. Each one has a name tag that says what it reads, edits or runs, and leaves a trail. Files outside the vault, such as code, light up in the region for that kind of work.
- **Regions.** Point at a region in the list to light it up. Click it to fly there and see only its notes.
- **Timeline.** Watch the vault grow note by note, or drag the slider to any day. Six speeds show the whole history in 10 seconds or in 8 minutes. The slow ones name each note as it appears. It works in Cinema too, where **Space** pauses it. A note's date comes from its file name (2026-01-31), then from its `created` or `date` property, then from the file itself. A note without a date of its own takes the earliest date among the notes it links to, if that is older than its file.
- **What changed.** See the notes edited in the last 24 hours or 7 days. They are grouped by the `updated_by` property, which helps when several people or AI agents write in one vault.
- **Ask.** Type a question in the search box. The viewer looks for its words, and for words that start the same, in the text of every note. Rare words, titles and short notes count more. You get the best passages with the matching words marked, and the region lights up. This is a text search on your computer, not an AI answer.
- **Ripple.** Send a wave through successive links, starting at the selected note or the most connected note in view.

## Open a vault

1. Extract the downloaded ZIP and keep the files together.
2. Open `index.html`. Click **Open vault** and select your vault's top folder. Desktop Chrome and Edge ask for read access. Other browsers may call it an upload, but the files never leave your computer.
3. Drag to rotate, Shift-drag to pan and scroll to zoom. Click a dot to see its neighbors. Press / to search. The Glass button switches between solid anatomy, a links-only view and glass.
4. Use **Open in Obsidian** to edit a note in a vault registered with Obsidian under its folder name. In Chrome and Edge the visible page checks for changes every 20 seconds, and Refresh checks at once. Other browsers read the folder once, so choose it again to see changes.

## Watch your agents

Browsers do not let a page open `.claude`, `.codex` or `.gemini` in your home folder. So a small helper on your computer reads the logs and shows the page. With Node.js 20.11 or newer and Git installed, open a terminal and type:

```
npx github:myofficeyura/brain-3d
```

If PowerShell blocks it, type `npx.cmd` instead of `npx`. Without Git, open a terminal in the extracted folder and type `node live.mjs`.

1. Brain 3D opens in your browser. Click **Open vault** and choose your vault.
2. Click **Agents**.
3. Work with Claude Code, Codex or Antigravity as usual, in its own app. New steps appear about two seconds after the agent writes them to its log.

Your agent's settings stay as they are. The helper reads the logs that the agents already write. These logs hold your chats, so read [Privacy and scope](#privacy-and-scope) first. Press Ctrl + C in the terminal to stop it.

The agents can change their log format at any time. If an agent stops appearing after an update, please open an issue. A command counts for the files named in it, so a file behind a shell variable can be missed. Agents that run in the cloud write no log on your computer. Tested on Windows with Chrome.

## Choose the regions

Folder names decide the region. Common English names such as Projects, Journal, Recipes or People are recognized. Other folders are spread over the large regions, always the same way. To move a folder, open one of its notes and pick another region in the panel. Your browser remembers the choice. To teach the viewer new words, edit the lists in `regions.js`.

## Quality

The viewer is made to run on weak laptops too. The quality button cycles between **Auto**, **Eco** and **High**. Auto measures your device and steps down only when needed. Eco uses a lighter brain mesh, limits pixel density and reduces animated particles. Dense overviews sample links above 4,500 in Eco or while dragging, and above 16,000 otherwise. Counts still include every resolved link. Select a note to see all its direct connections within the current view. Without a working graphics card the brain is drawn as dots.

## Privacy and scope

The viewer runs from local files without accounts, internet requests or a build step. Only select a folder you want the viewer to read. It reads Markdown recursively, skips hidden paths and keeps the text and its index in memory. If you start the helper, `live.mjs`, it also reads the new lines of your agents' logs from the last hour. It answers only this page on your own computer, sends it only the lines with steps, and never changes a file. The page keeps the steps and file names. Close the tab to discard everything. Only your region choices, which include folder names, stay in the browser's local storage. Clipboard copies happen only when requested. No AI services or personal configuration are included.

This standalone viewer matches common wikilinks, aliases and Markdown links ending in .md. Ambiguous names, advanced Markdown and plugin-generated links can differ from Obsidian's index.

## Source

- `vault.js` reads the selected folder, resolves links and makes the sample notes.
- `agents.js` turns agent logs into steps and draws the agents.
- `live.mjs` is the optional helper that reads the agent logs for the page.
- `regions.js` decides which region a note lives in.
- `viewer.js` handles note placement, interaction, timeline, changes and questions.
- `surface.js` renders the anatomy with WebGL 2, or as dots without it.
- `anatomy.js` contains the modified, encoded surface with approximate region labels and its licensing notice.

## Anatomy credits and terms

The viewer code is licensed under MIT. The bundled anatomy has separate terms below. Preserve those terms when redistributing the viewer.

Modified anatomy from https://github.com/takuhironishimura/Brain_Model (brain.glb).
Derived from FreeSurfer's fsaverage subject (aseg segmentation and pial surfaces). Fischl et al., Neuron 2002; Fischl et al., Human Brain Mapping 1999.
Selected cortex, cerebellum, brainstem and deep nuclei, changed axes and scale, computed local exposure, approximated lobe labels and quantized the mesh. Research visualization only. No clinical use.
https://surfer.nmr.mgh.harvard.edu/fswiki/FreeSurferSoftwareLicense

All or portions of this licensed product (such portions are the "Software") have been obtained under license from The General Hospital
Corporation "MGH" and are subject to the following terms and
conditions:

PART B. DOWNLOADING AGREEMENT - License from MGH with Right to Sublicense
("Software License").

1. As used in this Software License, "you" means the individual
   downloading and/or using, reproducing, modifying, displaying and/or
   distributing the Software and the institution or entity which
   employs or is otherwise affiliated with such individual in
   connection therewith. The General Hospital Corporation ("MGH")
   hereby grants you, with right to sublicense, with
   respect to MGH's rights in the software, and data, if any,
   which is the subject of this Software License (collectively, the
   "Software"), a royalty-free, non-exclusive license to use,
   reproduce, make derivative works of, display and distribute the
   Software, provided that:

(a) you accept and adhere to all of the terms and conditions of this
Software License;

(b) in connection with any copy of or sublicense of all or any portion
of the Software, all of the terms and conditions in this Software
License shall appear in and shall apply to such copy and such
sublicense, including without limitation all source and executable
forms and on any user documentation, prefaced with the following
words: "All or portions of this licensed product (such portions are
the "Software") have been obtained under license from The General Hospital
Corporation "MGH" and are subject to the following terms and
conditions:"

(c) you preserve and maintain all applicable attributions, copyright
notices and licenses included in or applicable to the Software;

(d) modified versions of the Software must be clearly identified and
marked as such, and must not be misrepresented as being the original
Software; and

(e) you consider making, but are under no obligation to make, the
source code of any of your modifications to the Software freely
available to others on an open source basis.

2. The license granted in this Software License includes without
   limitation the right to (i) incorporate the Software into
   proprietary programs (subject to any restrictions applicable to
   such programs), (ii) add your own copyright statement to your
   modifications of the Software, and (iii) provide additional or
   different license terms and conditions in your sublicenses of
   modifications of the Software; provided that in each case your use,
   reproduction or distribution of such modifications otherwise
   complies with the conditions stated in this Software License.

3. This Software License does not grant any rights with respect to
   third party software, except those rights that MGH has been
   authorized by a third party to grant to you, and accordingly you
   are solely responsible for (i) obtaining any permissions from third
   parties that you need to use, reproduce, make derivative works of,
   display and distribute the Software, and (ii) informing your
   sublicensees, including without limitation your end-users, of their
   obligations to secure any such required permissions.

4. The Software has been designed for research purposes only and has
   not been reviewed or approved by the Food and Drug Administration
   or by any other agency. YOU ACKNOWLEDGE AND AGREE THAT CLINICAL
   APPLICATIONS ARE NEITHER RECOMMENDED NOR ADVISED. Any
   commercialization of the Software is at the sole risk of the party
   or parties engaged in such commercialization. You further agree to
   use, reproduce, make derivative works of, display and distribute
   the Software in compliance with all applicable governmental laws,
   regulations and orders, including without limitation those relating
   to export and import control.

5. The Software is provided "AS IS" and neither MGH nor any
   contributor to the software (each a "Contributor") shall have any
   obligation to provide maintenance, support, updates, enhancements
   or modifications thereto. MGH AND ALL CONTRIBUTORS SPECIFICALLY
   DISCLAIM ALL EXPRESS AND IMPLIED WARRANTIES OF ANY KIND INCLUDING,
   BUT NOT LIMITED TO, ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR
   A PARTICULAR PURPOSE AND NON-INFRINGEMENT. IN NO EVENT SHALL
   MGH OR ANY CONTRIBUTOR BE LIABLE TO ANY PARTY FOR DIRECT,
   INDIRECT, SPECIAL, INCIDENTAL, EXEMPLARY OR CONSEQUENTIAL DAMAGES
   HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY ARISING IN ANY WAY
   RELATED TO THE SOFTWARE, EVEN IF MGH OR ANY CONTRIBUTOR HAS
   BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES. TO THE MAXIMUM
   EXTENT NOT PROHIBITED BY LAW OR REGULATION, YOU FURTHER ASSUME ALL
   LIABILITY FOR YOUR USE, REPRODUCTION, MAKING OF DERIVATIVE WORKS,
   DISPLAY, LICENSE OR DISTRIBUTION OF THE SOFTWARE AND AGREE TO
   INDEMNIFY AND HOLD HARMLESS MGH AND ALL CONTRIBUTORS FROM AND
   AGAINST ANY AND ALL CLAIMS, SUITS, ACTIONS, DEMANDS AND JUDGMENTS
   ARISING THEREFROM.

6. None of the names, logos or trademarks of MGH or any of
   MGH's affiliates or any of the Contributors, or any funding
   agency, may be used to endorse or promote products produced in
   whole or in part by operation of the Software or derived from or
   based on the Software without specific prior written permission
   from the applicable party.

7. Any use, reproduction or distribution of the Software which is not
   in accordance with this Software License shall automatically revoke
   all rights granted to you under this Software License and render
   Paragraphs 1 and 2 of this Software License null and void.

8. This Software License does not grant any rights in or to any
   intellectual property owned by MGH or any Contributor except
   those rights expressly granted hereunder.

