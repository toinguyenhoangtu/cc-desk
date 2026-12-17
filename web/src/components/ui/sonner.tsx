import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = (props: ToasterProps) => (
  <Sonner
    position="bottom-center"
    toastOptions={{
      classNames: {
        toast: "group rounded-xl border bg-ph-surface-base text-foreground shadow-lg font-sans text-body2",
        description: "text-ph-text-secondary",
        actionButton: "bg-primary text-primary-foreground",
        cancelButton: "bg-ph-surface-sunken text-ph-text-secondary",
      },
    }}
    {...props}
  />
);

export { Toaster, toast };
