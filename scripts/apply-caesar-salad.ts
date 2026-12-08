import 'dotenv/config';
import mongoose from 'mongoose';

// One-off content update: Day 3 dinner becomes the Caesar Salad with a real
// Chicken/Paneer option instead of the Alfredo pasta. The pasta photo is
// cleared because it does not show this dish; a real salad photo can be
// uploaded from the admin menu editor afterwards.
const SHARED_MENU_PLAN_ID = 'shared';

const caesarSalad = {
  name: 'Caesar Salad with Chicken or Paneer',
  calories: '452 kcal',
  protein: '38 g',
  carbs: '32 g',
  fat: '18 g',
  fiber: '6 g',
  optionLabel: 'Chicken',
  variants: [
    {
      label: 'Paneer',
      calories: '468 kcal',
      protein: '28 g',
      carbs: '34 g',
      fat: '22 g',
      fiber: '6 g',
      description: ''
    }
  ],
  description:
    'Crisp romaine lettuce tossed with crunchy croutons, cherry tomatoes, black olives and shaved Parmesan cheese, finished with a creamy Greek-yogurt Caesar dressing. Served with your choice of grilled chicken or golden pan-seared paneer.',
  benefits: [
    'High protein',
    'supports muscle growth and recovery',
    'provides sustained energy',
    'rich in calcium',
    'supports bone health',
    'provides essential vitamins and minerals',
    'contains dietary fibre',
    'supports muscle maintenance',
    'balanced macronutrients.'
  ],
  image: '',
  images: [],
  updatedAt: new Date()
};

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');

  const menu = db.collection('menuitems');
  const filter = { planId: SHARED_MENU_PLAN_ID, day: 3, mealType: 'dinner' };
  const existing = await menu.findOne(filter);

  if (!existing) {
    throw new Error('Day 3 dinner was not found in the shared menu');
  }

  await menu.updateOne(filter, { $set: caesarSalad });

  const updated = await menu.findOne(filter);
  console.log(`Updated Day 3 dinner: ${updated?.name}`);
  console.log(`Default ${updated?.optionLabel}: ${updated?.calories} / ${updated?.protein} protein`);
  console.log(`Options: ${[updated?.optionLabel, ...(updated?.variants || []).map((v: any) => v.label)].join(' / ')}`);

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error('Caesar Salad update failed:', error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
