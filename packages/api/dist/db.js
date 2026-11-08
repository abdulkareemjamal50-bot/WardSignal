"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
exports.exec = exec;
exports.get = get;
exports.all = all;
exports.run = run;
exports.close = close;
exports.createUser = createUser;
exports.findUserByEmail = findUserByEmail;
exports.findUserById = findUserById;
exports.getCategories = getCategories;
exports.getDepartments = getDepartments;
exports.createReport = createReport;
exports.getReportById = getReportById;
exports.getReportInternalNotes = getReportInternalNotes;
exports.listReports = listReports;
exports.updateReportStatus = updateReportStatus;
exports.assignReport = assignReport;
exports.addInternalNote = addInternalNote;
exports.addPublicResponse = addPublicResponse;
exports.logAudit = logAudit;
exports.getAuditLogs = getAuditLogs;
exports.getAgencyStats = getAgencyStats;
const node_sqlite_1 = require("node:sqlite");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
const crypto_1 = __importDefault(require("crypto"));
dotenv_1.default.config();
function getDbPath() {
    const candidates = [
        path_1.default.resolve(process.cwd(), "dev.db"),
        path_1.default.resolve(process.cwd(), "../dev.db"),
        path_1.default.resolve(process.cwd(), "../../dev.db"),
        path_1.default.resolve(__dirname, "../../../dev.db"),
        path_1.default.resolve(__dirname, "../../dev.db")
    ];
    for (const c of candidates) {
        if (fs_1.default.existsSync(c)) {
            return c;
        }
    }
    return path_1.default.resolve(process.cwd(), "dev.db");
}
const dbPath = getDbPath();
console.log(`Connecting to SQLite database at ${dbPath}`);
exports.db = new node_sqlite_1.DatabaseSync(dbPath);
// Ensure foreign keys and WAL mode for high performance and integrity
exports.db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
// Auto-ensure core tables exist
try {
    const tableCheck = exports.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='User'").get();
    if (!tableCheck) {
        console.log("Core tables missing, initializing database schema...");
        const { runInit } = require("./init-db");
        runInit();
    }
}
catch (err) {
    console.error("Schema check/init error:", err);
}
function exec(sql) {
    return new Promise((resolve, reject) => {
        try {
            exports.db.exec(sql);
            resolve();
        }
        catch (err) {
            reject(err);
        }
    });
}
function get(sql, params = []) {
    return new Promise((resolve, reject) => {
        try {
            const stmt = exports.db.prepare(sql);
            const row = stmt.get(...params);
            resolve(row);
        }
        catch (err) {
            reject(err);
        }
    });
}
function all(sql, params = []) {
    return new Promise((resolve, reject) => {
        try {
            const stmt = exports.db.prepare(sql);
            const rows = stmt.all(...params);
            resolve(rows);
        }
        catch (err) {
            reject(err);
        }
    });
}
function run(sql, params = []) {
    return new Promise((resolve, reject) => {
        try {
            const stmt = exports.db.prepare(sql);
            const res = stmt.run(...params);
            resolve(res);
        }
        catch (err) {
            reject(err);
        }
    });
}
function close() {
    return new Promise((resolve, reject) => {
        try {
            exports.db.close();
            resolve();
        }
        catch (err) {
            reject(err);
        }
    });
}
// ----------------- Model Helpers -----------------
async function createUser(data) {
    const id = crypto_1.default.randomUUID();
    const role = data.role || "RESIDENT";
    await run('INSERT INTO "User" (id, email, passwordHash, role, name) VALUES (?, ?, ?, ?, ?)', [id, data.email.toLowerCase().trim(), data.passwordHash, role, data.name || null]);
    return id;
}
async function findUserByEmail(email) {
    return get('SELECT * FROM "User" WHERE email = ?', [email.toLowerCase().trim()]);
}
async function findUserById(id) {
    return get('SELECT id, email, role, name, createdAt, updatedAt FROM "User" WHERE id = ?', [id]);
}
async function getCategories() {
    return all('SELECT * FROM "Category" ORDER BY name ASC');
}
async function getDepartments() {
    return all('SELECT * FROM "Department" ORDER BY name ASC');
}
async function createReport(data) {
    const reportId = crypto_1.default.randomUUID();
    const now = new Date().toISOString();
    await run(`INSERT INTO "Report" (id, title, description, severity, status, reporterId, categoryId, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, 'SUBMITTED', ?, ?, ?, ?)`, [reportId, data.title, data.description, data.severity, data.reporterId, data.categoryId, now, now]);
    if (data.latitude !== undefined && data.longitude !== undefined) {
        const geoId = crypto_1.default.randomUUID();
        await run(`INSERT INTO "GeoLocation" (id, latitude, longitude, publicArea, reportId)
       VALUES (?, ?, ?, ?, ?)`, [geoId, data.latitude, data.longitude, data.publicArea || null, reportId]);
    }
    if (data.images && data.images.length > 0) {
        for (const imgUrl of data.images) {
            const imgId = crypto_1.default.randomUUID();
            await run('INSERT INTO "ReportImage" (id, url, reportId) VALUES (?, ?, ?)', [imgId, imgUrl, reportId]);
        }
    }
    // Initial status history
    const historyId = crypto_1.default.randomUUID();
    await run(`INSERT INTO "ReportStatusHistory" (id, status, changedById, reportId, timestamp, note)
     VALUES (?, 'SUBMITTED', ?, ?, ?, 'Report submitted by resident')`, [historyId, data.reporterId, reportId, now]);
    await logAudit(data.reporterId, "REPORT_CREATED", reportId, JSON.stringify({ title: data.title, categoryId: data.categoryId }));
    return reportId;
}
async function getReportById(id) {
    const report = await get(`SELECT r.*, c.name as categoryName, u.name as reporterName, u.email as reporterEmail,
            d.name as departmentName, sp.position as staffPosition, su.name as assignedStaffName
     FROM "Report" r
     LEFT JOIN "Category" c ON r.categoryId = c.id
     LEFT JOIN "User" u ON r.reporterId = u.id
     LEFT JOIN "Department" d ON r.departmentId = d.id
     LEFT JOIN "StaffProfile" sp ON r.assignedStaffId = sp.id
     LEFT JOIN "User" su ON sp.userId = su.id
     WHERE r.id = ?`, [id]);
    if (!report)
        return null;
    const location = await get('SELECT * FROM "GeoLocation" WHERE reportId = ?', [id]);
    const images = await all('SELECT * FROM "ReportImage" WHERE reportId = ?', [id]);
    const history = await all(`SELECT h.*, u.name as changedByName, u.role as changedByRole
     FROM "ReportStatusHistory" h
     LEFT JOIN "User" u ON h.changedById = u.id
     WHERE h.reportId = ? ORDER BY h.timestamp ASC`, [id]);
    const publicResponses = await all(`SELECT pr.*, u.name as authorName, u.role as authorRole
     FROM "PublicResponse" pr
     LEFT JOIN "User" u ON pr.authorId = u.id
     WHERE pr.reportId = ? ORDER BY pr.createdAt ASC`, [id]);
    return {
        ...report,
        location: location || null,
        images: images || [],
        history: history || [],
        publicResponses: publicResponses || []
    };
}
async function getReportInternalNotes(reportId) {
    return all(`SELECT n.*, u.name as authorName, u.role as authorRole
     FROM "InternalNote" n
     LEFT JOIN "User" u ON n.authorId = u.id
     WHERE n.reportId = ? ORDER BY n.createdAt ASC`, [reportId]);
}
async function listReports(filters) {
    const conditions = [];
    const params = [];
    if (filters.reporterId) {
        conditions.push("r.reporterId = ?");
        params.push(filters.reporterId);
    }
    if (filters.status) {
        conditions.push("r.status = ?");
        params.push(filters.status);
    }
    if (filters.categoryId) {
        conditions.push("r.categoryId = ?");
        params.push(filters.categoryId);
    }
    if (filters.departmentId) {
        conditions.push("r.departmentId = ?");
        params.push(filters.departmentId);
    }
    if (filters.search) {
        conditions.push("(r.title LIKE ? OR r.description LIKE ? OR loc.publicArea LIKE ?)");
        const searchTerm = `%${filters.search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
    }
    const whereClause = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";
    const limit = filters.limit ?? 50;
    const offset = filters.offset ?? 0;
    const countQuery = `
    SELECT COUNT(r.id) as total
    FROM "Report" r
    LEFT JOIN "GeoLocation" loc ON r.id = loc.reportId
    ${whereClause}
  `;
    const countRow = await get(countQuery, params);
    const total = countRow?.total ?? 0;
    const dataQuery = `
    SELECT r.id, r.title, r.description, r.severity, r.status, r.createdAt, r.updatedAt,
           r.reporterId, r.categoryId, r.departmentId, r.assignedStaffId,
           c.name as categoryName, d.name as departmentName,
           loc.latitude, loc.longitude, loc.publicArea,
           (SELECT url FROM "ReportImage" WHERE reportId = r.id LIMIT 1) as coverImage
    FROM "Report" r
    LEFT JOIN "Category" c ON r.categoryId = c.id
    LEFT JOIN "Department" d ON r.departmentId = d.id
    LEFT JOIN "GeoLocation" loc ON r.id = loc.reportId
    ${whereClause}
    ORDER BY r.createdAt DESC
    LIMIT ? OFFSET ?
  `;
    const rows = await all(dataQuery, [...params, limit, offset]);
    return { items: rows, total, limit, offset };
}
async function updateReportStatus(data) {
    const now = new Date().toISOString();
    await run('UPDATE "Report" SET status = ?, updatedAt = ? WHERE id = ?', [data.status, now, data.reportId]);
    const historyId = crypto_1.default.randomUUID();
    await run(`INSERT INTO "ReportStatusHistory" (id, status, changedById, reportId, timestamp, note)
     VALUES (?, ?, ?, ?, ?, ?)`, [historyId, data.status, data.changedById, data.reportId, now, data.note || null]);
    await logAudit(data.changedById, "STATUS_UPDATED", data.reportId, JSON.stringify({ newStatus: data.status, note: data.note }));
}
async function assignReport(data) {
    const now = new Date().toISOString();
    await run('UPDATE "Report" SET assignedStaffId = COALESCE(?, assignedStaffId), departmentId = COALESCE(?, departmentId), updatedAt = ? WHERE id = ?', [data.assignedStaffId || null, data.departmentId || null, now, data.reportId]);
    await logAudit(data.changedById, "REPORT_ASSIGNED", data.reportId, JSON.stringify({ assignedStaffId: data.assignedStaffId, departmentId: data.departmentId }));
}
async function addInternalNote(data) {
    const noteId = crypto_1.default.randomUUID();
    const now = new Date().toISOString();
    await run('INSERT INTO "InternalNote" (id, content, authorId, reportId, createdAt) VALUES (?, ?, ?, ?, ?)', [noteId, data.content, data.authorId, data.reportId, now]);
    await logAudit(data.authorId, "INTERNAL_NOTE_ADDED", data.reportId, JSON.stringify({ noteId }));
    return noteId;
}
async function addPublicResponse(data) {
    const respId = crypto_1.default.randomUUID();
    const now = new Date().toISOString();
    await run('INSERT INTO "PublicResponse" (id, content, authorId, reportId, createdAt) VALUES (?, ?, ?, ?, ?)', [respId, data.content, data.authorId, data.reportId, now]);
    await logAudit(data.authorId, "PUBLIC_RESPONSE_ADDED", data.reportId, JSON.stringify({ respId }));
    return respId;
}
async function logAudit(userId, action, targetId, payload) {
    const id = crypto_1.default.randomUUID();
    const now = new Date().toISOString();
    try {
        await run('INSERT INTO "AuditLog" (id, userId, action, targetId, payload, createdAt) VALUES (?, ?, ?, ?, ?, ?)', [id, userId, action, targetId || null, payload || null, now]);
    }
    catch (err) {
        console.error("Audit log error:", err);
    }
}
async function getAuditLogs(limit = 100, offset = 0) {
    return all(`SELECT a.*, u.name as userName, u.email as userEmail, u.role as userRole
     FROM "AuditLog" a
     LEFT JOIN "User" u ON a.userId = u.id
     ORDER BY a.createdAt DESC LIMIT ? OFFSET ?`, [limit, offset]);
}
async function getAgencyStats() {
    const statusCounts = await all(`
    SELECT status, COUNT(id) as count
    FROM "Report"
    GROUP BY status
  `);
    const categoryCounts = await all(`
    SELECT c.name as categoryName, COUNT(r.id) as count
    FROM "Report" r
    JOIN "Category" c ON r.categoryId = c.id
    GROUP BY c.id
  `);
    const totalReportsRow = await get('SELECT COUNT(id) as count FROM "Report"');
    return {
        total: totalReportsRow?.count ?? 0,
        byStatus: statusCounts,
        byCategory: categoryCounts
    };
}
