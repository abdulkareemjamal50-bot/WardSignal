"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Input = void 0;
const react_1 = __importDefault(require("react"));
const Input = ({ label, error, helperText, id, className = '', ...rest }) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    return (react_1.default.createElement("div", { className: "w-full" },
        label && (react_1.default.createElement("label", { htmlFor: inputId, className: "block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5" }, label)),
        react_1.default.createElement("input", { id: inputId, className: `w-full px-3.5 py-2 text-sm text-gray-900 bg-white border rounded-md shadow-sm transition-colors placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#008751] focus:border-[#008751] ${error ? 'border-red-400 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'} ${className}`, ...rest }),
        error ? (react_1.default.createElement("p", { className: "mt-1 text-xs text-red-600 font-medium" }, error)) : helperText ? (react_1.default.createElement("p", { className: "mt-1 text-xs text-gray-500" }, helperText)) : null));
};
exports.Input = Input;
