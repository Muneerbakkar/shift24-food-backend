import 'dotenv/config';
import mongoose from 'mongoose';

// Monthly cards were saved with the one-day slot rates (₹149, ₹249, ...)
// instead of the totals for the whole card. That made a 26-day monthly plan
// display ₹149. This one-time repair rewrites the monthly slot prices and the
// 3-meal monthly price from the plan's own daily rates.
const PLAN_IDS = ['1-weight-loss', 'weight-gain', 'weight-balance'];
const ARCHIVE_REASON = 'Monthly card pricing corrected from daily slot rates';

type DurationOption = Record<string, any>;
type PlanRow = Record<string, any>;

const slotKeys = [
  'breakfast',
  'lunch',
  'dinner',
  'breakfast-lunch',
  'lunch-dinner',
  'breakfast-dinner'
] as const;

const findMonthly = (options: DurationOption[]) =>
  options.find(o => String(o.id).toLowerCase() === '30-day')
  || options.find(o => Number(o.days) > 7 && /month/i.test(String(o.title || '')));

const findOneDay = (options: DurationOption[]) =>
  options.find(o => Number(o.days) === 1)
  || options.find(o => String(o.id).toLowerCase() === '1-day');

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');

  const plans = db.collection('plans');
  const archive = db.collection('plans_archive');

  for (const planId of PLAN_IDS) {
    const plan = (await plans.findOne({ planId })) as PlanRow | null;
    if (!plan) {
      console.log(`${planId}: plan not found, skipped`);
      continue;
    }

    const options: DurationOption[] = Array.isArray(plan.durationOptions) ? plan.durationOptions : [];
    const oneDay = findOneDay(options);
    const monthly = findMonthly(options);

    if (!oneDay?.slotPrices || !monthly?.slotPrices) {
      console.log(`${planId}: no monthly slot prices, skipped`);
      continue;
    }

    const days = Number(monthly.days) || 26;
    const discount = Number(monthly.discount) || 0;
    const dailySlots = oneDay.slotPrices;
    const missing = slotKeys.filter(key => !Number(dailySlots[key]));
    if (missing.length > 0) {
      console.log(`${planId}: missing daily slot prices (${missing.join(', ')}), skipped`);
      continue;
    }

    const slotTotals = Object.fromEntries(
      slotKeys.map(key => [
        key,
        Math.round(Number(dailySlots[key]) * days * (1 - discount / 100))
      ])
    );

    // A 3-meal day is the sum of the three single-slot daily rates. This is
    // also how the weekly card's 3-meal price is calculated.
    const threeMealPerDay =
      Number(dailySlots.breakfast) + Number(dailySlots.lunch) + Number(dailySlots.dinner);
    const threeMealTotal = Math.round(threeMealPerDay * days * (1 - discount / 100));

    const before = {
      days,
      price: monthly.price,
      customPrice: monthly.customPrice,
      price3: monthly.prices?.['3'],
      slotPrices: { ...monthly.slotPrices }
    };

    const updatedOptions = options.map(option => {
      if (option !== monthly) return option;
      return {
        ...option,
        price: threeMealTotal,
        customPrice: threeMealTotal,
        prices: { ...(option.prices || {}), '3': threeMealTotal },
        slotPrices: slotTotals
      };
    });

    await archive.insertOne({
      planId,
      archivedAt: new Date(),
      archivedReason: ARCHIVE_REASON,
      snapshot: plan
    });

    await plans.updateOne(
      { _id: plan._id },
      { $set: { durationOptions: updatedOptions, updatedAt: new Date() } }
    );

    const after = {
      days,
      price: threeMealTotal,
      customPrice: threeMealTotal,
      price3: threeMealTotal,
      slotPrices: slotTotals
    };

    console.log(`${planId}: monthly card corrected`);
    console.log('  before:', JSON.stringify(before));
    console.log('  after: ', JSON.stringify(after));

    if (threeMealTotal <= Number(slotTotals.lunch) || threeMealTotal <= Number(slotTotals.dinner)) {
      throw new Error(`${planId}: 3-meal monthly total is not greater than a single-slot total`);
    }
    if (threeMealTotal !== Number(slotTotals.breakfast) + Number(slotTotals.lunch) + Number(slotTotals.dinner)) {
      throw new Error(`${planId}: 3-meal monthly total does not equal the sum of the slot totals`);
    }
  }

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error('Monthly pricing repair failed:', error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
