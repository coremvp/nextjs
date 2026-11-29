import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";
const isCloudflareWorker =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

export const logger = pino({
  level: isProduction ? "info" : "debug",
  transport: isProduction || isCloudflareWorker
    ? undefined
    : {
        target: "pino-pretty",
        options: {
          colorize: true,
        },
      },
  formatters: {
    level(label) {
      return { level: label };
    },
  },

  // Optionally redact sensitive fields
  redact: ["password", "token", "authorization"],
}, isCloudflareWorker ? {
  // Workers expose console output; Pino's Node file-descriptor destination uses
  // an fs.write overload that workerd does not implement.
  write(message: string) {
    console.log(message.trimEnd());
  },
} : undefined);

export function createLogger(context: string) {
  const scoped = logger.child({ context });

  return {
    debug: (msg: string, meta?: object) => scoped.debug(meta ?? {}, msg),
    info: (msg: string, meta?: object) => scoped.info(meta ?? {}, msg),
    warn: (msg: string, meta?: object) => scoped.warn(meta ?? {}, msg),
    error: (msg: string, meta?: object) => scoped.error(meta ?? {}, msg),
  };
}
