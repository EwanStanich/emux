const dialogElement = document.getElementById('confirm-dialog');
const messageElement = document.getElementById('confirm-message');
const acceptButton = document.getElementById('confirm-accept');

export function askToConfirm(message, acceptLabel, acceptStyle = 'danger') {
  messageElement.textContent = message;
  acceptButton.textContent = acceptLabel;
  acceptButton.className = acceptStyle;
  dialogElement.returnValue = 'cancel';
  dialogElement.showModal();
  acceptButton.focus();
  return new Promise(resolve => {
    dialogElement.addEventListener('close', () => resolve(dialogElement.returnValue === 'confirm'), { once: true });
  });
}
