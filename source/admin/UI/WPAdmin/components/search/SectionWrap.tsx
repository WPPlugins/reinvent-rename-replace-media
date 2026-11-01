import type { SxProps } from "@mui/material";
import { Box } from "@mui/material";
import React, {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router-dom";
import ButtonCopy from "../ButtonCopy";
import type { SectionEntry } from "./SettingsContext";
// import { useButterfly } from "@/lib/butterfly/hooks/useButterfly";
import useAdminExperience from "@/hooks/useAdminExperience";
import { delayExecution } from "@lib/log";
import { SpotlightOverlay } from "./SpotlightOverlay";

const ParentPathContext = createContext<string[]>([]);

interface SectionWrapProps
  extends Omit<SectionEntry, "path" | "hiddenDescription" | "description"> {
  description?: string;
  children?: ReactNode;
  sx?: SxProps;
  /** Hidden in Simple mode. Search results still open it (switching to Advanced). */
  advancedOnly?: boolean;
}

export const SectionWrap: React.FC<SectionWrapProps> = ({
  id,
  name,
  description = "",
  children,
  sx = {},
  advancedOnly = false,
}) => {
  const { profile } = useAdminExperience();

  // const { registerSection } = useSettingsContext();
  const parentPath = useContext(ParentPathContext);
  const currentPath = useMemo(() => [...parentPath, id], [parentPath, id]);
  const [searchParams, setSearchParams] = useSearchParams();

  const [isHighlighted, setIsHighlighted] = useState(false);
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);

  const ref = useRef<HTMLDivElement>(null);

  // const { flyTo } = useButterfly();

  const pathFull = useMemo(() => currentPath.join(">"), [currentPath]);

  // useEffect(() => {
  //   const isLocalhost = location.origin.includes("localhost");
  //   if (isLocalhost) {
  //     // console.log("currentPath", currentPath);
  //     registerSection({
  //       id,
  //       name,
  //       description,
  //       hiddenDescription: getTextWithSpaces(ref.current),
  //       path: currentPath,
  //     });
  //   }
  //   // eslint-disable-next-line
  // }, [id, name, description, pathFull]);

  const useSpotlight = searchParams.get("spotlight");

  const useHighlight = searchParams.get("highlight")

  const pathParam = searchParams.get("path");

  useEffect(() => {
    if (useHighlight === "0") {
      const paramsLocal = new URLSearchParams(searchParams.toString());
      delayExecution(() => {
        paramsLocal.delete("highlight");
        setSearchParams(paramsLocal);
      }, 3000, "link-back");
    }
    // eslint-disable-next-line
  }, [useHighlight, pathParam])

  useEffect(() => {
    if (pathParam) {
      const parsed = pathParam.split(">");
      if (parsed.length > 0) {
        const focused = parsed.at(-1) === id;
        const el = ref.current;
        if (focused && el && useHighlight !== "0") {
          const rect = el.getBoundingClientRect();
          const elementHeight = rect.height;
          const visibleTop = Math.max(rect.top, 0);
          const visibleBottom = Math.min(rect.bottom, window.innerHeight);
          const visibleHeight = Math.max(visibleBottom - visibleTop, 0);
          const visibilityRatio = visibleHeight / elementHeight;

          // Scroll only if less than 10% visible (i.e., more than 90% hidden)
          if (visibilityRatio < 0.3) {

            // console.log("elementHeight", elementHeight)

            if (elementHeight > 1000) {
              el.scrollIntoView({ behavior: "smooth", block: "start" });
            } else {
              el.scrollIntoView({ behavior: "smooth", block: "center" });
            }

            setTimeout(() => {
              const rectNow = el.getBoundingClientRect();

              setHighlightRect(rectNow);
              setIsHighlighted(true);

              // flyTo({
              //   top: rectNow.top,
              //   left: rectNow.right / 2,
              //   label: description,
              // });
            }, 1000);
          } else {
            setHighlightRect(rect);
            setIsHighlighted(true);
            // flyTo({
            //   top: rect.top,
            //   left: rect.right / 2,
            //   label: description,
            // });
          }



          el.classList.add("highlight-wrapper");
          setTimeout(() => {
            setIsHighlighted(false);
            setTimeout(() => {
              el.classList.remove("highlight-wrapper");
            }, 2000);
          }, 2000);

        }
      }
    }
    // eslint-disable-next-line
  }, [pathParam, id]);

  if (advancedOnly && profile.effective === "simple") {
    return null;
  }

  return (
    <ParentPathContext.Provider value={currentPath}>
      {(isHighlighted && highlightRect) && (
        <>{useSpotlight == "1" && <SpotlightOverlay rect={highlightRect} />}</>
      )}

      <Box
        ref={ref}
        id={`section-${id}`}
        sx={{
          ...sx,
          transition: "border 0.3s ease",
          position: "relative",
        }}
      >
        {window.location.href.includes("localhost") &&
          window.location.href.includes("debug") && (
            <Box
              sx={{
                display: "flex",
                justifyContent: "flex-end",
                position: "absolute",
                top: 0,
                right: 0,
              }}
            >
              <ButtonCopy
                text={JSON.stringify({
                  name,
                  description,
                  path: pathFull,
                })}
              />
            </Box>
          )}

        {children}
      </Box>
    </ParentPathContext.Provider>
  );
};

// function getTextWithSpaces(el: HTMLElement | null): string {
//   if (!el) return "";
//   const walker = document.createTreeWalker(
//     el,
//     NodeFilter.SHOW_TEXT,
//     {
//       acceptNode: (node) => {
//         const parentElement = node.parentElement;

//         if (parentElement?.closest(".no-read")) {
//           return NodeFilter.FILTER_REJECT;
//         }

//         return NodeFilter.FILTER_ACCEPT;
//       },
//     }
//   );
//   let text = "";
//   let node;
//   while ((node = walker.nextNode())) {
//     text += (node.textContent || "") + " ";
//   }
//   return text.trim();
// }
