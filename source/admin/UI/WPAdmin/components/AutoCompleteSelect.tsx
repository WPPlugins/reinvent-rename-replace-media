"use client";

import { delayExecution, queueExecution } from "@lib/log";
import type { InputProps, TextFieldProps } from "@mui/material";
import { Autocomplete, CircularProgress, TextField } from "@mui/material";
import React, { useEffect, useMemo, useState, type ReactNode } from "react";

type IdType = number | string;

export interface AutoCompleteSelectProps<T> {
    value: IdType;
    setValue: (value: IdType) => void;
    label?: string;
    placeholder?: string;
    defaultId?: IdType | null;

    fetchOptions: (search: string) => Promise<T[]>;
    fetchById?: (id: IdType) => Promise<T | undefined>;

    getOptionLabel: (item: T) => string;
    getOptionValue: (item: T) => IdType;
    renderOptionContent?: (item: T) => ReactNode;
    renderSelectedOptionAdornment?: (item: T) => ReactNode;
    isOptionEqualToValue?: (a: T, b: T) => boolean;

    disabled?: boolean;
    required?: boolean;
    textFieldProps?: TextFieldProps;
    inputProps?: InputProps;

    mustInitializedOption?: boolean;

    dependRerender?: any;

    freeType?: boolean; // NEW: allow typing custom value

    /** ✅ New: event fired when option is selected */
    onSelect?: (option: T | string | null) => void;
}

function AutoCompleteSelectInner<T>({
    value,
    setValue,
    label = "Select",
    placeholder,
    defaultId,
    fetchOptions,
    fetchById,
    getOptionLabel,
    getOptionValue,
    renderOptionContent,
    renderSelectedOptionAdornment,
    isOptionEqualToValue = (a, b) => getOptionValue(a) == getOptionValue(b),
    disabled = false,
    required = false,
    textFieldProps,
    inputProps,
    mustInitializedOption = true,
    dependRerender = "",
    freeType = false, // default: normal select
    onSelect,
}: AutoCompleteSelectProps<T>) {
    const [options, setOptions] = useState<T[]>([]);
    const [inputValue, setInputValue] = useState("");
    const [loading, setLoading] = useState(false);
    const [firstInit, setFirstInit] = useState(false);

    const selectedOption = useMemo(
        () => options.find((opt) => getOptionValue(opt) === value) ?? null,
        // eslint-disable-next-line
        [value, options]
    );

    // Initial fetch
    useEffect(() => {
        if (defaultId && fetchById) {
            queueExecution(
                () => {
                    fetchById(defaultId).then((res) => {
                        if (res) {
                            setOptions((prev) => {
                                const exists = prev.find(
                                    (opt) => getOptionValue(opt) === getOptionValue(res)
                                );
                                return exists ? prev : [res, ...prev];
                            });
                        }
                    });
                },
                500,
                "auto_complete"
            );
        } else {
            if (mustInitializedOption) {
                setLoading(true);
                queueExecution(
                    () => {
                        fetchOptions("")
                            .then((data) => setOptions(data))
                            .finally(() => {
                                setLoading(false);
                                setFirstInit(true);
                            });
                    },
                    500,
                    "auto_complete"
                );
            }
        }
        // eslint-disable-next-line
    }, []);

    // Fetch when user types
    useEffect(() => {
        if (inputValue) {
            delayExecution(
                () => {
                    queueExecution(() => {
                        setLoading(true);
                        fetchOptions(inputValue)
                            .then((data) => setOptions(data))
                            .finally(() => setLoading(false));
                    }, 100);
                },
                1000,
                label
            );
        } else {
            if (mustInitializedOption && firstInit) {
                if (options.length == 0) {
                    setLoading(true);
                    fetchOptions("")
                        .then((data) => setOptions(data))
                        .finally(() => setLoading(false));
                }
            }
        }
        // eslint-disable-next-line
    }, [inputValue]);

    // ✅ NEW: trigger onSelect when options are ready & value exists
    useEffect(() => {
        if (firstInit) {
            if (onSelect && value && options.length > 0) {
                const match = options.find((opt) => getOptionValue(opt) === value);
                if (match) {
                    onSelect(match);
                }
            }
        }
        // eslint-disable-next-line
    }, [options, value, firstInit]);

    // Refetch on dependRerender change
    useEffect(() => {
        if (dependRerender) {
            delayExecution(
                () => {
                    queueExecution(() => {
                        setLoading(true);
                        fetchOptions(inputValue)
                            .then((data) => setOptions(data))
                            .finally(() => setLoading(false));
                    });
                },
                1000,
                label
            );
        }
        // eslint-disable-next-line
    }, [dependRerender]);

    const handleChange = React.useCallback(
        (_: any, newVal: T | string | null) => {
            if (freeType) {
                if (typeof newVal === "string") {
                    setValue(newVal); // keep custom text

                    onSelect?.(newVal);
                    return;
                }
            }
            if (newVal) {
                setValue(getOptionValue(newVal as T));
                onSelect?.(newVal);
            } else {
                setValue("");
                onSelect?.(null);
            }
        },
        // eslint-disable-next-line
        [freeType, getOptionValue, setValue]
    );

    const handleInputChange = React.useCallback(
        (_: any, newInput: string, reason: string) => {
            if (reason === "input") {
                setInputValue(newInput);
                if (freeType) {
                    setValue(newInput); // ✅ Keep typed text in value state
                }
            }
        },
        [freeType, setValue]
    );

    return (
        <Autocomplete
            fullWidth
            freeSolo={freeType}
            disabled={disabled}
            options={options}
            loading={loading}
            value={
                freeType
                    ? selectedOption ?? (typeof value === "string" ? value : null)
                    : selectedOption
            }
            slotProps={{
                popper: {
                    sx: {
                        zIndex: 100000,
                    },
                },
                paper: {
                    sx: {
                        boxShadow: "0px 4px 12px rgba(0, 0, 0, 0.15)", // ✅ shadow
                        borderRadius: 2, // optional: round corners
                    },
                },
            }}
            onChange={handleChange}
            onInputChange={handleInputChange}
            isOptionEqualToValue={isOptionEqualToValue}
            getOptionLabel={(option) =>
                typeof option === "string" ? option : getOptionLabel(option as T)
            }
            size="small"
            getOptionDisabled={(option) => (option as any).disabled === true}
            renderOption={(props, option) => {
                const { key, ...optionProps } = props;

                return (
                    <li key={key} {...optionProps}>
                        {renderOptionContent
                            ? renderOptionContent(option as T)
                            : getOptionLabel(option as T)}
                    </li>
                );
            }}
            renderInput={(params) => (
                <TextField
                    {...params}
                    label={label}
                    placeholder={placeholder}
                    required={required}
                    fullWidth
                    {...textFieldProps}
                    slotProps={{
                        input: {
                            ...params.InputProps,
                            ...inputProps,
                            readOnly: !freeType, // allow typing only if freeType=true
                            startAdornment: (
                                <>
                                    {selectedOption && renderSelectedOptionAdornment?.(selectedOption)}
                                    {params.InputProps.startAdornment}
                                </>
                            ),
                            endAdornment: (
                                <>
                                    {loading && <CircularProgress color="inherit" size={20} />}
                                    {params.InputProps.endAdornment}
                                </>
                            ),
                        },
                    }}
                />
            )}
        />
    );
}

function areEqual(
    prevProps: AutoCompleteSelectProps<any>,
    nextProps: AutoCompleteSelectProps<any>
) {
    return (
        prevProps.onSelect === nextProps.onSelect &&
        prevProps.defaultId === nextProps.defaultId &&
        prevProps.value === nextProps.value &&
        prevProps.disabled === nextProps.disabled &&
        prevProps.dependRerender === nextProps.dependRerender &&
        shallowEqual(prevProps.inputProps, nextProps.inputProps)
    );
}

function shallowEqual(objA: any, objB: any) {
    if (objA === objB) return true;
    if (!objA || !objB) return false;
    const keysA = Object.keys(objA);
    const keysB = Object.keys(objB);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
        if (objA[key] !== objB[key]) return false;
    }
    return true;
}

export const AutoCompleteSelect = React.memo(
    AutoCompleteSelectInner,
    areEqual
) as typeof AutoCompleteSelectInner;
