import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { products } from '../public/catalog.js';

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const client = new MongoClient(
  process.env.CONNECT_DB || 'mongodb://127.0.0.1:27017/urban_sole',
  { serverSelectionTimeoutMS: 3000 },
);

try {
  const syncAvailability = process.argv.includes('--sync-availability');
  const result = await client.db().collection('storefront_products').bulkWrite(
    products.map(({ sizes, sizeUnit, soldOut, ...product }) => {
      const availability = { sizes, sizeUnit, soldOut };
      return {
        updateOne: {
          filter: { _id: product.id },
          update: syncAvailability
            ? { $setOnInsert: product, $set: availability }
            : { $setOnInsert: { ...product, ...availability } },
          upsert: true,
        },
      };
    }),
  );
  console.log(`Added ${result.upsertedCount} catalog products. Updated ${result.modifiedCount} existing products.`);
} catch {
  console.error('Could not seed the catalog. Check that MongoDB is available and CONNECT_DB is correct.');
  process.exitCode = 1;
} finally {
  await client.close();
}
