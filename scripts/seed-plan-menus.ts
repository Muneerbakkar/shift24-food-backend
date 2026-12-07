import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Plan } from '../models/Plan';
import { MenuItem } from '../models/MenuItem';

dotenv.config();

const ORPHAN_PLAN_ID = 'healthy-food-2437';
const BALANCE_PLAN_ID = 'weight-balance';

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=80&w=800`;

const IMAGES = {
  omelette: img('photo-1510693206972-df098062cb71'),
  pancakes: img('photo-1506084868230-bb9d95c24759'),
  oatmeal: img('photo-1517673400267-0251440c45dc'),
  yogurt: img('photo-1488477181946-6428a0291777'),
  avocadoToast: img('photo-1588137378633-dea1336ce1e2'),
  salad: img('photo-1512621776951-a57141f2eefd'),
  bowl: img('photo-1546069901-ba9599a7e63c'),
  meatballs: img('photo-1529042410759-befb1204b468'),
  salmon: img('photo-1467003909585-2f8a72700288'),
  cod: img('photo-1519708227418-c8fd9a32b7a2'),
  steak: img('photo-1544025162-8111f4a7a0a0'),
  healthyBowl: img('photo-1494597564530-871f2b93ac55')
};

type MealType = 'breakfast' | 'lunch' | 'dinner';

type SeedDish = {
  day: number;
  mealType: MealType;
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  description: string;
  benefits: string[];
  image: string;
};

const lossBenefits = ['Calorie Controlled', 'High Protein', 'Freshly Prepared'];
const gainBenefits = ['Calorie Surplus', 'Muscle Building', 'Freshly Prepared'];

const WEIGHT_LOSS_MENU: SeedDish[] = [
  { day: 1, mealType: 'breakfast', name: 'Spinach & Mushroom Egg White Omelette', calories: '320 kcal', protein: '28 g', carbs: '30 g', fat: '10 g', fiber: '6 g', description: 'Fluffy egg whites folded with spinach, mushrooms and herbs, served with a slice of multigrain toast.', benefits: lossBenefits, image: IMAGES.omelette },
  { day: 1, mealType: 'lunch', name: 'Grilled Lemon Chicken & Quinoa Power Salad', calories: '430 kcal', protein: '38 g', carbs: '35 g', fat: '14 g', fiber: '8 g', description: 'Lemon-herb grilled chicken over quinoa, cucumber, tomato and leafy greens with a light vinaigrette.', benefits: lossBenefits, image: IMAGES.salad },
  { day: 1, mealType: 'dinner', name: 'Pan-Seared Cod with Broccoli & Cauliflower Mash', calories: '390 kcal', protein: '36 g', carbs: '24 g', fat: '16 g', fiber: '7 g', description: 'Wild cod seared with garlic, steamed broccoli and creamy cauliflower mash.', benefits: lossBenefits, image: IMAGES.cod },

  { day: 2, mealType: 'breakfast', name: 'Greek Yogurt, Chia & Berry Parfait', calories: '290 kcal', protein: '24 g', carbs: '28 g', fat: '8 g', fiber: '7 g', description: 'Thick Greek yogurt layered with chia seeds, raspberries and a little toasted oats.', benefits: lossBenefits, image: IMAGES.yogurt },
  { day: 2, mealType: 'lunch', name: 'Zucchini Noodle Turkey Bolognese', calories: '400 kcal', protein: '36 g', carbs: '28 g', fat: '16 g', fiber: '6 g', description: 'Lean ground turkey simmered in tomato basil sauce and served over spiralized zucchini.', benefits: lossBenefits, image: IMAGES.meatballs },
  { day: 2, mealType: 'dinner', name: 'Baked Salmon with Asparagus & Lemon', calories: '410 kcal', protein: '34 g', carbs: '12 g', fat: '24 g', fiber: '5 g', description: 'Oven-baked salmon fillet with asparagus spears, lemon and cracked black pepper.', benefits: lossBenefits, image: IMAGES.salmon },

  { day: 3, mealType: 'breakfast', name: 'Masala Veggie & Paneer Scramble with Roti', calories: '340 kcal', protein: '26 g', carbs: '30 g', fat: '12 g', fiber: '6 g', description: 'Spiced paneer and vegetable scramble with one whole-wheat roti.', benefits: lossBenefits, image: IMAGES.omelette },
  { day: 3, mealType: 'lunch', name: 'Grilled Chicken & Chickpea Buddha Bowl', calories: '450 kcal', protein: '40 g', carbs: '42 g', fat: '12 g', fiber: '10 g', description: 'Grilled chicken, roasted chickpeas, greens and a tahini-lemon drizzle.', benefits: lossBenefits, image: IMAGES.bowl },
  { day: 3, mealType: 'dinner', name: 'Stir-Fried Tofu, Bok Choy & Brown Rice', calories: '380 kcal', protein: '28 g', carbs: '40 g', fat: '12 g', fiber: '6 g', description: 'Crispy tofu and bok choy tossed in a ginger-soy glaze with brown rice.', benefits: lossBenefits, image: IMAGES.healthyBowl },

  { day: 4, mealType: 'breakfast', name: 'Overnight Oats with Almond Milk, Apple & Cinnamon', calories: '310 kcal', protein: '14 g', carbs: '48 g', fat: '8 g', fiber: '7 g', description: 'Rolled oats soaked overnight in almond milk with apple, cinnamon and chia.', benefits: lossBenefits, image: IMAGES.oatmeal },
  { day: 4, mealType: 'lunch', name: 'Tandoori Fish Tikka with Cucumber Mint Salad', calories: '390 kcal', protein: '42 g', carbs: '18 g', fat: '16 g', fiber: '4 g', description: 'Yogurt-marinated fish tikka grilled in the tandoor style, with a cooling cucumber mint salad.', benefits: lossBenefits, image: IMAGES.salmon },
  { day: 4, mealType: 'dinner', name: 'Chicken & Vegetable Clear Soup with Grilled Paneer', calories: '370 kcal', protein: '38 g', carbs: '16 g', fat: '18 g', fiber: '4 g', description: 'Light chicken and vegetable broth with grilled paneer cubes and fresh herbs.', benefits: lossBenefits, image: IMAGES.bowl },

  { day: 5, mealType: 'breakfast', name: 'Two-Egg Shakshuka with Whole-Grain Toast', calories: '350 kcal', protein: '22 g', carbs: '32 g', fat: '16 g', fiber: '6 g', description: 'Eggs poached in a spiced tomato and pepper sauce, served with whole-grain toast.', benefits: lossBenefits, image: IMAGES.omelette },
  { day: 5, mealType: 'lunch', name: 'Thai-Style Chicken Lettuce Wraps', calories: '410 kcal', protein: '38 g', carbs: '26 g', fat: '18 g', fiber: '5 g', description: 'Minced chicken with lime, chilli and herbs, wrapped in crisp lettuce leaves.', benefits: lossBenefits, image: IMAGES.bowl },
  { day: 5, mealType: 'dinner', name: 'Grilled Prawns with Quinoa & Roasted Peppers', calories: '380 kcal', protein: '34 g', carbs: '36 g', fat: '10 g', fiber: '6 g', description: 'Garlic grilled prawns with fluffy quinoa and roasted bell peppers.', benefits: lossBenefits, image: IMAGES.salmon },

  { day: 6, mealType: 'breakfast', name: 'Protein Smoothie Bowl with Banana, Spinach & Whey', calories: '300 kcal', protein: '28 g', carbs: '34 g', fat: '6 g', fiber: '5 g', description: 'Banana, spinach and whey blended thick and topped with seeds and berries.', benefits: lossBenefits, image: IMAGES.yogurt },
  { day: 6, mealType: 'lunch', name: 'Mediterranean Grilled Chicken & Hummus Plate', calories: '440 kcal', protein: '40 g', carbs: '34 g', fat: '18 g', fiber: '8 g', description: 'Grilled chicken with creamy hummus, cucumber, olives and warm whole-wheat pita.', benefits: lossBenefits, image: IMAGES.salad },
  { day: 6, mealType: 'dinner', name: 'Baked Basa with Stir-Fried Greens & Millet', calories: '390 kcal', protein: '36 g', carbs: '30 g', fat: '14 g', fiber: '6 g', description: 'Baked basa fillet with garlic greens and a warm millet pilaf.', benefits: lossBenefits, image: IMAGES.cod }
];

const WEIGHT_GAIN_MENU: SeedDish[] = [
  { day: 1, mealType: 'breakfast', name: 'Peanut Butter Banana Protein Pancakes with Honey', calories: '680 kcal', protein: '42 g', carbs: '78 g', fat: '22 g', fiber: '6 g', description: 'Oat and whey pancakes stacked with banana, natural peanut butter and a honey drizzle.', benefits: gainBenefits, image: IMAGES.pancakes },
  { day: 1, mealType: 'lunch', name: 'Double Chicken & Brown Rice Burrito Bowl', calories: '820 kcal', protein: '58 g', carbs: '85 g', fat: '24 g', fiber: '10 g', description: 'Double portion of grilled chicken with brown rice, black beans, corn, salsa and avocado.', benefits: gainBenefits, image: IMAGES.bowl },
  { day: 1, mealType: 'dinner', name: 'Creamy Garlic Butter Salmon with Jasmine Rice', calories: '760 kcal', protein: '48 g', carbs: '68 g', fat: '30 g', fiber: '5 g', description: 'Wild salmon in a garlic butter sauce with fluffy jasmine rice and sautéed spinach.', benefits: gainBenefits, image: IMAGES.salmon },

  { day: 2, mealType: 'breakfast', name: 'Egg & Avocado Loaded Power Bagel with Cheese', calories: '620 kcal', protein: '36 g', carbs: '58 g', fat: '28 g', fiber: '7 g', description: 'Toasted multigrain bagel with eggs, melted cheddar, avocado and tomato.', benefits: gainBenefits, image: IMAGES.avocadoToast },
  { day: 2, mealType: 'lunch', name: 'Beef Steak & Sweet Potato Mash Bowl', calories: '850 kcal', protein: '60 g', carbs: '72 g', fat: '30 g', fiber: '9 g', description: 'Grass-fed beef steak with roasted sweet potato mash, green beans and pepper sauce.', benefits: gainBenefits, image: IMAGES.steak },
  { day: 2, mealType: 'dinner', name: 'Chicken Alfredo Whole-Wheat Pasta with Broccoli', calories: '780 kcal', protein: '52 g', carbs: '80 g', fat: '26 g', fiber: '8 g', description: 'Whole-wheat pasta tossed in a light parmesan cream sauce with grilled chicken and broccoli.', benefits: gainBenefits, image: IMAGES.bowl },

  { day: 3, mealType: 'breakfast', name: 'Masala Omelette with Cheese & Butter Toast', calories: '650 kcal', protein: '38 g', carbs: '42 g', fat: '34 g', fiber: '4 g', description: 'Three-egg masala omelette with melted cheese and buttered whole-wheat toast.', benefits: gainBenefits, image: IMAGES.omelette },
  { day: 3, mealType: 'lunch', name: 'Mutton Keema with Peas & Jeera Rice', calories: '840 kcal', protein: '54 g', carbs: '78 g', fat: '32 g', fiber: '8 g', description: 'Slow-cooked mutton keema with green peas, served with fragrant jeera rice.', benefits: gainBenefits, image: IMAGES.steak },
  { day: 3, mealType: 'dinner', name: 'Grilled Chicken Thighs with Paneer, Quinoa & Avocado', calories: '790 kcal', protein: '58 g', carbs: '60 g', fat: '32 g', fiber: '10 g', description: 'Juicy chicken thighs with grilled paneer, quinoa and sliced avocado.', benefits: gainBenefits, image: IMAGES.bowl },

  { day: 4, mealType: 'breakfast', name: 'Overnight Oats with Peanut Butter, Whey & Banana', calories: '660 kcal', protein: '40 g', carbs: '72 g', fat: '24 g', fiber: '8 g', description: 'Rolled oats soaked with whey, peanut butter, banana and a splash of milk.', benefits: gainBenefits, image: IMAGES.oatmeal },
  { day: 4, mealType: 'lunch', name: 'Tandoori Chicken with Butter Naan & Dal Makhani', calories: '860 kcal', protein: '56 g', carbs: '82 g', fat: '30 g', fiber: '12 g', description: 'Char-grilled tandoori chicken with butter naan and creamy dal makhani.', benefits: gainBenefits, image: IMAGES.bowl },
  { day: 4, mealType: 'dinner', name: 'Baked Salmon with Sweet Potato & Creamed Spinach', calories: '750 kcal', protein: '50 g', carbs: '60 g', fat: '30 g', fiber: '8 g', description: 'Baked salmon with roasted sweet potato and creamed spinach.', benefits: gainBenefits, image: IMAGES.salmon },

  { day: 5, mealType: 'breakfast', name: 'Protein French Toast with Berries & Greek Yogurt', calories: '640 kcal', protein: '42 g', carbs: '62 g', fat: '24 g', fiber: '5 g', description: 'Whole-grain French toast with whey batter, berries and Greek yogurt.', benefits: gainBenefits, image: IMAGES.pancakes },
  { day: 5, mealType: 'lunch', name: 'Lamb & Chickpea Curry with Basmati Rice', calories: '830 kcal', protein: '54 g', carbs: '80 g', fat: '30 g', fiber: '10 g', description: 'Tender lamb and chickpea curry with steamed basmati rice.', benefits: gainBenefits, image: IMAGES.bowl },
  { day: 5, mealType: 'dinner', name: 'Chicken & Paneer Stir-Fry with Egg Fried Rice', calories: '780 kcal', protein: '56 g', carbs: '74 g', fat: '26 g', fiber: '6 g', description: 'Chicken and paneer stir-fried with vegetables and egg fried rice.', benefits: gainBenefits, image: IMAGES.healthyBowl },

  { day: 6, mealType: 'breakfast', name: 'Three-Egg Cheese & Veggie Wrap with Avocado', calories: '600 kcal', protein: '38 g', carbs: '48 g', fat: '30 g', fiber: '7 g', description: 'Three eggs, cheese and crunchy vegetables wrapped in a whole-wheat tortilla with avocado.', benefits: gainBenefits, image: IMAGES.avocadoToast },
  { day: 6, mealType: 'lunch', name: 'Grilled Steak with Roasted Potatoes & Garlic Butter', calories: '870 kcal', protein: '62 g', carbs: '70 g', fat: '34 g', fiber: '8 g', description: 'Grilled steak with roasted potatoes, garlic butter and a fresh green salad.', benefits: gainBenefits, image: IMAGES.steak },
  { day: 6, mealType: 'dinner', name: 'Creamy Chicken & Mushroom Risotto with Parmesan', calories: '760 kcal', protein: '50 g', carbs: '72 g', fat: '28 g', fiber: '5 g', description: 'Slow-cooked arborio rice with chicken, mushrooms and parmesan.', benefits: gainBenefits, image: IMAGES.bowl }
];

const MENUS: Record<string, SeedDish[]> = {
  '1-weight-loss': WEIGHT_LOSS_MENU,
  'weight-gain': WEIGHT_GAIN_MENU
};

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Add it to backend/.env before running this script.');
  }

  await mongoose.connect(uri);
  console.log('[plan-menu-seed] Connected.');

  const requiredPlanIds = ['1-weight-loss', 'weight-gain', BALANCE_PLAN_ID];
  const existingPlans = await Plan.find({ planId: { $in: requiredPlanIds } }).lean();
  const existingPlanIds = new Set(existingPlans.map(p => p.planId));
  const missing = requiredPlanIds.filter(id => !existingPlanIds.has(id));
  if (missing.length > 0) {
    throw new Error(`These plans do not exist: ${missing.join(', ')}. Create them before seeding menus.`);
  }

  // The 18 curated dishes used to sit under an id no plan owned. Their macros
  // match the Weight Balance target, so adopt them there instead of deleting
  // the admin's work. Only do this when that plan has no dishes yet.
  const balanceCount = await MenuItem.countDocuments({ planId: BALANCE_PLAN_ID });
  if (balanceCount === 0) {
    const orphanCount = await MenuItem.countDocuments({ planId: ORPHAN_PLAN_ID });
    if (orphanCount > 0) {
      const moved = await MenuItem.updateMany(
        { planId: ORPHAN_PLAN_ID },
        { $set: { planId: BALANCE_PLAN_ID } }
      );
      console.log(`[plan-menu-seed] Moved ${moved.modifiedCount} orphaned dish(es) to ${BALANCE_PLAN_ID}.`);
    }
  } else {
    console.log(`[plan-menu-seed] ${BALANCE_PLAN_ID} already has ${balanceCount} dish(es); leaving orphaned dishes untouched.`);
  }

  let inserted = 0;
  for (const [planId, dishes] of Object.entries(MENUS)) {
    for (const dish of dishes) {
      // planId/day/mealType come from the equality query, so they are not
      // repeated inside $setOnInsert (MongoDB rejects that path conflict).
      const { day, mealType, ...details } = dish;
      const result = await MenuItem.updateOne(
        { planId, day, mealType },
        {
          $setOnInsert: {
            ...details,
            images: [],
            microNutrients: [],
            ingredients: []
          }
        },
        { upsert: true }
      );
      if (result.upsertedCount > 0) inserted += 1;
    }
  }

  console.log(`[plan-menu-seed] Added ${inserted} new dish(es) across ${Object.keys(MENUS).length} plan(s).`);
  console.log('[plan-menu-seed] Existing dishes were left untouched.');
  await mongoose.disconnect();
}

main().catch(async error => {
  console.error('[plan-menu-seed] Failed:', error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
