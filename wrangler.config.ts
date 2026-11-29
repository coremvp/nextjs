import { unstable_readConfig } from "wrangler";
import { defineWranglerConfig } from "wrangler/experimental-config";

const config = unstable_readConfig({ config: "wrangler.jsonc" });
if (!config.assets?.directory || config.assets.binding !== "ASSETS") {
  throw new Error("Missing required ASSETS configuration in wrangler.jsonc");
}

export default defineWranglerConfig({ assetsDirectory: config.assets.directory });
