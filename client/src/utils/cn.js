/** Join conditional class names without pulling in another dependency. */
export function cn(...parts) {
  return parts
    .flat(Infinity)
    .filter((part) => typeof part === 'string' && part.trim())
    .join(' ');
}

export default cn;
