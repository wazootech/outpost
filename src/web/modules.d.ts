// The rules in src/game-config.ts put these files in the deployment.
declare module "*.css" {
  const text: string;
  export default text;
}
declare module "*.svg" {
  const text: string;
  export default text;
}
declare module "*.woff2" {
  const bytes: ArrayBuffer;
  export default bytes;
}
