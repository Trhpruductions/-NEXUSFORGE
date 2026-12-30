/** True when this browser can draw WebGL, which the 3D view needs. Kept apart so asking costs no 3D code. */
export function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
