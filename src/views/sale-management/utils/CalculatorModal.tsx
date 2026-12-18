import React, { useState } from "react";
import { Calculator, Copy, Delete, RotateCcw } from "lucide-react";
import { Modal } from "../../../components/common/Modal";
import { toast } from "../../../utils/toast";

interface CalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const KEYS = [
  ["C", "⌫", "%", "÷"],
  ["7", "8", "9", "×"],
  ["4", "5", "6", "-"],
  ["1", "2", "3", "+"],
  ["00", "0", ".", "="],
];

const evaluateExpression = (raw: string): string => {
  const sanitized = raw
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/[^0-9+\-*/.%() ]/g, "");
  if (!sanitized.trim()) return "0";
  try {
    // Handles simple % postfix e.g. 100*18% -> 100*0.18
    const withPercent = sanitized.replace(/(\d+(?:\.\d+)?)%/g, "($1/100)");
    // Safe arithmetic evaluator using Function on strictly sanitized chars
    const fn = new Function(`"use strict"; return (${withPercent});`);
    const result = fn();
    if (typeof result === "number" && Number.isFinite(result)) {
      return String(Math.round(result * 10000) / 10000);
    }
    return "Error";
  } catch {
    return "Error";
  }
};

/** Built-in Calculator modal matching Vyapar Utilities ▸ Open Calculator (§8). */
export const CalculatorModal: React.FC<CalculatorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [expr, setExpr] = useState("0");
  const [gstRate, setGstRate] = useState(18);

  const handlePress = (key: string) => {
    if (key === "C") {
      setExpr("0");
      return;
    }
    if (key === "⌫") {
      setExpr((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
      return;
    }
    if (key === "=") {
      setExpr((prev) => evaluateExpression(prev));
      return;
    }
    setExpr((prev) => {
      if (prev === "Error") return key;
      if (prev === "0" && /[0-9]/.test(key)) return key;
      return prev + key;
    });
  };

  const numericVal = Number(evaluateExpression(expr)) || 0;
  const gstAmount = Math.round(((numericVal * gstRate) / 100) * 100) / 100;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Business & GST Calculator"
      subtitle="Quick arithmetic and GST tax breakdown"
      headerGradient
      maxWidth="sm"
      closeOnEscape
    >
      <div className="space-y-4 text-xs font-sans">
        <div className="p-4 rounded-2xl bg-[#1B154A] text-white shadow-inner">
          <div className="flex items-center justify-between text-[11px] text-purple-200 mb-1">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Calculator className="w-3.5 h-3.5" />
              Expression
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(String(numericVal));
                toast.success(`Copied ${numericVal}`);
              }}
              className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              Copy Result
            </button>
          </div>
          <div className="text-right font-mono text-2xl font-black tracking-tight break-all">
            {expr}
          </div>
          <div className="mt-2 pt-2 border-t border-white/15 flex items-center justify-between text-[11px] text-purple-200">
            <span>Result: ₹ {numericVal.toLocaleString("en-IN")}</span>
            <span>
              +{gstRate}% GST: ₹ {(numericVal + gstAmount).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 bg-purple-50/70 border border-purple-200/70 rounded-xl px-3 py-2">
          <span className="font-bold text-[#33077C]">Quick GST %:</span>
          <div className="flex items-center gap-1">
            {[5, 12, 18, 28].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setGstRate(r)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                  gstRate === r
                    ? "bg-[#33077C] text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-purple-50"
                }`}
              >
                {r}%
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {KEYS.flat().map((key) => {
            const isOp = ["÷", "×", "-", "+", "%"].includes(key);
            const isEq = key === "=";
            const isClear = key === "C" || key === "⌫";
            return (
              <button
                key={key}
                type="button"
                onClick={() => handlePress(key)}
                className={`h-11 rounded-xl font-extrabold text-sm transition-all active:scale-95 cursor-pointer flex items-center justify-center ${
                  isEq
                    ? "bg-[#33077C] hover:bg-[#4309A2] text-white shadow-md"
                    : isOp
                      ? "bg-purple-100 hover:bg-purple-200 text-[#33077C]"
                      : isClear
                        ? "bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/60"
                        : "bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200/80"
                }`}
              >
                {key === "⌫" ? (
                  <Delete className="w-4 h-4" />
                ) : key === "C" ? (
                  <span className="inline-flex items-center gap-1">
                    <RotateCcw className="w-3.5 h-3.5" />C
                  </span>
                ) : (
                  key
                )}
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
};
