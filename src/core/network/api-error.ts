import axios from "axios";

type BackendError = { message?: string; errorMessage?: string; description?: string };

type BackendErrorPayload = {
  message?: string;
  title?: string;
  errors?: BackendError[] | Record<string, string[]>;
};

const fieldMessages = (errors: BackendErrorPayload["errors"]) => {
  const list = Array.isArray(errors)
    ? errors.map((item) => item?.message || item?.errorMessage || item?.description)
    : Object.values(errors ?? {}).flat();

  return [...new Set(list.filter((item): item is string => typeof item === "string" && item.trim().length > 0))].join(" ");
};

export const getApiErrorMessage = (error: unknown, fallbackMessage: string) => {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as BackendErrorPayload | undefined;

    const details = fieldMessages(payload?.errors);

    if (details) {
      return details;
    }

    const message = payload?.message || payload?.title;

    if (typeof message === "string" && message.trim().length > 0) {
      return message.trim();
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }

  return fallbackMessage;
};
