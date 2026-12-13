// The price tiers a lunch order can have. Shared by the order form and the
// create-order route, which rejects any other price.
import { OrderPrice, OrderPriceTierType } from "@/types";

export const ORDER_PRICES: OrderPrice[] = [
  {
    priceTier: OrderPriceTierType.NO_TOPPING_PRICE,
    label: "Thuần Cơm",
    value: 10000,
  },
  {
    priceTier: OrderPriceTierType.BASIC_PRICE,
    label: "Cơ bản",
    value: 30000,
  },
  {
    priceTier: OrderPriceTierType.EXTRA_PLUS_PRICE,
    label: "Hơi no",
    value: 35000,
  },
  {
    priceTier: OrderPriceTierType.PROMAX_PRICE,
    label: "Ngập mồm",
    value: 40000,
  },
];

/** "Thuần Cơm": rice only, so the order has no dishes */
export const NO_TOPPING_PRICE = 10000;

export const isOrderPrice = (value: unknown): value is number =>
  ORDER_PRICES.some((option) => option.value === value);
