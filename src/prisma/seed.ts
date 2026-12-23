import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: '.env.local' });
dotenv.config();

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Missing DATABASE_URL in .env.local or .env');
  process.exit(1);
}

const pool = new Pool({ connectionString: url });

async function main() {
  const client = await pool.connect();
  try {
    const tables = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('Product', 'Order', 'OrderItem')
      ORDER BY table_name;
    `);
    console.log('Found tables:', tables.rows.map((r) => r.table_name));

    const products = [
      { sku: 'SKU-PAPER-80', name: 'POS Thermal Paper Roll', priceCents: 450, stockQty: 40, isActive: true },
      { sku: 'SKU-SCAN-USB', name: 'Barcode Scanner USB', priceCents: 6500, stockQty: 12, isActive: true },
      { sku: 'SKU-RIB-ERC', name: 'Receipt Printer Ribbon', priceCents: 1200, stockQty: 25, isActive: true },
    ];

    for (const p of products) {
      await client.query(
        `
        INSERT INTO "Product" ("sku", "name", "priceCents", "stockQty", "isActive")
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT ("sku") DO UPDATE
        SET "name" = EXCLUDED."name",
            "priceCents" = EXCLUDED."priceCents",
            "isActive" = EXCLUDED."isActive";
        `,
        [p.sku, p.name, p.priceCents, p.stockQty, p.isActive]
      );
    }

    const existingOrder = await client.query(
      `SELECT id FROM "Order" WHERE "orderNumber" = $1`,
      ['ORD-1001']
    );

    if (existingOrder.rowCount === 0) {
      const prodRes = await client.query<{ id: number; priceCents: number }>(
        `SELECT id, "priceCents" FROM "Product" WHERE "sku" = $1`,
        ['SKU-PAPER-80']
      );
      const product = prodRes.rows[0];

      if (product) {
        const qty = 2;
        const totalCents = product.priceCents * qty;
        const orderRes = await client.query<{ id: number }>(
          `
          INSERT INTO "Order" ("orderNumber", "status", "totalCents")
          VALUES ($1, $2, $3)
          ON CONFLICT ("orderNumber") DO NOTHING
          RETURNING id;
          `,
          ['ORD-1001', 'PAID', totalCents]
        );

        if (orderRes.rows[0]) {
          await client.query(
            `
            INSERT INTO "OrderItem" ("orderId", "productId", "quantity", "unitPriceCents")
            VALUES ($1, $2, $3, $4);
            `,
            [orderRes.rows[0].id, product.id, qty, product.priceCents]
          );
        }
      }
    }

    const counts = await client.query(`
      SELECT
        (SELECT count(*)::int FROM "Product") AS products,
        (SELECT count(*)::int FROM "Order") AS orders,
        (SELECT count(*)::int FROM "OrderItem") AS order_items;
    `);
    console.log('Seed complete:', counts.rows[0]);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
