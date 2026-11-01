import { reinventEndpoints } from "./reinvent";
import { selfHostEndpoints } from "./wp";

export const endpoints = {
  /** services.reinventwp.com, use with the axiosReinvent* instances. */
  reinvent: reinventEndpoints,

  /** The user's WordPress, use with the axiosWp* instances. */
  selfHost: selfHostEndpoints,
};
