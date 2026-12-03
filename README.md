# Alireza Khalilian — portfolio website

A static website (HTML, CSS and JavaScript, no build step, no dependencies) ready for **GitHub Pages**.

```
index.html                         Home page
learn/metalens-phase-profile.html  Learning Hub tutorial with the interactive Phase Lab
assets/css/style.css               All styles
assets/js/hero-gl.js               Hero: live WebGL Huygens–Fresnel metalens simulation (achromatic vs single-wavelength)
assets/js/fins.js                  "Geometric phase" band: nanofins rotated by half the lens phase
assets/js/pic.js                   "Integrated photonics" band: 8-channel optical phased array with a steerable beam
assets/js/main.js                  Nav, intro, scroll effects, NA light cones, loupe, filters, BibTeX copy, contact form
assets/js/phase-lab.js             Phase Lab tutorial tool
assets/img/                        Images (figures from published papers, portrait, cleanroom photo)
assets/cv.pdf                      Resume with the phone number removed
.nojekyll                          Tells GitHub Pages to serve files as they are
```

## Publish on GitHub Pages (free, about 5 minutes)

1. Sign in at github.com and create a new **public** repository named exactly
   `<your-username>.github.io` (for example `akhalilian.github.io`).
   That name gives you the address `https://<your-username>.github.io`.
2. On the new repository page, click **uploading an existing file**, then drag in
   **everything inside this folder** (`index.html`, `learn`, `assets`, `.nojekyll`, `README.md`).
   Click **Commit changes**.
   *If `.nojekyll` is hidden on your computer, it's fine to skip it.*
3. Go to **Settings → Pages**. Under **Build and deployment**, set Source to
   **Deploy from a branch**, Branch to **main** and folder to **/ (root)**, then **Save**.
4. Wait a minute or two and open `https://<your-username>.github.io`.

To update the site later, upload the changed files to the same repository; GitHub republishes automatically.

## Still to add

| What | Where |
|---|---|
| Hobby photos and captions | The Hobbies section was removed until you have photos. Ask Claude to add it back, or see the HTML comment in `index.html`. |

`assets/cv.pdf` is your resume with the phone number removed.

### Make the contact form deliver messages

GitHub Pages can't process forms by itself. The form is set up for **Formspree** (free tier):

1. Create an account at formspree.io and make a new form with your email.
2. Copy the form ID (it looks like `xyzabcd`).
3. In `index.html`, replace `YOUR_FORM_ID` in `action="https://formspree.io/f/YOUR_FORM_ID"`.

Until then, the Send button opens the visitor's own email app with the message addressed to you.

### Adding a custom domain later

Buy a domain (e.g. from Namecheap, Cloudflare or Porkbun), then in
**Settings → Pages → Custom domain** enter it and follow GitHub's DNS instructions (four `A` records
plus a `CNAME` for `www`). Tick **Enforce HTTPS** once it appears.

## Adding content

- **A new publication:** copy one `<article class="pub" …>` block in the Publications section, edit it,
  and add a matching `<script type="text/plain" id="bib-…">` BibTeX block at the bottom of `index.html`.
- **A new project:** copy one `<article class="card" …>` block in Research. Its `data-tags`
  (`imaging`, `fabricated`, `design`) control which filter shows it.
- **A new tutorial:** copy `learn/metalens-phase-profile.html`, change the text, and turn the matching
  "Coming soon" card in the Learning Hub into a link.

## Notes

- Animations respect the visitor's "reduce motion" setting and pause when off-screen; the hero lowers its own resolution on slower graphics cards.
- `assets/js/hero.js` from the first version is no longer used and can be deleted from the repository.
- The two manuscripts in preparation are mentioned only by topic, with no figures or results.
