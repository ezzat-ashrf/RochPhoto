const FIREBASE_ROOT = 'https://photo-game-2f638-default-rtdb.firebaseio.com';
const screens = document.querySelectorAll('.screen');
const photoInput = document.querySelector('#photoInput');
const preview = document.querySelector('#preview');
const photoHint = document.querySelector('#photoHint');
const captureStatus = document.querySelector('#captureStatus');
const continueButton = document.querySelector('#continueButton');
const form = document.querySelector('#photoForm');
const status = document.querySelector('#status');
const name = document.querySelector('#name');
const message = document.querySelector('#message');
let imageBase64 = '';
let pendingSubmission;

function showScreen(id) {
  screens.forEach(screen => screen.classList.toggle('is-active', screen.id === id));
  window.scrollTo(0, 0);
}

document.querySelector('[data-next="capture"]').addEventListener('click', () => showScreen('capture'));
document.querySelector('#takePhoto').addEventListener('click', () => photoInput.click());
document.querySelector('#againButton').addEventListener('click', () => location.reload());
continueButton.addEventListener('click', () => showScreen('details'));

photoInput.addEventListener('change', async () => {
  const file = photoInput.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  continueButton.disabled = true;
  captureStatus.textContent = 'Preparing photo…';
  try {
    const photo = new Image();
    photo.src = url;
    await photo.decode();
    if (photoInput.files[0] !== file) return;
    const scale = Math.min(1, 1200 / Math.max(photo.naturalWidth, photo.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    imageBase64 = canvas.toDataURL('image/jpeg', 0.85);
    preview.src = imageBase64;
    preview.classList.add('is-visible');
    photoHint.hidden = true;
    captureStatus.textContent = '';
  } catch {
    if (photoInput.files[0] === file) captureStatus.textContent = 'Could not open that photo. Try another image.';
  } finally {
    URL.revokeObjectURL(url);
    if (photoInput.files[0] === file) continueButton.disabled = !imageBase64;
  }
});

message.addEventListener('input', () => {
  document.querySelector('#count').textContent = message.value.length;
});

async function writeSubmission(path, submission) {
  const response = await fetch(FIREBASE_ROOT + path + '.json', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(submission)
  });
  if (!response.ok) throw new Error('Firebase returned ' + response.status);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!imageBase64) return showScreen('capture');
  const personName = name.value.trim();
  const text = message.value.trim();
  if (!personName || !text) {
    status.textContent = 'Enter your name and message.';
    (personName ? message : name).focus();
    return;
  }
  const submitButton = document.querySelector('#submitButton');
  if (submitButton.disabled) return;
  submitButton.disabled = true;
  status.textContent = 'Sending your photo…';
  try {
    pendingSubmission ??= {
      id: Date.now() + '-' + crypto.randomUUID(),
      createdAt: Date.now()
    };
    Object.assign(pendingSubmission, { name: personName, message: text, imageBase64 });
    await writeSubmission('/submissions/' + pendingSubmission.id, pendingSubmission);
    await writeSubmission('/latest', pendingSubmission);
    showScreen('success');
  } catch (error) {
    status.textContent = 'Could not send the photo. Check the connection and try again.';
    submitButton.disabled = false;
    console.error(error);
  }
});
