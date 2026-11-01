import type { AxiosInstance } from "axios";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";
import { getServerVariable } from "../helper/utils";

export { endpoints } from "@/endpoints";

/**
 * Base URL of our REST namespace on the user's site.
 */
function wpRestRoot(): string {
  return getServerVariable()?.rest_root || "";
}

/**
 * WordPress REST (our rwprm/v1 namespace) with the wp_rest nonce.
 */
const axiosWpAdmin: AxiosInstance = axios.create({
  baseURL: wpRestRoot(),
  timeout: 120000,
  withCredentials: true,
});

/**
 * Same as axiosWpAdmin but skipped by the global error reporter (used to post errors).
 */
const axiosWpNoErrorHandling: AxiosInstance = axios.create({
  baseURL: wpRestRoot(),
  timeout: 20000,
  withCredentials: true,
});

/**
 * ReinventWP services: settings search and feedback.
 */
const axiosReinventPublic: AxiosInstance = axios.create({
  baseURL: process.env.REINVENT_BACKEND,
  timeout: 20000,
});

/**
 * ReinventWP services without global error handling, used for error reports.
 */
const axiosReinventNoErrorHandling: AxiosInstance = axios.create({
  baseURL: process.env.REINVENT_BACKEND,
  timeout: 20000,
});

[axiosWpAdmin, axiosWpNoErrorHandling].forEach((instance) => {
  instance.interceptors.request.use((config) => {
    const nonce = getServerVariable()?.nonce_rest;
    if (nonce) {
      config.headers.set("X-WP-Nonce", nonce);
    }
    // Cache-buster: some hosts cache REST GET responses.
    if ((config.method || "get").toLowerCase() === "get") {
      config.params = { ...(config.params || {}), ["_" + uuidv4().split("-")[1]]: Date.now() };
    }
    return config;
  });
});

export {
  axiosReinventNoErrorHandling,
  axiosReinventPublic,
  axiosWpAdmin,
  axiosWpNoErrorHandling,
};
