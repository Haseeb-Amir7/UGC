// Product views. "front" is always the user's real hero photo.
export const ANGLE_LIST = [
  { id: "right", label: "Right side", axis: "h", prompt: "the right side, camera rotated 45 degrees to the right" },
  { id: "back", label: "Back", axis: "h", prompt: "the back, camera rotated 180 degrees" },
  { id: "left", label: "Left side", axis: "h", prompt: "the left side, camera rotated 45 degrees to the left" },
  { id: "top", label: "From above", axis: "v", prompt: "directly above, a top-down view" },
  { id: "bottom", label: "From below", axis: "v", prompt: "a low angle below, looking up at it" },
];
export const anglePrompt = (a) =>
  `Show the exact same product from ${ANGLE_LIST.find((x) => x.id === a).prompt}. Same product, same colors, same materials, ` +
  `same proportions, same label design. Plain light grey studio background, soft even lighting, product centered and fully visible, no text added.`;
