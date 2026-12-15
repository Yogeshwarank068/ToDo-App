import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.DB_SSL === "true" ||
    (process.env.NODE_ENV === "production" && process.env.DB_SSL !== "false")
      ? { rejectUnauthorized: false }
      : false,
});

export default pool;
