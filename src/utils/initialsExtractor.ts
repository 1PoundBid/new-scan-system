export function extractCustomerInitials(username: string): string {
  if (!username || username.trim().length === 0) {
    return 'XX';
  }

  const cleanUsername = username.trim().toLowerCase();

  const numericOnly = /^\d+$/.test(cleanUsername);
  if (numericOnly) {
    return 'U' + cleanUsername.substring(0, 2).toUpperCase();
  }

  const letters = cleanUsername.replace(/[^a-z]/g, '');

  if (letters.length === 0) {
    return 'XX';
  }

  if (letters.length === 1) {
    return letters.toUpperCase() + 'X';
  }

  return letters.substring(0, 2).toUpperCase();
}

export function extractInitialsFromShippingName(shippingName: string): string {
  if (!shippingName || shippingName.trim().length === 0) {
    return 'XX';
  }

  const words = shippingName.trim().split(/\s+/);

  if (words.length === 0) {
    return 'XX';
  }

  if (words.length === 1) {
    const letters = words[0].replace(/[^a-zA-Z]/g, '');
    if (letters.length === 0) return 'XX';
    if (letters.length === 1) return letters.toUpperCase() + 'X';
    return letters.substring(0, 2).toUpperCase();
  }

  const firstInitial = words[0].charAt(0).toUpperCase();
  const lastInitial = words[words.length - 1].charAt(0).toUpperCase();

  return firstInitial + lastInitial;
}

export function sanitizeProductName(productName: string): string {
  if (!productName || productName.trim().length === 0) {
    return 'item';
  }

  const sanitized = productName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '-')
    .substring(0, 30);

  return sanitized || 'item';
}

export function extractFirstWord(productDescription: string): string {
  if (!productDescription || productDescription.trim().length === 0) {
    return 'item';
  }

  const words = productDescription.trim().toLowerCase().split(/\s+/);

  for (const word of words) {
    const cleanWord = word.replace(/[^a-z0-9]/g, '');
    if (cleanWord.length >= 2) {
      return cleanWord.substring(0, 15);
    }
  }

  return 'item';
}

export function generateBuyItNowCode(
  customerUsername: string,
  productDescription: string,
  sequentialNumber: number
): string {
  const initials = extractCustomerInitials(customerUsername);
  const paddedNumber = String(sequentialNumber).padStart(3, '0');

  return `BIN-${initials}-${paddedNumber}`;
}

export function generateEnhancedBuyItNowCode(
  sequentialNumber: number,
  productDescription: string,
  shippingName: string,
  itemDescription?: string
): string {
  const paddedNumber = String(sequentialNumber).padStart(3, '0');
  const initials = extractInitialsFromShippingName(shippingName);

  return `BIN-${initials}-${paddedNumber}`;
}
