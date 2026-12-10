---
version: alpha
name: Planz
description: |
  Planz.ai's design system embodies a modern, optimistic approach to event
  planning technology. The visual language combines soft, organic forms with
  clean typography and a carefully curated palette that balances warmth and
  calm. The system prioritizes clarity and approachability, using generous
  whitespace and color-blocking over shadows to create depth. Illustrations and
  rounded interactions (pill-shaped buttons) reinforce a friendly,
  human-centered aesthetic. The overall mood is progressive yet
  reassuring—designed to make complex event orchestration feel intuitive and
  manageable.
source:
  url: "https://www.planz.ai/"
  pagesAnalyzed: 1
  extractedAt: 2026-12-10
  tokensMeasured: true
colors:
  primary: "#EB9561"
  accent: "#79D39D"
  link: "#CC5D1A"
  canvas: "#FFFFFF"
  surface: "#FCF0E8"
  surface-alt: "#F4F4F2"
  on-primary: "#191A1A"
  ink: "#002114"
  body: "#191A1A"
  muted: "#3D4A42"
  faint: "#959D99"
  hairline: "#BCCAC0"
  accent-1: "#1C7A52"
  accent-2: "#71340E"
  accent-3: "#3DBE86"
  accent-4: "#B7BCCF"
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 48px
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: -1.2px
  display-lg-tight:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 48px
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: -1.44px
  heading-xl:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.11
    letterSpacing: -0.9px
  heading-xl-strong:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 800
    lineHeight: 1.5
    letterSpacing: -0.9px
  heading-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0px
  heading-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: -0.6px
  heading-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0px
  heading-xs:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18.4px
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: 0px
  body-xl:
    fontFamily: body
    fontSize: 16.8px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0px
  body-lg:
    fontFamily: body
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-md:
    fontFamily: body
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0px
  body-md-strong:
    fontFamily: body
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: 0px
  body-sm:
    fontFamily: body
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: 0px
  body-xs:
    fontFamily: body
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0px
  nav:
    fontFamily: body
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: -0.4px
  button-sm:
    fontFamily: body
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.6
    letterSpacing: 0px
  button-xs:
    fontFamily: body
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: 0.28px
  label:
    fontFamily: body
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: 0px
  caption-sm:
    fontFamily: body
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: 0px
  caption-sm-strong:
    fontFamily: body
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.63
    letterSpacing: 0px
  caption-xs:
    fontFamily: body
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: 0px
  caption-xs-strong:
    fontFamily: body
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: 0.88px
    textTransform: uppercase
rounded:
  none: 0px
  xs: 10px
  sm: 14px
  md: 16px
  lg: 20px
  full: 9999px
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 28px
  xxxl: 32px
  section: 36px
  band: 40px
borderWidths:
  thin: 1px
shadows:
  sm: "rgba(0, 0, 0, 0.06) 0px 1px 1px 0px"
  md: "rgba(0, 0, 0, 0.08) 0px 4px 6px 0px, rgba(0, 0, 0, 0.06) 0px 2px 4px 0px"
  lg: "rgba(0, 0, 0, 0.06) 0px 1px 2px 0px"
  xl: "rgba(0, 0, 0, 0.08) 0px 20px 25px 0px, rgba(0, 0, 0, 0.05) 0px 8px 10px 0px"
elevationStrategy: layered-micro
themes:
  derived: dark   # the other theme is the site's measured palette
  light:
    bg: "#FFFFFF"
    surface: "#FCF0E8"
    surfaceRaised: "#F2E8E0"
    text: "#002114"
    textMuted: "#191A1A"
    border: "#BCCAC0"
    accent: "#E4712B"
    accentFg: "#000000"
    focusRing: "#EB9561"
    elevation: shadow
  dark:
    bg: "#120E0D"
    surface: "#201C1C"
    surfaceRaised: "#2C2928"
    text: "#FEFBF9"
    textMuted: "#A4A19F"
    border: "#383534"
    accent: "#EB9561"
    accentFg: "#0B0B0C"
    focusRing: "#EB9561"
    elevation: "border+surface"
components:
  button-filled:
    typography: "{typography.label}"
    textColor: "{colors.accent-1}"
    border: "1px solid {colors.accent-3}"
    height: 40px
    padding: "0px 16px 0px 16px"
    rounded: "3.35544e+07px"
    backgroundColor: "rgb(223, 246, 234)"
  button-filled-lg:
    typography: "{typography.body-md-strong}"
    textColor: "{colors.ink}"
    height: 48px
    padding: "0px 28px 0px 28px"
    boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.08) 0px 4px 6px 0px, rgba(0, 0, 0, 0.06) 0px 2px 4px 0px"
    rounded: "3.35544e+07px"
    backgroundColor: "{colors.accent}"
  button-primary:
    textColor: "{colors.canvas}"
    height: 36px
    padding: "0px 20px 0px 20px"
    fontSize: 13px
    boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.06) 0px 1px 1px 0px"
    fontFamily: body
    fontWeight: 700
    lineHeight: 1.6
    rounded: "{rounded.xs}"
    backgroundColor: "{colors.primary}"
  card:
    typography: "{typography.body-lg}"
    textColor: "{colors.body}"
    padding: "24px 24px 24px 24px"
    boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.08) 0px 20px 25px 0px, rgba(0, 0, 0, 0.05) 0px 8px 10px 0px"
    rounded: "{rounded.md}"
    backgroundColor: "{colors.surface}"
  card-sm:
    typography: "{typography.body-lg}"
    textColor: "{colors.body}"
    border: "1px solid oklab(0.21669 -0.00146634 -0.000448182 / 0.06)"
    padding: "16px 16px 16px 16px"
    boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.06) 0px 1px 1px 0px"
    rounded: "{rounded.lg}"
    backgroundColor: "{colors.canvas}"
  navigation:
    typography: "{typography.body-lg}"
    textColor: "{colors.body}"
    height: 24px
  footer:
    typography: "{typography.body-lg}"
    textColor: "{colors.body}"
    border: "1px solid rgb(238, 238, 236)"
    backgroundColor: "{colors.canvas}"
  link:
    textColor: "{colors.canvas}"
    padding: "0px 28px 0px 28px"
    fontSize: 15px
    fontFamily: body
    fontWeight: 700
    lineHeight: 1.6
    rounded: "3.35544e+07px"
    backgroundColor: "{colors.primary}"
  link-2:
    typography: "{typography.body-md-strong}"
    textColor: "{colors.body}"
    border: "1px solid {colors.hairline}"
    padding: "0px 28px 0px 28px"
    boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.06) 0px 1px 2px 0px"
    rounded: "3.35544e+07px"
    backgroundColor: "{colors.canvas}"
states:
  input-disabled:
    target: input
    state: disabled
    opacity: 0.5
  other-disabled:
    target: other
    state: disabled
    opacity: 0.5
  other-hover:
    target: other
    state: hover
    backgroundColor: currentcolor
breakpoints:
  - width: 375
    containerWidth: 295
    gridColumns: 5
    navLinksVisible: 0
    menuToggleVisible: true
    headingPx: 36
    bodyPx: 16
    sectionPaddingX: 0
  - width: 768
    containerWidth: 528
    gridColumns: 5
    navLinksVisible: 0
    menuToggleVisible: true
    headingPx: 36
    bodyPx: 16
    sectionPaddingX: 0
  - width: 1024
    containerWidth: 1024
    gridColumns: 5
    navLinksVisible: 5
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 16
    sectionPaddingX: 0
  - width: 1280
    containerWidth: 1280
    gridColumns: 5
    navLinksVisible: 5
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 16
    sectionPaddingX: 0
  - width: 1440
    containerWidth: 1312
    gridColumns: 5
    navLinksVisible: 5
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 16
    sectionPaddingX: 0
coverage:
  statesFound: 38
  gradientsFound: 0
  rolesUnassigned: 4
  archetypesUnnamed: 0
  archetypesDetected: 0
  responsiveMeasured: true
  stylesheetsBlocked: false
  semanticRampDeclared: false
---

# Design System Inspired by Planz.ai

## 1. Visual Theme & Atmosphere

Planz.ai's design system embodies a modern, optimistic approach to event planning technology. The visual language combines soft, organic forms with clean typography and a carefully curated palette that balances warmth and calm. The system prioritizes clarity and approachability, using generous whitespace and color-blocking over shadows to create depth. Illustrations and rounded interactions (pill-shaped buttons) reinforce a friendly, human-centered aesthetic. The overall mood is progressive yet reassuring—designed to make complex event orchestration feel intuitive and manageable.

**Key Characteristics**
- Warm, approachable brand accent (`{colors.primary}` — `#EB9561`) used for primary CTAs and hero moments
- Soft, creamy canvas and surface colors that reduce visual harshness
- Generous use of negative space and color-based depth over heavy shadows
- Rounded, pill-shaped interactive elements (`{rounded.full}`)
- Strong, legible typography with generous line-height and controlled letter-spacing
- Semantic color blocking: surfaces and sections defined by color shifts, not elevation effects
- Accent greens (`{colors.accent}` — `#79D39D`) for secondary actions and energy
- Minimal shadow treatment—only used sparingly on cards and modals

---

## 2. Color Palette & Roles

### Primary
- **Primary / Brand** (`{colors.primary}` — `#EB9561`): Primary call-to-action buttons, brand accent in hero sections, active state indicator, and primary link color throughout the interface. Used to draw user attention to key conversions.

### Accent Colors
- **Accent** (`{colors.accent}` — `#79D39D`): Secondary accent for hero bands, complementary CTAs, and status indicators. Creates visual rhythm and energy alongside primary.
- **Link** (`{colors.link}` — `#CC5D1A`): Inline hyperlink color, distinguishable from primary while maintaining brand warmth.
- **Accent Decorative 1** (`{colors.accent-1}` — `#1C7A52`): Decorative color; no measured role in interactive UI.
- **Accent Decorative 2** (`{colors.accent-2}` — `#71340E`): Decorative color; no measured role in interactive UI.
- **Accent Decorative 3** (`{colors.accent-3}` — `#3DBE86`): Decorative color; no measured role in interactive UI.
- **Accent Decorative 4** (`{colors.accent-4}` — `#B7BCCF`): Decorative color; no measured role in interactive UI.

### Interactive
- **On Primary** (`{colors.on-primary}` — `#191A1A`): Body copy, label text, and text on light backgrounds. High contrast for readability on canvas and light surfaces.

### Neutral Scale
- **Canvas** (`{colors.canvas}` — `#FFFFFF`): Default page background, ensures content sits on a clean, neutral foundation.
- **Surface** (`{colors.surface}` — `#FCF0E8`): Card and panel backgrounds; warm cream tone adds visual softness without introducing a secondary brand color.
- **Surface Alt** (`{colors.surface-alt}` — `#F4F4F2`): Alternating section bands and secondary surfaces; lighter neutral for section variety.
- **Ink** (`{colors.ink}` — `#002114`): Heading and primary text color; deep, legible green-tinted black.
- **Muted** (`{colors.muted}` — `#3D4A42`): Secondary text, captions, and de-emphasized labels.
- **Faint** (`{colors.faint}` — `#959D99`): Tertiary text, placeholder copy, and disabled state text.
- **Hairline** (`{colors.hairline}` — `#BCCAC0`): 1px borders, dividers, and subtle separators.

---

## 3. Typography Rules

### Font Family
**Primary:** Plus Jakarta Sans (sans-serif)\
**Fallback:** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`

All typographic roles use Plus Jakarta Sans, which provides warm, modern letterforms suited to the brand's approachable personality.

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| Display Large | Plus Jakarta Sans | 48px | 800 | 1.15 | −1.2px | Hero headlines; primary page titles (h1) |
| Display Large Tight | Plus Jakarta Sans | 48px | 800 | 1.15 | −1.44px | Secondary headlines; strong visual hierarchy (h2) |
| Heading XL | Plus Jakarta Sans | 36px | 700 | 1.11 | −0.9px | Section headers; card titles (h3) |
| Heading XL Strong | Plus Jakarta Sans | 36px | 800 | 1.5 | −0.9px | Emphasized section headers |
| Heading Large | Plus Jakarta Sans | 30px | 700 | 1.2 | 0px | Subsection headers |
| Heading Medium | Plus Jakarta Sans | 24px | 700 | 1.33 | −0.6px | Card titles, prominent labels |
| Heading Small | Plus Jakarta Sans | 20px | 600 | 1.4 | 0px | Minor headings, feature titles (h4) |
| Heading XS | Plus Jakarta Sans | 18.4px | 600 | 1.6 | 0px | Form section titles; compact headings |
| Body Large | Plus Jakarta Sans | 16px | 400 | 1.5 | 0px | Navigation text, link copy |
| Body XL | Plus Jakarta Sans | 16.8px | 400 | 1.6 | 0px | Body copy on large screens |
| Body Medium | Plus Jakarta Sans | 15px | 400 | 1.6 | 0px | Standard body copy, default text |
| Body Medium Strong | Plus Jakarta Sans | 15px | 600 | 1.6 | 0px | Emphasized body copy, feature highlights |
| Body Small | Plus Jakarta Sans | 14px | 400 | 1.43 | 0px | Secondary body, descriptions |
| Body XS | Plus Jakarta Sans | 13px | 400 | 1.6 | 0px | Tertiary text, fine print |
| Label | Plus Jakarta Sans | 13px | 600 | 1.6 | 0px | Form labels, metadata |
| Button Small | Plus Jakarta Sans | 13px | 500 | 1.6 | 0px | Standard button text |
| Button XS | Plus Jakarta Sans | 11px | 700 | 1.6 | +0.28px | Small button caps; badge text |
| Caption XS | Plus Jakarta Sans | 11px | 600 | 1.6 | 0px | Footnotes, timestamps |
| Caption XS Strong | Plus Jakarta Sans | 11px | 700 | 1.6 | +0.88px | UPPERCASE captions, strongly emphasized small text |
| Caption Small | Plus Jakarta Sans | 12px | 400 | 1.33 | 0px | Auxiliary text, labels |
| Caption Small Strong | Plus Jakarta Sans | 12px | 500 | 1.63 | 0px | Medium emphasis captions |
| Navigation | Plus Jakarta Sans | 16px | 400 | 1.5 | −0.4px | Main navigation links |

### Principles
- **Negative letter-spacing on display sizes** creates visual weight and commanding presence; `−1.2px` to `−1.44px` on 48px display copy is a defining trait of the system.
- **Consistent line-height ratios** (1.15–1.6) ensure readability across sizes; smaller text uses higher ratios to maintain openness.
- **Weight hierarchy** distinguishes content: 700–800 for headers, 400–600 for body. Strong variants (600–800) emphasize key information without increasing size.
- **Navigation and interface text** use slight negative letter-spacing (`−0.4px`) to feel cohesive with display copy.
- **Uppercase small text** (11px, 0.88px letter-spacing) adds visual rhythm to captions and badges.

---

## 4. Component Stylings

### Buttons

**Primary Button (Filled)**
- Background: `{colors.primary}` (`#EB9561`)
- Text color: `#FFFFFF`
- Font: `{typography.button-sm}` (13px, weight 500, line-height 1.6)
- Padding: `0px 20px`
- Height: 36px
- Border radius: `{rounded.full}` (pill-shaped)
- Border: none
- Box shadow: `rgba(0, 0, 0, 0.06) 0px 1px 1px 0px`
- Hover state: Lightened by 10% opacity shift (from interaction data)

**Secondary Button (Filled – Large)**
- Background: `{colors.accent}` (`#79D39D`)
- Text color: `{colors.ink}` (`#002114`)
- Font: `{typography.body-md}` (15px, weight 600, line-height 1.6)
- Padding: `0px 28px`
- Height: 48px
- Border radius: `{rounded.full}`
- Border: none
- Box shadow: `rgba(0, 0, 0, 0.08) 0px 4px 6px 0px, rgba(0, 0, 0, 0.06) 0px 2px 4px 0px`
- Hover state: Background darkens slightly (from interaction data)

**Ghost Button (Outline)**
- Background: transparent initially; `#FFFFFF` or surface on hover
- Text color: `{colors.ink}` (`#002114`)
- Font: `{typography.body-md}` (15px, weight 600, line-height 1.6)
- Padding: `0px 28px`
- Height: 48px
- Border radius: `{rounded.full}`
- Border: `1px solid {colors.hairline}` (`#BCCAC0`)
- Box shadow: `rgba(0, 0, 0, 0.06) 0px 1px 2px 0px`
- Hover state: Fill with surface color (`#FFFFFF`), border remains

**Minimal Filled Button (Soft Accent)**
- Background: Soft accent fill (`#DFF6EA`)
- Text color: `{colors.accent-1}` (`#1C7A52`)
- Font: `{typography.button-sm}` (13px, weight 600, line-height 1.6)
- Padding: `0px 16px`
- Height: 40px
- Border radius: `{rounded.full}`
- Border: `1px solid {colors.accent}` (`#79D39D`)
- Box shadow: none
- Hover state: Border and text darken (from interaction data)

---

### Cards & Containers

**Default Card (Large)**
- Background: `{colors.surface}` (`#FCF0E8`)
- Text color: `{colors.on-primary}` (`#191A1A`)
- Font: `{typography.body-lg}` (16px, weight 400, line-height 1.5)
- Padding: `{spacing.xl}` (24px on all sides)
- Border radius: `{rounded.lg}` (20px)
- Border: none
- Box shadow: `rgba(0, 0, 0, 0.08) 0px 20px 25px 0px, rgba(0, 0, 0, 0.05) 0px 8px 10px 0px`
- Use: Primary card type for feature highlights, testimonials, service cards.

**Default Card (Small)**
- Background: `{colors.canvas}` (`#FFFFFF`)
- Text color: `{colors.on-primary}` (`#191A1A`)
- Font: `{typography.body-lg}` (16px, weight 400, line-height 1.5)
- Padding: `{spacing.md}` (16px on all sides)
- Border radius: `{rounded.lg}` (20px)
- Border: `1px solid oklab(0.21669 -0.00146634 -0.000448182 / 0.06)` (subtle hairline)
- Box shadow: `rgba(0, 0, 0, 0.06) 0px 1px 1px 0px` (minimal lift)
- Use: Secondary card for lists, product rows, and compact content.

**Surface Band (Alternating Section)**
- Background: `{colors.surface-alt}` (`#F4F4F2`)
- Use: Section dividers and rhythm breaks in long-form layouts; lighter than primary surface to allow visual breathing.

---

### Inputs & Forms

**Text Input**
- Background: `{colors.canvas}` (`#FFFFFF`)
- Text color: `{colors.on-primary}` (`#191A1A`)
- Border: `1px solid {colors.hairline}` (`#BCCAC0`)
- Border radius: `{rounded.xs}` (10px)
- Padding: `{spacing.md}` (16px)
- Font: `{typography.body-md}` (15px, weight 400, line-height 1.6)
- Focus state: Border becomes `{colors.primary}` (`#EB9561`), applied shadow effect
- Disabled state: Opacity 0.5, background dims

**Form Label**
- Font: `{typography.label}` (13px, weight 600, line-height 1.6)
- Color: `{colors.ink}` (`#002114`)
- Margin bottom: `{spacing.xs}` (8px)

---

### Navigation

**Main Navigation**
- Font: `{typography.nav}` (16px, weight 400, line-height 1.5, letter-spacing −0.4px)
- Text color: `{colors.on-primary}` (`#191A1A`)
- Background: transparent
- Border radius: none
- Padding: none (links sit inline)
- Link hover: Text color shifts to `{colors.link}` (`#CC5D1A`), or slight background highlight at reduced opacity
- Active state: Text color becomes `{colors.primary}` (`#EB9561`) or `{colors.link}`

**Language Selector / Dropdown**
- Background: `{colors.canvas}` (`#FFFFFF`)
- Border: `1px solid {colors.hairline}` (`#BCCAC0`)
- Border radius: `{rounded.full}` (pill-shaped)
- Padding: `{spacing.md}` (16px)
- Font: `{typography.body-md}` (15px, weight 400)
- Z-index: 50 (dropdown layer)
- Hover state: Background lightens slightly

---

## 5. Layout Principles

### Spacing System

Base unit: `{spacing.xs}` = 8px

**Scale and Contexts:**
- `{spacing.xxs}` (4px): Tight spacing between inline elements, icon margins
- `{spacing.xs}` (8px): Minimal padding in compact components, label offsets
- `{spacing.sm}` (12px): Padding in small inputs, minor component spacing
- `{spacing.md}` (16px): Standard padding for cards and buttons, section margins
- `{spacing.lg}` (20px): Medium spacing for content blocks, component gaps
- `{spacing.xl}` (24px): Generous card padding, feature section spacing
- `{spacing.xxl}` (28px): Button padding (horizontal), content column gutters
- `{spacing.xxxl}` (32px): Large section offsets, page margin breathing room
- `{spacing.section}` (36px): Section divider spacing, vertical rhythm for long pages
- `{spacing.band}` (40px): Large section padding, hero block vertical rhythm

### Grid & Container

- **Max width:** 1312px (observed at 1440px viewport; content column width matches container)
- **Column strategy:** Measured 5-column layout maintained across all breakpoints where viewport allows
- **Section patterns:**
  - Full-bleed hero sections with `{spacing.band}` (40px) top/bottom padding
  - Card grids using `{spacing.lg}` (20px) gaps between items
  - Text-heavy sections use centered content with max-width constraint to maintain readability

### Whitespace Philosophy

The system embraces negative space as a core design principle. Whitespace is not empty—it creates breathing room between sections, emphasizes hierarchy, and reduces cognitive load. Surface colors (`{colors.surface}` and `{colors.surface-alt}`) define logical groupings rather than borders, allowing generous margins without visual harshness. Section padding uses `{spacing.section}` (36px) and `{spacing.band}` (40px) to establish rhythm. Within components, padding scales with importance: buttons use `{spacing.md}` (16px); large cards use `{spacing.xl}` (24px).

### Border Radius Scale

- `{rounded.none}` (0px): Sharp edges for images and unadorned containers
- `{rounded.xs}` (10px): Form inputs, minor UI elements
- `{rounded.sm}` (14px): Applied to decorative or secondary components
- `{rounded.md}` (16px): Applied to decorative or secondary components
- `{rounded.lg}` (20px): Card and panel borders; primary container radius
- `{rounded.full}` (9999px): Buttons, pill-shaped interactive elements, and language selectors

### Border Widths

- **Thin** (1px): Hairline borders on cards, input fields, and dividers. Applied using `{colors.hairline}` (`#BCCAC0`) for subtle contrast against canvas and surfaces.

---

## 6. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| Flat (Base) | No shadow, solid fill | Backgrounds, text, inline elements |
| Micro (sm) | `rgba(0, 0, 0, 0.06) 0px 1px 1px 0px` | Small cards, minimal lift, button resting state |
| Small (md) | `rgba(0, 0, 0, 0.08) 0px 4px 6px 0px, rgba(0, 0, 0, 0.06) 0px 2px 4px 0px` | Medium cards, overlay panels |
| Large (lg) | `rgba(0, 0, 0, 0.06) 0px 1px 2px 0px` | Buttons, modest lift |
| XL (xl) | `rgba(0, 0, 0, 0.08) 0px 20px 25px 0px, rgba(0, 0, 0, 0.05) 0px 8px 10px 0px` | Custom overlays, modals, prominent cards |

**Shadow Philosophy**

The system uses a **layered-micro** elevation strategy. Rather than bold, single shadows, depth emerges from stacked, transparent layers. This creates barely-perceptible lift that feels refined and modern. Color-blocking (surface color shifts) handles the majority of visual hierarchy; shadows provide subtle confirmation of layering without introducing heaviness. The black shadows use controlled opacity (0.05–0.08) and softness, maintaining the system's light, approachable aesthetic.

### Opacity Levels

- **60%** (0.60): Moderate transparency; used for hover overlays and semi-transparent states
- **35%** (0.35): Low transparency; used for disabled states, ensuring elements remain visible but de-emphasized
- **67%** (0.67): Medium-high transparency; used for interactive overlays and secondary emphasis

### Z-index / Layering

- **Base (0):** Page content, sections, default stacking
- **Dropdown (50):** Menus, language selectors, and overlay controls that appear above base content
- **Modal/Overlay:** Not explicitly measured; inferred to exceed dropdown layer for full-screen overlays

---

## 7. Do's and Don'ts

### Do

- **Use warm, rounded interactions** — Apply `{rounded.full}` to all primary buttons and CTAs to reinforce the approachable, human brand personality.
- **Prioritize color-based hierarchy** — Use surface color shifts (`{colors.surface}` → `{colors.surface-alt}`) to create sections and emphasis rather than relying solely on shadows.
- **Maintain generous padding** — Card and section padding should scale with content importance; use `{spacing.xl}` (24px) for primary cards and `{spacing.md}` (16px) for secondary.
- **Respect the display letter-spacing** — Headings and large copy demand negative letter-spacing (−1.2px to −0.9px); this is not optional and defines the brand weight.
- **Layer shadows carefully** — Combine multiple semi-transparent layers (layered-micro approach) rather than a single heavy shadow to maintain the refined aesthetic.
- **Support accessibility with text alternatives** — Ensure all interactive elements have clear, descriptive labels and meet WCAG contrast ratios, especially for muted text.
- **Test responsive breakpoints** — Validate that content reflows cleanly at 375px, 768px, 1024px, and 1280px+ without losing hierarchy or readability.

### Don't

- **Don't use sharp corners** — Avoid `{rounded.none}` on interactive components; reserve it only for image containers and unadorned surfaces.
- **Don't mix primary and accent indiscriminately** — `{colors.primary}` (`#EB9561`) is for primary CTAs; `{colors.accent}` (`#79D39D`) is for secondary actions or hero energy. Swapping them creates confusion.
- **Don't layer thick, overlapping shadows** — Shadows should be subtle and micro-layered; a single bold shadow contradicts the refined aesthetic and reads as dated.
- **Don't reduce padding below `{spacing.md}` (16px)** in primary components — The system's warmth comes from breathing room; cramped layouts feel cold and corporate.
- **Don't apply the same radius to all components** — Buttons are `{rounded.full}`; cards are `{rounded.lg}` (20px); inputs are `{rounded.xs}` (10px). Radius choice reinforces purpose.
- **Don't remove negative letter-spacing from display copy** — It is a defining visual trait; normalizing it to 0 flattens the brand presence.
- **Don't use decorative colors (`{colors.accent-1}` through `{colors.accent-4}`) for interactive states** — They are not assigned semantic roles; reserve them for illustration, backgrounds, or non-interactive accent patterns.

---

## 8. Responsive Behavior

### Breakpoints

| Breakpoint | Viewport Width | Content Width | Grid Columns | Nav Links Visible | Largest Heading Size | Body Text Size | Section Padding-X |
|---|---|---|---|---|---|---|---|
| Mobile | 375px | 295px | 5 | 0 (hidden, menu toggle shown) | 36px | 16px | 0px |
| Tablet | 768px | 528px | 5 | 0 (hidden, menu toggle shown) | 36px | 16px | 0px |
| Desktop | 1024px | 1024px | 5 | 5 (visible inline) | 48px | 16px | 0px |
| Large Desktop | 1280px | 1280px | 5 | 5 (visible inline) | 48px | 16px | 0px |
| XL Desktop | 1440px | 1312px | 5 | 5 (visible inline) | 48px | 16px | 0px |

**Key Responsive Changes:**
- Navigation collapses into a toggle menu at breakpoints below 1024px; link count transitions from 5 visible to 0 visible.
- Display heading size increases from 36px (mobile/tablet) to 48px (desktop+), adding visual impact on larger screens.
- Content column expands from 295px (mobile) to full 1312px (1440px+), maintaining readability while leveraging extra screen real estate.
- Section padding-x remains 0px across all breakpoints, allowing full-bleed sections that scale with the viewport.

### Touch Targets

- Minimum interactive element size: 48px (height) × 28px (width) for buttons, ensuring comfortable touch on mobile.
- Smaller buttons (36px height) are acceptable for secondary or contextual interactions.
- Input fields: minimum 40px height; padding of `{spacing.md}` (16px) ensures tappable areas.
- Navigation links: 24px line-height with `{spacing.md}` (16px) padding provides adequate spacing.

### Collapsing Strategy

- **Mobile (<1024px):** Navigation becomes a hamburger menu (toggle button visible). Content column constrains to device width with minimal horizontal padding. Card grids stack to single column. Section spacing reduces slightly to fit smaller screens.
- **Tablet (768px–1023px):** Navigation remains hidden; content column expands to ~528px. Cards may display in 2-column layouts where space allows.
- **Desktop (1024px+):** Navigation displays inline with 5 visible links. Content spans full width up to 1312px max-width. Cards display in responsive multi-column grids (typically 3–4 columns). Hero sections and large graphics scale to viewport width.

---

## 9. Agent Prompt Guide

### Quick Color Reference

- **Primary CTA:** Primary (`{colors.primary}` — `#EB9561`) — Use on all main call-to-action buttons, brand moments, and hero accents.
- **Secondary CTA / Energy:** Accent (`{colors.accent}` — `#79D39D`) — Use on secondary buttons, hero bands, and energy highlights.
- **Canvas / Page Background:** Canvas (`{colors.canvas}` — `#FFFFFF`)
- **Card / Surface Background:** Surface (`{colors.surface}` — `#FCF0E8`) for primary; Surface Alt (`{colors.surface-alt}` — `#F4F4F2`) for alternating sections.
- **Heading Text:** Ink (`{colors.ink}` — `#002114`) for strong hierarchy; Body text: On Primary (`{colors.on-primary}` — `#191A1A`)
- **Secondary / Muted Text:** Muted (`{colors.muted}` — `#3D4A42`) for captions; Faint (`{colors.faint}` — `#959D99`) for placeholders
- **Borders & Dividers:** Hairline (`{colors.hairline}` — `#BCCAC0`)
- **Inline Links:** Link (`{colors.link}` — `#CC5D1A`)

### Iteration Guide

1. **Button styling:** All primary buttons use `{rounded.full}` (pill-shaped), `{colors.primary}` background, white text, and `{spacing.md}` (16px) horizontal padding. Secondary buttons swap `{colors.primary}` for `{colors.accent}`, increase height to 48px, and add `{spacing.xxl}` (28px) padding.

2. **Typography hierarchy:** Display copy (h1, h2) uses 48px weight 800 with negative letter-spacing (−1.2px to −1.44px); headings (h3–h4) use 36px–20px with 600–700 weight; body copy is 15px–16px weight 400 with 1.5–1.6 line-height. Never normalize letter-spacing on display sizes.

3. **Card styling:** Primary cards use `{colors.surface}` (`#FCF0E8`) background, `{rounded.lg}` (20px) radius, `{spacing.xl}` (24px) padding, and layered-micro shadow. Secondary cards use `{colors.canvas}` (`#FFFFFF`), lighter shadow, and `{spacing.md}` (16px) padding.

4. **Spacing:** Use `{spacing.band}` (40px) for section vertical rhythm, `{spacing.xl}` (24px) for card padding, `{spacing.md}` (16px) for button padding and input spacing. Never go below `{spacing.md}` in primary components.

5. **Border radius consistency:** Buttons = `{rounded.full}`; Cards/Containers = `{rounded.lg}`; Inputs = `{rounded.xs}`; Never apply sharp corners (0px) to interactive elements except images.

6. **Responsive collapse:** Navigation hides and toggles below 1024px. Display heading reduces from 48px to 36px on tablet/mobile. Content column scales: 295px (mobile) → 528px (tablet) → 1024px+ (desktop). Maintain 5-column grid structure across all sizes.

7. **Elevation approach:** Use color-blocking (surface colors) as primary depth signal; shadows are layered-micro, stacked from 0.06–0.08 opacity. Never use a single heavy shadow. Cards use `rgba(0, 0, 0, 0.08) 0px 20px 25px 0px, rgba(0, 0, 0, 0.05) 0px 8px 10px 0px`; buttons use minimal `rgba(0, 0, 0, 0.06) 0px 1px 1px 0px`.

8. **Interaction states:** Hover states may darken or lighten background (10% opacity shift) or change to `{colors.primary}` for text; focus states add ring or border highlight in `{colors.primary}`; disabled states apply 0.35 opacity. Refer to extracted interaction data; do not invent undocumented states.

9. **Accessibility:** Ensure text color ratios meet WCAG AA (4.5:1 for body, 3:1 for large text). Muted text may fall short; use it only for secondary content. All interactive elements must have focus states and descriptive labels.

10. **Brand personality:** Warm, rounded, approachable. Every interaction should feel friendly. Use `{colors.primary}` and `{colors.accent}` generously; they are not cautious accent colors but optimistic brand identity. Illustrations and soft forms reinforce human connection.

---

## 10. Known Gaps

- **No semantic color ramp:** The site does not expose error, success, warning, or info states in its markup or stylesheets. No red, yellow, or green semantic palette exists; status colors are not defined by this extraction.
- **No interaction state coverage:** Hover, active, focus, and disabled states were not comprehensively observed for all component types. Only states explicitly present in the extracted stylesheets are documented; additional states may exist in production but were not captured.
- **No dark mode or theme variants:** The extraction measured a single light theme. A derived dark mode is not part of the site's shipped design system; if dark-mode support is required, it must be designed separately.
- **Four unassigned decorative colors:** `{colors.accent-1}` (`#1C7A52`), `{colors.accent-2}` (`#71340E`), `{colors.accent-3}` (`#3DBE86`), and `{colors.accent-4}` (`#B7BCCF`) had no measurable interactive role. They appear in illustrations or background patterns only; no semantic purpose was detected.
- **No gradient or mesh backgrounds:** The extraction found no gradient fills or decorative mesh overlays. All backgrounds are solid colors.
- **Limited animation/motion data:** No transition durations, easing curves, or keyframe animations were measured. Interaction timing is not defined in this document.
- **No authenticated surface coverage:** The site's content behind login or account walls was not visited. Email capture, dashboard UI, and user-specific surfaces are outside this extraction scope.
- **Opacity values limited to three observed levels:** `0.60`, `0.35`, and `0.67`. Other opacity values may exist in hover or focus states not captured.
- **No explicit focus-visible or accessibility color:** Focus states use border or shadow changes; no dedicated focus color was extracted. WCAG compliance validation should be performed in context.
- **Interaction behavior ("how" buttons work):** This document describes styling only. Click handlers, form submission behavior, navigation logic, and async state (loading, error) are outside scope.
