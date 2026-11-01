import Check from "@mui/icons-material/Check";
import ContentCopy from "@mui/icons-material/ContentCopy";
import { useEffect, useRef, useState } from "react";
import IconButtonTooltip, {
    type IconButtonTooltipProps,
} from "./IconButtonTooltip";

interface IconButtonCopyProps extends Omit<
    IconButtonTooltipProps,
    "children" | "onClick" | "title" | "tooltipTitle"
> {
    text?: string;
    getText?: () => string;
    copyLabel?: string;
    copiedDuration?: number;
}

export default function IconButtonCopy({
    text = "",
    getText,
    copyLabel = "Copy",
    copiedDuration = 1500,
    color,
    ...iconButtonProps
}: IconButtonCopyProps) {
    const [copied, setCopied] = useState(false);
    const resetTimeout = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(resetTimeout.current), []);

    const copy = async () => {
        const value = getText ? getText() : text;

        try {
            await navigator.clipboard.writeText(value);
        } catch {
            const textarea = document.createElement("textarea");
            textarea.value = value;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand("copy");
            textarea.remove();
        }

        setCopied(true);
        window.clearTimeout(resetTimeout.current);
        resetTimeout.current = window.setTimeout(
            () => setCopied(false),
            copiedDuration
        );
    };

    const label = copied ? "Copied" : copyLabel;

    return (
        <IconButtonTooltip
            {...iconButtonProps}
            color={copied ? "success" : color}
            onClick={copy}
            title={label}
            tooltipTitle={label}
            aria-label={label}
        >
            {copied ? <Check /> : <ContentCopy />}
        </IconButtonTooltip>
    );
}
