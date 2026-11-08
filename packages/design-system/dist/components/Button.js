"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Button = void 0;
const react_1 = __importDefault(require("react"));
const Button = ({ variant = 'primary', size = 'md', loading = false, children, className = '', disabled, ...rest }) => {
    const sizeClasses = {
        sm: 'px-3 py-1.5 text-xs rounded',
        md: 'px-4 py-2 text-sm rounded-md',
        lg: 'px-5 py-2.5 text-base rounded-md'
    }[size];
    const variantClasses = {
        primary: 'bg-[#008751] text-white hover:bg-[#00663C] shadow-sm hover:shadow transition-all disabled:bg-[#008751]/60 font-semibold',
        secondary: 'bg-[#EAF8EF] text-[#008751] hover:bg-[#d5f0de] font-semibold border border-[#008751]/20 disabled:opacity-50',
        outline: 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 disabled:bg-gray-100',
        danger: 'bg-red-600 text-white hover:bg-red-700 shadow-sm disabled:bg-red-400',
        ghost: 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
    }[variant];
    return (react_1.default.createElement("button", { className: `inline-flex items-center justify-center font-medium transition-all focus:outline-none focus:ring-2 focus:ring-[#008751] focus:ring-offset-2 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`, disabled: disabled || loading, ...rest },
        loading && (react_1.default.createElement("svg", { className: "animate-spin -ml-1 mr-2 h-4 w-4 text-current", fill: "none", viewBox: "0 0 24 24" },
            react_1.default.createElement("circle", { className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4" }),
            react_1.default.createElement("path", { className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" }))),
        children));
};
exports.Button = Button;
