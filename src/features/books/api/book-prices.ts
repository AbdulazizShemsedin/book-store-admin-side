import type { PriceStruct } from '@/types/api';

function mapPrices(prices?: PriceStruct | null) {
  if (!prices) return undefined;
  return {
    bookOnly: prices.book_only,
    audioOnly: prices.audio_only,
    total: prices.total,
  };
}

export function bookPricing(item: {
  price?: PriceStruct | null;
  discount?: number | null;
  discounted_price?: PriceStruct | null;
}) {
  return {
    price: mapPrices(item.price),
    discount: item.discount,
    discountedPrice: mapPrices(item.discounted_price),
  };
}
