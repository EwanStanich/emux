export const defaultPaletteColours = ['#ff0000', '#ff9000', '#fff600', '#37ff00', '#00aeff', '#0026ff', '#cc00ff', '#ff0dd7', '#946000', '#000000', '#c8c8c8'];

const sixDigitHexPattern = /^#?([0-9a-f]{6})$/i;

export function isDefaultColour(colour) {
  return defaultPaletteColours.includes(colour.toLowerCase());
}

export function paletteColours(customColours) {
  return [...defaultPaletteColours, ...customColours];
}

export function addCustomColour(customColours, colour) {
  const normalisedColour = colour.toLowerCase();
  if (isDefaultColour(normalisedColour) || customColours.includes(normalisedColour)) return customColours;
  return [...customColours, normalisedColour];
}

export function removeCustomColour(customColours, colour) {
  return customColours.filter(customColour => customColour !== colour);
}

export function customColoursFromSettings(settings) {
  if (settings.customColours) return settings.customColours;
  return (settings.colourPalette ?? []).filter(colour => !isDefaultColour(colour));
}

export function hexColourFromInput(typedText) {
  const match = sixDigitHexPattern.exec(typedText.trim());
  return match ? `#${match[1].toLowerCase()}` : null;
}
