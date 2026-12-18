const MAX_PHOTO_DATA_URL_LENGTH = 140_000;

export async function compressGoatPhoto(file: File): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('অনুগ্রহ করে একটি সঠিক ছবি (JPG, PNG বা WebP) নির্বাচন করুন।');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ছবিটি প্রক্রিয়াকরণ করা যায়নি।'));
    el.src = rawDataUrl;
  });

  const renderAt = (maxDim: number, quality: number): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ছবি সংরক্ষণের জন্য ব্রাউজার সহায়তা পাওয়া যায়নি।');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  };

  const attempts: Array<[number, number]> = [
    [640, 0.78],
    [640, 0.65],
    [560, 0.56],
    [480, 0.5],
    [400, 0.45],
  ];

  for (const [maxDim, quality] of attempts) {
    const encoded = renderAt(maxDim, quality);
    if (encoded.length <= MAX_PHOTO_DATA_URL_LENGTH) {
      return encoded;
    }
  }

  throw new Error('ছবিটির আকার অনেক বড়। অনুগ্রহ করে ছোট কোনো ছবি নির্বাচন করুন।');
}
