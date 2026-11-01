import React, { useState } from "react";
import { Autocomplete, TextField, Chip } from "@mui/material";
import type { SxProps, Theme } from "@mui/system";

interface MultiValueAutocompleteProps {
    label?: string;
    placeholder?: string;
    helperText?: string;
    value: string[];
    onChange: (values: string[]) => void;
    sx?: SxProps<Theme>;
    maxVisibleChips?: number;
    error?: boolean; // ✅ tambahin ini
}

const MultiValueAutocomplete: React.FC<MultiValueAutocompleteProps> = ({
    label,
    placeholder = "e.g., .no-tts, #ignore-this, pre, code",
    helperText = "Use spaces or commas to separate selectors, then press Enter or click outside.",
    value,
    onChange,
    sx,
    maxVisibleChips = 10,
    error,
}) => {
    const [inputValue, setInputValue] = useState("");
    const [isFocused, setIsFocused] = useState(false);

    const parseInput = (input: string): string[] =>
        input
            .split(/[\s,]+/)
            .map((item) => item.trim())
            .filter((item) => item.length > 0);

    const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
        const pastedText = event.clipboardData.getData("text");
        if (!pastedText) return;
        if (pastedText.includes(",")) {
            event.preventDefault();
            const parsed = parseInput(pastedText);
            if (parsed.length > 0) {
                const merged = Array.from(new Set([...value, ...parsed]));
                onChange(merged);
            }
            setInputValue("");
        }
    };

    const handleBlur = () => {
        setIsFocused(false);
        if (inputValue.trim()) {
            const parsed = parseInput(inputValue);
            if (parsed.length > 0) {
                const merged = Array.from(new Set([...value, ...parsed]));
                onChange(merged);
            }
            setInputValue("");
        }
    };

    const handleFocus = () => setIsFocused(true);

    /**
     * renderValue must be a function:
     * (value, getItemProps, ownerState) => ReactNode
     *
     * We type parameters loosely for compatibility with different MUI versions,
     * but keep the return type strict.
     */
    const renderValue = (
        selected: string[], // the value array (for multiple mode)
        getItemProps: (args: { index: number }) => any, // helper to wire up each rendered item
        ownerState: any
    ): React.ReactNode => {
        // When focused show ALL chips
        if (isFocused) {
            return selected.map((option, index) => (
                <Chip
                    {...getItemProps({ index })}
                    key={option + "-" + index}
                    label={option}
                    size="small"

                />
            ));
        }

        // When blurred show limited chips + a "+N more" chip
        const visible = selected.slice(0, maxVisibleChips);
        const extra = Math.max(0, selected.length - maxVisibleChips);

        return (
            <>
                {visible.map((option, index) => (
                    <Chip
                        {...getItemProps({ index })}
                        key={option + "-" + index}
                        label={option}
                        size="small"
                    />
                ))}
                {extra > 0 && <Chip label={`+${extra} more`} size="small" />}
            </>
        );
    };

    return (
        <Autocomplete
            multiple
            freeSolo
            options={[]}
            value={value}
            onChange={(_, newValue) => onChange(newValue as string[])}
            inputValue={inputValue}
            onInputChange={(_, newInput) => setInputValue(newInput)}
            renderValue={renderValue} // <-- correctly pass a function
            renderInput={(params) => (
                <TextField
                    {...params}
                    label={label}
                    placeholder={placeholder}
                    helperText={helperText}
                    size="small"
                    error={error}
                    variant="outlined"
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    onPaste={handlePaste}
                />
            )}
            sx={sx}
        />
    );
};

export default MultiValueAutocomplete;
