const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates and uploads a devotee photo directly to Cloudinary using a backend-issued signature.
 */
export async function uploadDevoteePhoto(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Please select a JPG, PNG, or WebP image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Photo must be 2 MB or smaller.");
  }

  return uploadSignedMedia(file, "gurusthan/supporters");
}

/**
 * Validates and uploads a devotee audio introduction directly to Cloudinary using a backend-issued signature.
 */
export async function uploadDevoteeAudio(blobOrFile: Blob, filename = "voice-intro.webm"): Promise<string> {
  if (blobOrFile.type && !blobOrFile.type.startsWith("audio/") && blobOrFile.type !== "video/webm") {
    throw new Error("Please select or record a valid audio file (MP3, WAV, M4A, OGG, or WebM).");
  }
  if (blobOrFile.size > MAX_AUDIO_BYTES) {
    throw new Error("Audio recording must be 5 MB or smaller.");
  }

  const file = blobOrFile instanceof File ? blobOrFile : new File([blobOrFile], filename, { type: blobOrFile.type || "audio/webm" });
  return uploadSignedMedia(file, "gurusthan/supporter-audio");
}

async function uploadSignedMedia(file: File, folder: "gurusthan/supporters" | "gurusthan/supporter-audio"): Promise<string> {
  const sigRes = await fetch("/api/media/signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder }),
  });

  const sigData = await sigRes.json();
  if (!sigRes.ok || !sigData.success) {
    throw new Error(sigData.error || "Unable to authorize media upload.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sigData.apiKey);
  formData.append("timestamp", String(sigData.timestamp));
  formData.append("signature", sigData.signature);
  formData.append("folder", sigData.folder);
  if (sigData.transformation) {
    formData.append("transformation", sigData.transformation);
  }

  const resourceType = sigData.resourceType || "image";
  const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${sigData.cloudName}/${resourceType}/upload`, {
    method: "POST",
    body: formData,
  });

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData.secure_url) {
    throw new Error(uploadData?.error?.message || "Upload failed. Please try again.");
  }

  return uploadData.secure_url as string;
}
