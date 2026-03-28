/**
 * Splits a lyric line into individual words, handling punctuation and special characters.
 */
export const tokenizeLyrics = (text: string) => {
    // Regex to match words and keep punctuation attached or separate based on preference
    // Here we'll just split by spaces for simplicity in tapping, but filter empty results
    return text.split(/\s+/).filter(word => word.length > 0);
};

/**
 * Strips punctuation for dictionary lookups
 */
export const cleanWord = (word: string) => {
    if (!word) return "";
    return word
        .normalize('NFD') // Split characters into base + diacritic
        .replace(/[\u0300-\u036f]/g, "") // Remove diacritics
        .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()¡!¿?]/g, "") // Remove punctuation
        .toLowerCase()
        .trim();
};
