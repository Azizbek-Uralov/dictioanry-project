import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  helpText?: string;
  required?: boolean;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  helpText,
  required,
  children,
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-sm font-medium text-[#0F172A]"
      >
        {label}
        {required && <span className="ml-1 text-[#B91C1C]">*</span>}
      </label>
      {children}
      {helpText && !error && (
        <p className="text-xs text-[#475569]">{helpText}</p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
    </div>
  );
}

const baseFieldClass =
  "w-full rounded-[10px] border border-[#94A3B8] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#2F55D4] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

export function Input({
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`h-11 ${baseFieldClass} ${className}`} {...rest} />;
}

export function Select({
  className = "",
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`h-11 ${baseFieldClass} ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({
  className = "",
  rows = 3,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      className={`min-h-[88px] py-2.5 ${baseFieldClass} ${className}`}
      {...rest}
    />
  );
}
