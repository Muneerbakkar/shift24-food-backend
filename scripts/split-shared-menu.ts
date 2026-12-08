import 'dotenv/config';
import mongoose from 'mongoose';

// One-time split: the menu was temporarily stored as one shared catalog.
// Each plan now gets its own rows again so the admin can edit them
// independently. Weight Loss and Weight Gain start from the current menu;
// Weight Balance gets its original archived menu back.
const SHARED_PLAN_ID = 'shared';
const WEIGHT_LOSS_PLAN_ID = '1-weight-loss';
const WEIGHT_GAIN_PLAN_ID = 'weight-gain';
const WEIGHT_BALANCE_PLAN_ID = 'weight-balance';

type MenuRow = Record<string, any>;

const slotKey = (row: MenuRow) => `${Number(row.day)}-${String(row.mealType).toLowerCase().trim()}`;

const uniqueBySlot = (rows: MenuRow[]) => {
  const bySlot = new Map<string, MenuRow>();
  for (const row of rows) {
    const key = slotKey(row);
    const existing = bySlot.get(key);
    const rowTime = new Date(row.updatedAt || row.createdAt || 0).getTime();
    const existingTime = existing
      ? new Date(existing.updatedAt || existing.createdAt || 0).getTime()
      : -1;
    if (!existing || rowTime >= existingTime) {
      bySlot.set(key, row);
    }
  }
  return [...bySlot.values()].sort((a, b) => Number(a.day) - Number(b.day));
};

const copyForPlan = (rows: MenuRow[], planId: string) => {
  return rows.map(row => {
    const { _id, archivedAt, archivedReason, ...rest } = row;
    return {
      ...rest,
      planId,
      createdAt: rest.createdAt || new Date(),
      updatedAt: new Date()
    };
  });
};

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');

  const active = db.collection('menuitems');
  const archive = db.collection('menuitems_archive');

  const sharedRows = uniqueBySlot(await active.find({ planId: SHARED_PLAN_ID }).toArray());
  const archivedBalanceRows = uniqueBySlot(
    await archive.find({ planId: WEIGHT_BALANCE_PLAN_ID }).toArray()
  );

  const targets: Array<{ planId: string; source: MenuRow[]; sourceLabel: string }> = [
    {
      planId: WEIGHT_LOSS_PLAN_ID,
      source: sharedRows,
      sourceLabel: 'current shared menu'
    },
    {
      planId: WEIGHT_GAIN_PLAN_ID,
      source: sharedRows,
      sourceLabel: 'current shared menu'
    },
    {
      planId: WEIGHT_BALANCE_PLAN_ID,
      source: archivedBalanceRows.length > 0 ? archivedBalanceRows : sharedRows,
      sourceLabel: archivedBalanceRows.length > 0 ? 'archived Weight Balance menu' : 'current shared menu'
    }
  ];

  for (const target of targets) {
    const existingCount = await active.countDocuments({ planId: target.planId });
    if (existingCount > 0) {
      console.log(`${target.planId}: already has ${existingCount} dish(es), skipped`);
      continue;
    }

    if (target.source.length === 0) {
      console.log(`${target.planId}: no source dishes available, skipped`);
      continue;
    }

    const copies = copyForPlan(target.source, target.planId);
    await active.insertMany(copies);
    console.log(`${target.planId}: inserted ${copies.length} dish(es) from ${target.sourceLabel}`);
  }

  // Only remove the temporary shared catalog after every plan has its own rows.
  const counts = await Promise.all(
    [WEIGHT_LOSS_PLAN_ID, WEIGHT_GAIN_PLAN_ID, WEIGHT_BALANCE_PLAN_ID].map(async planId => ({
      planId,
      count: await active.countDocuments({ planId })
    }))
  );

  const missing = counts.filter(item => item.count === 0);
  if (missing.length > 0) {
    throw new Error(
      `Not deleting the shared menu because these plans have no dishes: ${missing.map(m => m.planId).join(', ')}`
    );
  }

  const deleted = await active.deleteMany({ planId: SHARED_PLAN_ID });
  console.log(`Removed ${deleted.deletedCount} temporary shared dish(es)`);
  console.log('Per-plan menu counts:', JSON.stringify(counts));

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error('Per-plan menu split failed:', error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
