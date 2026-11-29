import { bindings, defineConfig } from "cf/config";
import { unstable_readConfig } from "wrangler";

// OpenNext and the Cloudflare build share the same Worker identity and bindings.
// CLOUDFLARE_WORKER_NAME deploys the same build to another Worker, such as Test.
const config = unstable_readConfig({ config: "wrangler.jsonc" });
const hyperdriveId = process.env.CLOUDFLARE_HYPERDRIVE_ID;
const workerName = process.env.CLOUDFLARE_WORKER_NAME?.trim() || config.name;
const self = config.services.find((binding: { binding: string }) => binding.binding === "WORKER_SELF_REFERENCE");
if (!config.name || !config.main || !config.compatibility_date || !self) {
  throw new Error("Missing required Cloudflare Worker configuration in wrangler.jsonc");
}

export default defineConfig({
  worker: {
    name: workerName,
    compatibilityDate: config.compatibility_date,
    compatibilityFlags: config.compatibility_flags,
    entrypoint: config.main,
    env: {
      ...(hyperdriveId ? { HYPERDRIVE: bindings.hyperdrive({ id: hyperdriveId }) } : {}),
      WORKER_SELF_REFERENCE: bindings.worker({ worker: self.service === config.name ? workerName : self.service }),
      ASSETS: bindings.assets(),
    },
  },
});
