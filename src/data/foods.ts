import type { Macros } from "../types";

export const FOOD_CATEGORIES = [
  { key: "meyve", label: "Meyve" },
  { key: "sebze", label: "Sebze" },
  { key: "et-balik", label: "Et ve Balık" },
  { key: "sut", label: "Süt Ürünleri" },
  { key: "tahil", label: "Tahıl ve Ekmek" },
  { key: "baklagil", label: "Baklagil" },
  { key: "kuruyemis", label: "Kuruyemiş" },
  { key: "yemek", label: "Türk Yemekleri" },
  { key: "atistirmalik", label: "Atıştırmalık" },
  { key: "icecek", label: "İçecek" },
  { key: "fast-food", label: "Fast Food" },
] as const;

export type FoodCategory = (typeof FOOD_CATEGORIES)[number]["key"];
export type FoodPortion = { label: string; grams: number };
export type Food = {
  id: string;
  name: string;
  aliases: string[];
  category: FoodCategory;
  per100g: Macros;
  portions: FoodPortion[];
  confidence: "exact" | "estimated";
  source: { name: string; url: string };
};

const USDA = { name: "USDA FoodData Central", url: "https://fdc.nal.usda.gov/" };
const EST = { name: "Tahmini besin değeri", url: "https://fdc.nal.usda.gov/" };
const p = (label: string, grams: number): FoodPortion => ({ label, grams });
const f = (id: string, name: string, aliases: string[], category: FoodCategory, [calories, protein, carbs, fat]: [number, number, number, number], portions: FoodPortion[], estimated = false): Food => ({ id, name, aliases, category, per100g: { calories, protein, carbs, fat }, portions, confidence: estimated ? "estimated" : "exact", source: estimated ? EST : USDA });

export const FOODS: Food[] = [
  // Meyve
  f("apple-100g", "Elma", ["elma", "apple"], "meyve", [52, 0.3, 14, 0.2], [p("1 orta boy", 182)]),
  f("banana-100g", "Muz", ["muz", "banana"], "meyve", [89, 1.1, 23, 0.3], [p("1 orta boy", 118)]),
  f("orange-100g", "Portakal", ["portakal", "orange"], "meyve", [47, 0.9, 12, 0.1], [p("1 orta boy", 131)]),
  f("mandarin-100g", "Mandalina", ["mandalina", "mandarin"], "meyve", [53, 0.8, 13, 0.3], [p("1 orta boy", 88)]),
  f("strawberry-100g", "Çilek", ["cilek", "çilek", "strawberry"], "meyve", [32, 0.7, 7.7, 0.3], [p("1 kase", 150)]),
  f("grape-100g", "Üzüm", ["uzum", "üzüm", "grape"], "meyve", [69, 0.7, 18, 0.2], [p("1 kase", 150)]),
  f("watermelon-100g", "Karpuz", ["karpuz", "watermelon"], "meyve", [30, 0.6, 7.6, 0.2], [p("1 dilim", 280)]),
  f("melon-100g", "Kavun", ["kavun", "melon"], "meyve", [34, 0.8, 8, 0.2], [p("1 dilim", 160)]),
  f("peach-100g", "Şeftali", ["seftali", "şeftali", "peach"], "meyve", [39, 0.9, 9.5, 0.3], [p("1 orta boy", 150)]),
  f("pear-100g", "Armut", ["armut", "pear"], "meyve", [57, 0.4, 15, 0.1], [p("1 orta boy", 178)]),
  f("kiwi-100g", "Kivi", ["kivi", "kiwi"], "meyve", [61, 1.1, 15, 0.5], [p("1 adet", 75)]),
  f("pineapple-100g", "Ananas", ["ananas", "pineapple"], "meyve", [50, 0.5, 13, 0.1], [p("1 dilim", 84)]),
  f("avocado-100g", "Avokado", ["avokado", "avocado"], "meyve", [160, 2, 8.5, 15], [p("1/2 adet", 100), p("1 adet", 200)]),
  f("pomegranate-100g", "Nar", ["nar", "pomegranate"], "meyve", [83, 1.7, 19, 1.2], [p("1 kase", 174)]),
  f("cherry-100g", "Kiraz", ["kiraz", "cherry"], "meyve", [63, 1.1, 16, 0.2], [p("1 kase", 140)]),
  f("apricot-100g", "Kayısı", ["kayisi", "kayısı", "apricot"], "meyve", [48, 1.4, 11, 0.4], [p("1 adet", 35)]),
  f("fig-100g", "İncir", ["incir", "incir", "fig"], "meyve", [74, 0.8, 19, 0.3], [p("1 adet", 50)]),
  f("lemon-100g", "Limon", ["limon", "lemon"], "meyve", [29, 1.1, 9.3, 0.3], [p("1 adet", 60)]),
  // Sebze
  f("tomato-100g", "Domates", ["domates", "tomato"], "sebze", [18, 0.9, 3.9, 0.2], [p("1 orta boy", 123)]),
  f("cucumber-100g", "Salatalık", ["salatalik", "salatalık", "cucumber"], "sebze", [15, 0.7, 3.6, 0.1], [p("1 orta boy", 200)]),
  f("pepper-100g", "Biber", ["biber", "pepper"], "sebze", [31, 1, 6, 0.3], [p("1 orta boy", 120)]),
  f("carrot-100g", "Havuç", ["havuc", "havuç", "carrot"], "sebze", [41, 0.9, 10, 0.2], [p("1 orta boy", 61)]),
  f("broccoli-100g", "Brokoli", ["brokoli", "broccoli"], "sebze", [34, 2.8, 7, 0.4], [p("1 kase", 156)]),
  f("cauliflower-100g", "Karnabahar", ["karnabahar", "cauliflower"], "sebze", [25, 1.9, 5, 0.3], [p("1 kase", 107)]),
  f("spinach-100g", "Ispanak", ["ıspanak", "ispanak", "spinach"], "sebze", [23, 2.9, 3.6, 0.4], [p("1 kase", 180)]),
  f("lettuce-100g", "Marul", ["marul", "lettuce"], "sebze", [15, 1.4, 2.9, 0.2], [p("1 kase", 47)]),
  f("zucchini-100g", "Kabak", ["kabak", "zucchini"], "sebze", [17, 1.2, 3.1, 0.3], [p("1 orta boy", 196)]),
  f("eggplant-100g", "Patlıcan", ["patlican", "patlıcan", "eggplant"], "sebze", [25, 1, 6, 0.2], [p("1 porsiyon", 200)]),
  f("green-beans-100g", "Taze fasulye", ["taze fasulye", "yesil fasulye", "yeşil fasulye"], "sebze", [31, 1.8, 7, 0.1], [p("1 kase", 125)]),
  f("peas-100g", "Bezelye", ["bezelye", "peas"], "sebze", [81, 5.4, 14, 0.4], [p("1 kase", 160)]),
  f("corn-100g", "Mısır", ["misir", "mısır", "corn"], "sebze", [86, 3.3, 19, 1.4], [p("1 koçan", 90)]),
  f("onion-100g", "Soğan", ["sogan", "soğan", "onion"], "sebze", [40, 1.1, 9.3, 0.1], [p("1 orta boy", 110)]),
  f("potato-boiled-100g", "Haşlanmış patates", ["haslanmis patates", "haşlanmış patates", "patates"], "sebze", [77, 2, 17, 0.1], [p("1 orta boy", 173)]),
  f("sweet-potato-100g", "Tatlı patates", ["tatli patates", "tatlı patates"], "sebze", [86, 1.6, 20, 0.1], [p("1 orta boy", 130)]),
  f("mushroom-100g", "Mantar", ["mantar", "mushroom"], "sebze", [22, 3.1, 3.3, 0.3], [p("1 kase", 70)]),
  f("cabbage-100g", "Lahana", ["lahana", "cabbage"], "sebze", [25, 1.3, 5.8, 0.1], [p("1 kase", 150)]),
];
