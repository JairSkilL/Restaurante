import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { ensureMesas } from '../utils/mesas';

async function main() {
  await connectDB();
  const created = await ensureMesas();
  console.log(created ? `Se crearon ${created} mesas` : 'Las 16 mesas ya existían');
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
