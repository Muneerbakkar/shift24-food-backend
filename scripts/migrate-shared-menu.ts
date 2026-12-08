import 'dotenv/config';
import mongoose from 'mongoose';

// One-time consolidation: every plan now serves the same menu. The newest set
// (the 17 Weight Loss dishes) becomes the shared catalog; the older Weight
// Balance rows are archived first, with its missing Day 6 breakfast copied in
// so the shared menu still covers a complete six-day cycle.
const SHARED_MENU_PLAN_ID = 'shared';
const SOURCE_PLAN_ID = '1-weight-loss';
const OLD_PLAN_ID = 'weight-balance';

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');

  const active = db.collection('menuitems');
  const archive = db.collection('menuitems_archive');

  const sourceRows = await active.find({ planId: SOURCE_PLAN_ID }).toArray();
  const oldRows = await active.find({ planId: OLD_PLAN_ID }).toArray();
  const otherRows = await active.find({
    planId: { $nin: [SHARED_MENU_PLAN_ID, SOURCE_PLAN_ID, OLD_PLAN_ID] }
  }).toArray();

  // Keep a recoverable copy of every legacy row that is being retired.
  const retired = [...oldRows, ...otherRows];
  if (retired.length > 0) {
    await archive.insertMany(
      retired.map(row => ({
        ...row,
        archivedAt: new Date(),
        archivedReason: 'Consolidated into the one shared menu'
      })),
      { ordered: false }
    );
  }

  // Move the newest menu into the shared catalog. If a shared row already
  // occupies the same day/slot, archive the duplicate instead of overwriting it.
  let moved = 0;
  for (const row of sourceRows) {
    const existing = await active.findOne({
      planId: SHARED_MENU_PLAN_ID,
      day: Number(row.day),
      mealType: row.mealType
    });

    if (existing) {
      await archive.insertOne({
        ...row,
        archivedAt: new Date(),
        archivedReason: 'Duplicate day/slot during shared-menu consolidation'
      });
      await active.deleteOne({ _id: row._id });
    } else {
      await active.updateOne({ _id: row._id }, { $set: { planId: SHARED_MENU_PLAN_ID } });
      moved += 1;
    }
  }

  // Fill the one missing slot (Day 6 breakfast) from the old menu so the shared
  // cycle is complete. The old row itself is still archived with the rest.
  const hasDay6Breakfast = await active.findOne({
    planId: SHARED_MENU_PLAN_ID,
    day: 6,
    mealType: 'breakfast'
  });
  const fallbackBreakfast = oldRows.find(
    row => Number(row.day) === 6 && String(row.mealType).toLowerCase() === 'breakfast'
  );
  if (!hasDay6Breakfast && fallbackBreakfast) {
    const { _id: _ignoredId, ...copy } = fallbackBreakfast as any;
    await active.insertOne({
      ...copy,
      planId: SHARED_MENU_PLAN_ID,
      createdAt: new Date(),
      updatedAt: new Date(),
      __v: 0
    });
  }

  // Remove the retired rows from the live menu collection.
  if (retired.length > 0) {
    await active.deleteMany({ _id: { $in: retired.map(row => row._id) } });
  }

  const sharedCount = await active.countDocuments({ planId: SHARED_MENU_PLAN_ID });
  const archiveCount = await archive.countDocuments({});
  console.log(`Shared menu dishes: ${sharedCount}`);
  console.log(`Moved from ${SOURCE_PLAN_ID}: ${moved}`);
  console.log(`Archived legacy rows: ${retired.length}`);
  console.log(`Archive collection size: ${archiveCount}`);

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error('Shared-menu migration failed:', error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
