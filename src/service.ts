import node from "@prisma/composer/node";
import { bucket, compute, rawPostgres } from "@prisma/composer-prisma-cloud";

export default compute({
  name: "web",
  deps: { db: rawPostgres(), store: bucket() },
  build: node({ module: import.meta.url, entry: "../dist/server.mjs" }),
});
