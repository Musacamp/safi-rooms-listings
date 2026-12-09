import { describe, expect, it } from "vitest";
import { productContactUrl, productCoverFirst, productInput, productSavings, productsAsText } from "./products";

const discounted = { name: "Hanger", price_ugx: 7_000, expected_price: 10_000, location: "Soroti" };
const validInput = {
  name: "Hanger", category: "Other", price_ugx: 7_000, expected_price: null,
  condition: "Good", description: "", location: "Soroti", photos: [], is_available: true,
  seller_name: "", seller_phone: "",
};

describe("product original pricing", () => {
  it("rounds the savings to the nearest whole percentage", () => {
    expect(productSavings({ price_ugx: 7_001, expected_price: 10_000 })).toBe(30);
  });

  it("shows no savings when the original price is empty or not higher", () => {
    expect(productSavings({ price_ugx: 7_000, expected_price: null })).toBeNull();
    expect(productSavings({ price_ugx: 7_000, expected_price: 6_000 })).toBeNull();
  });

  it("uses the requested Was to Now format in WhatsApp text sharing", () => {
    expect(productsAsText([discounted])).toBe("1. Hanger - Was UGX 10,000 → Now UGX 7,000 (Save 30%), *SOROTI*");
  });

  it("keeps the existing text format when original price is empty", () => {
    expect(productsAsText([{ ...discounted, expected_price: null }])).toBe("1. Hanger, 7,000 UGX, *SOROTI*");
  });

  it("uses the Was to Now discount format in the Contact Safi message", () => {
    expect(decodeURIComponent(productContactUrl(discounted))).toContain("Was UGX 10,000 → Now UGX 7,000 (Save 30%)");
  });

  it("rejects an original price that is not greater than the selling price", () => {
    const result = productInput.safeParse({ ...validInput, expected_price: 7_000 });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe("Original price must be greater than the selling price.");
  });

  it("accepts an empty original price", () => {
    expect(productInput.safeParse(validInput).success).toBe(true);
  });
});

describe("product cover selection", () => {
  const photos = ["first", "second", "third"];

  it("defaults to the first photo without changing the stored order", () => {
    expect(productCoverFirst(photos)).toEqual(photos);
    expect(photos).toEqual(["first", "second", "third"]);
  });

  it("puts the selected cover first", () => {
    expect(productCoverFirst(photos, "third")).toEqual(["third", "first", "second"]);
  });

  it("falls back to the first photo when the saved cover is missing", () => {
    expect(productCoverFirst(photos, "removed")).toEqual(photos);
  });

  it("rejects a cover that is not one of the uploaded photos", () => {
    const result = productInput.safeParse({ ...validInput, photos: ["a/b.webp"], cover_photo: "a/dead.webp" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe("Choose a cover from the uploaded product photos.");
  });
});
