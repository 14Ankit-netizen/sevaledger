import * as React from "react"
import { Eye, EyeOff } from "lucide-react"

import { cn } from "@/lib/utils"

const baseInputClassName =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"

const PasswordInput = React.forwardRef(({ className, disabled, ...props }, ref) => {
  const [showPassword, setShowPassword] = React.useState(false)

  return (
    <div className="relative w-full">
      <input
        type={showPassword ? "text" : "password"}
        disabled={disabled}
        className={cn(
          baseInputClassName,
          "[&::-ms-reveal]:hidden [&::-ms-clear]:hidden",
          className,
          "pr-11"
        )}
        ref={ref}
        {...props}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => setShowPassword((prev) => !prev)}
        aria-label={showPassword ? "Hide password" : "Show password"}
        aria-pressed={showPassword}
        className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
      >
        {showPassword ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  )
})
PasswordInput.displayName = "PasswordInput"

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  if (type === "password") {
    return <PasswordInput className={className} ref={ref} {...props} />
  }

  return (
    <input
      type={type}
      className={cn(baseInputClassName, className)}
      ref={ref}
      {...props}
    />
  )
})
Input.displayName = "Input"

export { Input, PasswordInput }
