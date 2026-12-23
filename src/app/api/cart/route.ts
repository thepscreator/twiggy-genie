import { withUser } from "@/lib/api";
import { addToCart, addToCartSchema, viewCart } from "@/lib/cart";
import { readJson } from "@/lib/http";

export const GET = (req: Request) => withUser(req, viewCart);

export const POST = (req: Request) =>
  withUser(req, async (userId) => addToCart(userId, addToCartSchema.parse(await readJson(req))));
