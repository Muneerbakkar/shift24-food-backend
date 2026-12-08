import mongoose, { Schema, Model } from 'mongoose';

export interface IMicroNutrient {
  name: string;
  amount: string;
}

export interface IIngredientItem {
  name: string;
  quantity: string;
  price: number;
}

export interface IMenuVariant {
  label: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber?: string;
  description?: string;
}

export interface IMenuItem {
  planId: string;
  day: number;
  mealType: 'breakfast' | 'lunch' | 'dinner';
  name: string;
  calories: string;
  description?: string;
  protein?: string;
  carbs?: string;
  fat?: string;
  fiber?: string;
  optionLabel?: string;
  variants?: IMenuVariant[];
  benefits?: string[];
  image?: string;
  images?: string[];
  microNutrients?: IMicroNutrient[];
  ingredients?: IIngredientItem[];
  createdAt?: Date;
  updatedAt?: Date;
}

const MenuItemSchema = new Schema<IMenuItem>({
  planId: { type: String, default: 'balance', required: true, index: true },
  day: { type: Number, required: true, min: 1, max: 365 },
  mealType: { type: String, enum: ['breakfast', 'lunch', 'dinner'], required: true },
  name: { type: String, required: true },
  calories: { type: String, required: true },
  description: { type: String, default: '' },
  protein: { type: String, default: '20g' },
  carbs: { type: String, default: '40g' },
  fat: { type: String, default: '15g' },
  fiber: { type: String, default: '' },
  optionLabel: { type: String, default: '' },
  variants: {
    type: [{
      label: { type: String, required: true },
      calories: { type: String, required: true },
      protein: { type: String, default: '' },
      carbs: { type: String, default: '' },
      fat: { type: String, default: '' },
      fiber: { type: String, default: '' },
      description: { type: String, default: '' }
    }],
    default: []
  },
  benefits: { type: [String], default: [] },
  image: { type: String, default: '' },
  images: { type: [String], default: [] },
  microNutrients: {
    type: [{
      name: { type: String, required: true },
      amount: { type: String, required: true }
    }],
    default: []
  },
  ingredients: {
    type: [{
      name: { type: String, required: true },
      quantity: { type: String, default: '' },
      price: { type: Number, default: 0 }
    }],
    default: []
  }
}, {
  timestamps: true
});

MenuItemSchema.index({ planId: 1, day: 1, mealType: 1 }, { unique: true });

export const MenuItem: Model<IMenuItem> = (mongoose.models.MenuItem as Model<IMenuItem>) || mongoose.model<IMenuItem>('MenuItem', MenuItemSchema);
