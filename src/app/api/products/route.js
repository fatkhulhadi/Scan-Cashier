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

export async function GET() {
  const db = readDb();
  return NextResponse.json({ success: true, products: db.products });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { sku, name, category, buyPrice, sellPrice, stock, images, visualData } = body;

    if (!sku || !name || !category) {
      return NextResponse.json({ success: false, error: 'SKU, Nama, dan Kategori wajib diisi.' }, { status: 400 });
    }

    const db = readDb();
    
    // Check if product with this SKU already exists
    const existingIndex = db.products.findIndex(p => p.sku === sku);
    
    const newProduct = {
      id: existingIndex >= 0 ? db.products[existingIndex].id : `prod_${Date.now()}`,
      sku,
      name,
      category,
      buyPrice: Number(buyPrice) || 0,
      sellPrice: Number(sellPrice) || 0,
      stock: Number(stock) || 0,
      images: images || [],
      visualData: visualData || []
    };

    if (existingIndex >= 0) {
      db.products[existingIndex] = newProduct;
    } else {
      db.products.push(newProduct);
    }

    writeDb(db);

    return NextResponse.json({ success: true, product: newProduct });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
