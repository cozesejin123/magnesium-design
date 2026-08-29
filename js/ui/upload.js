import { getElement, setStyle, showElement, hideElement, addClass, removeClass } from '../utils/dom.js';

let uploadedImage = null;

const picturePreview = getElement('picture-preview');
const imageFileInput = getElement('imageFile');
const pictureFilename = getElement('picture-filename');

export function initUpload() {
  if (picturePreview) {
    picturePreview.addEventListener('click', () => {
      if (imageFileInput) imageFileInput.click();
    });
  }

  if (imageFileInput) {
    imageFileInput.addEventListener('change', handleImageUpload);
  }

  if (picturePreview) {
    picturePreview.addEventListener('dragover', (e) => {
      e.preventDefault();
      setStyle(picturePreview, { borderColor: '#D4A574' });
    });

    picturePreview.addEventListener('dragleave', () => {
      setStyle(picturePreview, { borderColor: '#E0E0DA' });
    });

    picturePreview.addEventListener('drop', (e) => {
      e.preventDefault();
      setStyle(picturePreview, { borderColor: '#E0E0DA' });
      const files = e.dataTransfer.files;
      if (files.length > 0 && files[0].type.startsWith('image/')) {
        handleFile(files[0]);
      }
    });
  }
}

function handleImageUpload(e) {
  const file = e.target.files[0];
  if (file) {
    handleFile(file);
  }
}

function handleFile(file) {
  if (!file.type.startsWith('image/')) {
    alert('请上传图片文件');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    uploadedImage = e.target.result;
    if (picturePreview) {
      picturePreview.innerHTML = `<img src="${e.target.result}" alt="上传的图片">`;
      addClass(picturePreview, 'has-image');
    }
    if (pictureFilename) {
      pictureFilename.textContent = file.name;
      showElement(pictureFilename);
    }
  };
  reader.readAsDataURL(file);
}

export function clearImage() {
  uploadedImage = null;
  if (picturePreview) {
    picturePreview.innerHTML = `
      <div class="picture-placeholder">
        <span class="upload-icon">📷</span>
        <span>点击或拖拽上传图片</span>
      </div>
    `;
    removeClass(picturePreview, 'has-image');
  }
  if (pictureFilename) {
    hideElement(pictureFilename);
  }
  if (imageFileInput) {
    imageFileInput.value = '';
  }
}

export function getUploadedImage() {
  return uploadedImage;
}