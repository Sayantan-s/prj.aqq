/** Splits "Maya Chen (Founder)" into its parts. */
export function parseContact(contactName: string) {
  const [, name, role] = /^(.*?)(?: \((.*)\))?$/.exec(contactName) ?? [];
  const person = name || contactName;
  const words = person.replace(/^Dr\. /, "").split(" ");
  return {
    name: person,
    role,
    // "Dr. Kim", but "Maya".
    greeting: person.startsWith("Dr. ") ? `Dr. ${words.at(-1)}` : words[0],
    initials: words
      .map((word) => word[0])
      .join("")
      .slice(0, 2),
  };
}
