// React Theme — extracted from https://example.com
// Compatible with: Chakra UI, Stitches, Vanilla Extract, or any CSS-in-JS

/**
 * TypeScript type definition for this theme:
 *
 * interface Theme {
 *   colors: {
    background: string;
    foreground: string;
    neutral50: string;
    neutral100: string;
 *   };
 *   fonts: {

 *   };
 *   fontSizes: {
    '14': string;
    '16': string;
 *   };
 *   space: {
    '14': string;
    '16': string;
    '32': string;
    '186': string;
    '200': string;
    '400': string;
 *   };
 *   radii: {

 *   };
 *   shadows: {

 *   };
 *   states: {
 *     hover: { opacity: number };
 *     focus: { opacity: number };
 *     active: { opacity: number };
 *     disabled: { opacity: number };
 *   };
 * }
 */

export const theme = {
  "colors": {
    "background": "#eeeeee",
    "foreground": "#000000",
    "neutral50": "#000000",
    "neutral100": "#eeeeee"
  },
  "fonts": {},
  "fontSizes": {
    "14": "14px",
    "16": "16px"
  },
  "space": {
    "14": "14px",
    "16": "16px",
    "32": "32px",
    "186": "186px",
    "200": "200px",
    "400": "400px"
  },
  "radii": {},
  "shadows": {},
  "states": {
    "hover": {
      "opacity": 0.08
    },
    "focus": {
      "opacity": 0.12
    },
    "active": {
      "opacity": 0.16
    },
    "disabled": {
      "opacity": 0.38
    }
  }
};

// MUI v5 theme
export const muiTheme = {
  "palette": {
    "background": {
      "default": "#eeeeee",
      "paper": "#eeeeee"
    },
    "text": {
      "primary": "#000000",
      "secondary": "#0000ee"
    }
  },
  "typography": {
    "body1": {
      "fontSize": "16px",
      "fontWeight": "400",
      "lineHeight": "normal"
    },
    "body2": {
      "fontSize": "14px",
      "fontWeight": "400",
      "lineHeight": "22.4px"
    }
  },
  "shape": {},
  "shadows": []
};

export default theme;
