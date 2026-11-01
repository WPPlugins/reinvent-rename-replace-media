import type { AxiosProgressEvent } from "axios";
import { endpoints } from "@/endpoints";
import { getServerVariable } from "@/helper/utils";
import { axiosWpAdmin } from "@/lib/axios";
import type {
  HistoryItem,
  MediaPage,
  MediaQuery,
  Paged,
  PreviewItem,
  Progress,
  RenamePlan,
  RenameResult,
  ReplaceMode,
  StandardApiResponse,
  Status,
} from "./types";

const ep = endpoints.selfHost;

/** Largest page GET /media accepts. */
export const MAX_PER_PAGE = 100;

/** Uploads and size regeneration can take a while on slow hosts. */
const REPLACE_TIMEOUT = 10 * 60 * 1000;

/**
 * Unwrap { status, data } or throw with the server message.
 */
async function unwrap<T>(promise: Promise<{ data: StandardApiResponse<T> }>): Promise<T> {
  const res = await promise;
  const ok = res.data?.status ?? res.data?.success;
  if (!ok) {
    throw new Error(res.data?.message || "Request failed");
  }
  return res.data.data;
}

/**
 * Drop empty values so URLs stay short.
 */
function clean<T extends object>(params: T): Partial<T> {
  const out: Record<string, unknown> = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== undefined && value !== null) {
      out[key] = value;
    }
  });
  return out as Partial<T>;
}

/**
 * Attachment details from WordPress core (/wp/v2/media/{id}), used by Replace for a
 * file that was opened by ID (dimensions, file size). Same nonce as our namespace.
 */
export interface CoreMedia {
  id: number;
  title: { raw?: string; rendered?: string };
  mime_type: string;
  source_url: string;
  link: string;
  media_details?: {
    width?: number;
    height?: number;
    filesize?: number;
    file?: string;
    sizes?: Record<string, { source_url: string; width: number; height: number }>;
  };
}

/**
 * /wp-json/wp/v2 from our rest_root (/wp-json/rwprm/v1).
 */
function coreRestRoot(): string {
  const root = getServerVariable()?.rest_root || "";
  return root.replace(/rwprm\/v1\/?$/, "wp/v2");
}

export const api = {
  status: () => unwrap<Status>(axiosWpAdmin.get(ep.status)),

  media: (params: MediaQuery) => unwrap<MediaPage>(axiosWpAdmin.get(ep.media, { params: clean(params) })),

  preview: (plan: RenamePlan) => unwrap<{ items: PreviewItem[] }>(axiosWpAdmin.post(ep.preview, plan)),

  rename: (id: number, name: string) => unwrap<RenameResult>(axiosWpAdmin.post(ep.rename, { id, name })),

  lock: (ids: number[], locked: boolean) => unwrap<{ updated: number }>(axiosWpAdmin.post(ep.lock, { ids, locked })),

  /**
   * Multipart upload. The browser sets the Content-Type with its boundary, so we don't.
   */
  replace: (id: number, file: File, mode: ReplaceMode, onProgress?: (percent: number) => void) => {
    const form = new FormData();
    form.append("id", String(id));
    form.append("file", file, file.name);
    form.append("mode", mode);
    return unwrap<RenameResult>(
      axiosWpAdmin.post(ep.replace, form, {
        timeout: REPLACE_TIMEOUT,
        onUploadProgress: (event: AxiosProgressEvent) => {
          if (onProgress && event.total) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      }),
    );
  },

  job: {
    start: (plan: RenamePlan) => unwrap<Progress>(axiosWpAdmin.post(ep.job.start, plan)),
    step: () => unwrap<Progress>(axiosWpAdmin.post(ep.job.step, {})),
    cancel: () => unwrap<Progress>(axiosWpAdmin.post(ep.job.cancel, {})),
  },

  history: {
    list: (params: { page?: number; per_page?: number; search?: string }) =>
      unwrap<Paged<HistoryItem>>(axiosWpAdmin.get(ep.history.list, { params: clean(params) })),
    undo: (id: number) => unwrap<{ undone: boolean; message: string }>(axiosWpAdmin.post(ep.history.undo, { id })),
  },

  coreMedia: async (id: number): Promise<CoreMedia> => {
    const res = await axiosWpAdmin.get<CoreMedia>(`${coreRestRoot()}/media/${id}`, { params: { context: "edit" } });
    return res.data;
  },

  reset: () => unwrap<unknown>(axiosWpAdmin.post(ep.reset, {})),
};
