import "dotenv/config";
import { setupDatabase } from "@/lib/db/setup";

setupDatabase({ reseedNetwork: process.argv.includes("--reseed") })
  .then((log) => {
    console.log(log.join("\n"));
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
