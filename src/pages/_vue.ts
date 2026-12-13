import type { App } from "vue";
import { VueQueryPlugin } from "@tanstack/vue-query";
import { HttpError } from "../lib/http";

/** Client errors won't succeed on retry; anything else gets one more try. */
const shouldRetry = (failureCount: number, error: unknown) =>
  failureCount < 1 &&
  !(error instanceof HttpError && error.status >= 400 && error.status < 500);

export default (app: App) => {
  app.use(VueQueryPlugin, {
    queryClientConfig: {
      defaultOptions: {
        queries: {
          refetchOnWindowFocus: false,
          retry: shouldRetry,
        },
      },
    },
  });
};
