/**
 * Utility functions for client-side visual recognition.
 * Resizes camera frame to 16x16 to extract a 768-dimensional RGB vector
 * and computes Manhattan distance for instant similarity classification.
 */

export function getRGBVector(videoElement) {
  if (!videoElement) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    
    // Draw and resize the video frame to 16x16
    ctx.drawImage(videoElement, 0, 0, 16, 16);
    
    // Extract pixel data (RGBA)
    const imgData = ctx.getImageData(0, 0, 16, 16).data;
    
    const vector = [];
    for (let i = 0; i < imgData.length; i += 4) {
      // Push R, G, B values (ignore Alpha since it is constant 255)
      vector.push(imgData[i], imgData[i+1], imgData[i+2]);
    }
    return vector;
  } catch (error) {
    console.error('Error generating RGB vector:', error);
    return null;
  }
}

export function findMatches(currentVector, products, minConfidence = 45) {
  if (!currentVector || currentVector.length === 0 || !products || products.length === 0) {
    return [];
  }
  
  const matches = [];
  
  for (const product of products) {
    if (!product.visualData || product.visualData.length === 0) continue;
    
    let bestSampleConfidence = 0;
    
    for (const sampleVector of product.visualData) {
      if (!sampleVector || sampleVector.length !== 768) continue;
      
      let distance = 0;
      for (let i = 0; i < 768; i++) {
        distance += Math.abs(currentVector[i] - sampleVector[i]);
      }
      
      const avgDiff = distance / 768;
      
      // Calculate confidence percentage
      // If avgDiff is 0 -> 100% confidence
      // If avgDiff is 40 -> 60% confidence
      // Tuning multiplier 1.4 to make matching sharper and reward exact matches
      const confidence = Math.max(0, Math.min(100, Math.round(100 - avgDiff * 1.4)));
      
      if (confidence > bestSampleConfidence) {
        bestSampleConfidence = confidence;
      }
    }
    
    if (bestSampleConfidence >= minConfidence) {
      matches.push({
        product,
        confidence: bestSampleConfidence
      });
    }
  }
  
  // Sort by confidence descending
  return matches.sort((a, b) => b.confidence - a.confidence);
}
