export function registrationDirection(x: number, y: number, minimum = 64) {
  const horizontal = Math.abs(x);
  const vertical = Math.abs(y);
  const distance = Math.max(horizontal, vertical);
  if (distance < minimum || distance < Math.min(horizontal, vertical) * 1.2) {
    return null;
  }
  if (horizontal > vertical) return x > 0 ? "right" : "left";
  return y > 0 ? "down" : "up";
}
