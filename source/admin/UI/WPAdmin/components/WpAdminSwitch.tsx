import { Switch, type SwitchProps } from "@mui/material";

export default function WpAdminSwitch(props: SwitchProps) {
    const externalSx = Array.isArray(props.sx) ? props.sx : props.sx ? [props.sx] : [];

    return (
        <Switch
            {...props}
            sx={{
                m: 0,
                mr: 1,
                p: 0,
                width: 42,
                height: 26,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                verticalAlign: "middle",
                boxSizing: "border-box",
                overflow: "hidden",
                "& .MuiSwitch-switchBase": {
                    p: 0,
                    m: "3px",
                    top: 0,
                    left: 0,
                    transform: "translateX(0)",
                    transitionDuration: "200ms",
                    "&.Mui-checked": {
                        transform: "translateX(16px)",
                    },
                    "&.Mui-disabled + .MuiSwitch-track": {
                        opacity: 0.5,
                    },
                },
                "& .MuiSwitch-track": {
                    borderRadius: 9999,
                    opacity: 1,
                },
                "& .MuiSwitch-thumb": {
                    boxSizing: "border-box",
                    width: 20,
                    height: 20,
                    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.2)",
                },
                "& .MuiSwitch-input": {
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    margin: 0,
                    minWidth: "100%",
                    minHeight: "100%",
                    cursor: props.disabled ? "default" : "pointer",
                },
                ...externalSx,
            }}
        />
    );
}
