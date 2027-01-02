// Up to two letters that stand for the person in place of a photo
export function initials(name: string): string {
  const words = name.split(/\s+/).filter(word => /^\p{L}/u.test(word));
  return words
    .slice(0, 2)
    .map(word => [...word][0].toLocaleUpperCase('es'))
    .join('');
}
