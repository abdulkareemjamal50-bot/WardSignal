"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const dotenv_1 = __importDefault(require("dotenv"));
const health_1 = __importDefault(require("./routes/health"));
const auth_1 = __importDefault(require("./routes/auth"));
const reports_1 = __importDefault(require("./routes/reports"));
const meta_1 = __importDefault(require("./routes/meta"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 4000;
app.use((0, cors_1.default)());
app.use((0, helmet_1.default)());
app.use(express_1.default.json({ limit: '10mb' }));
app.use('/health', health_1.default);
app.use('/auth', auth_1.default);
app.use('/reports', reports_1.default);
app.use('/meta', meta_1.default);
app.get('/', (_req, res) => {
    res.json({
        status: 'WardSignal API is running',
        version: '1.0.0',
        documentation: {
            health: 'GET /health',
            auth: 'POST /auth/register, POST /auth/login, GET /auth/me',
            reports: 'GET /reports, POST /reports, GET /reports/:id, PATCH /reports/:id/status',
            meta: 'GET /meta/categories, GET /meta/departments, GET /meta/stats'
        }
    });
});
app.listen(PORT, () => {
    console.log(`🚀 WardSignal API listening on port ${PORT}`);
});
