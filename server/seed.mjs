import { seedDatabase, DB_PATH } from './db.mjs';

seedDatabase();
console.log(`Database ready at ${DB_PATH}`);
