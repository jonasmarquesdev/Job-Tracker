import "server-only";
import path from "node:path";

/** PDFs ficam fora de /public e são servidos por /api/resumes/[id]/file. */
export const RESUME_DIR = path.join(process.cwd(), "storage", "resumes");
