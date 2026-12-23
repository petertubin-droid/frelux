import { Navigate, useLocation } from "react-router-dom";

/**
 * `/marketplace/my-products/` is the older address. Paystack and Flutterwave
 * still return sellers there with `?promotion=<reference>` (see
 * `promotion-checkout`), so the redirect must keep the query string: a plain
 * <Navigate> dropped it and the promotion was never checked on return.
 */
export default function MyProductsLegacyRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={`/marketplace/products/my${search}${hash}`} replace />;
}
