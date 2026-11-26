// "Giorgi Beridze" -> "GB". An email falls back to its first two parts.
export function initialsOf(name) {
    return name
        .split(/[\s@.]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("")
}