"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Card = void 0;
const react_1 = __importDefault(require("react"));
const Card = ({ hoverable = false, children, className = '', ...rest }) => {
    return (react_1.default.createElement("div", { className: `bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden ${hoverable ? 'hover:shadow-md hover:border-gray-300 transition-all duration-150' : ''} ${className}`, ...rest }, children));
};
exports.Card = Card;
