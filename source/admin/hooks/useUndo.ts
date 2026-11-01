import { useSnackbar } from "notistack";
import { useCallback, useState } from "react";
import { api } from "@/api/client";
import type { HistoryItem } from "@/api/types";
import useJob from "./JobContext";
import { shortErrorMessage } from "./utils";

/**
 * Undo a rename or replacement from History, with a confirmation.
 * Resolves true when it was undone.
 */
export default function useUndo() {
    const { enqueueSnackbar } = useSnackbar();
    const { refresh, bumpResults } = useJob();
    const [busyId, setBusyId] = useState<number | null>(null);

    const undo = useCallback(
        async (item: Pick<HistoryItem, "id" | "action" | "from" | "to">): Promise<boolean> => {
            const question =
                item.action === "replace"
                    ? `Undo this replacement? The previous file (${item.from}) comes back, with its sizes and links.`
                    : `Undo this rename? "${item.to}" gets its old name "${item.from}" back, and links on your site are changed back.`;
            if (!confirm(question)) return false;
            setBusyId(item.id);
            try {
                const res = await api.history.undo(item.id);
                enqueueSnackbar(res?.message || "Undone.", { variant: "success" });
                bumpResults();
                await refresh();
                return true;
            } catch (e: any) {
                enqueueSnackbar(shortErrorMessage(e), { variant: "error" });
                return false;
            } finally {
                setBusyId(null);
            }
        },
        [enqueueSnackbar, refresh, bumpResults],
    );

    return { undo, busyId };
}
