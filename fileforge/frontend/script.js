const API_URL = "http://127.0.0.1:8000/convert";

const conversions = {
  "jpg-to-pdf": {
    label: "JPG para PDF",
    extensions: [".jpg", ".jpeg"],
    mimeTypes: ["image/jpeg"],
    outputExtension: "pdf",
  },
  "png-to-jpg": {
    label: "PNG para JPG",
    extensions: [".png"],
    mimeTypes: ["image/png"],
    outputExtension: "jpg",
  },
};

const fileInput = document.querySelector("#fileInput");
const pickFileButton = document.querySelector("#pickFileButton");
const dropZone = document.querySelector("#dropZone");
const conversionSelect = document.querySelector("#conversion");
const fileCard = document.querySelector("#fileCard");
const previewFrame = document.querySelector("#previewFrame");
const fileName = document.querySelector("#fileName");
const fileSize = document.querySelector("#fileSize");
const clearFileButton = document.querySelector("#clearFileButton");
const convertButton = document.querySelector("#convertButton");
const downloadButton = document.querySelector("#downloadButton");
const progress = document.querySelector("#progress");
const message = document.querySelector("#message");

let selectedFile = null;
let downloadUrl = null;

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function getExtension(name) {
  const dotIndex = name.lastIndexOf(".");
  return dotIndex >= 0 ? name.slice(dotIndex).toLowerCase() : "";
}

function showMessage(text, type = "neutral") {
  message.textContent = text;
  message.className = `message ${type}`;
  message.classList.remove("hidden");
}

function hideMessage() {
  message.className = "message hidden";
  message.textContent = "";
}

function revokeDownloadUrl() {
  if (downloadUrl) {
    URL.revokeObjectURL(downloadUrl);
    downloadUrl = null;
  }
  downloadButton.classList.add("hidden");
  downloadButton.removeAttribute("href");
  downloadButton.removeAttribute("download");
}

function resetPreview() {
  previewFrame.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5a2 2 0 0 1 2-2h8l6 6v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path d="M14 3v6h6" />
    </svg>
  `;
}

function validateFile(file) {
  const conversion = conversions[conversionSelect.value];
  const extension = getExtension(file.name);

  if (!conversion) {
    return "Essa conversão ainda não está disponível neste MVP.";
  }

  if (!conversion.extensions.includes(extension) && !conversion.mimeTypes.includes(file.type)) {
    return `Para ${conversion.label}, envie um arquivo ${conversion.extensions.join(" ou ")}.`;
  }

  if (file.size > 25 * 1024 * 1024) {
    return "O arquivo deve ter no máximo 25 MB.";
  }

  return "";
}

function updateConvertState() {
  convertButton.disabled = !selectedFile || Boolean(validateFile(selectedFile));
}

function renderFile(file) {
  revokeDownloadUrl();
  hideMessage();
  selectedFile = file;

  const validationError = validateFile(file);
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  fileCard.classList.remove("hidden");

  if (file.type.startsWith("image/")) {
    const imageUrl = URL.createObjectURL(file);
    previewFrame.innerHTML = `<img src="${imageUrl}" alt="Preview de ${file.name}" />`;
  } else {
    resetPreview();
  }

  if (validationError) {
    showMessage(validationError, "error");
  }

  updateConvertState();
}

function clearFile() {
  selectedFile = null;
  fileInput.value = "";
  fileCard.classList.add("hidden");
  progress.classList.add("hidden");
  revokeDownloadUrl();
  resetPreview();
  hideMessage();
  updateConvertState();
}

function getOutputName(inputName) {
  const conversion = conversions[conversionSelect.value];
  const baseName = inputName.replace(/\.[^/.]+$/, "");
  return `${baseName}.${conversion.outputExtension}`;
}

async function convertSelectedFile() {
  if (!selectedFile) return;

  const validationError = validateFile(selectedFile);
  if (validationError) {
    showMessage(validationError, "error");
    updateConvertState();
    return;
  }

  revokeDownloadUrl();
  progress.classList.remove("hidden");
  convertButton.disabled = true;
  showMessage("Convertendo seu arquivo...", "neutral");

  const formData = new FormData();
  formData.append("conversion", conversionSelect.value);
  formData.append("file", selectedFile);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      let detail = "Não foi possível converter o arquivo.";
      try {
        const error = await response.json();
        detail = error.detail || detail;
      } catch {
        detail = "O servidor retornou uma resposta inesperada.";
      }
      throw new Error(detail);
    }

    const blob = await response.blob();
    const outputName = getOutputName(selectedFile.name);
    downloadUrl = URL.createObjectURL(blob);

    downloadButton.href = downloadUrl;
    downloadButton.download = outputName;
    downloadButton.classList.remove("hidden");
    showMessage("Conversão concluída. O download começará automaticamente.", "success");
    downloadButton.click();
  } catch (error) {
    showMessage(error.message || "Erro inesperado ao converter.", "error");
  } finally {
    progress.classList.add("hidden");
    updateConvertState();
  }
}

pickFileButton.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (file) renderFile(file);
});

clearFileButton.addEventListener("click", clearFile);
convertButton.addEventListener("click", convertSelectedFile);

conversionSelect.addEventListener("change", () => {
  revokeDownloadUrl();
  hideMessage();
  if (selectedFile) {
    const validationError = validateFile(selectedFile);
    if (validationError) showMessage(validationError, "error");
  }
  updateConvertState();
});

["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("is-dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-dragging");
  });
});

dropZone.addEventListener("drop", (event) => {
  const [file] = event.dataTransfer.files;
  if (file) renderFile(file);
});
