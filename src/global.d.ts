declare module "*.css";
declare module "pdfkit" { export function registerStdFonts(...fonts: unknown[]): void; }
declare module "pdfkit/standard-fonts/*" { const font: unknown; export default font; }
