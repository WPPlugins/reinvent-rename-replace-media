import React, { useState } from "react";
import type { ButtonProps } from "@mui/material";
import { Button } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";

interface ButtonCopyProps extends Partial<ButtonProps> {
  text?: string;
  getText?: () => string;
}

const ButtonCopy: React.FC<ButtonCopyProps> = ({ text = "", getText, size = "small", ...buttonProps }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const valueToCopy = getText ? getText() : text;
      await navigator.clipboard.writeText(valueToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
    }
  };

  return (
    <Button
      size={size}
      startIcon={<ContentCopyIcon />}
      onClick={handleCopy}
      variant="outlined"
      {...buttonProps}
    >
      {copied ? "Copied!" : "Copy"}
    </Button>
  );
};

export default ButtonCopy;
