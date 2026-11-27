const leadingSymbolsPattern = /^[^\p{L}\p{N}]+/u;

function isFilesystemPath(text) {
  return /^[A-Za-z]:[\\/]/.test(text) || text.startsWith('\\\\');
}

export function displayTitleFrom(rawTitle) {
  const trimmedTitle = rawTitle.trim();
  if (isFilesystemPath(trimmedTitle)) return '';
  return trimmedTitle.replace(leadingSymbolsPattern, '');
}
