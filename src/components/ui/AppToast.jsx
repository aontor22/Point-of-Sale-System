import { toast } from "sonner";
import { CheckCircle2, AlertCircle, XCircle, Info } from "lucide-react";

const toastStyle = {
  borderRadius: "14px",
  padding: "14px 16px",
  boxShadow: "0 10px 30px rgba(15, 23, 42, 0.12)",
  border: "1px solid #e5e7eb",
};

export const showSuccess = (title = "Success!", message = "Action completed successfully") => {
  toast.custom((t) => (
    <ToastCard
      id={t}
      type="success"
      icon={<CheckCircle2 size={22} />}
      title={title}
      message={message}
    />
  ));
};

export const showError = (title = "Oh no!", message = "Something went wrong") => {
  toast.custom((t) => (
    <ToastCard
      id={t}
      type="error"
      icon={<XCircle size={22} />}
      title={title}
      message={message}
    />
  ));
};

export const showWarning = (title = "Warning!", message = "Please check again") => {
  toast.custom((t) => (
    <ToastCard
      id={t}
      type="warning"
      icon={<AlertCircle size={22} />}
      title={title}
      message={message}
    />
  ));
};

export const showInfo = (title = "Info", message = "Here is some information") => {
  toast.custom((t) => (
    <ToastCard
      id={t}
      type="info"
      icon={<Info size={22} />}
      title={title}
      message={message}
    />
  ));
};

function ToastCard({ id, type, icon, title, message }) {
  const styles = {
    success: "border-green-500 text-green-600 bg-green-50",
    error: "border-red-500 text-red-600 bg-red-50",
    warning: "border-yellow-500 text-yellow-600 bg-yellow-50",
    info: "border-blue-500 text-blue-600 bg-blue-50",
  };

  return (
    <div
      style={toastStyle}
      className="relative flex min-w-[310px] max-w-[360px] items-start gap-3 border-l-4 bg-white"
    >
      <div className={`mt-0.5 rounded-full p-1 ${styles[type]}`}>
        {icon}
      </div>

      <div className="flex-1">
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        <p className="mt-1 text-xs leading-5 text-slate-500">{message}</p>
      </div>

      <button
        onClick={() => toast.dismiss(id)}
        className="text-slate-400 hover:text-slate-700"
      >
        ×
      </button>
    </div>
  );
}