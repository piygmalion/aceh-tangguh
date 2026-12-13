import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Trash2 } from "lucide-react"

import { cn } from "@/lib/utils"

// Tombol Peudeung v2. Semua warna lewat token di globals.css, tanpa hex baru.
// - Hover dan tekan memakai token *-hover / *-pressed. Tailwind 3 tidak bisa
//   memberi opasitas (`bg-primary/90`) pada warna berbasis token, jadi kelas lama
//   itu tidak pernah terbit dan hover tombol utama mati.
// - Fokus memakai outline, bukan ring box-shadow, agar tetap terlihat di mode
//   kontras tinggi Windows (forced-colors membuang box-shadow).
// - Tinggi minimum 44px di layar sentuh (pointer kasar); desktop tetap padat.
const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-out active:translate-y-px motion-reduce:transition-none motion-reduce:active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 forced-colors:border forced-colors:border-[ButtonText] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-sm hover:bg-[var(--primary-hover)] active:bg-[var(--primary-pressed)]",
        destructive:
          "border border-[var(--destructive)] bg-transparent text-[var(--destructive)] shadow-none hover:bg-[var(--danger-dim)] active:bg-[var(--danger-dim)]",
        outline:
          "border border-input bg-[var(--bg-raised)] text-foreground shadow-sm hover:border-accent hover:bg-accent hover:text-accent-foreground active:bg-[var(--accent-pressed)]",
        // Isian abu-abu saja hanya 1,1:1 terhadap kertas; garis --input (6,2:1)
        // membuat batas tombol terlihat.
        secondary:
          "border border-input bg-secondary text-secondary-foreground shadow-sm hover:border-foreground hover:bg-[var(--bg-raised)] active:bg-secondary",
        ghost:
          "text-foreground hover:bg-accent hover:text-accent-foreground active:bg-[var(--accent-pressed)]",
        // --link: hijau hutan di terang, hijau daun muda di gelap. Garis bawah
        // selalu ada agar tidak bergantung warna.
        link: "text-[var(--link)] underline decoration-1 underline-offset-4 shadow-none hover:decoration-2 active:translate-y-0",
        // Oranye aksi dengan teks tinta (6,6:1). Teks putih di oranye hanya 2,7:1.
        accent:
          "bg-[var(--aksi)] text-[var(--aksi-fg)] shadow-sm hover:bg-[var(--aksi-hover)] active:bg-[var(--aksi-pressed)]",
      },
      size: {
        default:
          "h-10 px-4 py-2 [@media(pointer:coarse)]:min-h-11 data-[icon=inline-end]:pr-3 data-[icon=inline-start]:pl-3",
        // text-xs is 12px — below the locked 13px / --type-floor product chrome.
        sm: "h-9 rounded-md px-3 text-[length:var(--type-floor)] [@media(pointer:coarse)]:min-h-11 data-[icon=inline-end]:pr-2 data-[icon=inline-start]:pl-2",
        lg: "h-11 rounded-md px-8 text-base data-[icon=inline-end]:pr-6 data-[icon=inline-start]:pl-6",
        icon: "h-10 w-10 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }))
    if (asChild) {
      // Slot (radix-slot >= 1.2) menolak anak lebih dari satu, termasuk `null`.
      return (
        <Slot className={classes} ref={ref} {...props}>
          {children}
        </Slot>
      )
    }
    return (
      <button className={classes} ref={ref} {...props}>
        {variant === "destructive" ? <Trash2 aria-hidden /> : null}
        {children}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
