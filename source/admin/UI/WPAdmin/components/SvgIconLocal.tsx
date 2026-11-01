import React from "react";
import { routeToAssetDir } from "@/helper/utils";

interface SvgIconLocalProps extends React.ImgHTMLAttributes<HTMLImageElement> {
    name: string;
    width?: number;
    style?: React.CSSProperties; // more specific than Record<string, any>
}

export default function SvgIconLocal({
    name,
    width = 40,
    style = {},
    ...rest
}: SvgIconLocalProps) {
    const iconName = name === "reinventwp_pro" ? "reinventwp_free" : name;

    return (
        <img
            style={{
                width,
                height: "auto",
                backgroundColor: "white",
                borderRadius: "50%",
                padding: "2px",
                ...style
            }}
            src={routeToAssetDir(`/images/icons/${iconName}.svg`)}
            {...rest}
        />
    );
}
