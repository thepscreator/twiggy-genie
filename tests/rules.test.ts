import { describe, expect, it } from "vitest";
import { etaMinutes, isOpenNow } from "../src/lib/delivery";
import { dishViolation } from "../src/lib/guardrails";
import { canCancel, orderStatus } from "../src/lib/orderStatus";

const dish = { name: "Paneer Tikka", description: "", isVeg: true, hasEgg: false, isJain: false, allergens: ["dairy"] };
const user = (diet: "VEG" | "JAIN" | "EGGETARIAN" | "NONVEG", allergens: string[] = []) => ({ diet, allergens });

describe("guardrails", () => {
  it("blocks allergens, including other spellings", () => {
    expect(dishViolation(dish, user("VEG", ["milk"]))).toMatch("allergen");
    expect(dishViolation({ ...dish, allergens: ["peanut"] }, user("VEG", ["nuts"]))).toMatch("allergen");
    expect(dishViolation({ ...dish, allergens: [], hasEgg: true }, user("NONVEG", ["eggs"]))).toMatch("allergen");
  });
  it("enforces each diet", () => {
    const egg = { ...dish, name: "Egg Roll", isVeg: false, hasEgg: true };
    const chickenEgg = { ...egg, name: "Chicken Egg Roll" };
    expect(dishViolation(egg, user("VEG"))).toBeTruthy();
    expect(dishViolation(egg, user("EGGETARIAN"))).toBeNull();
    expect(dishViolation(chickenEgg, user("EGGETARIAN"))).toBeTruthy();
    expect(dishViolation(dish, user("JAIN"))).toBeTruthy();
    expect(dishViolation({ ...dish, isJain: true }, user("JAIN"))).toBeNull();
  });
});

describe("delivery", () => {
  it("adds travel time to prep time", () => {
    const here = { lat: 12.97, lng: 77.59, city: "" };
    expect(etaMinutes(20, here, here)).toBe(20);
    expect(etaMinutes(20, { lat: 13.0, lng: 77.59 }, here)).toBeGreaterThan(25);
  });
  it("respects the closed flag and hours past midnight (IST)", () => {
    const late = { isOpen: true, opensAt: "18:00", closesAt: "02:00" };
    expect(isOpenNow({ ...late, isOpen: false })).toBe(false);
    expect(isOpenNow(late, new Date("2026-12-23T19:30:00Z"))).toBe(true); // 01:00 IST
    expect(isOpenNow(late, new Date("2026-12-23T06:30:00Z"))).toBe(false); // 12:00 IST
  });
});

describe("order simulator", () => {
  const placedAt = new Date("2026-12-23T00:00:00Z");
  const at = (min: number) =>
    orderStatus({ placedAt, etaMinutes: 30, cancelledAt: null }, new Date(placedAt.getTime() + min * 60000));
  it("moves through every status (speed 10x)", () => {
    expect([0, 0.4, 1, 2, 3].map(at)).toEqual(["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]);
  });
  it("only cancels before cooking starts", () => {
    expect([canCancel("ACCEPTED"), canCancel("PREPARING")]).toEqual([true, false]);
  });
});
