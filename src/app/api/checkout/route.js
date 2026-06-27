import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const dbPath = path.join(process.cwd(), 'data', 'db.json');

function readDb() {
  try {
    const data = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return { products: [], transactions: [] };
  }
}

function writeDb(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { items } = body; // Array of { id, quantity }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'Keranjang belanja kosong.' }, { status: 400 });
    }

    const db = readDb();
    const transactionItems = [];
    let totalAmount = 0;
    let totalCost = 0;

    // Process each item
    for (const cartItem of items) {
      const product = db.products.find(p => p.id === cartItem.id);
      if (!product) {
        return NextResponse.json({ success: false, error: `Produk dengan ID ${cartItem.id} tidak ditemukan.` }, { status: 404 });
      }

      if (product.stock < cartItem.quantity) {
        return NextResponse.json({ 
          success: false, 
          error: `Stok produk "${product.name}" tidak mencukupi. Tersisa: ${product.stock}, diminta: ${cartItem.quantity}.` 
        }, { status: 400 });
      }

      // Deduct stock
      product.stock -= cartItem.quantity;

      const subtotal = product.sellPrice * cartItem.quantity;
      const cost = product.buyPrice * cartItem.quantity;
      const profit = subtotal - cost;

      totalAmount += subtotal;
      totalCost += cost;

      transactionItems.push({
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        quantity: cartItem.quantity,
        sellPrice: product.sellPrice,
        buyPrice: product.buyPrice,
        subtotal
      });
    }

    const transaction = {
      id: `tx_${Date.now()}`,
      timestamp: new Date().toISOString(),
      items: transactionItems,
      totalAmount,
      totalCost,
      totalProfit: totalAmount - totalCost
    };

    db.transactions.push(transaction);
    writeDb(db);

    return NextResponse.json({ 
      success: true, 
      transactionId: transaction.id, 
      totalAmount, 
      updatedProducts: db.products 
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
