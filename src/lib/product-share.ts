import logo from "@/assets/safirooms-mark.png.asset.json";
import { drawCover, loadImage, wrapText, toBlob } from "./canvas-util";
import { PRODUCT_CONTACT } from "./products";

export type BrandedItem = { brand: "Safi Used Products" | "SafiRooms"; name: string; price: string; details: string; location: string; photo?: string };
export async function brandedShareImage(item: BrandedItem): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image creation unavailable");
  const css = getComputedStyle(document.documentElement);
  const blue = css.getPropertyValue("--brand-blue").trim();
  const green = css.getPropertyValue("--brand-green").trim();
  const paper = css.getPropertyValue("--share-paper").trim();
  const ink = css.getPropertyValue("--share-ink").trim();
  ctx.fillStyle = paper; ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = blue; ctx.fillRect(0, 0, 1080, 150);
  const [mark, image] = await Promise.all([loadImage(logo.url), item.photo ? loadImage(item.photo) : null]);
  if (mark) ctx.drawImage(mark, 45, 30, 90, 90);
  ctx.fillStyle = paper; ctx.font = "700 48px system-ui, sans-serif";
  ctx.fillText(item.brand, 165, 95);
  if (image) drawCover(ctx, image, 0, 150, 1080, 660);
  else { ctx.fillStyle = css.getPropertyValue("--muted").trim(); ctx.fillRect(0, 150, 1080, 660); ctx.fillStyle = ink; ctx.font = "500 36px system-ui, sans-serif"; ctx.fillText("No photo", 440, 490); }
  ctx.fillStyle = ink; ctx.font = "700 48px system-ui, sans-serif";
  wrapText(ctx, item.name, 960, 2).forEach((line, i) => ctx.fillText(line, 60, 880 + i * 56));
  ctx.fillStyle = green; ctx.font = "800 64px system-ui, sans-serif";
  ctx.fillText(item.price, 60, 1020);
  ctx.fillStyle = ink; ctx.font = "500 32px system-ui, sans-serif";
  wrapText(ctx, item.details, 960, 2).forEach((line, i) => ctx.fillText(line, 60, 1080 + i * 42));
  ctx.fillStyle = blue; ctx.font = "700 36px system-ui, sans-serif";
  wrapText(ctx, item.location, 960, 1).forEach(line => ctx.fillText(line, 60, 1190));
  ctx.fillStyle = green; ctx.fillRect(0, 1240, 1080, 110);
  ctx.fillStyle = paper; ctx.font = "700 40px system-ui, sans-serif";
  ctx.fillText(`Contact Safi  +${PRODUCT_CONTACT}`, 60, 1310);
  const blob = await toBlob(canvas);
  if (!blob) throw new Error("Image could not be created");
  return blob;
}
export function downloadImage(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export async function shareImageFile(blob: Blob, filename: string, caption: string, fallbackWindow?: Window | null) {
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text: caption });
  } else {
    downloadImage(blob, filename);
    const url = `https://wa.me/${PRODUCT_CONTACT}?text=${encodeURIComponent(caption)}`;
    if (fallbackWindow) fallbackWindow.location.href = url;
    else window.open(url, "_blank", "noopener,noreferrer");
  }
}
