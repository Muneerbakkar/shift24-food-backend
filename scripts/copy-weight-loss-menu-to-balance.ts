import 'dotenv/config';
import mongoose from 'mongoose';
import { isDeepStrictEqual } from 'node:util';

// Make Weight Balance serve the same dishes as Weight Loss. The rows are copied
// into the target plan rather than shared, so the two plans stay independently
// editable. The current Weight Balance menu is archived before replacement.
const SOURCE_PLAN_ID = '1-weight-loss';
const TARGET_PLAN_ID = 'weight-balance';
const ARCHIVE_REASON = 'Replaced by a copy of the Weight Loss menu';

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

const copyForPlan = (rows: MenuRow[], planId: string): MenuRow[] => {
  return rows.map(row => {
    const { _id, createdAt, updatedAt, __v, archivedAt, archivedReason, ...rest } = row;
    return {
      ...rest,
      planId,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  });
};

const contentOf = (row: MenuRow) => {
  const { _id, planId, createdAt, updatedAt, __v, archivedAt, archivedReason, ...rest } = row;
  return rest;
};

async function restore(active: any, targetPlanId: string, previousRows: MenuRow[]) {
  await active.deleteMany({ planId: targetPlanId });
  if (previousRows.length > 0) {
    await active.insertMany(previousRows);
  }
}

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');

  const active = db.collection('menuitems');
  const archive = db.collection('menuitems_archive');

  const sourceRows = uniqueBySlot(await active.find({ planId: SOURCE_PLAN_ID }).toArray());
  if (sourceRows.length === 0) {
    throw new Error(`No dishes found for ${SOURCE_PLAN_ID}`);
  }

  const previousTargetRows = await active.find({ planId: TARGET_PLAN_ID }).toArray();

  // Keep the outgoing menu recoverable.
  if (previousTargetRows.length > 0) {
    const archivedAt = new Date();
    await archive.bulkWrite(
      previousTargetRows.map(row => ({
        replaceOne: {
          filter: { _id: row._id },
          replacement: { ...row, archivedAt, archivedReason: ARCHIVE_REASON },
          upsert: true
        }
      }))
    );
    console.log(`Archived ${previousTargetRows.length} existing ${TARGET_PLAN_ID} dish(es)`);
  }

  const copies = copyForPlan(sourceRows, TARGET_PLAN_ID);

  await active.deleteMany({ planId: TARGET_PLAN_ID });

  try {
    await active.insertMany(copies, { ordered: true });

    const savedRows = await active.find({ planId: TARGET_PLAN_ID }).toArray();
    const sourceBySlot = new Map(sourceRows.map(row => [slotKey(row), row]));
    const savedBySlot = new Map(savedRows.map(row => [slotKey(row), row]));

    if (sourceBySlot.size !== savedBySlot.size) {
      throw new Error(
        `Slot count mismatch: ${SOURCE_PLAN_ID} has ${sourceBySlot.size}, ${TARGET_PLAN_ID} has ${savedBySlot.size}`
      );
    }

    const mismatches: string[] = [];
    for (const [key, sourceRow] of sourceBySlot) {
      const savedRow = savedBySlot.get(key);
      if (!savedRow) {
        mismatches.push(`${key}: missing`);
        continue;
      }
      if (!isDeepStrictEqual(contentOf(sourceRow), contentOf(savedRow))) {
        mismatches.push(`${key}: content differs`);
      }
    }

    if (mismatches.length > 0) {
      throw new Error(`Copy verification failed:\n${mismatches.join('\n')}`);
    }

    const sample = savedBySlot.get('3-dinner');
    console.log(`Copied ${copies.length} dish(es) from ${SOURCE_PLAN_ID} to ${TARGET_PLAN_ID}`);
    console.log(`Verified all ${sourceBySlot.size} day/slot dishes match`);
    console.log(`Day 3 dinner: ${sample?.name} (${sample?.calories})`);
  } catch (error) {
    console.error('Copy failed, restoring the previous target menu');
    await restore(active, TARGET_PLAN_ID, previousTargetRows);
    throw error;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error('Menu copy failed:', error);
  process.exit(1);
});
