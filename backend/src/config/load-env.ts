import { config } from "dotenv";
import { fileURLToPath } from "node:url";

// Resolve files from the backend package rather than process.cwd(). This keeps
// direct commands such as `node backend/dist/main.js` and workspace scripts
// consistent. Existing process environment variables always take precedence.
const backendEnv = fileURLToPath(new URL("../../.env", import.meta.url));
const workspaceEnv = fileURLToPath(new URL("../../../.env", import.meta.url));

config({ path: backendEnv });
config({ path: workspaceEnv });
