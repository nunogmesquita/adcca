---
name: Velocity Grid
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#393939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#d2c5ab'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#9a9078'
  outline-variant: '#4e4632'
  surface-tint: '#f1c100'
  primary: '#ffedc3'
  on-primary: '#3d2f00'
  primary-container: '#ffcc00'
  on-primary-container: '#6f5700'
  inverse-primary: '#745b00'
  secondary: '#ffb4ab'
  on-secondary: '#630e0d'
  secondary-container: '#852823'
  on-secondary-container: '#ff9f95'
  tertiary: '#c6f7ff'
  on-tertiary: '#00363d'
  tertiary-container: '#00e7fe'
  on-tertiary-container: '#00646e'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffe08b'
  primary-fixed-dim: '#f1c100'
  on-primary-fixed: '#241a00'
  on-primary-fixed-variant: '#584400'
  secondary-fixed: '#ffdad6'
  secondary-fixed-dim: '#ffb4ab'
  on-secondary-fixed: '#410002'
  on-secondary-fixed-variant: '#822621'
  tertiary-fixed: '#95f1ff'
  tertiary-fixed-dim: '#00daf0'
  on-tertiary-fixed: '#001f24'
  on-tertiary-fixed-variant: '#004f57'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
  pitch-black: '#0A0A0A'
  surface-grey: '#1E1E1E'
  text-muted: '#A1A1AA'
  vibrant-yellow: '#FFCC00'
typography:
  display-lg:
    fontFamily: Anton
    fontSize: 80px
    fontWeight: '400'
    lineHeight: 80px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Anton
    fontSize: 48px
    fontWeight: '400'
    lineHeight: 48px
    letterSpacing: -0.01em
  headline-xl:
    fontFamily: Anton
    fontSize: 48px
    fontWeight: '400'
    lineHeight: 52px
  headline-lg:
    fontFamily: Hanken Grotesk
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 40px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-caps:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.1em
  stat-value:
    fontFamily: Anton
    fontSize: 40px
    fontWeight: '400'
    lineHeight: 40px
spacing:
  base: 8px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 64px
  column-gap: 24px
  section-padding: 120px
---

## Brand & Style
The design system is built for a high-performance community sports hub. It moves away from the traditional, static look of local sports clubs towards a **Premium Sports Minimalist** aesthetic—combining the raw energy of professional athletics with the structured clarity of high-end editorial design.

The visual narrative is driven by tension: heavy, impactful typography set against generous whitespace. The style leverages a "Grid-First" philosophy, where every element feels locked into a purposeful structure, evoking a sense of discipline and excellence. 

**Key Principles:**
- **Kinetic Energy:** Use of italics and bold weights to suggest forward motion.
- **Structural Integrity:** Visible or implied grid lines that ground the content.
- **Modern Heritage:** Honoring the club's colors through a sophisticated, high-contrast application that avoids "clutter."

## Colors
The palette is rooted in the club’s traditional deep maroon and gold, but recontextualized for a modern digital environment. 

The primary mode is **Dark**, utilizing a "Pitch Black" base to allow the "Vibrant Yellow" and "Maroon" to pop with maximum intensity. 
- **Primary (Gold):** Used for critical calls to action, active states, and highlighting key statistics.
- **Secondary (Maroon):** Used as a sophisticated accent for backgrounds, borders, or low-priority interactive elements.
- **Neutral (Black/Grey):** Layers of deep charcoal and black create depth without losing the "High-Energy" edge.

## Typography
The typography system is designed to be loud and efficient. 

- **Display & Headlines:** Use **Anton** to provide an impactful, condensed sports-media feel. Its verticality allows for massive headlines even on smaller screens. All major headlines should be in uppercase.
- **Body:** **Hanken Grotesk** offers a sharp, contemporary feel that is highly legible at all sizes, maintaining the "Modern Professional" look.
- **Utility & Stats:** **JetBrains Mono** is used for technical data, game scores, and labels, providing a technical/tactical edge that feels like a professional scouting report.

## Layout & Spacing
The layout follows a **Fixed 12-Column Grid** on desktop (1280px max-width) and a **Fluid 4-Column Grid** on mobile.

- **Rhythm:** Use an 8px base unit. All internal component padding should be multiples of 8.
- **Negative Space:** To achieve a "Premium" feel, use aggressive vertical spacing (Section Padding) between major content blocks. This forces the user to focus on one "Story" or "Event" at a time.
- **Editorial Reflow:** On desktop, use asymmetrical layouts where content spans columns 1-8 and sidebar/meta-info spans 9-12. On mobile, all content stacks vertically with 16px margins.

## Elevation & Depth
This design system avoids traditional shadows in favor of **Tonal Layering** and **High-Contrast Outlines**.

- **Surfaces:** Use `surface-grey` for cards and containers to lift them off the `pitch-black` background.
- **Hard Borders:** Use 1px solid borders in Maroon or muted Grey for cards. This reinforces the "Grid" philosophy.
- **Active Elevation:** When an element is hovered or active, use a "Glow" effect—a subtle, low-spread outer glow using the primary Yellow, rather than a dark shadow.
- **Translucency:** Use 80% opacity on dark backgrounds for sticky headers to maintain a sense of depth during scrolling.

## Shapes
The design system uses a **Sharp (0px)** approach for most structural elements to maintain a professional, aggressive, and disciplined sports aesthetic.

- **Buttons & Cards:** Strict 90-degree corners.
- **Exceptions:** Use a 100% circular radius only for player avatars or specific status indicators to provide a visual break from the rigid grid.
- **Icons:** Use sharp-angled, stroke-based iconography to match the typography's weight.

## Components
- **Buttons:** Large, blocky, and uppercase. Primary buttons are solid `vibrant-yellow` with black text. Secondary buttons are outlined Maroon. No rounded corners.
- **Cards:** Bordered containers with no shadow. Use "Stat-Value" typography for large numbers. The header of the card should often have a "Label-Caps" sub-header.
- **Input Fields:** Dark backgrounds with a 1px border that turns Yellow on focus. Label text is always "Label-Caps" positioned above the field.
- **Chips/Badges:** Small, rectangular badges for "Live," "Final Score," or "Category." Use the secondary Maroon for background and white for text.
- **News/Event List:** Use a "Grid-List" style where each item is separated by a 1px horizontal line, evoking a newspaper or professional ledger.
- **Data Tables:** Highly structured with visible borders. Use JetBrains Mono for all numeric data to ensure tabular alignment.