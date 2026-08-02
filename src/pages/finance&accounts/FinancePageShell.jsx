import Footer from "@/components/ui/Footer";

export default function FinancePageShell({ children, contentClassName = "", footer = true }) {
  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col">
      <div className={`mx-auto w-full max-w-[1600px] flex-1 ${contentClassName}`}>
        {children}
      </div>
      {footer ? <div className="mt-6"><Footer /></div> : null}
    </div>
  );
}
