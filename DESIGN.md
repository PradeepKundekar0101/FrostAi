---
version: alpha
name: Open Field
description: Calm, airy, zinc-neutral marketing system with glossy ink buttons, oversized soft-radius containers and full-bleed landscape photography. Extracted from awesomic.com (Dec 2026).
colors:
  # Core neutrals (Tailwind zinc scale, read from computed styles)
  surface: "#ffffff"
  surface-dim: "#fafafa"
  surface-container-lowest: "#ffffff"
  surface-container-low: "#fafafa"
  surface-container: "#f4f4f5"
  surface-container-high: "#e4e4e7"
  surface-container-highest: "#d4d4d8"
  on-surface: "#09090b"
  on-surface-variant: "#3f3f46"
  on-surface-muted: "#52525b"
  on-surface-subtle: "#71717a"
  on-surface-faint: "#a1a1aa"
  background: "#ffffff"
  on-background: "#09090b"
  # Ink is the brand: buttons, CTAs, active states
  primary: "#09090b"
  on-primary: "#ffffff"
  primary-container: "#18181b"
  primary-container-high: "#27272a"
  primary-ring: "#2c2e34"
  input-text: "#0e0e10"
  # Lines
  outline: "#e4e4e7"
  outline-variant: "#f4f4f5"
  outline-soft: "#ececee"
  outline-warm: "#e8e6e1"
  outline-strong: "#d4d4d8"
  # Nature accents, sampled from photography-adjacent UI (status dots, tags)
  secondary: "#8fc0ee"
  on-secondary: "#0f172a"
  tertiary: "#5f9a2f"
  on-tertiary: "#ffffff"
  tertiary-container: "#3f6b22"
  inverse-surface: "#0f172a"
  # Not observed on the source; kept so the lint has an error role
  error: "#dc2626" # uncertain — verify on live site
  on-error: "#ffffff" # uncertain — verify on live site
typography:
  display-xl:
    fontFamily: Cosmica
    fontSize: 88px # uncertain — verify on live site (hero scales with viewport; 64px measured at 1470px wide)
    fontWeight: "400"
    lineHeight: 96px # uncertain — verify on live site
    letterSpacing: -0.03em
  display-lg:
    fontFamily: Cosmica
    fontSize: 64px
    fontWeight: "400"
    lineHeight: 70.4px
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Cosmica
    fontSize: 56px
    fontWeight: "400"
    lineHeight: 63.84px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Cosmica
    fontSize: 28px
    fontWeight: "600"
    lineHeight: 28px
    letterSpacing: -0.03em
  title-lg:
    fontFamily: Cosmica
    fontSize: 20px
    fontWeight: "700"
    lineHeight: 24px
    letterSpacing: -0.03em
  title-md:
    fontFamily: Cosmica
    fontSize: 17px
    fontWeight: "700"
    lineHeight: 20.4px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Cosmica
    fontSize: 18px
    fontWeight: "400"
    lineHeight: 27px
  body-md:
    fontFamily: Cosmica
    fontSize: 16px
    fontWeight: "400"
    lineHeight: 24px
  body-sm:
    fontFamily: Cosmica
    fontSize: 14px
    fontWeight: "300"
    lineHeight: 23.52px
  label-lg:
    fontFamily: Cosmica
    fontSize: 15px
    fontWeight: "500"
    lineHeight: 21.75px
  label-md:
    fontFamily: Cosmica
    fontSize: 13px
    fontWeight: "500"
    lineHeight: 16.25px
    letterSpacing: -0.01em
  label-sm:
    fontFamily: Cosmica
    fontSize: 12.5px
    fontWeight: "500"
    lineHeight: 18px
rounded:
  xs: 4px
  sm: 12px
  DEFAULT: 14px
  md: 20px
  lg: 24px
  xl: 28px
  2xl: 36px
  3xl: 64px
  full: 9999px
spacing:
  unit: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 48px
  2xl: 96px # uncertain — verify on live site (section gap read from screenshots)
  page-gutter: 96px # uncertain — verify on live site
  frame-inset: 36px # uncertain — verify on live site
motion:
  reveal:
    duration: 700ms # uncertain — verify on live site
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1) # uncertain — verify on live site
  hover:
    duration: 150ms # uncertain — verify on live site
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.DEFAULT}"
    height: 48px
    padding: 0 22px
  button-primary-hover:
    backgroundColor: "{colors.primary-container-high}"
  button-nav:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.DEFAULT}"
    height: 44px
    padding: 0 18px
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-lg}"
  email-capture:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.input-text}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.lg}"
    padding: 6px
  badge:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 6px 12px
  chip:
    backgroundColor: "{colors.surface-dim}"
    textColor: "{colors.on-surface-muted}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 6px 10px
  card:
    backgroundColor: "{colors.surface-dim}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: 28px
  card-stat:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    typography: "{typography.headline-lg}"
    rounded: "{rounded.xl}"
    padding: 28px
  section-panel:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.3xl}"
  photo-frame:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    rounded: "{rounded.3xl}"
  case-tag:
    backgroundColor: "rgba(255, 255, 255, 0.74)"
    textColor: "{colors.on-surface}"
    typography: "{typography.title-md}"
    rounded: "{rounded.md}"
    padding: 6px
  faq-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.title-lg}"
    padding: 24px 0
  status-dot:
    backgroundColor: "{colors.tertiary}"
    rounded: "{rounded.full}"
    size: 8px
  inverse-band:
    backgroundColor: "{colors.inverse-surface}"
    textColor: "{colors.on-primary}"
  accent-tag:
    backgroundColor: "{colors.tertiary-container}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
  error-banner:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
---

## Brand & Style

The system reads as a quiet, confident studio: white canvas, near-black ink, and one huge photograph of open land doing the emotional work.
Everything that is not the photograph is neutral zinc, so the image and the headline are the only loud things on screen.
Headlines are large, medium-weight and tightly tracked, set in short lines that are balanced and centered in the hero.
Small portrait or object "pills" sit inline inside the headline as a signature move, turning type into a collage.
Copy blocks fade in from a blur as they enter the viewport, which gives the page a soft, focusing feel rather than sliding motion.
The tone is human, plain and short: one-sentence subheads, no jargon, numbers used as proof.

## Colors

The palette is the Tailwind zinc ramp, used almost exclusively.
`on-surface` (#09090b) is used for headlines, primary buttons and the nav CTA, and `on-surface-variant` (#3f3f46) is the default body color.
Muted copy steps down through #52525b, #71717a and #a1a1aa for captions, meta text and inactive steps.
Surfaces step from white to #fafafa (cards) to #f4f4f5 (stat cards, large section panels) to #e4e4e7 (badge and skeleton fills).
Hairlines are #f4f4f5 or #ececee on white, and #e4e4e7 where a line must read on #fafafa.
The email capture field uses a slightly warm hairline, #e8e6e1, which keeps it from feeling clinical against the photo.
`secondary` sky blue (#8fc0ee) and the two grass greens (#5f9a2f, #3f6b22) come from the landscape and only appear as small accents such as status dots and tags.
There is no saturated brand hue: the brand color is ink.

## Typography

The source uses Cosmica, a geometric grotesk with a single-storey "g" and open apertures, for everything.
Display sizes use weight 500 with negative tracking around -0.03em, never bold.
Section titles (56-64px) share that treatment, centered over a single muted subhead at 18px.
Card titles and FAQ questions use 17-20px at weight 600-700 with slight negative tracking.
Body text is 16-18px regular in #3f3f46, and dense captions drop to 14px light (300) with generous 1.68 line height.
Labels, badges and chips are 12.5-13px medium.
When Cosmica is not licensed, substitute a close geometric grotesk (Geist, Figtree or Manrope) and keep the weights and tracking.

## Layout & Spacing

Content sits in a wide container, roughly 1280px, with about 96px gutters on desktop.
Full-bleed photographic panels are inset from the viewport edge by about 36px and carry a 64px radius, so they read as framed windows rather than edge-to-edge bleeds.
The hero is centered: badges, headline, subhead, then an email capture, with the landscape photo filling the lower half and fading up into white.
Sections are separated by generous vertical space (around 96-160px) with a small pill badge as an eyebrow above each title.
Grids are loose masonry for work samples and three equal columns for stats.
Two-column layouts put a large title left and content (steps, FAQ, blog list) right.
Spacing follows a 4px base with 8, 12, 16, 24, 48 and 96px as the common steps.

## Elevation & Depth

Depth is almost flat: cards sit on tinted surfaces rather than shadows.
The one rich effect is the primary button, which is glossy ink: a 0.5px inset white top highlight, a soft inset grey glow (rgba(117,123,133,0.4) 0 9px 14px -5px), a 1.5px #2c2e34 ring and a small 0 4px 6px rgba(0,0,0,0.14) drop.
Floating elements such as the email capture over the photo use a white surface with a soft long shadow, rgba(9,9,11,0.05) 0 1px 2px plus rgba(9,9,11,0.25) 0 24px 48px -28px.
Small floating pills on imagery use translucent white (rgba(255,255,255,0.74) to 0.9) with a 0.5px rgba(255,255,255,0.2) border and backdrop blur.
Image cards get rgba(9,9,11,0.35) 0 8px 24px -12px when they need to lift.

## Shapes

Radii are soft and generous and grow with element size.
Inputs and buttons use 14px, badges and chips 12px, cards 20-28px, testimonial and pricing panels 36px, and full-width photo or tinted section panels 64px.
Avatars and icon buttons are fully round.
Inline headline pills are full stadiums sized to the cap height of the display type.
Lines are hairlines (1px, sometimes 0.5px on glass), never heavy strokes.

## Components

### Navigation
A white sticky bar with the wordmark left, centered text links at 15px in #3f3f46, a plain "Log in" link and a compact glossy ink button on the right.
It has no border and no shadow; it relies on the white page behind it.

### Buttons
Primary buttons are 48px tall, 14px radius, ink with the glossy inset treatment and 15px medium white text.
On hover the fill lifts to #27272a.
Secondary actions are plain text links, sometimes with a trailing arrow.

### Email capture
A white field with a warm hairline, 24px outer radius and 6px inner padding that holds a 15px input and a primary button flush right.
It sits over or just above the landscape photo and is the main conversion surface, repeated in the hero and the closing band.

### Badges and chips
Eyebrow badges are small #f4f4f5 pills with 13px medium text in #3f3f46.
Tag chips inside cards use #fafafa with a hairline and an optional 8px colored dot.

### Cards
Stat cards are #f4f4f5 with 28px radius, a 56-64px number and two short lines of muted copy.
Work cards are full-image tiles with a translucent white floating label holding a category chip and a bold name.
Blog cards are white with a hairline, an inset image panel and meta chips.

### FAQ
A two-column block: title and helper links left, an accordion right.
Rows are separated by #f4f4f5 hairlines, questions at 20px, and the toggle is a 28px round icon that turns ink when open.

### Photography
One continuous landscape (grass hills under a pale sky) recurs in the hero, the closing CTA and blog art, always cropped inside a 64px-radius frame or fading into white at the top.
Keep to sunlit greenery: rolling wildflower hills, grassy knolls under cumulus clouds and warm meadow sunsets, never snow, city or abstract gradients.
Full-width photos need sources of at least 2880px for Retina screens; in this repo they are 6000px Unsplash originals resized by its CDN.
Small accents such as the inline headline pills come from the Super Visuals backgrounds library in Figma, stored in `landing/public/backgrounds/`.

## Do's and Don'ts

- Do keep the page monochrome zinc and let the photograph carry color.
- Do use weight 500 with tight tracking for display type; don't use bold display headlines.
- Do put a small badge eyebrow above every section title.
- Do give large panels large radii (36-64px) and small controls small ones (12-14px).
- Do reveal copy with a blur-to-sharp fade; don't slide or bounce content.
- Do repeat the primary call to action in the hero and at the end of the page.
- Don't add a saturated brand color, gradients on text, or heavy drop shadows on cards.
- Don't use more than one glossy ink button per view group; secondary actions are text links.
- Don't run body copy wider than about 60 characters.

## Agent Prompt Guide

Build in a white, zinc-neutral style: background #ffffff, cards #fafafa, panels #f4f4f5, hairlines #f4f4f5 or #e4e4e7, headlines #09090b, body #3f3f46, muted #71717a.
Use a geometric grotesk at weight 500 with -0.03em tracking for 56-88px headlines and 18px regular subheads.
Primary buttons are 48px, 14px radius, #09090b with an inset white top highlight, a soft inset grey glow and a 1.5px #2c2e34 ring.
Wrap photography in 64px-radius frames inset about 36px from the viewport edge, and let the hero photo fade up into white.
Precede each section title with a small #f4f4f5 pill badge at 13px medium.
Use 28px-radius tinted cards for stats, an accordion with hairline rows for FAQ, and a white email-capture pill with a warm #e8e6e1 hairline as the main CTA.
Animate sections in with opacity and blur (about 8px to 0) over roughly 700ms; keep hovers to quick fill changes.
