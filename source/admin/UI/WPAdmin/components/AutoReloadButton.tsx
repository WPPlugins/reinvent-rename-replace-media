import { useEffect, useState } from "react";
import { Button, CircularProgress, Box } from "@mui/material";

interface AutoReloadButtonProps {
    seconds?: number;       // countdown time, default 5
    maxAttempts?: number;   // max auto reload attempts
    storageKey?: string;    // sessionStorage key
}

export default function AutoReloadButton({
    seconds = 5,
    maxAttempts = 30,
    storageKey = "reinventwp:rm:admin:auto-reload-attempts",
}: AutoReloadButtonProps) {
    const [progress, setProgress] = useState(0);
    const [attempt, setAttempt] = useState(0);
    const [timeLeft, setTimeLeft] = useState(seconds);

    useEffect(() => {
        const prevAttempts = Number(sessionStorage.getItem(storageKey) || "0");
        setAttempt(prevAttempts);

        if (prevAttempts >= maxAttempts) return () => { }

        const totalMs = seconds * 1000;
        const interval = 100;

        const timer = setInterval(() => {
            setProgress((prev) => {
                const next = prev + 100 / (totalMs / interval);
                return next >= 100 ? 100 : next;
            });

            setTimeLeft((prev) => (prev > 0 ? prev - interval / 1000 : 0));
        }, interval);

        const timeout = setTimeout(() => {
            sessionStorage.setItem(storageKey, String(prevAttempts + 1));
            window.location.reload();
        }, totalMs);

        return () => {
            clearInterval(timer);
            clearTimeout(timeout);
        };
    }, [seconds, maxAttempts, storageKey]);

    const isLimitReached = attempt >= maxAttempts;

    return (
        <Button
            variant="contained"
            color="inherit"
            onClick={() => {
                sessionStorage.setItem(storageKey, String(attempt + 1));
                window.location.reload();
            }}
            startIcon={
                !isLimitReached && (
                    <Box position="relative" display="inline-flex">
                        <CircularProgress
                            variant="determinate"
                            value={progress}
                            size={32}
                            thickness={5}
                        />
                        <Box
                            sx={{
                                top: 0,
                                left: 0,
                                bottom: 0,
                                right: 0,
                                position: "absolute",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                            }}
                        >
                            {Math.ceil(timeLeft)}s
                        </Box>
                    </Box>
                )
            }
        >
            Reload page
        </Button>
    );
}
