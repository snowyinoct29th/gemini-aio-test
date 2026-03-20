
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 2000
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const msg = error.message || JSON.stringify(error);
    const isOverloaded = 
        msg.includes('503') || 
        msg.includes('overloaded') || 
        msg.includes('UNAVAILABLE') ||
        error.code === 503 ||
        error.status === 503;

    if (retries > 0 && isOverloaded) {
      console.warn(`API Overloaded (503). Retrying in ${delay}ms... (${retries} attempts left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return retryWithBackoff(fn, retries - 1, delay * 2);
    }
    throw error;
  }
}
