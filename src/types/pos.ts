export type PaymentMethod = "MOBILE_MONEY" | "CASH" | "CARD";

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
