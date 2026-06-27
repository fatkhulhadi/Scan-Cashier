import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const uploadsDir = path.join(process.cwd(), 'public', 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { image, filename } = body; // image is base64 string or dataURL, filename is optional

    if (!image) {
      return NextResponse.json({ success: false, error: 'Tidak ada data gambar yang diterima.' }, { status: 400 });
    }

    // Handle dataURL prefix (e.g., "data:image/jpeg;base64,")
    let base64Data = image;
    let fileExtension = 'jpg';

    if (image.startsWith('data:')) {
      const match = image.match(/^data:image\/(\w+);base64,/);
      if (match) {
        fileExtension = match[1];
      }
      base64Data = image.split(',')[1];
    }

    const buffer = Buffer.from(base64Data, 'base64');
    
    // Generate unique name
    const finalFilename = filename || `sample_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExtension}`;
    const filePath = path.join(uploadsDir, finalFilename);

    fs.writeFileSync(filePath, buffer);

    const imageUrl = `/uploads/${finalFilename}`;
    return NextResponse.json({ 
      success: true, 
      imageUrl,
      filename: finalFilename
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
