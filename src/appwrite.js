import {
  Client,
  TablesDB,
  Storage,
  Account,
  Functions,
  ID
} from "appwrite";

// Appwrite Client
const client = new Client()
  .setEndpoint("https://sgp.cloud.appwrite.io/v1")
  .setProject("6b2428b900236e777976");

// Appwrite Services
export const tablesDB = new TablesDB(client);
export const storage = new Storage(client);
export const account = new Account(client);
export const functions = new Functions(client);

// Export ID
export { ID };

// Database Details
export const DATABASE_ID = "6b2428f800207ee40b0d";
export const TABLE_ID = "6b242a8d003908913967";
export const BUCKET_ID = "6b24441f001fd6dc74a3";

// Admin Function
export const FUNCTION_ID = "6b24ddee0022b80d4955";