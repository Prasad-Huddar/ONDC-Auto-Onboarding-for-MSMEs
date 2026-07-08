export function classifyProductFromFilename(name: string): { label: string; score: number } {
  const t = name.toLowerCase();
  const rules: [RegExp, string][] = [
    [/shirt|tshirt|tee/, "Apparel.Shirt"],
    [/shoe|sneaker|boot/, "Apparel.Shoes"],
    [/masala|spice|tea|rice/, "Grocery.Food"],
    [/phone|laptop|tablet|camera/, "Electronics.Device"],
    [/soap|shampoo|cream/, "PersonalCare"],
  ];
  for (const [re, label] of rules) if (re.test(t)) return { label, score: 0.92 };
  return { label: "General.Misc", score: 0.55 };
}
