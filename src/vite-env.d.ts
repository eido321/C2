/// <reference types="vite/client" />

declare module '*.md?raw' {
  const content: string;
  export default content;
}

declare const __HAS_RULES_PDF__: boolean;

declare const __HAS_SHEET_PDF__: boolean;
