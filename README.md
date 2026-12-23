# Sude — Portfolio website

A one-page portfolio site. No installation, no build step: just these files.

```
index.html      the page
content.js      ALL texts, projects, images, links and colours  ← the only file you edit
images/         your images
css/, js/       design and animation (no need to touch)
vendor/         animation libraries (GSAP, Lenis, Three.js)
```

---

## 1. Open the site on your computer

Double-click `index.html`. It opens in your browser.

> When you open it this way (straight from your disk), browsers don't let the 3D hero use
> your image files, so the flying cards show labelled stand-ins instead. Everything else
> works normally. Once the site is online, the hero shows your real images.

---

## 2. Edit mode

1. Click the small **Edit** button in the bottom-right corner, or press the **E** key.
   Edit mode only appears on your own computer (when you open `index.html` from your disk).
2. While edit mode is on:
   - **Change text:** click any text that has an orange dashed outline and type.
     Press Enter (or click elsewhere) when you're done. Long texts accept Shift+Enter for a new line.
   - **Replace an image:** drag an image file from your computer onto any image on the page.
     Or click an image and choose a file.
   - **Projects:** each project card has buttons:
     - **Drag**: hold it and drag the card onto another card to change the order.
     - **Delete**: removes the project.
     - **Edit details**: opens the large project view, where you can change the long text
       and the gallery images, add images (**+ Add image**) or remove them.
   - **Category:** each card has a small dropdown to pick its category.
   - **Panel (bottom-left):** add a project, change the colours, the filter categories
     and the browser tab title.
3. Your edits are **saved in this browser automatically**. Close the tab and come back: they're still there.
4. To keep them for good, click **Download content.js** and replace the old `content.js`
   in the site folder with the downloaded file.
5. Press **E** again or click **Done** to see the site with all its animations.

"Undo all edits" in the panel throws away the browser edits and goes back to `content.js`.

> Edits are saved only in the browser you used. Always download `content.js` before
> switching computers or browsers.

---

## 3. Swap the placeholder images (the best way)

Images dropped in edit mode are stored *inside* `content.js`. That works, but it makes the file large.
For the final site, this way is cleaner:

1. Export your work as **JPG** (photos, posters) or **PNG** (graphics with transparency).
   About **2000 px** on the long side is plenty. Try to keep each file under 500 KB.
2. Copy the files into the `images/` folder. Use simple names without spaces or Turkish letters,
   e.g. `poster-festival.jpg`.
3. Open `content.js` in a text editor (Notepad works; VS Code is nicer) and change the path, e.g.

   ```js
   cover: "images/work/posters-01.jpg",
   ```
   becomes
   ```js
   cover: "images/poster-festival.jpg",
   ```

Your project images are in `images/work/`, named after the project (`flormar-01.jpg`, `posters-03.jpg` …).

| In content.js | Where it appears | Good size |
|---|---|---|
| `hero.images` | 3D cards in the hero (up to 10) | 1200 × 1600 (any shape works) |
| a project's `cover` | project card + top of the project view | portrait or landscape |
| a project's `images` | gallery inside the project view | any |
| `about.photo` (`portrait.svg`, still a placeholder) | About section | 1000 × 1250 (portrait) |

---

## 4. Add a project

**In edit mode:** click **+ Add project** in the panel. A new card appears at the end. Change its texts,
drop in a cover, then use **Edit details** to add gallery images.

**By hand in `content.js`:** copy one whole project block, from `{` to `},`, paste it
below the last one and change the texts and image paths. Every block must end with a comma
except the very last one.

---

## 5. Hide edit mode before publishing

Open `content.js` and change, at the top:

```js
editMode: true
```
to
```js
editMode: false
```

Now the Edit button and the E shortcut are gone completely.
(Even if you forget this step, visitors won't see edit mode: it only appears when the site is opened
on your own computer, never on the published site.) Set it back to `true` on your computer whenever
you want to edit again.

---

## 6. Put the site online for free

Pick one. If you changed anything in edit mode, first download your latest `content.js` and put it in the folder.

### Option A: Netlify Drop (easiest, about 1 minute)
1. Go to **app.netlify.com/drop**.
2. Drag the whole site folder onto the page.
3. You get a link like `something.netlify.app`. Create a free account to keep it and choose a nicer name.
4. To update the site later, drag the folder again (in your site's "Deploys" tab).

### Option B: GitHub Pages (you already have GitHub Desktop)
1. In GitHub Desktop: **File → Add local repository**, choose the site folder, and create a repository when asked.
2. Click **Publish repository**, and untick "Keep this code private".
3. On github.com, open the repository → **Settings → Pages** → Source: *Deploy from a branch* →
   Branch: `main`, folder `/ (root)` → **Save**.
4. After a minute your site is live at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.
5. To update: change files, then in GitHub Desktop **Commit** → **Push origin**.

### Option C: Cloudflare Pages
Go to **pages.cloudflare.com** → *Create a project* → *Direct upload* → drag the folder.

---

## Good to know

- **Fonts:** Bricolage Grotesque (display) and Instrument Sans (text), both free from Google Fonts,
  with full Turkish support (ğ ş ı İ ç ö ü).
- **Reduce motion:** if a visitor's device has "reduce motion" turned on, the site shows a calm,
  still version with no 3D and no scroll effects.
- **Phones:** the 3D hero uses fewer cards and lighter rendering so it stays fast.
- **Something broke after editing `content.js` by hand?** Usually a missing comma or quote.
  Open the file in VS Code: it underlines the mistake in red. Or click "Undo all edits" and re-download from edit mode.
