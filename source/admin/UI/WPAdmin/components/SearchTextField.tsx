import SearchIcon from "@mui/icons-material/Search";
import {
    CircularProgress,
    InputAdornment,
    TextField,
    type TextFieldProps,
} from "@mui/material";

interface SearchTextFieldProps extends Omit<TextFieldProps, "value" | "onChange"> {
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    loading?: boolean;
}

export default function SearchTextField({
    value,
    onChange,
    loading = false,
    placeholder = "Type to search",
    ...props
}: SearchTextFieldProps) {
    return (
        <TextField
            fullWidth
            placeholder={placeholder}
            variant="outlined"
            size="small"
            value={value}
            onChange={onChange}
            slotProps={{
                input: {
                    startAdornment: (
                        <InputAdornment position="start">
                            {loading ? (
                                <CircularProgress size={18} />
                            ) : (
                                <SearchIcon />
                            )}
                        </InputAdornment>
                    ),
                }
            }}
            {...props}
        />
    );
}