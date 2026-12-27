// Resize on the device so demo attachments fit the existing local store.
export async function localPhoto(file) {
  if (!file || !/^image\/(jpeg|png|webp|avif)$/i.test(file.type)) {
    throw new Error("Выберите фотографию JPEG, PNG, WebP или AVIF.");
  }
  if (file.size > 15 * 1024 * 1024) throw new Error("Выберите фото размером до 15 МБ.");
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const data = canvas.toDataURL("image/jpeg",.78);
    if (!isPhoto(data)) throw new Error();
    return data;
  } catch {
    throw new Error("Не удалось обработать фото. Выберите другой снимок.");
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
export const isPhoto = value => /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(value || "");
export const storageMessage = error => error.name==="QuotaExceededError"
  ? "Память браузера заполнена. Освободите место или прикрепите ссылку."
  : error.message;
