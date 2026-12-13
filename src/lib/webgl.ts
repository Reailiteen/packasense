let cachedWebGL2: boolean | undefined;

export function supportsWebGL2(): boolean {
  if (typeof document === "undefined") return false;
  if (cachedWebGL2 !== undefined) return cachedWebGL2;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    cachedWebGL2 = context !== null;
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return cachedWebGL2;
  } catch {
    cachedWebGL2 = false;
    return cachedWebGL2;
  }
}

export function subscribeWebGLSupport() {
  return () => undefined;
}
