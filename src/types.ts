export type Macros = { calories: number; protein: number; carbs: number; fat: number }
export type Targets = Macros

export type Source = { name: string; url: string }

export type MealItem = { name: string; grams: number; confidence: string }

export type Meal = {
  id: string
  date: string
  createdAt: string
  mealName: string
  description?: string
  imageDataUrl?: string
  macros: Macros
  items: MealItem[]
  confidence: 'exact' | 'estimated'
  notes?: string
  sources: Source[]
}

export type Suggestion = { name: string; description: string; macros: Macros }

export type Sex = 'female' | 'male'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very-active'
export type Goal = 'lose' | 'maintain' | 'gain'

export type Profile = {
  sex: Sex
  age: number
  height: number
  weight: number
  activity: ActivityLevel
  goal: Goal
}

/** date (YYYY-MM-DD) -> içilen bardak sayısı (1 bardak = 250 ml) */
export type WaterLog = Record<string, number>
