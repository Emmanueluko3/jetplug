import { CircularProgress, Tooltip } from "@mui/joy";
import clx from "classnames";
import React, { type ReactNode } from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tooltip?: string;
  color?: "primary" | "secondary" | "danger" | "ticket" | "white";
  variant?: "solid" | "outline";
  isLoading?: boolean;
  size?: "sm" | "md" | "lg";
  children?: ReactNode;
  className?: string;
}

const Button: React.FC<ButtonProps> = ({
  tooltip,
  children,
  className,
  isLoading,
  color = "primary",
  size = "md",
  variant = "solid",
  ...rest
}) => {
  return (
    <Tooltip title={tooltip} arrow placement="bottom">
      <button
        className={clx(
          "flex justify-center items-center rounded-xl text-sm font-bold transition-all shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 disabled:cursor-not-allowed",
          {
            "bg-primary-500 text-[#0F172A] hover:bg-primary-600 shadow-md shadow-[#00D285]/20":
              color === "primary" && variant === "solid",
            "border-2 border-primary-500 text-primary-500 hover:bg-primary-500 hover:text-[#0F172A] bg-transparent":
              color === "primary" && variant === "outline",
            "bg-red-500 text-white hover:bg-red-600":
              color === "danger" && variant === "solid",
            "border-2 border-red-500 text-red-500 hover:bg-red-500 hover:text-white bg-transparent":
              color === "danger" && variant === "outline",
            "bg-slate-800 text-white hover:bg-slate-900":
              color === "secondary" && variant === "solid",
            "border-2 border-slate-800 text-slate-800 hover:bg-slate-800 hover:text-white bg-transparent":
              color === "secondary" && variant === "outline",
            "bg-amber-500 text-slate-950 hover:bg-amber-600":
              color === "ticket" && variant === "solid",
            "border-2 border-amber-500 text-amber-500 hover:bg-amber-500 hover:text-slate-950 bg-transparent":
              color === "ticket" && variant === "outline",
            "bg-white text-[#0F172A] hover:bg-slate-100":
              color === "white" && variant === "solid",
            "border-2 border-white text-white hover:bg-white hover:text-[#0F172A] bg-transparent":
              color === "white" && variant === "outline",
            "px-8 py-4 text-xl": size === "lg",
            "px-6 py-2.5 text-base": size === "md",
            "px-4 py-1.5 text-sm": size === "sm",
          },
          className
        )}
        {...rest}
      >
        {isLoading ? (
          <p className="font-semibold flex items-center justify-center gap-2">
            <CircularProgress
              size="sm"
              variant="plain"
              sx={{
                "--CircularProgress-progressColor": color === "primary" && variant === "solid" ? "#0F172A" : "#00D285",
              }}
            />
            {children}
          </p>
        ) : (
          children
        )}
      </button>
    </Tooltip>
  );
};

export { Button };
