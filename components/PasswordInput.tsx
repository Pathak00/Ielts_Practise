"use client";
import { useState, type InputHTMLAttributes } from "react";

/** A password field with a button to show or hide what was typed. */
export default function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  const { className, ...rest } = props;
  return (
    <div className="relative">
      <input {...rest} type={show ? "text" : "password"} className={`${className ?? "input"} pr-20`} autoCapitalize="none" spellCheck={false} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute inset-y-0 right-1 my-1 rounded-md px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
      >
        {show ? "🙈 Hide" : "👁 Show"}
      </button>
    </div>
  );
}
