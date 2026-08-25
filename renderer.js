const popupEl = document.getElementById('popup');
const originalEl = document.getElementById('original-text');
const translatedEl = document.getElementById('translated-text');
const closeBtn = document.getElementById('close-btn');

function reportHeightToMain() {
  // Đợi 1 frame để DOM render xong text mới rồi mới đo scrollHeight cho chính xác
  requestAnimationFrame(() => {
    const contentHeight = popupEl.scrollHeight + 4; // +4 để tránh scrollbar/tràn viền do border
    window.electronAPI.resizePopup(contentHeight);
  });
}

function showLoadingState(text) {
  originalEl.textContent = text;
  originalEl.title = text;
  translatedEl.classList.remove('error');
  translatedEl.innerHTML = `
    <span class="spinner"></span>
    <span class="loading-text">Đang dịch...</span>
  `;

  popupEl.classList.remove('fading');
  void popupEl.offsetWidth;
  popupEl.classList.add('visible');

  reportHeightToMain();
}

function showTranslatedResult(translated) {
  translatedEl.classList.remove('error');
  translatedEl.textContent = translated;
  reportHeightToMain();
}

function showError(message) {
  translatedEl.classList.add('error');
  translatedEl.textContent = message;
  reportHeightToMain();
}

window.electronAPI.onShowPopup(({ text }) => {
  showLoadingState(text);
});

window.electronAPI.onUpdateTranslation((data) => {
  if (data.fading) {
    popupEl.classList.remove('visible');
    popupEl.classList.add('fading');
    return;
  }
  if (data.error) {
    showError(data.error);
    return;
  }
  if (typeof data.translated === 'string') {
    showTranslatedResult(data.translated);
  }
});

closeBtn.addEventListener('click', () => {
  window.electronAPI.hidePopup();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    window.electronAPI.hidePopup();
  }
});