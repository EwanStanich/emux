import { themes, defaultThemeId } from './themes.mjs';

const dialogElement = document.getElementById('settings-dialog');
const defaultRootInput = document.getElementById('default-root');
const themeSelect = document.getElementById('theme-select');
const saveButton = document.getElementById('save-settings');
const undoButton = document.getElementById('undo-settings');
const closeButton = document.getElementById('close-settings');

export async function setupSettingsDialog(emux, onThemeChange) {
  const settings = await emux.loadSettings();
  let draftSettings = { ...settings };

  themeSelect.replaceChildren(...Object.entries(themes).map(([themeId, theme]) => new Option(theme.label, themeId)));

  const showDraft = () => {
    defaultRootInput.value = draftSettings.defaultRootFolder ?? '';
    themeSelect.value = themes[draftSettings.themeId] ? draftSettings.themeId : defaultThemeId;
    const hasUnsavedChanges = JSON.stringify(draftSettings) !== JSON.stringify(settings);
    saveButton.hidden = !hasUnsavedChanges;
    undoButton.hidden = !hasUnsavedChanges;
    closeButton.hidden = hasUnsavedChanges;
  };

  const updateDraft = change => {
    change(draftSettings);
    showDraft();
  };

  const discardDraft = () => {
    draftSettings = { ...settings };
    onThemeChange(settings.themeId);
    showDraft();
  };

  themeSelect.onchange = () => {
    updateDraft(draft => { draft.themeId = themeSelect.value; });
    onThemeChange(themeSelect.value);
  };
  document.getElementById('browse-default-root').onclick = async () => {
    const chosenFolder = await emux.chooseFolder(draftSettings.defaultRootFolder);
    if (chosenFolder) updateDraft(draft => { draft.defaultRootFolder = chosenFolder; });
  };
  document.getElementById('clear-default-root').onclick = () => updateDraft(draft => { delete draft.defaultRootFolder; });
  saveButton.onclick = () => {
    for (const settingName of Object.keys(settings)) delete settings[settingName];
    Object.assign(settings, draftSettings);
    emux.saveSettings(settings);
    showDraft();
  };
  undoButton.onclick = discardDraft;
  closeButton.onclick = () => dialogElement.close();
  dialogElement.addEventListener('cancel', event => {
    event.preventDefault();
    discardDraft();
    dialogElement.close();
  });
  document.getElementById('open-settings').onclick = () => openSettings();

  function openSettings() {
    draftSettings = { ...settings };
    showDraft();
    dialogElement.showModal();
  }

  return { settings, openSettings };
}
