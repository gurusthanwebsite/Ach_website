const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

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

  const sigRes = await fetch("/api/media/signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder: "gurusthan/supporters" }),
  });

  const sigData = await sigRes.json();
  if (!sigRes.ok || !sigData.success) {
    throw new Error(sigData.error || "Unable to authorize photo upload.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sigData.apiKey);
  formData.append("timestamp", String(sigData.timestamp));
  formData.append("signature", sigData.signature);
  formData.append("folder", sigData.folder);
  formData.append("transformation", sigData.transformation);

  const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`, {
    method: "POST",
    body: formData,
  });

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData.secure_url) {
    throw new Error(uploadData?.error?.message || "Photo upload failed. Please try again.");
  }

  return uploadData.secure_url as string;
}
