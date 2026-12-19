import {
  IconBrandAlipay,
  IconBrandApple,
  IconBrandPaypal,
  IconBrandWechat,
  IconCurrencyBitcoin,
  IconCreditCard,
} from "@tabler/icons-react";
import "./payment-brand.css";
import type { PaymentMethod } from "@/store/client-store";

/** Wallet marks describe the card checkout; they are not separate payment rails. */
export function PaymentBrand({ method }: { method: PaymentMethod }) {
  const icons = {
    alipay: IconBrandAlipay,
    wechat: IconBrandWechat,
    crypto: IconCurrencyBitcoin,
    paypal: IconBrandPaypal,
    digistore: IconCreditCard,
  };
  if (method === "card")
    return (
      <span
        aria-hidden
        className="payment-brands inline-flex shrink-0 items-center gap-1"
      >
        <svg viewBox="0 0 24 16" className="h-4 w-6">
          <path fill="var(--payment-card, #1a1f71)" d="M0 1h15v14H0z" />
          <circle fill="var(--payment-red, #eb001b)" cx="17" cy="8" r="7" />
          <path
            fill="var(--payment-card-label)"
            d="m3 5 2 6h2l3-6H8l-2 4-1-4z"
          />
        </svg>
        <svg viewBox="0 0 24 24" className="size-4">
          <path
            fill="var(--payment-blue, #4285f4)"
            d="M22 12.2c0-.7-.1-1.4-.2-2.2H12v4h5.6a4.8 4.8 0 0 1-2.1 3.2l3.3 2.5c2-1.8 3.2-4.4 3.2-7.5"
          />
          <path
            fill="var(--payment-green, #34a853)"
            d="M12 22c2.8 0 5.1-.9 6.8-2.3l-3.3-2.5c-.9.6-2.1.9-3.5.9-2.7 0-5-1.8-5.8-4.3L2.8 16A10 10 0 0 0 12 22"
          />
          <path
            fill="var(--payment-yellow, #fbbc05)"
            d="M6.2 13.8a6 6 0 0 1 0-3.6L2.8 8a10 10 0 0 0 0 8z"
          />
          <path
            fill="var(--payment-google-red, #ea4335)"
            d="M12 5.9c1.5 0 2.8.5 3.9 1.5l3-3A10 10 0 0 0 2.8 8l3.4 2.2C7 7.7 9.3 5.9 12 5.9"
          />
        </svg>
        <IconBrandApple className="size-4" />
      </span>
    );
  const Mark = icons[method];
  return (
    <Mark
      aria-hidden
      className="payment-brands size-4 shrink-0"
      style={{ color: `var(--payment-${method}, currentColor)` }}
    />
  );
}
