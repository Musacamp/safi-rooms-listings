import { useEffect, useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./ui/dialog";
import { brandedShareImage, downloadImage, shareImageFile } from "@/lib/product-share";
import { money, productCaption, productSavings, ugxMoney, type Product } from "@/lib/products";

export function ProductShareButton({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    let cancelled = false; let url = "";
    setBlob(null); setPreview(""); setError("");
    const savings = productSavings(product);
    brandedShareImage({
      brand: "Safi Used Products", name: product.name,
      price: savings === null ? money(product.price_ugx) : ugxMoney(product.price_ugx),
      details: `${product.condition} · ${product.category}`, location: product.location,
      ...(product.photos[0] ? { photo: product.photos[0] } : {}),
      ...(savings !== null && product.expected_price !== null ? { expectedPrice: ugxMoney(product.expected_price), savings } : {}),
    }).then(b => {
      if (cancelled) return;
      url = URL.createObjectURL(b); setBlob(b); setPreview(url);
    }).catch(() => { if (!cancelled) setError("Image could not be created. Close and try again."); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [open, product]);
  const share = async () => {
    if (!blob) return;
    setBusy(true);
    try { await shareImageFile(blob, `safi-product-${product.id}.png`, productCaption(product)); }
    catch (e) { if (!(e instanceof Error && e.name === "AbortError")) toast.error("Could not share image. Try Download."); }
    finally { setBusy(false); }
  };
  return <>
    <Button variant="outline" className="min-h-11" onClick={e => { e.preventDefault(); e.stopPropagation(); setOpen(true); }} aria-label={`Share ${product.name}`}><Share2 /> Share</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg p-4">
      <DialogTitle>Share product</DialogTitle><DialogDescription>{product.name}</DialogDescription>
      {error ? <p role="alert" className="text-destructive">{error}</p> : preview ? <img src={preview} alt={`${product.name} share image`} className="mx-auto max-h-[55dvh] w-auto rounded-md" /> : <Loader2 className="mx-auto animate-spin" />}
      <div className="flex flex-wrap gap-2"><Button disabled={!blob || busy} className="min-h-11 bg-brand-green text-action-foreground" onClick={share}><Share2 /> Share to WhatsApp</Button><Button variant="outline" className="min-h-11" disabled={!blob} onClick={() => { if (blob) downloadImage(blob, `safi-product-${product.id}.png`); }}><Download /> Download</Button></div>
    </DialogContent></Dialog>
  </>;
}
