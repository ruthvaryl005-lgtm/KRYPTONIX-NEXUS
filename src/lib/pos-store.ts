export type ProductInput = {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
  active?: boolean;
};

export type OrderItemInput = {
  productId: string;
  quantity: number;
};

export type PaymentMethod = "cash" | "card" | "mpesa";
export type OrderStatus = "PENDING" | "PAID" | "FAILED";

export type OrderRecord = {
  id: string;
  createdAt: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paymentMethod?: PaymentMethod;
  phone?: string;
  status?: OrderStatus;
  checkoutRequestId?: string;
  stockDeducted?: boolean;
  items: Array<{
    productId: string;
    name: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
  }>;
};

type CreateOrderOptions = {
  paymentMethod?: PaymentMethod;
  phone?: string;
  status?: OrderStatus;
  deferStock?: boolean;
};

const globalForPos = globalThis as typeof globalThis & {
  __kryptonixProducts?: Map<string, Required<ProductInput>>;
  __kryptonixOrders?: OrderRecord[];
};

const seedProducts: Array<Required<ProductInput>> = [
  { id: "prod_vault_01", sku: "KRP-VLT-01", name: "Wireless Barcode Scanner", priceCents: 350000, stock: 12, active: true },
  { id: "prod_node_02", sku: "KRP-NOD-02", name: "Thermal Receipt Printer", priceCents: 680000, stock: 20, active: true },
  { id: "prod_desk_03", sku: "KRP-DSK-03", name: "USB-C POS Dock", priceCents: 240000, stock: 7, active: true },
];

function getProductsMap() {
  if (!globalForPos.__kryptonixProducts) {
    globalForPos.__kryptonixProducts = new Map(
      seedProducts.map((p) => [p.id, { ...p }])
    );
  }
  return globalForPos.__kryptonixProducts;
}

function getOrdersList() {
  if (!globalForPos.__kryptonixOrders) {
    globalForPos.__kryptonixOrders = [];
  }
  return globalForPos.__kryptonixOrders;
}

export function listProducts() {
  return Array.from(getProductsMap().values()).filter((p) => p.active);
}

export function listOrders() {
  return [...getOrdersList()].reverse();
}

function deductOrderStock(order: OrderRecord) {
  if (order.stockDeducted) return;
  const products = getProductsMap();
  for (const line of order.items) {
    const current = products.get(line.productId);
    if (!current) continue;
    if (current.stock < line.quantity) {
      throw new Error(`Insufficient stock for ${current.sku}`);
    }
    products.set(line.productId, {
      ...current,
      stock: current.stock - line.quantity,
    });
  }
  order.stockDeducted = true;
}

export function createOrder(
  items: OrderItemInput[],
  taxRate = 0.16,
  options: CreateOrderOptions = {}
): OrderRecord {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Order must contain at least one item.");
  }

  const products = getProductsMap();
  const resolvedItems = items.map((item) => {
    const product = products.get(item.productId);
    if (!product || !product.active) {
      throw new Error(`Unknown product: ${item.productId}`);
    }
    const qty = Math.floor(item.quantity);
    if (qty <= 0) {
      throw new Error(`Invalid quantity for ${product.sku}`);
    }
    if (product.stock < qty) {
      throw new Error(`Insufficient stock for ${product.sku}`);
    }
    const lineTotalCents = product.priceCents * qty;
    return {
      productId: product.id,
      name: product.name,
      unitPriceCents: product.priceCents,
      quantity: qty,
      lineTotalCents,
    };
  });

  const subtotalCents = resolvedItems.reduce(
    (sum, line) => sum + line.lineTotalCents,
    0
  );
  const taxCents = Math.round(subtotalCents * taxRate);
  const totalCents = subtotalCents + taxCents;

  const status: OrderStatus = options.status ?? "PAID";
  const order: OrderRecord = {
    id: `ord_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    subtotalCents,
    taxCents,
    totalCents,
    paymentMethod: options.paymentMethod ?? "cash",
    phone: options.phone,
    status,
    stockDeducted: false,
    items: resolvedItems,
  };

  if (!options.deferStock && status === "PAID") {
    deductOrderStock(order);
  }

  getOrdersList().push(order);
  return order;
}

export function setOrderCheckoutRequest(
  orderId: string,
  checkoutRequestId: string
) {
  const order = getOrdersList().find((o) => o.id === orderId);
  if (!order) return null;
  order.checkoutRequestId = checkoutRequestId;
  return order;
}

export function markOrderPaidByCheckoutId(checkoutRequestId: string) {
  const order = getOrdersList().find(
    (o) => o.checkoutRequestId === checkoutRequestId
  );
  if (!order) return null;
  if (order.status !== "PAID") {
    deductOrderStock(order);
    order.status = "PAID";
  }
  return order;
}

export function markOrderFailedByCheckoutId(checkoutRequestId: string) {
  const order = getOrdersList().find(
    (o) => o.checkoutRequestId === checkoutRequestId
  );
  if (!order) return null;
  if (order.status !== "PAID") {
    order.status = "FAILED";
  }
  return order;
}
