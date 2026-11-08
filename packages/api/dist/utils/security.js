"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
const crypto_1 = __importDefault(require("crypto"));
function hashPassword(password) {
    const salt = crypto_1.default.randomBytes(16).toString('hex');
    const hash = crypto_1.default.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}
function verifyPassword(password, storedHash) {
    try {
        const [salt, key] = storedHash.split(':');
        if (!salt || !key)
            return false;
        const keyBuffer = Buffer.from(key, 'hex');
        const derivedKey = crypto_1.default.scryptSync(password, salt, 64);
        return crypto_1.default.timingSafeEqual(keyBuffer, derivedKey);
    }
    catch (err) {
        return false;
    }
}
