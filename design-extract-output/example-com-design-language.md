# Design Language: Example Domain

> Extracted from `https://example.com` on November 14, 2026
> 22 elements analyzed

This document describes the complete design language of the website. It is structured for AI/LLM consumption — use it to faithfully recreate the visual design in any framework.

## Color Palette

### Semantic Pairs

| Role | Background | Foreground | Contrast | Level |
|------|------------|------------|----------|-------|
| `surface.page` | `#eeeeee` | `#000000` | 18.1:1 | AAA |

### Dominance

Share of painted background area — what the page looks like, as opposed to what it declares most often.

- `#eeeeee` — 100%

### Neutral Colors

| Hex | HSL | Usage Count |
|-----|-----|-------------|
| `#000000` | hsl(0, 0%, 0%) | 42 |
| `#eeeeee` | hsl(0, 0%, 93%) | 1 |

### Background Colors

Used on large-area elements: `#eeeeee`

### Text Colors

Text color palette: `#000000`, `#0000ee`

### Full Color Inventory

| Hex | Contexts | Count |
|-----|----------|-------|
| `#000000` | text, border | 42 |
| `#0000ee` | text, border | 2 |
| `#eeeeee` | background | 1 |

## Typography

### Type System

- **Scale ratio** — irregular (2 distinct sizes, no modular ratio fits)
- **Measure** — ~57 characters per line (comfortable)
- **Fluid type** — none; sizes are fixed per breakpoint

### Named Scale

| Role | Size | Weight | Line Height | Tracking |
|------|------|--------|-------------|----------|
| `display` | 16px / 1rem | 400 | normal | normal |
| `body` | 14px / 0.875rem | 400 | 22.4px | normal |

### Type Scale

| Size (px) | Size (rem) | Weight | Line Height | Letter Spacing | Used On |
|-----------|------------|--------|-------------|----------------|---------|
| 16px | 1rem | 400 | normal | normal | html, head, meta, link |
| 14px | 0.875rem | 400 | 22.4px | normal | p |

### Body Text

```css
body { font-size: 14px; font-weight: 400; line-height: 22.4px; }
```

### Font Weights in Use

`400` (22x)

## Spacing

**Base unit:** 2px

| Token | Value | Rem |
|-------|-------|-----|
| spacing-14 | 14px | 0.875rem |
| spacing-16 | 16px | 1rem |
| spacing-32 | 32px | 2rem |
| spacing-186 | 186px | 11.625rem |
| spacing-200 | 200px | 12.5rem |
| spacing-400 | 400px | 25rem |

## Transitions & Animations

### Common Transitions

```css
transition: all;
```

## Component Patterns

Detected UI component patterns and their most common styles:

### Links (1 instances)

```css
.links {
  color: rgb(0, 0, 238);
  font-size: 16px;
  font-weight: 400;
}
```

## Layout System

**0 grid containers** and **0 flex containers** detected.

### The System

- **Content column** — 480px wide, 32px gutters (7% edge density)
- **Section rhythm** — 32px vertical padding (ladder: 32px · 200px)

### Container Widths

| Max Width | Padding |
|-----------|---------|
| 416px | 32px |

## Accessibility (WCAG 2.1)

**Overall Score: 100%** — 0 passing, 0 failing color pairs

## Design System Score

**Overall: 93/100 (Grade: A)**

| Category | Score |
|----------|-------|
| Color Discipline | 85/100 |
| Typography Consistency | 100/100 |
| Spacing System | 100/100 |
| Shadow Consistency | 85/100 |
| Border Radius Consistency | 100/100 |
| Accessibility | 100/100 |
| CSS Tokenization | 50/100 |

**Strengths:** Tight, disciplined color palette, Consistent typography system, Well-defined spacing scale, Clean elevation system, Consistent border radii, Strong accessibility compliance

**Issues:**
- No clear primary brand color detected

## SVG Icons

**1 unique SVG icons** detected. Dominant style: **outlined**.

| Size Class | Count |
|------------|-------|
| xl | 1 |

**Icon colors:** `currentColor`

## Page Intent

**Type:** `landing` (confidence 0.45)

## Material Language

**Label:** `flat` (confidence 0.55)

| Metric | Value |
|--------|-------|
| Avg saturation | 0.333 |
| Shadow profile | none |
| Avg shadow blur | 0px |
| Max radius | 0px |
| backdrop-filter in use | no |
| Gradients | 0 |

## Quick Start

To recreate this design in a new project:

2. **Import CSS variables:** Copy `variables.css` into your project
3. **Tailwind users:** Use the generated `tailwind.config.js` to extend your theme
4. **Design tokens:** Import `design-tokens.json` for tooling integration
