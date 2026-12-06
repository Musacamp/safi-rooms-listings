import { describe, expect, it } from "vitest";
import { productContactUrl, productInput, productSavings, productsAsText } from "./products";

const discounted = { name: "Hanger", price_ugx: 7_000, expected_price: 10_000, location: "Soroti" };

describe("product expected pricing", () => {
  it("rounds the savings to a whole percentage", () => {
    expect(productSavings(discounted)).toBe(30);
  });

  it("uses WhatsApp strikethrough and includes the selling price and savings in text sharing", () => {
    expect(productsAsText([discounted])).toBe("1. Hanger - ~UGX 10,000~ UGX 7,000 (Save 30%), *SOROTI*");
  });

  it("keeps the existing text format when expected price is empty", () => {
    expect(productsAsText([{ ...discounted, expected_price: null }])).toBe("1. Hanger, 7,000 UGX, *SOROTI*");
  });

  it("includes the savings percentage in the Contact Safi message", () => {
    expect(decodeURIComponent(productContactUrl(discounted))).toContain("Save 30% off expected UGX 10,000");
  });

  it("rejects an expected price that is not greater than the selling price", () => {
    const result = productInput.safeParse({
      name: "Hanger", category: "Other", price_ugx: 7_000, expected_price: 7_000,
      condition: "Good", description: "", location: "Soroti", photos: [], is_available: true,
      seller_name: "", seller_phone: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe("Expected price must be greater than the selling price.");
  });

  it("accepts an empty expected price", () => {
    const result = productInput.safeParse({
      name: "Hanger", category: "Other", price_ugx: 7_000, expected_price: null,
      condition: "Good", description: "", location: "Soroti", photos: [], is_available: true,
      seller_name: "", seller_phone: "",
    });
    expect(result.success).toBe(true);
  });
});
