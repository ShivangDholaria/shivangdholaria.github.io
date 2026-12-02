# Shivang Dholaria

Personal site of Shivang Dholaria, a backend engineer in New York who modernizes the systems insurance and healthcare companies run on.

**Live:** https://shivangdholaria.github.io

The site is a single page with the overview: a hero with what I'm building now, selected case studies, experience, an about section with my stack and education, and a contact form. The detailed resume lives in its own file and is built into a PDF every time the site is deployed.

## Stack

| | |
|---|---|
| Framework | React 18, Vite 8 |
| Styling | Tailwind CSS v4, design tokens in [`src/index.css`](src/index.css) |
| Type | Instrument Serif for headlines, Inter Tight for text, served from this site (files from the `@fontsource` packages) |
| Resume | [`@react-pdf/renderer`](https://react-pdf.org), run at build time; visitors download the finished PDF |
| Contact form | [EmailJS](https://www.emailjs.com), no backend |
| Hosting | GitHub Pages, deployed by GitHub Actions on every push to `main` |

There is no animation library. The hero entrance, hover states and the pipeline pulse are plain CSS, and the [genie effect](#the-genie-effect) between sections is one small script. All of it switches off when the visitor has reduced motion turned on.

The build writes the finished page into `index.html` as plain HTML, so the text shows before the JavaScript has loaded. React then attaches to that HTML instead of drawing the page again.

## Run it locally

You need Node 20.19+ or 22.12+ (Vite 8's requirement).

```bash
git clone https://github.com/ShivangDholaria/shivangdholaria.github.io.git
cd shivangdholaria.github.io
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Builds the resume PDF, then starts the dev server with hot reload |
| `npm run build` | Builds the production site into `dist/`: the resume PDF, the site, then the page as plain HTML |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Runs ESLint (fails on any warning) |
| `npm run resume` | Builds the resume into `public/resume.pdf` so you can check it |

### Contact form

The form sends through EmailJS and needs three values. Copy the example file and fill them in from the [EmailJS dashboard](https://dashboard.emailjs.com):

```bash
cp .env.example .env
```

```
VITE_APP_EMAILJS_SERVICE_ID=
VITE_APP_EMAILJS_TEMPLATE_ID=
VITE_APP_EMAILJS_PUBLIC_KEY=
```

These are public by design: Vite puts them into the browser bundle, so never put a real secret in `.env`. Without them the form shows an error that points people to the email address instead.

## Editing content

Every word on the site lives in [`src/constants/index.js`](src/constants/index.js). The resume has its own file; see [The resume](#the-resume).

| To change | Edit |
|---|---|
| Name, headline, tagline, email, availability | `profile` |
| The two numbers beside the hero | `metrics` (the first two are shown) |
| The "Building now" pipeline | `pipeline` |
| Case studies in Selected work | `caseStudies`, plus `sideProjects` for the "Also built" links |
| Jobs | `experiences` |
| About text, principles, stack, education | `about`, `stack`, `education` |
| GitHub and LinkedIn links | `socials` |

**Adding a photo.** Put a square portrait in `public/` (for example `me.jpg`) and set `photo: "me.jpg"` in `profile`. The photo replaces the pipeline in the hero, and the pipeline moves into the Selected work section.

**Colours and fonts.** The palette is a set of CSS variables at the top of [`src/index.css`](src/index.css). The fonts are set up in the `@font-face` rules at the top of `src/index.css`, which point at files in the `@fontsource` packages, and are named in the `@theme` block below them.

## The resume

The site is the overview; the resume holds the detail. They are kept in separate files on purpose, so a change to one never touches the other.

**To update the resume, edit [`src/resume/resume.js`](src/resume/resume.js), then commit and push.** The deploy builds the PDF from that file, and the resume buttons on the site download it as `Shivang_Dholaria_Resume.pdf`. There is no PDF stored in the repository to keep in sync.

The file has one section per part of the resume: header, summary, experience, projects, skills, education, certifications and awards. Comments at the top explain the rules:

- An empty list `[]` hides that section.
- An empty optional field `""` is left out (phone, project description, GPA, and so on).
- If the content outgrows one page, the PDF continues onto a second. A job, project or short section never splits across the page break.

**Check your edits before pushing:**

```bash
npm run resume
```

This writes `public/resume.pdf` (it is git-ignored). Open it to check the layout and the page count. The same command runs by itself before `npm run dev` and `npm run build`.

How it is built:

- [`src/resume/resume.js`](src/resume/resume.js): the resume content. This is the only file you need to edit.
- [`src/resume/ResumeDocument.jsx`](src/resume/ResumeDocument.jsx): the layout, in US Letter and set in Lato. The text stays selectable and readable by applicant tracking systems.
- [`src/resume/fonts.js`](src/resume/fonts.js): registers Lato from the `@fontsource/lato` package, so the PDF never depends on an outside font server.
- [`scripts/build-resume.mjs`](scripts/build-resume.mjs): the `npm run resume` command. It writes the PDF into `public/`, and the build copies it into the site.
- [`src/components/ResumeButton.jsx`](src/components/ResumeButton.jsx): the link that downloads `resume.pdf`.

The PDF library (about 560 kB gzipped) only runs while the site is being built. It is never sent to visitors, who download just the PDF, about 26 kB.

## The genie effect

Each section leaves through the macOS "genie" warp, with the menu acting as the dock. As a section scrolls off the top it is pulled up into its menu link, and the next section follows on its bottom edge, so the page moves as one. Scroll back up and the section pours out of its link again.

- **One section at a time:** every section fills the screen at least, and the page always comes to rest on the start of a section. Scroll past the end of one and the same scroll carries on into the next; scroll up past the start and the page goes back to the start of the one before.
- **Tall sections:** a section taller than the screen scrolls as usual inside.
- **Scrolling is the browser's own.** How far the warp has gone depends only on how far the page is scrolled, so wheel, trackpad, keys, the scrollbar and menu links all drive it. Once the boundary between two sections is on screen, the page finishes the move by itself, carrying on from the speed the scroll already has. The rest of that flick is ignored, so the next section starts at its beginning; a new swipe counts at once.
- **Touch screens** use CSS scroll snapping to come to rest instead: one flick, one section. Going back up, a tall section comes back at its end there.
- **The code** is [`src/genie.js`](src/genie.js). It is fetched after the page itself, so the page never waits for it. If it fails to load, the page is a plain scrolling page whose sections fade in.
- **How the warp is drawn:** a browser can't bend live HTML, so the effect makes a picture of the last screenful of each section (a copy of the page drawn inside an SVG image). While a boundary is on screen, a canvas covers the upper section and paints its picture squeezed toward the menu link. The section below stays live HTML.
- **Reduced motion:** a plain scrolling page, with no warp and no snapping.

## Project structure

```
index.html               page shell, meta and share tags, the motion on/off check
public/                  favicons and the link-preview image
src/
  main.jsx               entry point
  genie.js               the genie effect: sections leave through a warp as you scroll
  App.jsx                puts the sections in order
  index.css              fonts, design tokens, base styles, buttons, cards, motion
  constants/index.js     all site content
  components/
    Navbar.jsx           sticky nav, active-section highlight, full-screen phone menu
    Hero.jsx             headline, buttons, pipeline or photo, numbers
    Pipeline.jsx         the "Building now" flow diagram
    CountUp.jsx          counts the hero numbers up from zero
    Works.jsx            case studies and side projects
    Experience.jsx       timeline of roles
    About.jsx            about text, stack, education, principles
    Contact.jsx          email, links and the EmailJS form
    Footer.jsx
    Section.jsx          shared section wrapper and title
    ResumeButton.jsx     link that downloads the resume PDF
    Logo.jsx, Icons.jsx  inline SVG logo and icons
  resume/
    resume.js            resume content (edit this to update the resume)
    ResumeDocument.jsx   resume PDF layout
    fonts.js             registers the PDF's font (Lato)
    renderToFile.js      writes the PDF to disk for npm run resume
scripts/
  build-resume.mjs       npm run resume: writes public/resume.pdf
  prerender.mjs          last step of npm run build: writes the page into dist/index.html
```

## Deployment

Every push to `main` runs [`.github/workflows/deploy_site.yml`](.github/workflows/deploy_site.yml). It sets up Node 22, installs exactly what `package-lock.json` lists (`npm ci`), runs `npm run build` (which also builds the resume PDF and the plain-HTML page) and publishes `dist/` to GitHub Pages. You can also re-run it by hand from the Actions tab.

The contact form on the live site needs the three EmailJS values as repository secrets: Settings → Secrets and variables → Actions → New repository secret, using the same names as in `.env.example`. The workflow passes them to the build.

Commit `package-lock.json` whenever dependencies change. `npm ci` fails if it doesn't match `package.json`.
